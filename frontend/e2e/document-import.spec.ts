import { expect, test } from '@playwright/test'

const photo = { name: 'sample.png', mimeType: 'image/png', buffer: Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF1sAAAAASUVORK5CYII=', 'base64') }
const user = { id: '101', username: 'docs01', nickname: '문서 회원', address: '', provider: 'email', role: 'USER', firstLogin: false }
const token = `fixture.${Buffer.from(JSON.stringify({ sid: '101' })).toString('base64url')}.token`
const billDraft = '21fbfcbd-85fe-4df8-a0a2-8f2f05d7b7cb'
const reportDraft = '982aee12-d77f-4de7-99b4-cad0e43d4711'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ user, token }) => {
    sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
  }, { user, token })
  await page.clock.setFixedTime(new Date('2026-11-29T03:00:00Z'))
})

test('가계부에서 고지서 사진을 읽고 수정한 금액과 등록 월을 확정한다', async ({ page, baseURL }) => {
  type Registered = { name: string; amount: number; dueDate: string; month: string }
  let saved: Registered | null = null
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
        items: saved && saved.month === month ? [{ ...saved, id: '42', tag: '공과금', active: true, snapshot: true, paid: false }] : [],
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
    if (url.pathname.startsWith('/api/documents/reports/')) reportRequests++
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/my/budget/expense')
  const retry = page.getByRole('region', { name: '카테고리 분석' }).getByRole('button', { name: '다시 조회' })
  const openImport = page.getByRole('button', { name: '고지서 가져오기' })
  const contractNote = page.getByText('현재 날짜와 조회 월이 모두 계약 기간 안이어야', { exact: false })
  await expect(retry).toBeVisible()
  await expect(openImport).toHaveCount(0)
  await expect(contractNote).toHaveCount(0)
  monthlyUnavailable = false
  await retry.click()
  await openImport.click()
  await page.getByLabel('문서 사진', { exact: false }).setInputFiles(photo)
  await page.getByRole('button', { name: '고지서 읽기', exact: true }).click()
  await expect(page.getByLabel('최종 납부액 (원)')).toHaveValue('42730')
  expect(saved).toBeNull()
  await expect(page.getByText('수기 신고서를 작성할까요?')).toHaveCount(0)
  await page.getByLabel('항목 이름').fill('전기요금 수정')
  await page.getByLabel('최종 납부액 (원)').fill('43000')
  await page.getByRole('button', { name: '청구 연월을 등록 월로 사용' }).click()
  await expect(page.getByLabel('가계부 등록 월')).toHaveValue('2026-10')
  const register = page.getByRole('button', { name: '확인하고 등록' })
  monthlyUnavailable = true
  await page.getByText('조회 정보', { exact: true }).click()
  await page.getByRole('button', { name: '새로고침' }).click()
  await expect(retry).toBeVisible()
  await expect(contractNote).toHaveCount(0)
  await expect(register).toBeDisabled()
  expect(saved).toBeNull()
  monthlyUnavailable = false
  await retry.click()
  await expect(register).toBeEnabled()
  await expect(page.getByLabel('최종 납부액 (원)')).toHaveValue('43000')
  await register.click()
  await expect(page.getByText('2026-10 고정 지출에 미납으로 등록했어요.')).toBeVisible()
  const prompt = page.getByRole('region', { name: '수기 신고서 작성 여부' })
  await expect(prompt.getByRole('link', { name: '작성하기' })).toHaveAttribute('href', '/ai?report=1&month=2026-10&bill=42')
  await prompt.getByRole('button', { name: '나중에' }).click()
  await expect(prompt).toHaveCount(0)
  await expect(page.getByText('2026-10 고정 지출에 미납으로 등록했어요.')).toBeVisible()
  await expect(page.getByLabel('조회 월')).toHaveValue('2026-10')
  await expect(page.getByText('전기요금 수정', { exact: true })).toBeVisible()
  expect(saved).toEqual({ month: '2026-10', kind: 'ELECTRICITY', name: '전기요금 수정', amount: 43000, dueDate: '2026-12-15' })
  expect(reportRequests).toBe(0)
})

test('AI에서 읽고 수정한 수기 신고서를 등록된 고지서의 같은 메모에서 연다', async ({ page, baseURL }) => {
  let memo = { memoId: null as string | null, title: '수기 신고서', body: '', checklist: false, revision: '1' }
  let ocrCount = 0
  let billRegistered = false
  const bill = { id: '42', name: '수도요금', amount: 43000, dueDate: '2026-11-30', tag: '공과금', active: true,
    snapshot: true, paid: false, month: '2026-11' }
  const writes: unknown[] = []
  await page.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== baseURL) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
    if (url.pathname === '/api/ai/conversations') {
      return route.fulfill({ json: req.method() === 'POST' ? { id: '15' } : [] })
    }
    if (url.pathname === '/api/ai/conversations/15/bill-photo') {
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
      return route.fulfill({ json: { draftId: reportDraft, text: '신고인 홍길동\n신고 사항 견본' } })
    }
    if (url.pathname === '/api/documents/reports/bills/42') {
      expect(url.searchParams.get('month')).toBe('2026-11')
      if (req.method() === 'PUT') {
        const fields = req.postDataJSON()
        writes.push(fields)
        memo = { ...memo, memoId: '7', title: fields.title, body: fields.body, revision: String(writes.length + 1) }
      }
      return route.fulfill({ json: memo })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/ai')
  await page.getByRole('button', { name: '전체 주제' }).click()
  await page.getByRole('button', { name: '공과금·생활비', exact: true }).click()
  await page.getByRole('button', { name: '고지서 사진·QR로 물어보기' }).click()
  await page.getByLabel('저장된 사진 선택').setInputFiles(photo)
  await page.getByRole('button', { name: '고지서 읽기', exact: true }).click()
  await expect(page.getByText('수기 신고서를 작성할까요?')).toHaveCount(0)
  await page.getByRole('button', { name: '가계부에 등록', exact: true }).click()
  await page.getByRole('link', { name: '작성하기' }).click()
  await expect(page.getByLabel('고지서 등록 월')).toHaveValue('2026-11')
  await expect(page.getByLabel('등록된 고지서')).toHaveValue('42')
  await expect(page.getByRole('option', { name: /수도요금/ })).toHaveCount(1)
  await expect(page.getByRole('option', { name: /등록 전 예정 항목/ })).toHaveCount(0)
  await expect(page.getByText(/사진을 OCR\.space/)).toBeVisible()
  expect(ocrCount).toBe(0)
  expect(writes).toHaveLength(0)
  const largePng = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 800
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
  await page.getByRole('button', { name: '글자 읽기', exact: true }).click()
  await expect(page.getByLabel('신고서 내용')).toHaveValue('신고인 홍길동\n신고 사항 견본')
  expect(writes).toHaveLength(0)
  await page.getByLabel('신고서 제목').fill('편집한 신고서')
  await page.getByLabel('신고서 내용').fill('확인하고 수정한 신고 내용')
  await page.getByRole('button', { name: '고지서 메모로 등록' }).click()
  await page.getByRole('link', { name: '고정 지출 확인' }).click()
  await expect(page.getByRole('link', { name: '메모 열기 · 편집한 신고서' })).toHaveAttribute('href', '/my/memo?id=7')
  await page.getByLabel('수도요금 고정 지출 설정').click()
  await page.getByRole('link', { name: 'AI에서 수기 신고서 열기' }).click()
  await expect(page.getByLabel('신고서 내용')).toHaveValue('확인하고 수정한 신고 내용')
  await page.getByLabel('신고서 제목').fill('다시 수정한 신고서')
  await page.getByLabel('신고서 내용').fill('등록 후 수정한 전체 내용')
  await page.getByRole('button', { name: '고지서 메모 수정' }).click()
  await page.getByRole('link', { name: '고정 지출 확인' }).click()
  await page.getByRole('link', { name: '메모 열기 · 다시 수정한 신고서' }).click()
  await expect(page.getByLabel('메모 제목')).toHaveValue('다시 수정한 신고서')
  await expect(page.getByLabel('메모 내용')).toHaveValue('등록 후 수정한 전체 내용')
  expect(ocrCount).toBe(1)
  expect(writes).toEqual([
    { title: '편집한 신고서', body: '확인하고 수정한 신고 내용', revision: '1', draftId: reportDraft },
    { title: '다시 수정한 신고서', body: '등록 후 수정한 전체 내용', revision: '2' },
  ])
})
