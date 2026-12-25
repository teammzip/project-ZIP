import { expect, test } from '@playwright/test'

test.use({ timezoneId: 'Asia/Seoul' })
test('일정 목록의 전체는 달력에서 보고 있는 달의 일정만 보여 주고 검색은 모든 날짜에서 찾는다', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1366, height: 950 })
  await page.clock.setFixedTime(new Date('2026-12-10T03:00:00Z'))
  const user = { id: '107', username: 'monthcheck', nickname: '달검증', email: 'month@example.test', birth: '2000-01-01', birthCalendar: 'solar', birthLeapMonth: false, provider: 'email', address: '', firstLogin: false }
  const token = `fixture.${Buffer.from(JSON.stringify({ sid: '107' })).toString('base64url')}.token`
  await page.addInitScript(({ user, token }) => {
    if (!sessionStorage.getItem('zip-auth')) sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
  }, { user, token })
  const row = (id: string, date: string, title: string) => ({ id, date, time: '', title, category: null, done: false, source: 'USER', anniv: false, yearly: false, calendarType: 'solar' })
  const events = [row('1', '2026-11-20', '지난달 병원'), row('2', '2026-12-05', '이번 달 월세'), row('3', '2026-12-28', '이번 달 대청소'), row('4', '2027-01-03', '다음 달 이사')]
  await page.route('**/*', async (route) => {
    const req = route.request(), url = new URL(req.url())
    if (url.origin !== baseURL) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (url.pathname === '/api/auth/me' || url.pathname === '/api/me/profile-info') return route.fulfill({ json: user })
    if (url.pathname === '/api/events') return route.fulfill({ json: events })
    if (url.pathname === '/api/event-categories') return route.fulfill({ json: [{ id: '9', name: '미분류', ico: '📌', color: null, system: true, items: [] }] })
    if (url.pathname === '/api/notifications') return route.fulfill({ json: { items: [], unreadCount: 0 } })
    if (url.pathname === '/api/me/home-info') return route.fulfill({ json: { settings: { rent: 0, rentDay: 1, homeAddress: '', moveIn: '', contractEnd: '' }, contract: null, loan: null, charges: [], managementBill: null } })
    if (['/api/event-presets', '/api/memos', '/api/memo-folders', '/api/notices/popups'].includes(url.pathname)) return route.fulfill({ json: [] })
    return route.fulfill({ status: 404, json: {} })
  })

  await page.goto('/my/calendar?mode=all')
  const list = page.getByRole('heading', { name: '12월 일정', exact: true }).locator('xpath=ancestor::*[.//ul][1]')
  await expect(page.getByRole('heading', { name: '12월 일정', exact: true })).toBeVisible()
  await expect(list).toContainText('이번 달 월세')
  await expect(list).toContainText('이번 달 대청소')
  await expect(list).not.toContainText('지난달 병원')
  await expect(list).not.toContainText('다음 달 이사')

  // 달력을 넘기면 목록도 그 달로 바뀌고, 다른 해는 연도까지 보여 줌
  await page.getByRole('button', { name: '다음', exact: true }).click()
  const next = page.getByRole('heading', { name: '2027년 1월 일정', exact: true })
  await expect(next).toBeVisible()
  const nextList = next.locator('xpath=ancestor::*[.//ul][1]')
  await expect(nextList).toContainText('다음 달 이사')
  await expect(nextList).not.toContainText('이번 달 월세')

  // 검색은 보고 있는 달과 상관없이 모든 날짜에서 찾음
  await page.getByRole('searchbox', { name: '일정 검색', exact: true }).fill('병원')
  const found = page.getByRole('heading', { name: '전체 일정 · 검색: 병원', exact: true })
  await expect(found).toBeVisible()
  await expect(found.locator('xpath=ancestor::*[.//ul][1]')).toContainText('지난달 병원')
})
