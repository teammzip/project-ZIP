import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, unlink } from 'node:fs/promises'
import { request } from 'node:http'
import { createServer, get } from 'node:https'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { expect, test as realTest } from '../e2e-real/server'

const exec = promisify(execFile)
const loopback = '127.0.0.1'
const site = `http://${loopback}:4318`
const api = `http://${loopback}:4818`
const image = 'axllent/mailpit:v1.34.1'

type HttpsSite = {
  origin: string
  certificate: Buffer
  emailCode: (recipient: string) => Promise<string>
  springEnv: NodeJS.ProcessEnv
}

function upstream(pathname: string) {
  return pathname.startsWith('/api/') || pathname.startsWith('/login/oauth2/code/') ? api : site
}

export const test = realTest.extend<object, { httpsSite: HttpsSite }>({
  httpsSite: [async ({ browserName }, runTest, worker) => {
    const name = `zip-e2e-mail-${browserName}-${randomBytes(6).toString('hex')}`
    const dir = join(worker.project.outputDir, name)
    const keyFile = join(dir, 'key.pem')
    const certFile = join(dir, 'cert.pem')
    const smtpCredentials = { MAIL_USERNAME: 'zip@example.test', MAIL_PASSWORD: randomBytes(24).toString('hex') }
    const docker = (args: string[], env = process.env) => exec('docker', args, { env, timeout: 120_000 })
    await mkdir(dir, { recursive: true })
    await exec(process.env.ZIP_E2E_OPENSSL || 'openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
      '-subj', `/CN=${loopback}`, '-addext', `subjectAltName=IP:${loopback}`, '-keyout', keyFile, '-out', certFile])
    const [key, certificate] = await Promise.all([readFile(keyFile), readFile(certFile)])
    await Promise.all([unlink(keyFile), unlink(certFile)])

    const proxy = createServer({ key, cert: certificate }, (incoming, outgoing) => {
      const url = new URL(incoming.url ?? '/', site)
      const headers = {
        ...incoming.headers,
        'x-forwarded-for': loopback,
        'x-forwarded-host': incoming.headers.host,
        'x-forwarded-proto': 'https',
        'x-forwarded-port': String(port),
      }
      const backend = request(`${upstream(url.pathname)}${url.pathname}${url.search}`, { method: incoming.method, headers }, (response) => {
        outgoing.writeHead(response.statusCode ?? 502, response.headers)
        response.pipe(outgoing)
      })
      backend.on('error', () => {
        if (outgoing.headersSent) outgoing.destroy()
        else outgoing.writeHead(502).end()
      })
      incoming.on('aborted', () => backend.destroy())
      incoming.pipe(backend)
    })
    const port = await new Promise<number>((resolve, reject) => {
      proxy.once('error', reject)
      proxy.listen(0, loopback, () => {
        const address = proxy.address()
        if (!address || typeof address === 'string') return reject(new Error('The HTTPS proxy has no TCP address.'))
        resolve(address.port)
      })
    })
    const origin = `https://${loopback}:${port}`

    try {
      await docker(['run', '--detach', '--rm', '--name', name, '--publish', `${loopback}::1025`, '--publish', `${loopback}::8025`,
        '--env', 'MP_SMTP_AUTH', '--env', 'MP_SMTP_REQUIRE_STARTTLS=true', '--env', `MP_SMTP_TLS_CERT=sans:${loopback}`,
        '--env', `MP_SMTP_TLS_KEY=sans:${loopback}`, image], {
        ...process.env, MP_SMTP_AUTH: `${smtpCredentials.MAIL_USERNAME}:${smtpCredentials.MAIL_PASSWORD}`,
      })

      async function mappedPort(containerPort: number) {
        const { stdout } = await docker(['port', name, `${containerPort}/tcp`])
        const address = /^127\.0\.0\.1:(\d+)$/.exec(stdout.trim())?.[1]
        if (!address) throw new Error(`No loopback mapping for Mailpit port ${containerPort}.`)
        return address
      }

      const [smtpPort, mailboxPort] = await Promise.all([mappedPort(1025), mappedPort(8025)])
      const mailbox = `http://${loopback}:${mailboxPort}/api/v1`
      const messages = async () => {
        const response = await fetch(`${mailbox}/messages`, { signal: AbortSignal.timeout(2000) }).catch(() => undefined)
        if (!response?.ok) return undefined
        const data: { messages: { ID: string; To: { Address: string }[] }[] } = await response.json()
        return data.messages
      }
      await expect.poll(messages, { timeout: 15_000 }).toBeDefined()

      await runTest({
        origin, certificate,
        springEnv: {
          FRONTEND_URL: origin, SERVER_FORWARD_HEADERS_STRATEGY: 'native', ZIP_AUTH_COOKIE_SECURE: 'true',
          // Synthetic OAuth registrations are used to check generated URLs and the provider's cancel callback.
          GOOGLE_CLIENT_ID: 'zip-https-google', GOOGLE_CLIENT_SECRET: randomBytes(24).toString('hex'),
          NAVER_CLIENT_ID: 'zip-https-naver', NAVER_CLIENT_SECRET: randomBytes(24).toString('hex'),
          KAKAO_LOGIN_CLIENT_ID: 'zip-https-kakao', KAKAO_LOGIN_CLIENT_SECRET: randomBytes(24).toString('hex'),
          ...smtpCredentials, ZIP_MAIL_LOG_ONLY: 'false', MAIL_HOST: loopback, MAIL_PORT: smtpPort,
        },
        async emailCode(recipient) {
          let id: string | undefined
          await expect.poll(async () => {
            id = (await messages())?.find((message) => message.To.some((to) => to.Address === recipient))?.ID
            return Boolean(id)
          }, { timeout: 12_000, message: 'The SMTP inbox did not receive the verification email.' }).toBe(true)
          const response = await fetch(`${mailbox}/message/${encodeURIComponent(id!)}`, { signal: AbortSignal.timeout(2000) })
          if (!response.ok) throw new Error('Mailpit could not read the delivered email.')
          const message: { Text: string } = await response.json()
          const code = message.Text.match(/ZIP 인증번호는 (\d{6}) 입니다/)?.[1]
          if (!code) throw new Error('The delivered email did not contain a verification code.')
          return code
        },
      })
    } finally {
      proxy.closeAllConnections()
      proxy.close()
      if (await docker(['container', 'inspect', name]).then(() => true, () => false)) await docker(['rm', '--force', name])
    }
  }, { scope: 'worker', timeout: 180_000 }],
  springSettings: [async ({ httpsSite }, use) => {
    // The Mailpit certificate is local and ephemeral. Spring's STARTTLS requirement stays enabled.
    await use({ env: httpsSite.springEnv, args: [`--spring.mail.properties.mail.smtp.ssl.trust=${loopback}`] })
  }, { scope: 'worker' }],
})

export function trustedStatus(origin: string, certificate: Buffer, path: string) {
  return new Promise<number | undefined>((resolve, reject) => {
    const request = get(new URL(path, origin), { ca: certificate, timeout: 5000 }, (response) => {
      response.resume()
      resolve(response.statusCode)
    })
    request.once('timeout', () => request.destroy(new Error('Timed out checking the HTTPS certificate.')))
    request.once('error', reject)
  })
}

export { expect }
