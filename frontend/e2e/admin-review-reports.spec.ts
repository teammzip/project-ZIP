import { expect, test } from '@playwright/test'

const admin = { id: '9000', username: 'admin01', nickname: '운영자', address: '', provider: 'email', role: 'ADMIN', firstLogin: false }
const report = (n: number) => ({
  id: String(n), reviewKind: 'PLACE', reviewId: String(n), placeId: '10', placeName: '장소' + n,
  review: { author: '작성자', text: '리뷰' + n, rating: 1, deleted: false },
  reason: 'ABUSE', detail: '', reporter: { id: '2', nickname: '신고자' }, status: 'RECEIVED', createdAt: '2026-11-29T00:00:00Z',
})

test('장소 리뷰 신고는 상태별로 한 쪽씩 받고 더 보기로 이어 읽는다', async ({ page }) => {
  const token = 'fixture.' + Buffer.from(JSON.stringify({ sid: admin.id })).toString('base64url') + '.token'
  await page.addInitScript(({ admin, token }) => sessionStorage.setItem('zip-auth', JSON.stringify({ user: admin, token })), { admin, token })
  const queries: Record<string, string>[] = []
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/auth/me') return route.fulfill({ json: admin })
    if (url.pathname === '/api/admin/stats') return route.fulfill({ json: { members: 1, suspended: 0, totalBans: 0, totalWarns: 0, posts: 0, comments: 0 } })
    if (url.pathname === '/api/admin/reports/counts') return route.fulfill({ json: { pending: 3, done: 0 } })
    if (url.pathname === '/api/admin/members') return route.fulfill({ json: { items: [], hasNext: false } })
    if (url.pathname === '/api/admin/place-review-reports/counts') return route.fulfill({ json: { pending: 2, done: 700 } })
    if (url.pathname === '/api/admin/place-review-reports') {
      const params = Object.fromEntries(url.searchParams)
      queries.push(params)
      if (params.status !== 'RECEIVED') return route.fulfill({ json: { items: [], hasNext: false } })
      return route.fulfill({ json: { items: [report(Number(params.page) + 1)], hasNext: params.page === '0' } })
    }
    return route.fulfill({ status: 404, json: {} })
  })

  await page.goto('/admin')
  // 요약 카드는 글·댓글 3건과 장소 리뷰 2건을 더하고, 탭 배지는 각 탭의 건수만 보여 준다
  await expect(page.getByText('처리 대기 신고').locator('..')).toContainText('5')
  await expect(page.getByRole('button', { name: '신고 관리 3' })).toBeVisible()
  await page.getByRole('button', { name: '리뷰 신고 2' }).click()
  await expect(page.getByText('장소: 장소1', { exact: false })).toBeVisible()
  await expect(page.getByRole('tab', { name: '처리 대기 2' })).toBeVisible()
  await expect(page.getByRole('tab', { name: '전체 702' })).toBeVisible()
  await page.getByRole('button', { name: '더 보기' }).click()
  await expect(page.getByText('장소: 장소2', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: '더 보기' })).toHaveCount(0)
  expect(queries).toEqual([{ status: 'RECEIVED', page: '0', size: '20' }, { status: 'RECEIVED', page: '1', size: '20' }])
  await page.getByRole('tab', { name: '처리 완료 700' }).click()
  await expect.poll(() => queries.at(-1)).toEqual({ status: 'DONE', page: '0', size: '20' })
})
