import { expect, test } from '@playwright/test'

test.use({ timezoneId: 'Asia/Seoul' })
for (const width of [390, 1366]) {
  test(`음력 생년월일 저장·불러오기와 생일 기념일의 원본 유지 (${width}px)`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 950 })
    await page.clock.setFixedTime(new Date('2026-12-10T03:00:00Z'))
    const user = { id: '105', username: 'birthcheck', nickname: '생일검증', email: 'birthday@example.test', birth: '2000-01-01', birthCalendar: 'solar', birthLeapMonth: false, provider: 'email', address: '', firstLogin: false }
    const token = `fixture.${Buffer.from(JSON.stringify({ sid: '105' })).toString('base64url')}.token`
    await page.addInitScript(({ user, token }) => {
      if (!sessionStorage.getItem('zip-auth')) sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
    }, { user, token })
    const rows: Array<Record<string, unknown>> = []
    const updates: Array<Record<string, unknown>> = []
    await page.route('**/*', async (route) => {
      const req = route.request(), url = new URL(req.url())
      if (url.origin !== baseURL) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
      if (url.pathname === '/api/me/profile-info') {
        if (req.method() === 'PATCH') Object.assign(user, req.postDataJSON())
        return route.fulfill({ json: user })
      }
      if (url.pathname === '/api/events') {
        if (req.method() === 'POST') {
          const row = { ...req.postDataJSON(), id: String(77 + rows.length) }; rows.push(row)
          return route.fulfill({ status: 201, json: row })
        }
        return route.fulfill({ json: rows })
      }
      if (url.pathname.startsWith('/api/events/') && req.method() === 'PATCH') {
        const row = rows.find((event) => url.pathname === `/api/events/${event.id}`)
        if (row) {
          const patch = req.postDataJSON()
          updates.push(patch)
          Object.assign(row, patch)
          return route.fulfill({ json: row })
        }
      }
      if (url.pathname === '/api/notifications') return route.fulfill({ json: { items: [], unreadCount: 0 } })
      if (url.pathname === '/api/me/home-info') return route.fulfill({ json: { settings: { rent: 0, rentDay: 1, homeAddress: '', moveIn: '', contractEnd: '' }, contract: null, loan: null, charges: [], managementBill: null } })
      if (url.pathname === '/api/event-categories') return route.fulfill({ json: [{ id: '1', name: '미분류', ico: '📌', system: true, items: [] }] })
      if (['/api/event-presets', '/api/memos', '/api/memo-folders', '/api/notices/popups'].includes(url.pathname)) return route.fulfill({ json: [] })
      return route.fulfill({ status: 404, json: {} })
    })

    await page.goto('/my/settings')
    await page.getByRole('button', { name: /내 정보.*이름 · 생년월일/ }).click()
    const personal = page.getByRole('region', { name: '내 개인 정보' })
    await personal.getByRole('button', { name: '내 개인 정보 수정' }).click()
    await personal.getByRole('combobox', { name: '생년월일 양력·음력' }).selectOption('lunar')
    await personal.getByLabel('생년월일', { exact: true }).fill('2000-02-30')
    await personal.getByRole('button', { name: '저장', exact: true }).click()
    await expect(personal).toContainText('개인 정보를 저장했어요.')
    await expect(personal).toContainText('음력')
    await expect(personal).toContainText('2000-02-30')
    await expect(personal).toContainText('만 26세')

    await page.goto('/my/calendar?date=2026-04-16')
    await page.getByRole('button', { name: '+ 새 일정', exact: true }).click()
    await page.getByRole('tab', { name: '직접 입력', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '새 일정' })
    await expect(dialog.getByRole('tab', { name: '기념일', exact: true })).toHaveCount(0)
    await expect(dialog.getByRole('combobox', { name: /양력·음력/ })).toHaveCount(0)
    await dialog.getByRole('combobox', { name: '일정 종류', exact: true }).selectOption('birthday')
    await page.getByRole('button', { name: '내 생년월일 사용' }).click()
    await expect(dialog.getByRole('combobox', { name: '생년월일 양력·음력' })).toHaveValue('lunar')
    await expect(dialog.getByLabel('생년월일', { exact: true })).toHaveValue('2000-02-30')
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await dialog.screenshot({ path: `test-results/birth-calendar-${width}.png` })
    await dialog.getByRole('combobox', { name: '음력 날짜 대체 방식' }).selectOption('lastDay')
    const created = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/events' && response.request().method() === 'POST')
    await dialog.getByRole('button', { name: '생일 추가' }).click()
    await (await created).finished()
    await expect.poll(() => rows.length).toBe(1)
    expect(rows[0]).toMatchObject({ birthday: true, date: '2000-04-04', calendarType: 'lunar', originalDate: '2000-02-30', leapMonth: false, calendarFallback: 'lastDay' })

    await page.goto('/my/calendar?date=2026-04-16')
    await expect(page.getByRole('button', { name: '4월 16일, 일정 1개' })).toBeVisible()
    const edit = page.getByRole('button', { name: '🎉 생일검증 생일 일정 수정' })
    await edit.focus()
    await edit.press('Enter')
    await expect(page.getByLabel('생년월일', { exact: true })).toHaveValue('2000-02-30')
    await page.getByRole('combobox', { name: '음력 날짜 대체 방식' }).selectOption('solar')
    const saved = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/events/77' && response.request().method() === 'PATCH')
    await page.getByRole('button', { name: '저장', exact: true }).click()
    await (await saved).finished()
    await expect.poll(() => updates.length).toBe(1)
    expect(updates[0]).toMatchObject({ date: '2000-04-04', originalDate: '2000-02-30', calendarFallback: 'solar' })
    expect(updates[0].date).not.toBe('2026-04-16')
    await expect(page.getByRole('button', { name: '4월 4일, 일정 1개' })).toBeVisible()
    await page.goto('/my/calendar?date=2026-04-04')
    await expect(page.getByRole('button', { name: '4월 4일, 일정 1개' })).toBeVisible({ timeout: 15_000 })

    // Existing anniversary links open the combined form without a separate tab.
    await page.goto('/my/calendar?tab=anniv&date=2026-12-11#calendar-record')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('combobox', { name: '일정 종류', exact: true })).toHaveValue('anniversary')
    await expect(dialog.getByRole('combobox', { name: /양력·음력/ })).toHaveCount(0)
    await expect(dialog.getByLabel('날짜', { exact: true })).toHaveAttribute('type', 'date')
    await dialog.getByRole('combobox', { name: '일정 종류', exact: true }).selectOption('birthday')
    await dialog.getByRole('button', { name: '내 생년월일 사용' }).click()
    await dialog.getByRole('combobox', { name: '일정 종류', exact: true }).selectOption('anniversary')
    await expect(dialog.getByLabel('날짜', { exact: true })).toHaveValue('2000-04-04')
    await dialog.getByLabel('기념일 이름').fill('입주 기념일')
    await dialog.getByLabel('날짜', { exact: true }).fill('2026-12-11')
    await dialog.getByRole('button', { name: '기념일 추가' }).click()
    await expect.poll(() => rows.length).toBe(2)
    expect(rows[1]).toMatchObject({ birthday: false, anniv: true, calendarType: 'solar', leapMonth: false, date: '2026-12-11' })
    expect(rows[1].originalDate).toBeUndefined()
    await page.getByRole('button', { name: '+ 새 일정', exact: true }).click()
    await dialog.getByRole('combobox', { name: '일정 종류', exact: true }).selectOption('event')
    await expect(dialog.getByRole('combobox', { name: /양력·음력/ })).toHaveCount(0)
    await dialog.getByLabel('일정 제목').fill('집 정리')
    await dialog.getByRole('button', { name: '일정 추가', exact: true }).click()
    await expect.poll(() => rows.length).toBe(3)
    expect(rows[2]).toMatchObject({ birthday: false, anniv: false, yearly: false, calendarType: 'solar', date: '2026-12-11' })

    rows.push({ id: '95', title: '🎉 기존 음력 입주 기념일', date: '2000-04-04', time: '', anniv: true, yearly: true,
      calendarType: 'lunar', originalDate: '2000-02-30', leapMonth: false, calendarFallback: 'lastDay' })
    await page.goto('/my/calendar?date=2026-04-16')
    await expect(page.getByRole('button', { name: '4월 16일, 일정 1개' })).toBeVisible()
    const editLegacy = page.getByRole('button', { name: '🎉 기존 음력 입주 기념일 일정 수정' })
    await editLegacy.focus()
    await editLegacy.press('Enter')
    await expect(page.getByRole('combobox', { name: '기념일 종류' })).toHaveValue('anniversary')
    await expect(page.getByRole('option', { name: '기존 음력 기념일' })).toBeAttached()
    await expect(page.getByLabel('기존 음력 날짜')).toHaveValue('음력 2000-02-30')
    await expect(page.getByLabel('기존 음력 날짜')).toHaveAttribute('readonly', '')
    await page.getByRole('textbox', { name: '일정 제목' }).fill('🎉 수정한 입주 기념일')
    await page.getByRole('button', { name: '저장', exact: true }).click()
    await expect.poll(() => updates.length).toBe(2)
    expect(updates[1]).toMatchObject({ title: '🎉 수정한 입주 기념일', birthday: false, anniv: true, yearly: true,
      date: '2000-04-04', calendarType: 'lunar', originalDate: '2000-02-30', leapMonth: false, calendarFallback: 'lastDay' })
    await page.goto('/my/calendar?date=2026-04-16')
    await expect(page.getByRole('button', { name: '4월 16일, 일정 1개' })).toBeVisible()
    await expect(page.getByRole('button', { name: '🎉 수정한 입주 기념일 일정 수정' })).toBeAttached()
  })

  test(`내 생일 표시 선택·미리보기와 기존 기념일 보존 (${width}px)`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 950 })
    await page.clock.setFixedTime(new Date('2026-03-31T03:00:00Z'))
    const user = { id: '105', username: 'birthcheck', nickname: '생일검증', email: 'birthday@example.test', birth: '2000-04-04', birthCalendar: 'solar', birthLeapMonth: false, birthdayDisplay: 'off', birthdayEventId: '', birthdayEventTitle: '🎉 기존 생일', provider: 'email', address: '', firstLogin: false }
    const token = `fixture.${Buffer.from(JSON.stringify({ sid: '105' })).toString('base64url')}.token`
    await page.addInitScript(({ user, token }) => {
      if (!sessionStorage.getItem('zip-auth')) sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
    }, { user, token })
    const rows: Array<Record<string, unknown>> = [
      { id: '76', title: '🎉 기존 생일', date: '2000-04-04', time: '', anniv: true, yearly: true, birthday: true, calendarType: 'lunar', originalDate: '2000-02-30', leapMonth: false, calendarFallback: 'lastDay' },
    ]
    await page.route('**/*', async (route) => {
      const req = route.request(), url = new URL(req.url())
      if (url.origin !== baseURL) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
      if (url.pathname === '/api/me/profile-info') {
        if (req.method() === 'PATCH') Object.assign(user, req.postDataJSON())
        return route.fulfill({ json: user })
      }
      if (url.pathname === '/api/events') {
        if (user.birthdayDisplay !== 'off') {
          const profileBirthday = { id: '0', title: '🎉 내 생일', date: '2000-04-04', time: '', anniv: true, yearly: true, birthday: true,
            source: 'PROFILE_BIRTHDAY', ...(user.birthdayDisplay === 'lunar' ? { calendarType: 'lunar', originalDate: '2000-02-30', leapMonth: false, calendarFallback: 'lastDay' } : {}) }
          return route.fulfill({ json: [...rows.filter((row) => row.id !== user.birthdayEventId), profileBirthday] })
        }
        return route.fulfill({ json: rows })
      }
      if (url.pathname === '/api/notifications') return route.fulfill({ json: { items: [], unreadCount: 0 } })
      if (url.pathname === '/api/me/home-info') return route.fulfill({ json: { settings: { rent: 0, rentDay: 1, homeAddress: '', moveIn: '', contractEnd: '' }, contract: null, loan: null, charges: [], managementBill: null } })
      if (url.pathname === '/api/event-categories') return route.fulfill({ json: [{ id: '1', name: '미분류', ico: '📌', system: true, items: [] }] })
      if (['/api/event-presets', '/api/memos', '/api/memo-folders', '/api/notices/popups'].includes(url.pathname)) return route.fulfill({ json: [] })
      return route.fulfill({ status: 404, json: {} })
    })

    await page.goto('/my/settings')
    await page.getByRole('button', { name: /내 정보.*이름 · 생년월일/ }).click()
    const personal = page.getByRole('region', { name: '내 개인 정보' })
    await personal.getByRole('button', { name: '내 개인 정보 수정' }).click()
    await expect(personal.getByRole('combobox', { name: '생년월일 양력·음력' })).toHaveValue('solar')
    await personal.getByRole('combobox', { name: '내 생일 표시', exact: true }).selectOption('solar')
    await expect(personal).toContainText('다음 생일 · 2026-04-04')
    await personal.getByRole('combobox', { name: '내 생일 표시', exact: true }).selectOption('lunar')
    await expect(personal).toContainText('다음 생일 · 2026-04-16 (음력 2월 30일 기준)')
    await personal.getByRole('combobox', { name: '기존 내 생일 기념일 연결 (선택)' }).selectOption('76')
    await personal.getByRole('button', { name: '저장', exact: true }).click()
    await expect(personal).toContainText('개인 정보를 저장했어요.')
    await expect(personal).toContainText('음력으로 표시')
    await expect(personal).toContainText('2000-04-04')
    await expect(personal).toContainText('만 25세')
    expect(user.birthdayEventId).toBe('76')

    await page.goto('/my/calendar?date=2026-04-16')
    await expect(page.getByRole('button', { name: '4월 16일, 일정 1개' })).toBeVisible()
    await page.getByRole('link', { name: '내 정보에서 변경' }).click()
    await personal.getByRole('button', { name: '내 개인 정보 수정' }).click()
    await personal.getByRole('combobox', { name: '내 생일 표시', exact: true }).selectOption('off')
    await personal.getByRole('button', { name: '저장', exact: true }).click()
    await expect(personal).toContainText('표시 안 함')

    await page.goto('/my/calendar?date=2026-04-16')
    await expect(page.getByRole('button', { name: '4월 16일, 일정 1개' })).toBeVisible()
    await expect(page.getByRole('button', { name: '🎉 기존 생일 일정 수정' })).toBeVisible()
  })
}
