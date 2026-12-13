import { execFile, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { copyFile, mkdir, readdir, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { expect, test as base } from '@playwright/test'

const exec = promisify(execFile)
const backend = fileURLToPath(new URL('../../backend/', import.meta.url))
const address = '127.0.0.1'
const port = 4818
const database = 'zip_e2e'
const windows = process.platform === 'win32'

type SpringServer = { emailCode: (email: string) => string; restart: () => Promise<void> }
type SpringSettings = { args?: string[]; env?: NodeJS.ProcessEnv }

async function waitFor<T>(read: () => Promise<T | undefined>, timeout: number, message: string): Promise<T> {
  const deadline = Date.now() + timeout
  do {
    const value = await read()
    if (value !== undefined) return value
    await delay(300)
  } while (Date.now() < deadline)
  throw new Error(message)
}

async function checkPort() {
  await new Promise<void>((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(port, address, () => probe.close((error) => error ? reject(error) : resolve()))
  })
}

export const test = base.extend<object, { spring: SpringServer; springSettings: SpringSettings }>({
  springSettings: [{}, { scope: 'worker', option: true }],
  spring: [async ({ browserName, springSettings }, runTest, worker) => {
    const name = `zip-e2e-${browserName}-${randomBytes(6).toString('hex')}`
    const password = randomBytes(18).toString('hex')
    const jwtSecret = randomBytes(48).toString('base64')
    const cwd = join(worker.project.outputDir, name)
    const docker = (args: string[], env = process.env) => exec('docker', args, { env, timeout: 150_000 })
    await mkdir(cwd, { recursive: true })

    let current: ChildProcessWithoutNullStreams | undefined
    let finished: Promise<void> | undefined
    let log = ''
    const deployedJars: string[] = []
    async function stop() {
      if (!current) return
      current.kill()
      await finished
      current = undefined
    }

    try {
      await docker(['run', '--detach', '--rm', '--name', name, '--publish', `${address}::3306`,
        '--env', `MYSQL_DATABASE=${database}`, '--env', `MYSQL_USER=${database}`, '--env', 'MYSQL_PASSWORD',
        '--env', 'MYSQL_ROOT_PASSWORD', 'mysql:8.0.46'], {
        ...process.env, MYSQL_PASSWORD: password, MYSQL_ROOT_PASSWORD: randomBytes(18).toString('hex'),
      })
      await waitFor(async () => docker(['exec', name, 'mysqladmin', 'ping', '--protocol=tcp', '-h', address, '--silent'])
        .then(() => true, () => undefined), 90_000, 'The isolated MySQL server did not become ready.')
      const { stdout } = await docker(['port', name, '3306/tcp'])
      const mysqlPort = /^127\.0\.0\.1:(\d+)$/.exec(stdout.trim())?.[1]
      if (!mysqlPort) throw new Error('Docker did not publish the isolated MySQL port on loopback.')
      const databaseUrl = `jdbc:mysql://${address}:${mysqlPort}/${database}?connectionTimeZone=Asia/Seoul&characterEncoding=UTF-8&sslMode=DISABLED&allowPublicKeyRetrieval=true`
      const gradleArgs = ['--no-daemon', '--console=plain', 'bootJar', 'flywayMigrate']
      await exec(windows ? 'cmd.exe' : 'bash', [...(windows ? ['/d', '/c', 'gradlew.bat'] : ['./gradlew']), ...gradleArgs], {
        cwd: backend,
        timeout: 240_000,
        env: { ...process.env, ZIP_MIGRATION_DB_URL: databaseUrl, ZIP_MIGRATION_DB_USER: database, ZIP_MIGRATION_DB_PASSWORD: password },
      })
      const libs = join(backend, 'build', 'libs')
      const jars = (await readdir(libs)).filter((file) => file.endsWith('.jar') && !file.endsWith('-plain.jar'))
      if (jars.length !== 1) throw new Error('Expected one Spring Boot jar in backend/build/libs.')
      const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', windows ? 'java.exe' : 'java') : 'java'

      async function start() {
        await checkPort()
        const release = join(cwd, `release-${deployedJars.length + 1}`)
        const jar = join(release, jars[0])
        await mkdir(release)
        deployedJars.push(jar)
        await copyFile(join(libs, jars[0]), jar)
        log = ''
        const processHandle = spawn(java, ['-Dfile.encoding=UTF-8', '-jar', jar,
          `--server.address=${address}`, `--server.port=${port}`, `--spring.datasource.url=${databaseUrl}`,
          '--spring.application.admin.enabled=false', ...(springSettings.args ?? [])], {
          cwd: release,
          env: { ...process.env, SPRING_APPLICATION_JSON: '', SPRING_DATASOURCE_USERNAME: database, SPRING_DATASOURCE_PASSWORD: password,
            ZIP_AUTH_JWT_SECRET: jwtSecret, ZIP_MAIL_USERNAME: undefined, ZIP_MAIL_PASSWORD: undefined,
            MAIL_USERNAME: '', MAIL_PASSWORD: '', GOOGLE_CLIENT_ID: '', NAVER_CLIENT_ID: '',
            KAKAO_LOGIN_CLIENT_ID: '', KAKAO_REST_KEY: '', GEMINI_API_KEY: '', AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT: '', AZURE_DOCUMENT_INTELLIGENCE_KEY: '', ZIP_UPLOAD_DIR: join(cwd, 'uploads'),
            ZIP_MAIL_LOG_ONLY: 'true', ZIP_AUTH_COOKIE_SECURE: 'false', ...springSettings.env },
        })
        current = processHandle
        let spawnError: Error | undefined
        processHandle.on('error', (error) => { spawnError = error })
        finished = new Promise((resolve) => processHandle.once('close', () => resolve()))
        for (const stream of [processHandle.stdout, processHandle.stderr]) {
          stream.setEncoding('utf8').on('data', (chunk: string) => { log = (log + chunk).slice(-48_000) })
        }
        try {
          await waitFor(async () => {
            if (spawnError) throw spawnError
            if (processHandle.exitCode !== null) throw new Error(`Spring exited with ${processHandle.exitCode}.`)
            const response = await fetch(`http://${address}:${port}/api/terms`, { signal: AbortSignal.timeout(1500) }).catch(() => undefined)
            if (response?.ok) return true
          }, 75_000, 'Spring did not serve the terms from the migrated MySQL database.')
        } catch (error) {
          const startupLog = log.split(/\r?\n/).filter((line) => !line.includes('ZIP 인증번호는')).slice(-28).join('\n')
          throw new Error(`${error}\n${startupLog}`)
        }
      }

      await start()
      await runTest({
        emailCode(email) {
          const message = log.split(/\r?\n/).find((line) => line.includes(`to=${email} /`))
          const code = message?.match(/ZIP 인증번호는 (\d{6}) 입니다/)?.[1]
          if (!code) throw new Error('The local mail log did not contain the signup code.')
          return code
        },
        async restart() {
          await stop()
          await start()
        },
      })
    } finally {
      await stop()
      if (await docker(['container', 'inspect', name]).then(() => true, () => false)) {
        await docker(['rm', '--force', name])
      }
      await Promise.all(deployedJars.map((jar) => rm(jar, { force: true })))
    }
  }, { scope: 'worker', timeout: 420_000 }],
})

export { expect }
