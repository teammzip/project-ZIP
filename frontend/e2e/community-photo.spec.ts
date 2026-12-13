import { expect, test } from '@playwright/test'

const photo = {
  name: 'community.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGPQqLgDAAJIAX2aqSu/AAAAAElFTkSuQmCC', 'base64'),
}

test('글쓰기에서 사진을 준비하는 동안 게시를 막고 저장 후 목록과 상세에 사진을 보여 준다', async ({ page }) => {
  const user = {
    id: '1', username: 'member01', nickname: '테스트 회원', provider: 'email', role: 'USER', firstLogin: false,
    address: '서울 마포구', region: { id: '2', name: '마포구' }, regionVerifiedAt: new Date().toISOString(),
  }
  const token = 'fixture.' + Buffer.from(JSON.stringify({ sid: user.id })).toString('base64url') + '.token'
  await page.addInitScript(({ user, token }) => {
    sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
    const decode = window.createImageBitmap.bind(window)
    const photoReady = new Promise<void>((resolve) => window.addEventListener('finish-photo-test', () => resolve(), { once: true }))
    window.createImageBitmap = (async (...args: Parameters<typeof createImageBitmap>) => {
      await photoReady
      return decode(...args)
    }) as typeof createImageBitmap
  }, { user, token })

  const url = '/api/files/content/community-photo'
  const title = '사진이 있는 동네 글'
  const body = '동네에 새로 생긴 공원이에요.'
  let posted = false
  const requests: { body: string; attachmentIds: string[] }[] = []
  const post = {
    id: '42', title, preview: body, region: user.region, category: 'FREE', author: user, mine: true,
    createdAt: new Date().toISOString(), views: 0, likes: 0, commentCount: 0, thumbnail: url,
  }
  const detail = { ...post, body: `${body}\n[사진 1]`, attachments: [{ id: '7', name: photo.name, type: photo.mimeType, size: photo.buffer.length, url }] }
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/auth/me') return route.fulfill({ json: user })
    if (path === '/api/files' && request.method() === 'POST') return route.fulfill({ status: 201, json: { id: '7' } })
    if (path === url) return route.fulfill({ body: photo.buffer, contentType: photo.mimeType })
    if (path === '/api/posts' && request.method() === 'POST') {
      requests.push(request.postDataJSON())
      posted = true
      return route.fulfill({ status: 201, json: detail })
    }
    if (path === '/api/posts') return route.fulfill({ json: { items: posted ? [post] : [], hasNext: false } })
    if (path === '/api/posts/42') return route.fulfill({ json: detail })
    return route.fulfill({ status: 404, json: {} })
  })

  await page.goto('/community')
  await page.getByRole('button', { name: /이웃에게 이야기를 남겨 보세요/ }).click()
  const editor = page.getByRole('dialog', { name: '글 쓰기' })
  const picker = editor.locator('input[type=file]')
  const submit = editor.getByRole('button', { name: '완료', exact: true })
  await editor.getByLabel('제목').fill(title)
  await editor.getByLabel('내용').fill(body)
  await picker.setInputFiles({ name: 'unsupported.webp', mimeType: 'image/webp', buffer: photo.buffer })
  await expect(editor.getByRole('alert')).toContainText('사진(JPEG · PNG)만 붙일 수 있어요')
  await expect(submit).toBeDisabled()
  await editor.getByRole('button', { name: '사진 선택 취소' }).click()
  await expect(submit).toBeEnabled()

  await picker.setInputFiles(photo)
  // 실제로 버튼을 누르려 해도 처리 중에는 텍스트만 게시되지 않아야 한다.
  await submit.evaluate((button) => (button as HTMLButtonElement).click())
  await expect(submit).toBeDisabled({ timeout: 2500 })
  await expect(editor.getByRole('status')).toHaveText('사진 준비 중…')
  expect(requests).toEqual([])

  await page.evaluate(() => window.dispatchEvent(new Event('finish-photo-test')))
  await expect(editor.getByRole('img', { name: photo.name })).toBeVisible()
  await submit.click()
  await expect(editor).toBeHidden()
  expect(requests).toMatchObject([{ body: `${body}\n[사진 1]`, attachmentIds: ['7'] }])

  const row = page.getByRole('button', { name: new RegExp(title) }).filter({ has: page.locator('img') })
  await expect.poll(() => row.locator('img').evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(1)
  await row.click()
  const picture = page.getByRole('button', { name: `${photo.name} 크게 보기` })
  await expect.poll(() => picture.getByRole('img').evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(1)
})
