import { expect, test } from '@playwright/test'

const fixtureUser = { id: '102', username: 'income01', nickname: '수입 검증', address: '', provider: 'email', role: 'USER', firstLogin: false }
const token = `fixture.${Buffer.from(JSON.stringify({ sid: '102' })).toString('base64url')}.token`
const photo = { name: 'income.png', mimeType: 'image/png', buffer: Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF1sAAAAASUVORK5CYII=', 'base64') }
const pdf = { name: 'income.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\n%%EOF') }
const draftId = 'c33e655f-72e9-4af1-8eaa-2786246cf11b'
const documents = '/api/documents/incomes'

for (const source of ['설문', '수입 정보', 'AI 전체 주제 문서', 'AI 전체 주제 직접 입력', 'AI 사용 방법 링크', '이미 등록한 문서'] as const) {
  test(`${source}의 수입 등록 흐름`, async ({ page, baseURL }) => {
    const survey = source === '설문'
    const guide = source === 'AI 사용 방법 링크'
    const ai = source === 'AI 전체 주제 문서' || guide
    const ledger = source === 'AI 전체 주제 직접 입력'
    const user = { ...fixtureUser, firstLogin: survey }
    const duplicate = source === '이미 등록한 문서'
    const upload = source === '수입 정보' || duplicate ? pdf : photo
    type Income = { cat: string; amount: number; receivedDate: string }
    let saved: Income | undefined = duplicate ? { cat: '월급', amount: 175000, receivedDate: '2026-10-15' } : undefined
    let surveyRequest: unknown
    let analysisCalls = 0
    let confirmationCalls = 0
    let manualRequest: unknown
    if (ledger) await page.setViewportSize({ width: 390, height: 844 })
    await page.addInitScript(({ user, token }) => {
      if (!sessionStorage.getItem('zip-auth')) sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
    }, { user, token })
    await page.clock.setFixedTime(new Date('2026-11-29T03:00:00Z'))
    await page.route('**/*', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.origin !== baseURL) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
      if (url.pathname === '/api/ai/conversations') return route.fulfill({ json: [] })
      if (url.pathname === '/api/me/ledger-categories') return route.fulfill({ json: { custom: [], order: [], hidden: [], salaryLabel: null } })
      if (url.pathname === '/api/me/salary') return route.fulfill({ json: saved?.cat === '월급' && !ledger
        ? { amount: saved.amount, monthlyAmount: saved.amount, startMonth: '2026-11', paymentDay: 15, incomePeriod: 'monthly', autoRegister: false }
        : { amount: 0, monthlyAmount: 0, startMonth: '', paymentDay: 25, incomePeriod: 'monthly', autoRegister: false } })
      if (url.pathname === '/api/ledger/income-summary') return route.fulfill({ json: {} })
      if (url.pathname === '/api/ledger/income') {
        if (request.method() === 'POST') {
          const body = request.postDataJSON()
          manualRequest = body
          saved = { cat: body.cat, amount: body.amount, receivedDate: body.date }
          return route.fulfill({ status: 201, body: '' })
        }
        const rows = saved && saved.receivedDate.startsWith(url.searchParams.get('month') ?? '') && url.searchParams.get('incomeType') === 'fixed'
          ? [{ id: '88', amount: saved.amount, date: saved.receivedDate, cat: saved.cat, memo: '',
              documentImported: !ledger, registrationSource: ledger ? 'direct' : 'document' }] : []
        if (source === 'AI 전체 주제 문서' && rows.length) {
          rows.push({ id: '99', amount: 7000, date: '2026-10-16', cat: '이자', memo: '', documentImported: false, registrationSource: 'direct' })
        }
        return route.fulfill({ json: rows })
      }
      if (url.pathname === '/api/me/housing-onboarding') {
        surveyRequest = request.postDataJSON()
        saved = { ...request.postDataJSON().salaryDocument, cat: '월급' }
        user.firstLogin = false
        return route.fulfill({ json: user })
      }
      if (url.pathname === documents + '/preview') {
        analysisCalls++
        expect(url.searchParams.get('timeZone')).toBeTruthy()
        expect(request.headers()['content-type']).toContain('multipart/form-data')
        expect(request.postData()).toContain(`name="file"; filename="${upload.name}"`)
        if (duplicate) return route.fulfill({ json: { id: '88', registeredMonth: '2026-10' } })
        return route.fulfill({ json: { draftId, kind: ai ? 'PENSION' : 'SALARY', amount: 150000, receivedDate: null } })
      }
      if (url.pathname === `${documents}/${draftId}/register`) {
        confirmationCalls++
        saved = request.postDataJSON()
        return route.fulfill({ json: { id: '88', month: saved?.receivedDate.slice(0, 7) } })
      }
      if (request.method() === 'GET' && url.pathname === `${documents}/88` && saved && !ledger) {
        return route.fulfill({ json: { id: '88', cat: saved.cat, amount: saved.amount, date: saved.receivedDate } })
      }
      return route.fulfill({ status: 404, json: {} })
    })
    await page.goto(survey ? '/onboarding' : guide ? '/ai?topic=guide' : ai || ledger ? '/ai' : '/my/settings?section=income')
    if (ledger) {
      await page.getByRole('button', { name: '전체 메뉴 열기' }).click()
      const appMenu = page.getByRole('complementary', { name: '전체 메뉴' })
      await expect(appMenu.getByRole('link', { name: '알림', exact: true })).toBeVisible()
      await expect(appMenu.getByText('수입 기록하기', { exact: true })).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(appMenu).toBeHidden()
    }
    if ((ai && !guide) || ledger) {
      await page.getByRole('button', { name: '전체 주제', exact: true }).click()
      await page.getByRole('dialog', { name: '전체 주제' }).getByRole('button', { name: '수입 기록하기' }).click()
      const income = page.getByRole('group', { name: '수입 기록' })
      const documentButton = income.getByRole('button', { name: '수입 문서 가져오기' })
      const directButton = income.getByRole('button', { name: '수입 직접 입력' })
      await expect(documentButton).toBeVisible()
      await expect(directButton).toHaveClass((await documentButton.getAttribute('class'))!)
      if (ledger) await directButton.click()
      else await documentButton.click()
    }
    if (ledger) {
      const dialog = page.getByRole('dialog', { name: '수입 기록하기' })
      await expect(dialog).toBeVisible()
      await expect(dialog.getByRole('button', { name: '수입 문서 가져오기' })).toHaveCount(0)
      await dialog.getByRole('radio', { name: '월급' }).click()
      await dialog.getByLabel('금액 (원)').fill('175000')
      await dialog.getByLabel('날짜').fill('2026-10-15')
      await dialog.getByRole('button', { name: '기록하기', exact: true }).click()
      const income = page.getByRole('list', { name: '선택 월 고정 수입' })
      await expect(income.getByText('월급', { exact: true })).toBeVisible()
      await expect(income.getByText('등록 경로: 직접 입력', { exact: true })).toBeVisible()
      expect(manualRequest).toMatchObject({ cat: '월급', amount: 175000, date: '2026-10-15', incomeType: 'fixed' })
      expect(analysisCalls).toBe(0)
      return
    }
    if (guide) {
      const usage = page.getByRole('region', { name: '사용 방법' })
      await usage.getByRole('button', { name: '가계부', exact: false }).click()
      await usage.getByRole('button', { name: '수입 문서 가져오기' }).click()
      await usage.getByRole('link', { name: 'AI에서 수입 문서 열기' }).click()
    } else if (!ai) {
      if (survey) await page.getByRole('combobox', { name: '월급 기록 방식' }).selectOption('automatic')
      await page.getByRole('button', { name: '수입 문서 가져오기', exact: true }).click()
    }
    const form = page.getByRole('form', { name: '수입 문서 가져오기' })
    if (ai) await expect(page.getByRole('log', { name: 'AI 대화' }).getByRole('form')).toBeVisible()
    await form.getByLabel('수입 문서', { exact: false }).setInputFiles(upload)
    expect(analysisCalls).toBe(0)
    await expect(form.getByRole('link', { name: upload === pdf ? 'PDF 원본 열기' : '원본 사진 크게 보기' })).toBeVisible()
    await form.getByRole('button', { name: '수입 문서 읽기', exact: true }).click()
    if (duplicate) {
      const receipt = form.getByRole('region', { name: '수입 문서 등록 결과' })
      await expect(receipt.getByRole('status')).toHaveText(/2026-10 고정 수입에 이미 등록한 문서예요/)
      await expect(form.getByRole('alert')).toHaveCount(0)
      await expect(form.getByRole('button', { name: '월급 문서 등록' })).toHaveCount(0)
      await expect(form.getByRole('button', { name: '수입 문서 읽기' })).toBeDisabled()
      await expect(receipt.getByText('175,000원', { exact: true })).toBeVisible()
      await receipt.getByRole('link', { name: '등록 내역 보기' }).click()
      await expect(page).toHaveURL(/\/my\/budget\/income\?month=2026-10#income-document-88$/)
      await expect(page.locator('#income-document-88')).toBeFocused()
      await expect(page.locator('#income-document-88').getByText('등록 경로: 문서 등록', { exact: true })).toBeVisible()
      expect(confirmationCalls).toBe(0)
      return
    }
    if (ai) await expect(form.getByLabel('수입 분류')).toHaveValue('연금')
    await expect(form.getByLabel('실제 수령액 (원)')).toHaveValue('150000')
    const confirm = form.getByRole('button', { name: survey ? '설문에 사용' : ai ? '고정 수입에 등록' : '월급 문서 등록' })
    await expect(confirm).toBeDisabled()
    expect(saved).toBeUndefined()
    await form.getByLabel('실제 수령액 (원)').fill('175000')
    await form.getByLabel('실제 수령일').fill('2026-10-15')
    await confirm.click()
    if (survey) {
      await expect(page.getByRole('status').filter({ hasText: '설문 완료 시' })).toBeVisible()
      expect(surveyRequest).toBeUndefined()
      expect(confirmationCalls).toBe(0)
      await page.getByRole('button', { name: '설문 완료', exact: true }).click()
      await expect(page).not.toHaveURL(/\/onboarding$/)
      expect(surveyRequest).toMatchObject({ action: 'save', salaryDocument: { draftId, amount: 175000, receivedDate: '2026-10-15', autoRegister: true }, timeZone: expect.any(String) })
    } else {
      const receipt = page.getByRole('region', { name: '수입 문서 등록 결과' })
      await expect(receipt.getByRole('status')).toHaveText('2026-10 고정 수입에 등록했어요.')
      await expect(receipt.getByText(ai ? '연금' : '월급', { exact: true })).toBeVisible()
      await expect(receipt.getByText('175,000원', { exact: true })).toBeVisible()
      await expect(receipt.getByText('2026-10-15', { exact: true })).toBeVisible()
      await receipt.getByRole('link', { name: '등록 내역 보기', exact: true }).click()
      await expect(page.locator('#income-document-88')).toBeFocused()
      await expect(page.locator('#income-document-88')).toHaveAttribute('aria-current', 'true')
    }
    if (survey) {
      await page.getByRole('link', { name: '수입 내역 더 보기' }).click()
      await page.getByRole('button', { name: '이전 달' }).click()
    }
    await expect(page.getByLabel('조회 월')).toHaveValue('2026-10')
    const record = page.locator('#income-document-88')
    await expect(record.getByText(ai ? '연금' : '월급', { exact: true })).toBeVisible()
    await expect(record.getByText('등록 경로: 문서 등록', { exact: true })).toBeVisible()
    if (source === 'AI 전체 주제 문서') {
      await page.goto('/ai?income=menu')
      await page.getByRole('link', { name: '문서 등록 내역 보기' }).click()
      await page.getByRole('button', { name: '이전 달' }).click()
      const documentsOnly = page.getByRole('list', { name: '선택 월 문서 등록 내역' })
      await expect(documentsOnly.getByText('연금', { exact: true })).toBeVisible()
      await expect(documentsOnly.getByText('이자', { exact: true })).toHaveCount(0)
      await page.getByRole('link', { name: '모든 고정 수입 보기' }).click()
      await expect(page.getByRole('list', { name: '선택 월 고정 수입' }).getByText('이자', { exact: true })).toBeVisible()
    }
  })
}
