import { expect, test } from '@playwright/test'

const photo = { name: 'sample.png', mimeType: 'image/png', buffer: Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF1sAAAAASUVORK5CYII=', 'base64') }
const user = { id: '101', username: 'docs01', nickname: '문서 회원', address: '서울 가상 주소', provider: 'email', role: 'USER', firstLogin: false }
const token = `fixture.${Buffer.from(JSON.stringify({ sid: '101' })).toString('base64url')}.token`
const billDraft = '21fbfcbd-85fe-4df8-a0a2-8f2f05d7b7cb'
const reportDraft = '982aee12-d77f-4de7-99b4-cad0e43d4711'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ user, token }) => {
    sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
  }, { user, token })
  await page.clock.setFixedTime(new Date('2026-11-29T03:00:00Z'))
})

test('모바일 가계부에서 고지서를 확정하고 신고서를 바로 열거나 나중에 등록한다', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  type Registered = { name: string; amount: number; dueDate: string; month: string }
  let saved: Registered | null = null
  let deletedMonth: string | null = null
  let reportRequests = 0
  let monthlyUnavailable = true
  await page.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== baseURL) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
    if (url.pathname === '/api/bills/monthly/auto-register') return route.fulfill({ status: 204 })
    if (url.pathname === '/api/bills/monthly') {
      if (monthlyUnavailable) return route.fulfill({ status: 503, json: { message: '월별 내역을 불러오지 못했어요.' } })
      const month = url.searchParams.get('month')
      return route.fulfill({ json: { month, currentMonth: '2026-11', timeZone: 'Asia/Seoul',
        periodFrom: '2026-10-01T00:00:00Z', periodThrough: '2026-11-01T00:00:00Z', queriedAt: '2026-11-29T00:00:00Z',
        contractKind: null, contractPeriod: { outside: false, currentOutside: false }, housingItems: [],
        items: saved && saved.month === month && deletedMonth !== month
          ? [{ ...saved, id: '42', tag: '공과금', active: true, snapshot: true, paid: false, monthlyOnly: true }] : [],
      } })
    }
    if (url.pathname === '/api/documents/bills/preview') {
      expect(req.headers()['content-type']).toContain('multipart/form-data')
      return route.fulfill({ json: { draftId: billDraft, kind: 'ELECTRICITY', amount: 42730, dueDate: '2026-12-15',
        issuer: '가상전력', billingMonth: '2026-10' } })
    }
    if (url.pathname === `/api/documents/bills/${billDraft}/register`) {
      saved = req.postDataJSON()
      return route.fulfill({ json: { id: '42', month: saved?.month } })
    }
    if (url.pathname === '/api/bills/monthly/42' && req.method() === 'DELETE') {
      deletedMonth = url.searchParams.get('month')
      return route.fulfill({ status: 204 })
    }
    if (url.pathname.startsWith('/api/documents/reports/')) reportRequests++
    if (url.pathname === '/api/documents/reports/bills/42') {
      expect(url.searchParams.get('month')).toBe('2026-10')
      return route.fulfill({ json: { memoId: null, title: '수기 신고서', body: '', checklist: false, revision: '1' } })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/my/budget/expense')
  const retry = page.getByRole('region', { name: '카테고리 분석' }).getByRole('button', { name: '다시 조회' })
  const record = page.getByRole('dialog', { name: '고정 지출 기록', exact: true })
  const openImport = page.getByRole('button', { name: '고지서 가져오기' })
  const contractNote = page.getByText('현재 날짜와 조회 월이 모두 계약 기간 안이어야', { exact: false })
  await expect(retry).toBeVisible()
  await expect(openImport).toHaveCount(0)
  await expect(contractNote).toHaveCount(0)
  monthlyUnavailable = false
  await retry.click()
  await page.getByRole('button', { name: '고정 지출 기록' }).click()
  await openImport.click()
  await page.getByLabel('문서 사진', { exact: false }).setInputFiles(photo)
  await page.getByRole('button', { name: '고지서 읽기', exact: true }).click()
  await expect(page.getByLabel('최종 납부액 (원)')).toHaveValue('42730')
  expect(saved).toBeNull()
  await expect(page.getByRole('region', { name: '수기 신고서 작성 여부' })).toHaveCount(0)
  await page.getByLabel('항목 이름').fill('전기요금 수정')
  await page.getByLabel('최종 납부액 (원)').fill('43000')
  await page.getByRole('button', { name: '청구 연월을 등록 월로 사용' }).click()
  await expect(page.getByLabel('가계부 등록 월')).toHaveValue('2026-10')
  const register = page.getByRole('button', { name: '확인하고 등록' })
  monthlyUnavailable = true
  // 기록 창을 닫지 않고 탭을 다시 볼 때 실행되는 재조회로 장애를 재현한다.
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await expect(register).toBeDisabled()
  expect(saved).toBeNull()
  monthlyUnavailable = false
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await expect(register).toBeEnabled()
  await expect(page.getByLabel('최종 납부액 (원)')).toHaveValue('43000')
  await register.click()
  await expect(page.getByText('2026-10 고지서를 미납으로 등록했어요.')).toBeVisible()
  const prompt = page.getByRole('region', { name: '수기 신고서 작성 여부' })
  const write = prompt.getByRole('button', { name: '수기 신고서 등록' })
  await expect(page.getByLabel('조회 월')).toHaveValue('2026-10')
  await expect(page.getByText('전기요금 수정', { exact: true })).toBeVisible()
  expect(saved).toEqual({ month: '2026-10', kind: 'ELECTRICITY', name: '전기요금 수정', amount: 43000, dueDate: '2026-12-15' })
  expect(reportRequests).toBe(0)
  await write.click()
  const report = page.getByRole('dialog', { name: '수기 신고서', exact: true })
  await expect(report.getByRole('button', { name: '글자 읽기' })).toBeVisible()
  await expect(report.getByText('2026-10 · 전기요금 수정')).toBeVisible()
  await expect(page).toHaveURL(/\/my\/budget\/expense\?month=2026-10$/)
  expect(reportRequests).toBeGreaterThan(0)
  await page.keyboard.press('Escape')
  await expect(report).toHaveCount(0)
  await expect(write).toBeFocused()
  await prompt.getByRole('button', { name: '나중에' }).click()
  await expect(prompt).toHaveCount(0)
  await expect(record.getByText('2026-10 고지서를 미납으로 등록했어요.')).toBeVisible()
  await record.getByRole('button', { name: '닫기', exact: true }).click()
  const row = page.locator('#bill-42')
  const reopenReport = row.getByRole('button', { name: '수기 신고서 등록' })
  await reopenReport.click()
  await expect(report.getByRole('button', { name: '글자 읽기' })).toBeVisible()
  await report.getByRole('button', { name: '닫기' }).click()
  await expect(reopenReport).toBeFocused()
  await page.getByLabel('전기요금 수정 고정 지출 설정').click()
  await expect(page.getByRole('button', { name: '정기 지출 해지' })).toHaveCount(0)
  page.once('dialog', async (dialog) => {
    expect(dialog.message()).toContain('2026-10 고지서를 삭제')
    await dialog.accept()
  })
  await page.getByRole('button', { name: '고지서 삭제' }).click()
  await expect(page.getByText('전기요금 수정', { exact: true })).toHaveCount(0)
  expect(deletedMonth).toBe('2026-10')
})

test('홈에서 연 AI 대화의 등록 결과는 가계부의 해당 고지서로 이동한다', async ({ page, baseURL }) => {
  let providerCalls = 0
  await page.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== baseURL) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
    if (url.pathname === '/api/ai/conversations') return route.fulfill({ json: req.method() === 'POST' ? { id: '15' } : [] })
    if (url.pathname === '/api/ai/conversations/15/bill-photo') {
      return route.fulfill({ json: { draftId: billDraft, reply: { text: '가스요금을 가계부에 등록할까요?' } } })
    }
    if (url.pathname === `/api/ai/conversations/15/bill-photo/${billDraft}/decision`) {
      return route.fulfill({ json: { registered: true, reply: { text: '가스요금을 등록했어요.',
        card: { type: 'LINK', data: { to: '/my/budget/expense', bill: { id: '42', month: '2026-11' } } } } } })
    }
    if (url.pathname === '/api/bills/monthly') return route.fulfill({ json: {
      month: '2026-11', currentMonth: '2026-11', autoRegistrationRequired: false, timeZone: 'Asia/Seoul',
      periodFrom: '2026-11-01T00:00:00Z', periodThrough: '2026-12-01T00:00:00Z', queriedAt: '2026-11-29T00:00:00Z',
      housingItems: [], items: [{ id: '42', month: '2026-11', name: '가스요금', tag: '공과금', amount: 20000, active: true, snapshot: true, paid: false }],
    } })
    if (url.pathname.startsWith('/api/documents/reports/')) providerCalls++
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'AI 도우미 열기' }).click()
  const chat = page.getByRole('log', { name: 'AI 대화' })
  await page.getByRole('button', { name: '전체 주제' }).click()
  await page.getByRole('button', { name: '공과금·생활비', exact: true }).click()
  await page.getByRole('button', { name: '고지서 사진·QR로 물어보기' }).click()
  await page.getByLabel('저장된 사진 선택').setInputFiles(photo)
  await page.getByRole('button', { name: '고지서 읽기', exact: true }).click()
  await page.getByRole('button', { name: '가계부에 등록', exact: true }).click()
  await expect(chat.getByText('가스요금을 등록했어요.')).toBeVisible()
  await expect(page.getByRole('button', { name: /수기 신고서/ })).toHaveCount(0)
  await chat.getByRole('button', { name: '가계부에서 고지서 보기' }).click()
  await expect(page).toHaveURL(/\/my\/budget\/expense\?month=2026-11#bill-42$/)
  const selected = page.locator('#bill-42')
  await expect(selected).toBeFocused()
  await expect(selected.getByRole('button', { name: '수기 신고서 등록' })).toBeVisible()
  await page.goto('/ai?report=chat&month=2026-11&bill=42')
  await expect(selected).toBeFocused()
  await expect(page).toHaveURL(/\/my\/budget\/expense\?month=2026-11#bill-42$/)
  await page.goto('/my/budget/expense?month=2026-11#bill-99')
  await expect(page.getByText('연결된 고지서를 이 달에서 찾을 수 없어요.')).toBeVisible()
  expect(providerCalls).toBe(0)
})

test('가계부에서 수기 신고서의 선택 항목만 저장하고 이전 AI 대화에서 같은 고지서로 이동한다', async ({ page, baseURL }) => {
  let memo = { memoId: null as string | null, title: '수기 신고서', body: '기존 납부 메모', checklist: false, revision: '1' }
  let ocrCount = 0
  let reportReads = 0
  let newConversations = 0
  let billRegistered = false
  const bill = { id: '42', name: '수도요금', amount: 43000, dueDate: '2026-10-30', tag: '공과금', active: true,
    snapshot: true, paid: false, monthlyOnly: true, month: '2026-10' }
  const writes: unknown[] = []
  await page.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== baseURL) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
    if (url.pathname === '/api/ai/conversations') {
      if (req.method() === 'POST') {
        newConversations++
        return route.fulfill({ json: { id: '16' } })
      }
      return route.fulfill({ json: [{ id: '15', title: '공과금 상담', updatedAt: '2026-11-29T03:00:00Z', entryPoint: 'AI_PAGE', topic: 'bill' }] })
    }
    if (req.method() === 'GET' && url.pathname === '/api/ai/conversations/15/messages/page') {
      const messages = [{ id: '1', role: 'USER', text: '이전에 물어본 공과금 질문' }, ...(billRegistered ? [{
        id: '2', role: 'ASSISTANT', text: '고지서를 등록했어요.', card: { type: 'LINK', data: { to: '/my/budget/expense', bill } },
      }] : [])]
      return route.fulfill({ json: { messages, nextBeforeId: null } })
    }
    if (url.pathname === '/api/ai/conversations/15/bill-photo') {
      expect(url.searchParams.get('month')).toBe(bill.month)
      return route.fulfill({ json: { draftId: billDraft, reply: { text: '수도요금 43000원을 가계부에 등록할까요?' } } })
    }
    if (url.pathname === `/api/ai/conversations/15/bill-photo/${billDraft}/decision`) {
      expect(req.postDataJSON()).toEqual({ register: true })
      billRegistered = true
      return route.fulfill({ json: { registered: true, reply: { text: '고지서를 등록했어요.',
        card: { type: 'LINK', data: { to: '/my/budget/expense', bill } } } } })
    }
    if (url.pathname === '/api/me/home-memos') return route.fulfill({ json: { ids: null } })
    if (url.pathname === '/api/memo-folders') return route.fulfill({ json: [] })
    if (url.pathname === '/api/memos') return route.fulfill({ json: memo.memoId ? [{ id: memo.memoId, title: memo.title, body: memo.body,
      color: '노랑', pinned: false, checklist: false, items: [], createdAt: '2026-11-29T00:00:00Z', updatedAt: '2026-11-29T00:00:00Z' }] : [] })
    if (url.pathname === '/api/bills/monthly/auto-register') return route.fulfill({ status: 204 })
    if (url.pathname === '/api/bills/monthly') {
      const month = url.searchParams.get('month')
      return route.fulfill({ json: { month, currentMonth: '2026-11', timeZone: 'Asia/Seoul',
        periodFrom: '2026-11-01T00:00:00Z', periodThrough: '2026-11-29T00:00:00Z', queriedAt: '2026-11-29T00:00:00Z',
        contractKind: null, contractPeriod: { outside: false, currentOutside: false }, housingItems: [],
        items: billRegistered && month === bill.month ? [{ ...bill, memo: memo.body.slice(0, 200), ...(memo.memoId ? { memoId: memo.memoId, memoTitle: memo.title } : {}) },
        { id: '43', name: '등록 전 예정 항목', amount: 3000, tag: '공과금', active: true, snapshot: false, paid: false, month }] : [],
      } })
    }
    if (url.pathname === '/api/documents/reports/preview') {
      expect(req.headers()['content-type']).toContain('multipart/form-data')
      expect(req.postDataBuffer()?.includes(Buffer.from('filename="large-report.jpg"'))).toBe(true)
      expect(req.postDataBuffer()?.length).toBeLessThan(1_001_000)
      ocrCount++
      const text = [
        '가상 주소 202호',
        '당월 사용내역 및 청구내역',
        '| 사용내역 | | 청구내역 | |',
        '| --- | --- | --- | --- |',
        '| 당월사용량 | 24.250 m³ | 기본요금 | 910 |',
        '| 계량기번호 | 가상 계량기 | 당월요금 | 42,020원 |',
        '전력요금',
        '8,400',
        '기후환경요금 630',
        '사진 하단 안내 문구',
      ].join('\r\n')
      return route.fulfill({ json: { draftId: reportDraft, text } })
    }
    if (url.pathname === '/api/documents/reports/bills/42') {
      expect(url.searchParams.get('month')).toBe(bill.month)
      if (req.method() === 'PUT') {
        const fields = req.postDataJSON()
        writes.push(fields)
        memo = { ...memo, memoId: '7', title: fields.title, body: fields.body, revision: String(writes.length + 1) }
      } else reportReads++
      return route.fulfill({ json: memo })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/ai')
  await page.getByRole('button', { name: '공과금 상담', exact: true }).click()
  await page.getByRole('button', { name: '전체 주제' }).click()
  await page.getByRole('button', { name: '공과금·생활비', exact: true }).click()
  await page.getByRole('button', { name: '고지서 사진·QR로 물어보기' }).click()
  await page.getByLabel('저장된 사진 선택').setInputFiles(photo)
  await page.getByLabel('가계부 등록 월').fill(bill.month)
  await page.getByRole('button', { name: '고지서 읽기', exact: true }).click()
  await expect(page.getByRole('button', { name: /수기 신고서/ })).toHaveCount(0)
  await page.getByRole('button', { name: '가계부에 등록', exact: true }).click()
  const conversation = page.getByRole('log', { name: 'AI 대화' })
  await expect(conversation.getByText('이전에 물어본 공과금 질문')).toBeVisible()
  await expect(conversation.getByText('고지서를 등록했어요.')).toBeVisible()
  await expect(page.getByRole('button', { name: /수기 신고서/ })).toHaveCount(0)
  expect(reportReads).toBe(0)
  await conversation.getByRole('button', { name: '가계부에서 고지서 보기' }).click()
  const billRow = page.locator('#bill-42')
  await expect(billRow).toHaveAttribute('aria-current', 'true')
  await expect(page.locator('#bill-43').getByRole('button', { name: /수기 신고서/ })).toHaveCount(0)
  await billRow.getByRole('button', { name: '수기 신고서 등록' }).click()
  const report = page.getByRole('dialog', { name: '수기 신고서', exact: true })
  await expect(report.getByText(/사진을 Microsoft Azure/)).toBeVisible()
  await expect(page.getByLabel('조회 월')).toHaveValue(bill.month)
  expect(newConversations).toBe(0)
  expect(ocrCount).toBe(0)
  expect(writes).toHaveLength(0)
  const largePng = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1000
    canvas.height = 640
    const ctx = canvas.getContext('2d')!
    const pixels = ctx.createImageData(canvas.width, canvas.height)
    let seed = 1
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed ^= seed << 13
      seed ^= seed >>> 17
      seed ^= seed << 5
      pixels.data[i] = seed & 255
      pixels.data[i + 1] = (seed >>> 8) & 255
      pixels.data[i + 2] = (seed >>> 16) & 255
      pixels.data[i + 3] = 255
    }
    ctx.putImageData(pixels, 0, 0)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  const largeReport = Buffer.from(largePng, 'base64')
  expect(largeReport.length).toBeGreaterThan(1_000_000)
  await page.getByLabel('문서 사진', { exact: false }).setInputFiles({ name: 'large-report.png', mimeType: 'image/png', buffer: largeReport })
  const original = page.getByRole('link', { name: '원본 사진 크게 보기' })
  await expect(original).toHaveAttribute('href', /^blob:/)
  await page.getByRole('button', { name: '왼쪽으로 회전' }).click()
  const rotated = page.getByRole('link', { name: '회전한 사진 크게 보기' })
  await expect(rotated).toHaveAttribute('href', /^blob:/)
  await expect.poll(() => rotated.getByRole('img').evaluate((image: HTMLImageElement) => image.naturalHeight)).toBe(1000)
  await page.getByRole('button', { name: '글자 읽기', exact: true }).click()
  const review = page.getByRole('group', { name: '메모에 등록할 항목' })
  const other = review.locator('details')
  const otherSummary = other.locator('summary')
  await expect(otherSummary).toBeVisible()
  await expect(other).not.toHaveAttribute('open', '')
  const address = other.getByLabel('1번 항목 내용', { exact: true })
  await expect(address).toBeHidden()
  const baseCharge = review.getByRole('textbox', { name: '기본요금 금액' })
  await expect(baseCharge).toHaveValue('910원')
  await expect(review.getByRole('textbox', { name: '전력요금 금액' })).toHaveValue('8,400원')
  await expect(review.getByRole('checkbox', { name: '메모에 포함: 기후환경요금: 630원' })).toBeVisible()
  await expect(review.getByRole('checkbox', { checked: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '고지서 메모로 등록' })).toBeDisabled()
  await expect(page.getByLabel('기존 메모 내용')).toHaveValue('기존 납부 메모')
  expect(writes).toHaveLength(0)
  await page.getByLabel('신고서 제목').fill('편집한 신고서')
  await review.getByRole('checkbox', { name: '메모에 포함: 기본요금: 910원' }).check()
  await baseCharge.fill('950')
  await expect(review.getByRole('checkbox', { name: '메모에 포함: 기본요금: 950원' })).toBeChecked()
  const total = review.getByRole('checkbox', { name: '메모에 포함: 당월요금: 42,020원' })
  await total.check()
  await total.uncheck()
  await otherSummary.click()
  await expect(address).toHaveValue('가상 주소 202호')
  const usage = other.getByRole('checkbox', { name: '메모에 포함: 당월사용량: 24.250 m³' })
  await expect(usage).toBeVisible()
  await usage.check()
  await otherSummary.click()
  await review.getByRole('button', { name: '항목 직접 추가' }).click()
  await other.getByRole('textbox').last().fill('검침값 확인 완료')
  await review.getByRole('checkbox', { name: '메모에 포함: 검침값 확인 완료' }).check()
  await otherSummary.click()
  await expect(review.getByText('선택한 항목 3개')).toBeVisible()
  const reviewedMemo = '기존 납부 메모\n\n당월사용량: 24.250 m³\n기본요금: 950원\n검침값 확인 완료'
  await page.getByRole('button', { name: '고지서 메모로 등록' }).click()
  await expect(report.getByText('고정 지출의 고지서 메모에 저장했어요.')).toBeVisible()
  await page.goto('/ai')
  await page.getByRole('button', { name: '공과금 상담', exact: true }).click()
  await conversation.getByRole('button', { name: '가계부에서 고지서 보기' }).click()
  await expect(page.getByLabel('조회 월')).toHaveValue(bill.month)
  await expect(page.getByRole('link', { name: '메모 열기 · 편집한 신고서' })).toHaveAttribute('href', '/my/memo?id=7')
  await billRow.getByRole('button', { name: '수기 신고서 보기·수정' }).click()
  await expect(report.getByLabel('신고서 내용')).toHaveValue(reviewedMemo)
  await page.getByLabel('신고서 제목').fill('다시 수정한 신고서')
  await page.getByLabel('신고서 내용').fill('등록 후 수정한 전체 내용')
  await page.getByRole('button', { name: '고지서 메모 수정' }).click()
  await expect(report.getByText('고정 지출의 고지서 메모에 저장했어요.')).toBeVisible()
  await report.getByRole('button', { name: '닫기', exact: true }).click()
  await page.getByRole('link', { name: '메모 열기 · 다시 수정한 신고서' }).click()
  await expect(page.getByLabel('메모 제목')).toHaveValue('다시 수정한 신고서')
  await expect(page.getByLabel('메모 내용')).toHaveValue('등록 후 수정한 전체 내용')
  expect(ocrCount).toBe(1)
  expect(writes).toEqual([
    { title: '편집한 신고서', body: reviewedMemo, revision: '1', draftId: reportDraft },
    { title: '다시 수정한 신고서', body: '등록 후 수정한 전체 내용', revision: '2' },
  ])
})
