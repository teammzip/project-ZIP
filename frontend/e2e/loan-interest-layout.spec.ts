import { expect, test } from '@playwright/test'

const user = { id: '103', username: 'loan01', nickname: '대출 검증', address: '', provider: 'email', role: 'USER', firstLogin: false }
const token = `fixture.${Buffer.from(JSON.stringify({ sid: user.id })).toString('base64url')}.token`

for (const { width, principal, annualRate, values } of [
  { width: 320, principal: 9999990000, annualRate: 100, values: ['9,999,990,000원', '100%', '833,332,500원'] },
  { width: 487, principal: 33000000, annualRate: 3.01, values: ['33,000,000원', '3.01%', '82,775원'] },
  { width: 1280, principal: 9999990000, annualRate: 100, values: ['9,999,990,000원', '100%', '833,332,500원'] },
]) {
  test(`전세 대출 요약 금액을 각 칸 안에 표시한다 (${width}px)`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(({ user, token }) => {
      sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
    }, { user, token })
    await page.clock.setFixedTime(new Date('2026-12-13T03:00:00Z'))
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== baseURL) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
      if (url.pathname === '/api/me/home-info') return route.fulfill({ json: {
        settings: { rent: 0, rentDay: 1, moveIn: '', contractEnd: '', homeAddress: '' },
        contract: null, loanDraft: null, charges: [], managementBill: null,
        loan: { id: '1', userId: user.id, active: true, principal, annualRate, paymentDay: 25, startDate: '2026-12-01' },
      } })
      if (url.pathname === '/api/bills/monthly/auto-register') return route.fulfill({ status: 204 })
      if (url.pathname === '/api/bills/monthly') return route.fulfill({ json: {
        month: '2026-12', currentMonth: '2026-12', timeZone: 'Asia/Seoul', contractKind: 'jeonse',
        periodFrom: '2026-11-30T15:00:00Z', periodThrough: '2026-12-31T15:00:00Z', queriedAt: '2026-12-13T03:00:00Z',
        contractPeriod: { outside: false, currentOutside: false }, housingItems: [], items: [],
      } })
      return route.fulfill({ status: 404, json: {} })
    })

    await page.goto('/my/budget/expense?month=2026-12')
    const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: '전세 대출 이자', exact: true }) })
    const amounts = card.locator('small + b')
    await expect(amounts).toHaveText(values)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))

    const cells = await amounts.evaluateAll((elements) => elements.map((amount) => {
      const cell = amount.parentElement!.getBoundingClientRect()
      const range = document.createRange()
      range.selectNodeContents(amount)
      return {
        row: cell.top,
        fits: Array.from(range.getClientRects()).every((line) => line.left >= cell.left && line.right <= cell.right && line.right <= window.innerWidth),
      }
    }))
    expect(cells.every(({ fits }) => fits)).toBe(true)
    expect(new Set(cells.map(({ row }) => row)).size).toBe(width === 1280 ? 1 : 3)
  })
}
