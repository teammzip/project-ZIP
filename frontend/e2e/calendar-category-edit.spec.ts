import { expect, test } from '@playwright/test'

test.use({ timezoneId: 'Asia/Seoul' })
for (const width of [390, 1366]) {
  test(`카테고리 편집 창이 위에서 고른 카테고리를 편집 (${width}px)`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 950 })
    const user = { id: '106', username: 'categorycheck', nickname: '분류검증', email: 'category@example.test', birth: '2000-01-01', birthCalendar: 'solar', birthLeapMonth: false, provider: 'email', address: '', firstLogin: false }
    const token = `fixture.${Buffer.from(JSON.stringify({ sid: '106' })).toString('base64url')}.token`
    await page.addInitScript(({ user, token }) => {
      if (!sessionStorage.getItem('zip-auth')) sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
    }, { user, token })
    const categories: Array<Record<string, unknown>> = [
      { id: '1', name: '집 관리', ico: '🏠', system: false, items: [] },
      { id: '2', name: '청소·빨래', ico: '🧺', system: false, items: [] },
      { id: '9', name: '미분류', ico: '📌', system: true, items: [] },
    ]
    const deleted: string[] = []
    const patched: Array<Record<string, unknown>> = []
    await page.route('**/*', async (route) => {
      const req = route.request(), url = new URL(req.url())
      if (url.origin !== baseURL) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/auth/me' || url.pathname === '/api/me/profile-info') return route.fulfill({ json: user })
      if (url.pathname === '/api/event-categories') {
        if (req.method() !== 'POST') return route.fulfill({ json: categories })
        const row = { id: '10', ico: '🏷️', system: false, items: [], ...req.postDataJSON() }
        categories.splice(-1, 0, row)
        return route.fulfill({ status: 201, json: row })
      }
      const id = url.pathname.match(/^\/api\/event-categories\/(\d+)$/)?.[1]
      if (id && req.method() === 'PATCH') {
        patched.push({ id, ...req.postDataJSON() })
        return route.fulfill({ json: Object.assign(categories.find((c) => c.id === id) ?? {}, req.postDataJSON()) })
      }
      if (id && req.method() === 'DELETE') {
        deleted.push(id)
        categories.splice(categories.findIndex((c) => c.id === id), 1)
        return route.fulfill({ status: 204 })
      }
      if (url.pathname === '/api/notifications') return route.fulfill({ json: { items: [], unreadCount: 0 } })
      if (url.pathname === '/api/me/home-info') return route.fulfill({ json: { settings: { rent: 0, rentDay: 1, homeAddress: '', moveIn: '', contractEnd: '' }, contract: null, loan: null, charges: [], managementBill: null } })
      if (['/api/events', '/api/event-presets', '/api/memos', '/api/memo-folders', '/api/notices/popups'].includes(url.pathname)) return route.fulfill({ json: [] })
      return route.fulfill({ status: 404, json: {} })
    })

    await page.goto('/my/calendar')
    const dialog = page.getByRole('dialog', { name: '새 일정' })
    const chip = (name: string) => dialog.getByRole('tab', { name, exact: true })
    const edit = dialog.getByRole('button', { name: '편집', exact: true })
    const target = dialog.getByRole('combobox', { name: '편집할 카테고리' })
    const open = () => page.getByRole('button', { name: '+ 새 일정', exact: true }).click()

    // 새로 만든 카테고리는 위 줄에서도 바로 골라짐
    await open()
    await edit.click()
    await dialog.getByRole('textbox', { name: '새 이름' }).fill('홈')
    await dialog.getByRole('button', { name: '+ 추가' }).click()
    await expect(target).toHaveValue('홈')
    await expect(chip('홈')).toHaveAttribute('aria-selected', 'true')
    await expect.poll(() => categories.some((c) => c.name === '홈')).toBe(true)

    // 다시 들어와 홈을 누르고 편집을 열면 홈이 편집 대상
    await page.reload()
    await open()
    await chip('홈').click()
    await edit.click()
    await expect(target).toHaveValue('홈')

    // 편집을 연 채로 위 줄이나 선택 상자를 바꾸면 서로 따라감
    await chip('청소·빨래').click()
    await expect(target).toHaveValue('청소·빨래')
    await target.selectOption('홈')
    await expect(chip('홈')).toHaveAttribute('aria-selected', 'true')

    // 이름을 바꿔도 같은 카테고리가 골라져 있음
    await dialog.getByRole('textbox', { name: '새 이름' }).fill('우리 집')
    await dialog.getByRole('button', { name: '이름 변경' }).click()
    await expect(target).toHaveValue('우리 집')
    await expect(chip('우리 집')).toHaveAttribute('aria-selected', 'true')
    await expect.poll(() => patched).toEqual([{ id: '10', name: '우리 집' }])

    // 삭제 확인 중에 다른 카테고리를 고르면 확인을 취소하고, 고른 것만 삭제
    await dialog.getByRole('button', { name: '삭제', exact: true }).click()
    await chip('집 관리').click()
    await expect(dialog.getByRole('button', { name: '정말 삭제' })).toHaveCount(0)
    await chip('우리 집').click()
    await dialog.getByRole('button', { name: '삭제', exact: true }).click()
    await dialog.getByRole('button', { name: '정말 삭제' }).click()
    await expect.poll(() => deleted).toEqual(['10'])
    await expect(chip('집 관리')).toBeVisible()
    await expect(target).toHaveValue('미분류')
  })
}
