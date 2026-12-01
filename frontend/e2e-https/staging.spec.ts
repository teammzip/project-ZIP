import { createHash, randomBytes } from 'node:crypto'
import type { Page } from '@playwright/test'
import { expect, test, trustedStatus } from './server'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF1sAAAAASUVORK5CYII=', 'base64')
const authPath = '/api/auth'

function responseFor(page: Page, method: string, path: string) {
  return page.waitForResponse((response) => response.request().method() === method && new URL(response.url()).pathname === path)
}

function sessionId(token: string): string {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).sid
}

test('같은 출처 HTTPS에서 인증 메일, OAuth 콜백, 세션 갱신과 배포 교체 후 프로필 사진을 확인한다', async ({ page, browser, httpsSite, spring }) => {
  const { origin, certificate } = httpsSite
  const account = `qa${randomBytes(5).toString('hex')}`
  const email = `${account}@example.test`
  const password = `Zip!${randomBytes(5).toString('hex')}`
  await page.context().route('**/*', (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())

  await test.step('공통 HTTPS 주소의 화면과 API, 공급자별 콜백 및 취소 반환', async () => {
    expect(await trustedStatus(origin, certificate, '/login')).toBe(200)
    expect(await trustedStatus(origin, certificate, '/api/terms')).toBe(200)
    const providers = { google: 'accounts.google.com', naver: 'nid.naver.com', kakao: 'kauth.kakao.com' }
    for (const [provider, hostname] of Object.entries(providers)) {
      const response = await page.request.get(`${origin}/api/oauth2/authorization/${provider}`, { maxRedirects: 0 })
      expect(response.status()).toBe(302)
      const target = new URL(response.headers().location)
      expect([target.protocol, target.hostname]).toEqual(['https:', hostname])
      const callback = `${origin}/login/oauth2/code/${provider}`
      expect(target.searchParams.get('redirect_uri')).toBe(callback)
      const state = target.searchParams.get('state')
      expect(Boolean(state)).toBe(true)
      const query = new URLSearchParams({ error: 'access_denied', state: state! })
      await page.goto(`${callback}?${query}`)
      await expect(page).toHaveURL((url) => url.origin === origin && url.pathname === '/oauth/callback' && url.searchParams.has('error'))
      await expect(page.getByRole('alert')).toHaveText('소셜 로그인이 취소됐거나 실패했어요.')
    }
  })

  const accessToken = await test.step('실제 SMTP STARTTLS로 받은 인증번호로 가입', async () => {
    await page.goto(`${origin}/signup`)
    await page.getByLabel('아이디', { exact: true }).fill(account)
    await page.getByLabel('비밀번호', { exact: true }).fill(password)
    await page.getByLabel('비밀번호 확인', { exact: true }).fill(password)
    await page.getByLabel('닉네임', { exact: true }).fill('스테이징 검증')
    await page.getByLabel('이메일', { exact: true }).fill(email)
    const [sent] = await Promise.all([
      responseFor(page, 'POST', `${authPath}/email/send`),
      page.getByRole('button', { name: '인증(필수)', exact: true }).click(),
    ])
    expect(sent.status()).toBe(204)
    expect(new URL(sent.url()).origin).toBe(origin)
    await page.getByLabel('인증번호', { exact: true }).fill(await httpsSite.emailCode(email))
    await page.getByRole('button', { name: '확인', exact: true }).click()
    await expect(page.getByRole('button', { name: '인증완료' })).toBeVisible()
    await page.getByRole('checkbox', { name: '필수 약관 전체 동의' }).check()
    const [signup] = await Promise.all([
      responseFor(page, 'POST', `${authPath}/signup`),
      page.getByRole('button', { name: '가입하기', exact: true }).click(),
    ])
    expect(signup.ok()).toBe(true)
    await expect(page).toHaveURL(/\/onboarding$/)
    const body: { accessToken: string } = await signup.json()
    return body.accessToken
  })

  const cookie = async () => (await page.context().cookies(`${origin}${authPath}/refresh`)).find((entry) => entry.name === 'zip_refresh')
  const issued = await cookie()
  if (!issued) throw new Error('The browser did not store the refresh cookie.')
  const { secure, httpOnly, sameSite, path, domain } = issued
  expect({ secure, httpOnly, sameSite, path, domain }).toEqual({ secure: true, httpOnly: true, sameSite: 'Lax', path: authPath, domain: new URL(origin).hostname })
  expect((await page.context().cookies(`${origin}/api/files`)).some(({ name }) => name === 'zip_refresh')).toBe(false)

  const { file, checksum } = await test.step('프로필에 테스트 사진을 첨부하고 서버 저장본의 SHA-256 기록', async () => {
    const headers = { Authorization: `Bearer ${accessToken}` }
    const upload = await page.request.post(`${origin}/api/files`, {
      headers, multipart: { file: { name: 'staging.png', mimeType: 'image/png', buffer: png } },
    })
    expect(upload.status()).toBe(200)
    const file: { id: string; url: string } = await upload.json()
    expect(file.url).toMatch(/^\/api\/files\/content\//)
    const profile = await page.request.patch(`${origin}${authPath}/me`, { headers, data: { avatarFileId: file.id } })
    expect(profile.status()).toBe(200)
    const stored = await page.request.get(new URL(file.url, origin).href)
    expect(stored.status()).toBe(200)
    expect(stored.headers()['content-type']).toBe('image/png')
    return { file, checksum: createHash('sha256').update(await stored.body()).digest('hex') }
  })

  await test.step('새 배포 디렉터리로 교체한 뒤 브라우저 세션 갱신과 파일 재조회', async () => {
    await spring.restart()
    const refreshed = await page.evaluate(async ({ authPath, sid }) => {
      const response = await fetch(`${authPath}/refresh`, { method: 'POST', headers: { 'X-Zip-Session': sid } })
      return { status: response.status, body: await response.json() as { accessToken?: string } }
    }, { authPath, sid: sessionId(accessToken) })
    expect(refreshed.status).toBe(200)
    const rotated = await cookie()
    expect(Boolean(rotated && rotated.value !== issued.value && rotated.secure && rotated.httpOnly)).toBe(true)

    // A new browser context has neither the uploaded response in cache nor the signed-in user's cookies.
    const fresh = await browser.newContext({ ignoreHTTPSErrors: true })
    try {
      const profile = await fresh.request.get(`${origin}${authPath}/me`, { headers: { Authorization: `Bearer ${refreshed.body.accessToken}` } })
      expect(profile.status()).toBe(200)
      expect(await profile.json()).toMatchObject({ avatarFileId: file.id, avatarUrl: file.url })
      const stored = await fresh.request.get(new URL(file.url, origin).href)
      expect(stored.status()).toBe(200)
      expect(stored.headers()['cache-control']).toContain('no-store')
      expect(createHash('sha256').update(await stored.body()).digest('hex')).toBe(checksum)
    } finally {
      await fresh.close()
    }
  })
})
