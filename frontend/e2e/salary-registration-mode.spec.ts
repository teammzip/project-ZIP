import { expect, test } from '@playwright/test'

for (const width of [1280, 390]) for (const mode of ['automatic', 'manual'] as const) {
  test(`설문 월급 방식 저장·조회·전환과 당월 기록 (${mode}, ${width}px)`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.clock.setFixedTime(new Date('2026-12-09T03:00:00Z'))
    const user = { id: '102', username: 'salarymode', nickname: '수입 검증', address: '서울 마포구', provider: 'email', role: 'USER', firstLogin: true }
    const token = `fixture.${Buffer.from(JSON.stringify({ sid: '102' })).toString('base64url')}.token`
    await page.addInitScript(({ user, token }) => {
      if (!sessionStorage.getItem('zip-auth')) sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
    }, { user, token })
    let salary = { amount: 0, monthlyAmount: 0, startMonth: '', paymentDay: 1, incomePeriod: 'monthly', autoRegister: true }
    const rows: Array<{ id: string; amount: number; date: string; cat: string; memo: string; salaryManaged: boolean; salaryCategory: boolean; registrationSource: string }> = []
    let duplicateAttempts = 0, updates = 0
    await page.route('**/*', async (route) => {
      const req = route.request(), url = new URL(req.url())
      if (url.origin !== baseURL) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
      if (url.pathname === '/api/me/home-info') return route.fulfill({ json: {
        settings: { rent: 0, rentDay: 1, moveIn: '', contractEnd: '', homeAddress: '서울 마포구' },
        contract: null, loan: null, loanDraft: null, charges: [], managementBill: null,
      } })
      if (url.pathname === '/api/me/ledger-categories') return route.fulfill({ json: { custom: [], order: [], hidden: [], salaryLabel: null } })
      const setSalary = (input: Record<string, unknown>) => {
        if (input.autoRegister === false) salary = { ...salary, autoRegister: false }
        else salary = { ...salary, ...input, autoRegister: true, startMonth: '2026-12', monthlyAmount: Number(input.amount) / (input.incomePeriod === 'annual' ? 12 : 1) }
      }
      if (url.pathname === '/api/me/housing-onboarding') {
        const input = req.postDataJSON()
        expect(input.salary).toEqual(mode === 'manual' ? { autoRegister: false } : { autoRegister: true, amount: 24000000, incomePeriod: 'annual', paymentDay: 1 })
        setSalary(input.salary)
        if (salary.autoRegister) rows.push({ id: '88', amount: 2000000, date: '2026-12-01', cat: '월급', memo: '', salaryManaged: true, salaryCategory: true, registrationSource: 'salary-settings' })
        user.firstLogin = false
        return route.fulfill({ json: user })
      }
      if (url.pathname === '/api/me/salary') {
        if (req.method() === 'PUT') setSalary(req.postDataJSON())
        return route.fulfill({ json: salary })
      }
      if (url.pathname.startsWith('/api/me/salary/months/')) return route.fulfill({ json: {
        month: '2026-12', status: rows.length ? 'registered' : 'manual', amount: 0, paymentDate: null,
      } })
      if (url.pathname === '/api/ledger/income-summary') return route.fulfill({ json: {} })
      if (url.pathname === '/api/ledger/income') {
        if (req.method() === 'POST') {
          const body = req.postDataJSON()
          if (rows.some((row) => row.date.slice(0, 7) === body.date.slice(0, 7))) {
            duplicateAttempts++
            return route.fulfill({ status: 409, json: { message: '이 달에 월급이 이미 있어요. 가계부의 해당 월 기록에서 수정해 주세요.' } })
          }
          rows.push({ ...body, id: '88', salaryManaged: true, salaryCategory: true, registrationSource: 'direct' })
          return route.fulfill({ status: 201, body: '' })
        }
        return route.fulfill({ json: url.searchParams.get('incomeType') === 'fixed' ? rows : [] })
      }
      if (url.pathname === '/api/ledger/income/88' && req.method() === 'PUT') {
        rows[0] = { ...rows[0], ...req.postDataJSON() }; updates++
        return route.fulfill({ status: 204, body: '' })
      }
      return route.fulfill({ status: 404, json: {} })
    })
    await page.goto('/onboarding')
    await page.getByRole('combobox', { name: '월급 기록 방식' }).selectOption(mode)
    if (mode === 'automatic') {
      await page.getByRole('button', { name: '연 수입', exact: true }).click()
      await page.getByLabel('연 수입 (원)', { exact: true }).fill('24000000')
      await page.getByLabel('매월 월급 받는 날짜').fill('1')
    } else await expect(page.getByLabel('월 수입 (원)', { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: '설문 완료', exact: true }).click()
    await expect(page).not.toHaveURL(/onboarding/)
    await page.goto('/my/budget/income?month=2026-12')
    await page.getByRole('button', { name: '수입 정보', exact: true }).click()
    const info = page.getByRole('dialog', { name: '수입 정보', exact: true })
    await expect(info.getByText(mode === 'automatic' ? '매달 같은 금액 자동 등록' : '매달 실제 수령액 기록', { exact: true })).toBeVisible()
    if (mode === 'automatic') await expect(info.getByRole('button', { name: '수입 문서 가져오기' })).toHaveCount(0)
    await info.getByRole('button', { name: '닫기', exact: true }).click()

    if (mode === 'manual') {
      if (width < 900) await page.getByRole('button', { name: '수입 기록하기', exact: true }).click()
      const form = page.getByRole('form', { name: '수입·기타 지출 기록' })
      await form.getByRole('textbox', { name: '금액 (원)' }).fill('2350000')
      await form.getByRole('button', { name: '기록하기', exact: true }).click()
      await expect(page.getByRole('list', { name: '선택 월 고정 수입' }).getByRole('listitem').getByText('+2,350,000원')).toBeVisible()
      if (width < 900) await page.getByRole('button', { name: '수입 기록하기', exact: true }).click()
      await form.getByRole('textbox', { name: '금액 (원)' }).fill('2400000')
      await form.getByRole('button', { name: '기록하기', exact: true }).click()
      await expect(form.getByRole('alert')).toContainText('이 달에 월급이 이미 있어요')
      expect(duplicateAttempts).toBe(1)
      if (width < 900) await page.keyboard.press('Escape')
    }
    await page.locator('summary[aria-label="월급 기록 설정"]').click()
    await page.getByRole('button', { name: '수정', exact: true }).click()
    const edit = page.getByRole('form', { name: '수입·기타 지출 기록' })
    await edit.getByRole('textbox', { name: '금액 (원)' }).fill('2450000')
    await edit.getByRole('button', { name: '저장', exact: true }).click()
    await expect(page.getByRole('list', { name: '선택 월 고정 수입' }).getByRole('listitem').getByText('+2,450,000원')).toBeVisible()
    expect(updates).toBe(1)
    expect(rows).toHaveLength(1)

    const ledgerUrl = page.url()
    await page.getByRole('button', { name: '수입 정보', exact: true }).click()
    await info.getByRole('button', { name: '수정', exact: true }).click()
    await info.getByRole('combobox', { name: '월급 기록 방식' }).selectOption(mode === 'automatic' ? 'manual' : 'automatic')
    if (mode === 'manual') {
      await info.getByRole('textbox', { name: '월 수입 (원)', exact: true }).fill('2500000')
      await info.getByRole('spinbutton', { name: '받는 날짜 (매월)' }).fill('1')
    }
    await info.getByRole('button', { name: '저장', exact: true }).click()
    await expect(info.getByText(mode === 'automatic' ? '매달 실제 수령액 기록' : '매달 같은 금액 자동 등록', { exact: true })).toBeVisible()
    await info.getByRole('button', { name: '닫기', exact: true }).click()
    await expect(page).toHaveURL(ledgerUrl)
    expect(rows).toHaveLength(1)
    await page.clock.setFixedTime(new Date('2027-01-01T03:00:00Z'))
    await page.goto('/my/budget/income?month=2026-12')
    await page.locator('summary[aria-label="월급 기록 설정"]').click()
    await expect(page.getByText('마감된 월급 · 수정 불가', { exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: '거래 내역' }).getByRole('button', { name: '수정', exact: true })).toHaveCount(0)
  })
}
