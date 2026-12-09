import { expect, test, type Page } from '@playwright/test'

const user = { id: '101', username: 'ai01', nickname: 'AI 회원', address: '', provider: 'email', role: 'USER', firstLogin: false }

async function signIn(page: Page) {
  const token = `fixture.${Buffer.from(JSON.stringify({ sid: '101' })).toString('base64url')}.token`
  await page.addInitScript(({ user, token }) => {
    sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
  }, { user, token })
}

test('첨부 없는 빈 질문은 차단하고 사진만 보내면 같은 대화에서 답한다', async ({ page }) => {
  const requests: unknown[] = []
  await signIn(page)
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/auth/me') return route.fulfill({ json: user })
    if (path === '/api/ai/conversations') {
      if (request.method() === 'GET') return route.fulfill({ json: [] })
      requests.push(request.postDataJSON())
      return route.fulfill({ status: 201, json: { id: '42' } })
    }
    if (path === '/api/ai/conversations/42/messages') {
      if (request.headers()['content-type']?.startsWith('multipart/form-data;')) {
        const body = request.postDataBuffer()?.toString() ?? ''
        expect(body).toContain('name="photo"; filename="sample.png"')
        expect(body).toContain('Content-Type: image/png')
        expect(body).not.toContain('name="text"')
        requests.push('photo')
        return route.fulfill({ json: { reply: { text: '사진을 확인했어요.' } } })
      }
      requests.push(request.postDataJSON())
      return route.fulfill({ json: { reply: { text: '정상 답변입니다.' } } })
    }
    return route.fulfill({ status: 404, json: {} })
  })

  await page.goto('/ai')
  const input = page.getByRole('textbox', { name: '질문 입력', exact: true })
  const send = page.getByRole('button', { name: '보내기', exact: true })
  const conversation = page.getByRole('log', { name: 'AI 대화' })
  await input.fill(' \n  ')
  await expect(send).toBeDisabled()
  await input.press('Enter')
  await input.evaluate((element: HTMLTextAreaElement) => element.form?.requestSubmit())
  await expect(conversation).toContainText('무엇을 도와드릴까요?')
  expect(requests).toEqual([])

  await input.fill('  보일러가 고장 났어요.  ')
  await expect(send).toBeEnabled()
  await send.click()
  await expect(conversation).toContainText('정상 답변입니다.')

  await page.locator('input[type=file]:not([capture])').setInputFiles({
    name: 'sample.png', mimeType: 'image/png', buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF1sAAAAASUVORK5CYII=', 'base64'),
  })
  await expect(page.getByRole('button', { name: '사진 빼기' })).toBeVisible()
  await input.fill(' \n  ')
  await expect(send).toBeEnabled()
  await input.press('Enter')
  await expect(conversation).toContainText('사진을 첨부했어요.')
  await expect(conversation).toContainText('사진을 확인했어요.')
  await expect(conversation.getByRole('img', { name: '첨부한 사진' })).toBeVisible()
  expect(requests).toEqual([
    { entryPoint: 'AI_PAGE', topic: null },
    { text: '보일러가 고장 났어요.', topic: 'qna' },
    'photo',
  ])
})

const savedMessage = (id: number, text = `저장된 메시지 ${id}`) =>
  ({ id: String(id), role: 'ASSISTANT', text, createdAt: '2026-12-08T00:00:00Z' })
const savedChat = (id: string, title: string) =>
  ({ id, title, updatedAt: '2026-12-08T00:00:00Z', topic: null, entryPoint: 'AI_PAGE' })

test('최근 40개로 시작하고 실패한 이전 페이지를 재시도하면 읽던 위치에 이어 붙인다', async ({ page }) => {
  await signIn(page)
  const calls: Array<string | null> = []
  let releaseSecond!: () => void
  const secondPage = new Promise<void>((resolve) => { releaseSecond = resolve })
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const { pathname, searchParams } = new URL(route.request().url())
    if (pathname === '/api/auth/me') return route.fulfill({ json: user })
    if (pathname === '/api/ai/conversations') return route.fulfill({ json: [savedChat('42', '긴 대화')] })
    if (pathname === '/api/ai/conversations/42/messages/page') {
      const before = searchParams.get('beforeId')
      calls.push(before)
      if (before === null) {
        return route.fulfill({ json: { messages: Array.from({ length: 40 }, (_, i) => savedMessage(i + 42)), nextBeforeId: '42' } })
      }
      if (before === '42') {
        if (calls.length === 2) return route.fulfill({ status: 503, json: { message: '잠시 뒤 다시 시도해 주세요.' } })
        await secondPage
        return route.fulfill({ json: { messages: Array.from({ length: 40 }, (_, i) => savedMessage(i + 2)), nextBeforeId: '2' } })
      }
      if (before === '2') return route.fulfill({ json: { messages: [savedMessage(1)], nextBeforeId: null } })
    }
    return route.fulfill({ status: 404, json: {} })
  })

  await page.goto('/ai')
  await page.getByRole('button', { name: '긴 대화', exact: true }).click()
  const conversation = page.getByRole('log', { name: 'AI 대화' })
  const messages = conversation.getByText(/^저장된 메시지 \d+$/)
  const more = conversation.getByRole('button', { name: '이전 메시지 불러오기', exact: true })
  await expect(messages).toHaveCount(40)
  await expect(messages.last()).toBeInViewport()
  await conversation.evaluate((node) => { node.scrollTop = 0 })
  await more.click()
  await expect(conversation.getByRole('alert')).toContainText('이전 메시지를 불러오지 못했어요.')
  await expect(messages).toHaveCount(40)

  const firstRecent = conversation.getByText('저장된 메시지 42', { exact: true })
  await more.click()
  await expect(conversation.getByRole('button', { name: '이전 메시지 불러오는 중…' })).toBeDisabled()
  const previousTop = await firstRecent.evaluate((el) => el.getBoundingClientRect().top)
  releaseSecond()
  await expect(messages).toHaveCount(80)
  expect(Math.abs(await firstRecent.evaluate((el) => el.getBoundingClientRect().top) - previousTop)).toBeLessThan(2)

  await conversation.evaluate((node) => { node.scrollTop = 0 })
  await more.click()
  await expect(more).toHaveCount(0)
  await expect(messages).toHaveText(Array.from({ length: 81 }, (_, i) => `저장된 메시지 ${i + 1}`))
  expect(calls).toEqual([null, '42', '42', '2'])
})

test('대화를 바꾼 뒤 늦게 끝난 조회는 열린 대화에 섞이지 않는다', async ({ page }) => {
  await signIn(page)
  let releaseSlow!: () => void
  const slowResponse = new Promise<void>((resolve) => { releaseSlow = resolve })
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/me') return route.fulfill({ json: user })
    if (path === '/api/ai/conversations') return route.fulfill({ json: [savedChat('42', '느린 대화'), savedChat('43', '빠른 대화')] })
    if (path === '/api/ai/conversations/42/messages/page') {
      await slowResponse
      await route.fulfill({ json: { messages: [savedMessage(1, '늦게 도착한 메시지')], nextBeforeId: null } }).catch(() => {})
      return
    }
    if (path === '/api/ai/conversations/43/messages/page') {
      return route.fulfill({ json: { messages: [savedMessage(2, '선택한 대화의 메시지')], nextBeforeId: null } })
    }
    return route.fulfill({ status: 404, json: {} })
  })

  await page.goto('/ai')
  const slow = page.waitForRequest('**/api/ai/conversations/42/messages/page')
  await page.getByRole('button', { name: '느린 대화', exact: true }).click()
  await slow
  await page.getByRole('button', { name: '빠른 대화', exact: true }).click()
  const conversation = page.getByRole('log', { name: 'AI 대화' })
  await expect(conversation).toContainText('선택한 대화의 메시지')
  releaseSlow()
  await expect(conversation).not.toContainText('늦게 도착한 메시지')
})
