import { expect, test } from '@playwright/test'

const user = { id: '101', username: 'week01', nickname: '주간 일정 검증', address: '', provider: 'email', role: 'USER', firstLogin: false }
const token = `fixture.${Buffer.from(JSON.stringify({ sid: user.id })).toString('base64url')}.token`
const events = [
  { date: '2026-12-27', title: '지난주 일요일 일정' },
  { date: '2026-12-28', title: '이번 주 월요일 일정' },
  { date: '2027-01-03', title: '이번 주 일요일 일정' },
  { date: '2027-01-04', title: '다음 주 월요일 일정' },
].map((event, index) => ({ id: String(index + 1), time: '10:00', category: null, done: false, anniv: false, yearly: false, ...event }))

test.use({ timezoneId: 'Asia/Seoul' })

for (const width of [390, 1366]) {
  test(`홈의 이번 주 일정 카드가 월요일부터 일요일까지 보여 준다 (${width}px)`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.clock.setFixedTime(new Date('2027-01-03T03:00:00Z'))
    await page.addInitScript(({ user, token }) => {
      sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
    }, { user, token })
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== baseURL) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
      if (url.pathname === '/api/events') return route.fulfill({ json: events })
      if (url.pathname === '/api/notifications') return route.fulfill({ json: { items: [], unreadCount: 0 } })
      if (['/api/event-categories', '/api/event-presets', '/api/memos', '/api/memo-folders', '/api/notices/popups'].includes(url.pathname)) {
        return route.fulfill({ json: [] })
      }
      if (url.pathname === '/api/me/home-memos') return route.fulfill({ json: { ids: null } })
      return route.fulfill({ status: 404, json: {} })
    })

    await page.goto('/')
    const card = page.getByRole('button', { name: '이번 주 일정 자세히 보기' })
    await expect(card).toContainText('2개 남음')
    await card.click()
    await expect(page).toHaveURL('/my/calendar?mode=week')

    const week = page.getByRole('button', { name: '주간', exact: true })
    await expect(week).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('2026.12.28 ~ 2027.01.03', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: '12월 28일, 일정 1개' })).toBeVisible()
    await expect(page.getByRole('button', { name: '1월 3일, 일정 1개' })).toBeVisible()
    await expect(page.getByRole('button', { name: /^12월 27일|^1월 4일/ })).toHaveCount(0)
    await expect(page.getByRole('checkbox', { name: '이번 주 월요일 일정 완료' })).toBeVisible()
    await expect(page.getByRole('checkbox', { name: '이번 주 일요일 일정 완료' })).toBeVisible()
    await expect(page.getByRole('checkbox', { name: /지난주 일요일 일정 완료|다음 주 월요일 일정 완료/ })).toHaveCount(0)

    await page.getByRole('button', { name: '다음', exact: true }).click()
    await expect(page.getByText('2027.01.04 ~ 01.10', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: '1월 4일, 일정 1개' })).toBeVisible()
    await page.getByRole('button', { name: '이전', exact: true }).click()
    await expect(page.getByText('2026.12.28 ~ 2027.01.03', { exact: true })).toBeVisible()

    await page.goto('/my/calendar?date=2027-01-04')
    await expect(page.getByRole('button', { name: '월간', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('button', { name: '1월 4일, 일정 1개' })).toHaveAttribute('aria-pressed', 'true')
  })
}
