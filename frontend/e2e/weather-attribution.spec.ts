import { expect, test } from '@playwright/test'

const user = { id: '101', username: 'weather01', nickname: '날씨 검증', address: '서울 마포구', provider: 'email', role: 'USER', firstLogin: false }
const token = `fixture.${Buffer.from(JSON.stringify({ sid: user.id })).toString('base64url')}.token`

function forecast() {
  const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
  const tomorrow = new Date(Date.now() + 33 * 3600_000).toISOString().slice(0, 10)
  const time = [today, tomorrow].flatMap((day) => Array.from({ length: 24 }, (_, h) => `${day}T${String(h).padStart(2, '0')}:00`))
  return {
    current: { time: `${today}T09:00`, temperature_2m: -12.4, weather_code: 1, is_day: 1 },
    daily: { time: [today, tomorrow], temperature_2m_min: [-15, -3], temperature_2m_max: [-10, 6], precipitation_probability_max: [100, 0] },
    hourly: { time, temperature_2m: time.map(() => 3), precipitation_probability: time.map(() => 10), weather_code: time.map(() => 1), is_day: time.map(() => 1) },
  }
}

// Open-Meteo 데이터는 CC BY 4.0: 날씨를 보여 주는 곳마다 출처 링크가 있어야 함
for (const width of [360, 390, 1280]) {
  test(`홈 날씨 카드와 상세 창에 출처 링크가 보인다 (${width}px)`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(({ user, token }) => sessionStorage.setItem('zip-auth', JSON.stringify({ user, token })), { user, token })
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.hostname === 'api.open-meteo.com') return route.fulfill({ json: forecast() })
      if (url.origin !== baseURL) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
      if (url.pathname === '/api/geocode') return route.fulfill({ json: [{ lat: '37.56', lon: '126.9', display_name: '마포구, 서울특별시, 대한민국' }] })
      if (url.pathname === '/api/notifications') return route.fulfill({ json: { items: [], unreadCount: 0 } })
      if (['/api/memos', '/api/events', '/api/event-categories', '/api/event-presets', '/api/memo-folders', '/api/notices/popups'].includes(url.pathname)) return route.fulfill({ json: [] })
      return route.fulfill({ status: 404, json: {} })
    })
    await page.goto('/')

    const card = page.getByRole('button', { name: '오늘 날씨 자세히 보기' })
    await expect(card).toContainText('-12°')
    const wrap = card.locator('..')
    const links = wrap.getByRole('link')
    await expect(links).toHaveCount(2)
    await expect(links.first()).toHaveAttribute('href', 'https://open-meteo.com/')
    // 출처가 카드 밖으로 나가거나 날씨 글자와 겹치지 않음
    const box = await wrap.evaluate((node) => {
      const button = node.querySelector('button')!, source = node.querySelector('p')!
      const c = button.getBoundingClientRect(), s = source.getBoundingClientRect()
      return { right: c.right - s.right, bottom: c.bottom - s.bottom, gap: s.top - button.lastElementChild!.getBoundingClientRect().bottom }
    })
    expect(box.right).toBeGreaterThanOrEqual(0)
    expect(box.bottom).toBeGreaterThanOrEqual(0)
    expect(box.gap).toBeGreaterThanOrEqual(0)
    if (process.env.SHOT) await wrap.locator('..').screenshot({ path: `${process.env.SHOT}/card-${width}.png` })

    await card.click()
    const dialog = page.getByRole('dialog', { name: '오늘 날씨' })
    await expect(dialog.getByRole('link', { name: 'Open-Meteo' })).toBeVisible()
    await expect(dialog.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute('href', /creativecommons\.org\/licenses\/by\/4\.0/)
    if (process.env.SHOT) await dialog.screenshot({ path: `${process.env.SHOT}/dialog-${width}.png` })
  })
}
