import { expect, test } from '@playwright/test'

for (const width of [1280, 390]) {
  test(`가계부 수입 정보 모달 조회·저장·닫기와 입력 유지 (${width}px)`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 900 })
    const user = { id: '102', username: 'income01', nickname: '수입 검증', address: '서울 마포구', provider: 'email', role: 'USER', firstLogin: false }
    const token = `fixture.${Buffer.from(JSON.stringify({ sid: '102' })).toString('base64url')}.token`
    await page.addInitScript(({ user, token }) => {
      sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
    }, { user, token })
    await page.clock.setFixedTime(new Date('2026-12-08T03:00:00Z'))
    let salary = { amount: 24000000, monthlyAmount: 2000000, startMonth: '2026-12', paymentDay: 1, incomePeriod: 'annual' }
    let writes = 0
    await page.route('**/*', async (route) => {
      const request = route.request(), url = new URL(request.url())
      if (url.origin !== baseURL) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
      if (url.pathname === '/api/me/home-info') return route.fulfill({ json: {
        settings: { rent: 0, rentDay: 1, moveIn: '', contractEnd: '', homeAddress: '서울 마포구' },
        contract: null, loan: null, loanDraft: null, charges: [], managementBill: null,
      } })
      if (url.pathname === '/api/me/salary') {
        if (request.method() === 'PUT') {
          const input = request.postDataJSON()
          expect(url.searchParams.get('timeZone')).toBeTruthy()
          salary = { ...salary, ...input, monthlyAmount: input.incomePeriod === 'annual' ? Math.floor(input.amount / 12) : input.amount }
          writes++
        }
        return route.fulfill({ json: salary })
      }
      if (url.pathname === '/api/me/ledger-categories') return route.fulfill({ json: { custom: [], order: [], hidden: [], salaryLabel: null } })
      if (url.pathname === '/api/ledger/income') return route.fulfill({ json: [{ id: '88', date: '2026-11-01', cat: '월급', amount: 2000000, memo: '', salaryManaged: true, salaryCategory: true, registrationSource: 'salary-settings' }] })
      if (url.pathname === '/api/ledger/income-summary') return route.fulfill({ json: {} })
      return route.fulfill({ status: 404, json: {} })
    })
    const path = '/my/budget/income?month=2026-11'
    await page.goto(path)
    const opener = page.getByRole('button', { name: '수입 정보', exact: true })
    await expect(opener).toHaveCount(1)
    await expect(page.getByRole('button', { name: '월급 기록 방식', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: '수입 정보 설정', exact: true })).toHaveCount(0)
    await opener.focus()
    await opener.press('Enter')
    const info = page.getByRole('dialog', { name: '수입 정보', exact: true })
    await expect(info).toBeVisible()
    await expect(info.getByText('연 수입', { exact: true })).toBeVisible()
    await expect(page).toHaveURL(path)
    await page.keyboard.press('Escape')
    await expect(info).toBeHidden()
    await expect(opener).toBeFocused()
    await expect(page).toHaveURL(path)

    await opener.click()
    await info.getByRole('button', { name: '수정', exact: true }).click()
    await info.getByRole('combobox', { name: '수입 기준' }).selectOption('monthly')
    await info.getByLabel('월 수입 (원)', { exact: true }).fill('2100000')
    await info.getByRole('button', { name: '저장', exact: true }).click()
    await expect(info.getByText('월급 정보를 저장했어요.')).toBeVisible()
    expect(writes).toBe(1)
    await info.getByRole('button', { name: '닫기', exact: true }).click()
    await expect(page).toHaveURL(path)

    if (width < 900) await page.getByRole('button', { name: '수입 기록하기', exact: true }).click()
    const form = page.getByRole('form', { name: '수입·기타 지출 기록' })
    await form.getByRole('textbox', { name: '금액 (원)' }).fill('123456')
    if (width < 900) await page.keyboard.press('Escape')
    await opener.focus()
    await opener.press('Enter')
    await expect(info).toBeVisible()
    await expect(info.getByText('월 수입', { exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(info).toBeHidden()
    await expect(opener).toBeFocused()
    if (width < 900) await page.getByRole('button', { name: '수입 기록하기', exact: true }).click()
    await expect(form.getByRole('textbox', { name: '금액 (원)' })).toHaveValue('123,456')
    await expect(page).toHaveURL(path)
  })

  test(`실제 수령액 선택 직후 직접 입력·문서 등록과 취소·실패 처리 (${width}px)`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 900 })
    const user = { id: '102', username: 'income01', nickname: '수입 검증', address: '', provider: 'email', role: 'USER', firstLogin: false }
    const token = `fixture.${Buffer.from(JSON.stringify({ sid: '102' })).toString('base64url')}.token`
    await page.addInitScript(({ user, token }) => {
      sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
      let holdLocation = false
      window.addEventListener('hold-test-location', () => { holdLocation = true })
      navigator.geolocation.getCurrentPosition = (_success, failure) => {
        if (!holdLocation) failure?.({ code: 1 } as GeolocationPositionError)
      }
    }, { user, token })
    await page.clock.setFixedTime(new Date('2026-12-09T03:00:00Z'))
    let salary = { amount: 0, monthlyAmount: 0, startMonth: '', paymentDay: 1, incomePeriod: 'monthly', autoRegister: true }
    const rows: { id: string; date: string; cat: string; amount: number; memo: string; salaryCategory: boolean; documentImported: boolean; registrationSource: string }[] = []
    let documentReads = 0
    let rejectSalaryRefresh = false
    let failModeSave = true
    await page.route('**/*', async (route) => {
      const request = route.request(), url = new URL(request.url())
      if (url.origin !== baseURL) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
      if (url.pathname === '/api/me/home-info') return route.fulfill({ json: {
        settings: { rent: 0, rentDay: 1, moveIn: '', contractEnd: '', homeAddress: '' },
        contract: null, loan: null, loanDraft: null, charges: [], managementBill: null,
      } })
      if (url.pathname === '/api/me/salary') {
        if (request.method() === 'PUT') {
          expect(request.postDataJSON()).toEqual({ autoRegister: false })
          expect(url.searchParams.get('timeZone')).toBeTruthy()
          if (failModeSave) {
            failModeSave = false
            return route.fulfill({ status: 503, json: { message: '기록 방식 저장을 다시 시도해 주세요.' } })
          }
          salary = { ...salary, autoRegister: false }
          rejectSalaryRefresh = true
        } else if (rejectSalaryRefresh) {
          rejectSalaryRefresh = false
          return route.fulfill({ status: 503, json: {} })
        }
        return route.fulfill({ json: salary })
      }
      if (url.pathname.startsWith('/api/me/salary/months/')) return route.fulfill({ json: {
        month: url.pathname.split('/').at(-1), status: salary.autoRegister ? 'unconfigured' : 'manual', amount: 0, paymentDate: null,
      } })
      if (url.pathname === '/api/me/ledger-categories') return route.fulfill({ json: { custom: [], order: ['이자', '월급'], hidden: [], salaryLabel: null } })
      if (url.pathname === '/api/ledger/income-summary') return route.fulfill({ json: {} })
      if (url.pathname === '/api/ledger/income') {
        if (request.method() === 'POST') {
          const body = request.postDataJSON()
          expect(salary.autoRegister).toBe(false)
          expect(body).toEqual({ cat: '월급', amount: 2350000, date: '2026-11-13', memo: '', incomeType: 'fixed' })
          rows.push({ id: '88', date: body.date, cat: body.cat, amount: body.amount, memo: '', salaryCategory: true, documentImported: false, registrationSource: 'direct' })
          return route.fulfill({ status: 201, body: '' })
        }
        return route.fulfill({ json: rows.filter(({ date }) => date.startsWith(url.searchParams.get('month') ?? '') && url.searchParams.get('incomeType') === 'fixed') })
      }
      if (url.pathname === '/api/documents/incomes/preview') {
        documentReads++
        expect(url.searchParams.get('timeZone')).toBeTruthy()
        expect(request.headers()['content-type']).toContain('multipart/form-data')
        return route.fulfill({ json: { draftId: 'salary-document', kind: 'SALARY', amount: 2700000, receivedDate: '2026-10-21' } })
      }
      if (url.pathname === '/api/documents/incomes/salary-document/register') {
        const body = request.postDataJSON()
        expect(salary.autoRegister).toBe(false)
        expect(body).toEqual({ cat: '월급', amount: 2700000, receivedDate: '2026-10-21' })
        rows.push({ id: '89', date: body.receivedDate, cat: body.cat, amount: body.amount, memo: '', salaryCategory: true, documentImported: true, registrationSource: 'document' })
        return route.fulfill({ json: { id: '89', month: '2026-10' } })
      }
      if (url.pathname === '/api/documents/incomes/89') return route.fulfill({ json: rows[1] })
      return route.fulfill({ status: 404, json: {} })
    })

    const budget = '/my/budget/income'
    await page.goto(`${budget}?month=2026-11`)
    await expect(page.getByRole('button', { name: '수입 문서 가져오기' })).toHaveCount(0)
    await page.getByRole('button', { name: '수입 정보', exact: true }).click()
    const settings = page.getByRole('dialog', { name: '수입 정보', exact: true })
    await settings.getByRole('button', { name: '수정', exact: true }).click()
    await settings.getByRole('combobox', { name: '월급 기록 방식' }).selectOption('manual')
    await expect(settings.getByRole('button', { name: '수입 직접 입력' })).toBeEnabled()
    await expect(settings.getByRole('button', { name: '수입 문서 가져오기' })).toBeEnabled()
    await settings.getByRole('button', { name: '수입 문서 가져오기' }).click()
    const cancelled = page.getByRole('dialog', { name: '월급 문서 가져오기' })
    await cancelled.getByRole('button', { name: '취소', exact: true }).click()
    expect(salary.autoRegister).toBe(true)
    await settings.getByRole('button', { name: '취소', exact: true }).click()
    await expect(settings.getByText('매달 같은 금액 자동 등록', { exact: true })).toBeVisible()
    await settings.getByRole('button', { name: '수정', exact: true }).click()
    await settings.getByRole('combobox', { name: '월급 기록 방식' }).selectOption('manual')
    await settings.getByRole('button', { name: '수입 직접 입력' }).click()
    await expect(settings.getByRole('alert')).toContainText('기록 방식 저장을 다시 시도해 주세요.')
    expect(salary.autoRegister).toBe(true)
    await settings.getByRole('button', { name: '수입 직접 입력' }).click()
    await expect(settings).toBeHidden()
    const direct = page.getByRole('form', { name: '수입·기타 지출 기록' })
    const amount = direct.getByLabel('금액 (원)')
    await expect(amount).toBeFocused()
    await expect(direct.getByRole('radio', { name: '월급', exact: true })).toHaveAttribute('aria-checked', 'true')
    await amount.fill('2350000')
    await direct.getByLabel('날짜').fill('2026-11-13')
    await page.evaluate(async () => {
      window.dispatchEvent(new Event('hold-test-location'))
      window.dispatchEvent(new Event('focus'))
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    })
    await expect(amount).toHaveValue('2,350,000')
    await direct.getByRole('button', { name: '기록하기', exact: true }).click()
    await expect(page.getByRole('list', { name: '선택 월 고정 수입' }).getByText('등록 경로: 직접 입력')).toBeVisible()

    // 다른 기기에서 자동 방식으로 바꾼 상태를 다시 조회한 후, 저장 없이 문서로 전환한다.
    salary = { ...salary, autoRegister: true }
    await page.goto(`${budget}?month=2026-11`)
    await expect(page.getByRole('button', { name: '수입 문서 가져오기', exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: '수입 정보', exact: true }).click()
    await settings.getByRole('button', { name: '수정', exact: true }).click()
    await settings.getByRole('combobox', { name: '월급 기록 방식' }).selectOption('manual')
    await settings.getByRole('button', { name: '수입 문서 가져오기', exact: true }).click()
    const document = page.getByRole('form', { name: '수입 문서 가져오기' })
    await document.getByLabel('수입 문서', { exact: false }).setInputFiles({ name: 'salary.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\n%%EOF') })
    await document.getByRole('button', { name: '수입 문서 읽기', exact: true }).click()
    await expect(document.getByText(/실제 수령 월에만 반영/)).toBeVisible()
    expect(salary.autoRegister).toBe(true)
    await document.getByRole('button', { name: '월급 문서 등록' }).click()
    await expect(page.getByLabel('조회 월')).toHaveValue('2026-10')
    await expect(page.getByRole('list', { name: '선택 월 고정 수입' }).getByText('등록 경로: 문서 등록')).toBeVisible()
    expect(documentReads).toBe(1)
    expect(rows).toHaveLength(2)

    await page.goto('/my/settings?section=income')
    await page.getByRole('button', { name: '수입 직접 입력' }).click()
    await expect(page).toHaveURL(budget)
    await expect(direct.getByLabel('금액 (원)')).toBeFocused()
    await expect(page.getByText('이 달에는 기록이 없어요. 첫 고정 수입을 기록해 보세요.')).toBeVisible()
  })
}
