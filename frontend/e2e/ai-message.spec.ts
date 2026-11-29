import { expect, test } from '@playwright/test'

test('첨부 없는 빈 질문은 차단하고 사진만 보내면 같은 대화에서 답한다', async ({ page }) => {
  const user = { id: '101', username: 'ai01', nickname: 'AI 회원', address: '', provider: 'email', role: 'USER', firstLogin: false }
  const token = `fixture.${Buffer.from(JSON.stringify({ sid: '101' })).toString('base64url')}.token`
  const requests: unknown[] = []
  await page.addInitScript(({ user, token }) => {
    sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
  }, { user, token })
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
