import { expect, test } from '@playwright/test'

test('내 정보는 개수만 조회하고 리뷰 수정은 내 사진을 보존한다', async ({ page, baseURL }) => {
  const user = { id: '1', username: 'member01', nickname: '테스트회원', address: '', provider: 'email', role: 'USER', firstLogin: false, warnCount: 0, banCount: 0 }
  const token = 'fixture.' + Buffer.from(JSON.stringify({ sid: user.id })).toString('base64url') + '.token'
  await page.addInitScript(({ user, token }) => {
    sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
  }, { user, token })

  const review = { id: '9007199254740993', placeId: 'kakao:000777', placeName: '테스트 카페', rating: 4, body: '기존 리뷰', createdAt: '2026-12-10T00:00:00Z' }
  const photos = [{ id: '9007199254740994', url: '/review-one.jpg' }, { id: '9007199254740995', url: '/review-two.jpg' }]
  const requests: string[] = []
  const saves: unknown[] = []
  let available = false
  let deleted = false
  await page.route((url) => url.origin !== baseURL, (route) => route.abort())
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const pathname = decodeURIComponent(new URL(route.request().url()).pathname)
    const method = route.request().method()
    if (pathname === '/api/auth/me') return route.fulfill({ json: user })
    if (pathname.includes('/reviews')) requests.push(`${method} ${pathname}`)
    if (pathname === '/api/places/reviews/mine/count') return route.fulfill({ json: { count: deleted ? 0 : 1 } })
    if (pathname === '/api/places/reviews/mine') return route.fulfill({ json: deleted ? [] : [review] })
    if (pathname === '/api/places/kakao:000777/reviews') {
      return route.fulfill({ json: [{ ...review, photos, author: { id: user.id, nickname: user.nickname }, reportedByMe: false }] })
    }
    if (pathname === '/api/places/kakao:000777/reviews/mine') {
      if (method === 'GET') {
        if (!available) return route.fulfill({ status: 503, json: { message: '리뷰 조회에 실패했어요.' } })
        const { id, rating, body } = review
        return route.fulfill({ json: { id, rating, body, photos } })
      }
      if (method === 'PUT') {
        const body = route.request().postDataJSON()
        saves.push(body)
        if (saves.length === 1) return route.fulfill({ status: 503, json: { message: '리뷰 저장에 실패했어요.' } })
        review.body = body.body
        review.rating = body.rating
        return route.fulfill({ status: 204 })
      }
      if (method === 'DELETE') {
        deleted = true
        return route.fulfill({ status: 204 })
      }
    }
    return route.fulfill({ status: 404, json: {} })
  })

  await page.goto('/my/settings')
  const reviewLink = page.getByRole('link', { name: /내가 쓴 리뷰/ })
  await expect(reviewLink).toContainText('1개')
  expect(requests).toEqual(['GET /api/places/reviews/mine/count'])
  await reviewLink.click()
  await expect(page.getByText('기존 리뷰', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '수정', exact: true }).click()
  const editor = page.getByRole('dialog', { name: '테스트 카페 리뷰 수정' })
  await expect(editor.getByRole('alert')).toHaveText(/리뷰 조회에 실패했어요/)
  await expect(editor.getByRole('button', { name: '수정 완료' })).toHaveCount(0)
  expect(requests).not.toContain('GET /api/places/kakao:000777/reviews')

  available = true
  await editor.getByRole('button', { name: '다시 불러오기' }).click()
  await expect(editor.getByLabel('리뷰 내용')).toHaveValue('기존 리뷰')
  await expect(editor.getByRole('button', { name: /사진 \d 빼기/ })).toHaveCount(2)
  const reads = requests.filter((request) => request === 'GET /api/places/reviews/mine').length
  await editor.getByRole('button', { name: '취소' }).click()
  await expect(editor).toBeHidden()
  expect(requests.filter((request) => request === 'GET /api/places/reviews/mine')).toHaveLength(reads)

  await page.getByRole('button', { name: '수정', exact: true }).click()
  await editor.getByLabel('리뷰 내용').fill('수정한 리뷰')
  await editor.getByRole('radio', { name: '5점' }).click()
  await editor.getByRole('button', { name: '수정 완료' }).click()
  await expect(editor.getByRole('alert')).toHaveText('리뷰 저장에 실패했어요.')
  await expect(editor.getByLabel('리뷰 내용')).toHaveValue('수정한 리뷰')
  await editor.getByRole('button', { name: '수정 완료' }).click()
  await expect(editor).toBeHidden()
  await expect(page.getByText('수정한 리뷰', { exact: true })).toBeVisible()
  expect(saves).toEqual(Array(2).fill({ rating: 5, body: '수정한 리뷰', photoIds: photos.map((photo) => photo.id) }))

  await page.getByRole('button', { name: '이 장소 리뷰 보기' }).click()
  const placeDialog = page.getByRole('dialog', { name: '테스트 카페 장소 리뷰' })
  await expect(placeDialog.getByText('수정한 리뷰', { exact: true })).toBeVisible()
  expect(requests).toContain('GET /api/places/kakao:000777/reviews')
  await placeDialog.getByRole('button', { name: '닫기' }).click()
  await page.getByRole('button', { name: '삭제', exact: true }).click()
  await page.getByRole('dialog', { name: '리뷰 삭제' }).getByRole('button', { name: '삭제', exact: true }).click()
  await expect(page.getByText('아직 작성한 장소 리뷰가 없어요.')).toBeVisible()
  await page.goBack()
  await expect(reviewLink).toContainText('0개')
})
