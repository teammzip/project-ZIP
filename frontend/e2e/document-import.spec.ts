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
  await page.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== baseURL) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
    if (url.pathname === '/api/bills/monthly/auto-register') return route.fulfill({ status: 204 })
    if (url.pathname === '/api/bills/monthly') {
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
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/my/budget/expense')
  await page.getByRole('button', { name: '고지서 가져오기' }).click()
  await page.getByLabel('문서 사진', { exact: false }).setInputFiles(photo)
  await page.getByRole('button', { name: '고지서 읽기', exact: true }).click()
  await expect(page.getByLabel('최종 납부액 (원)')).toHaveValue('42730')
  expect(saved).toBeNull()
  await page.getByLabel('항목 이름').fill('전기요금 수정')
  await page.getByLabel('최종 납부액 (원)').fill('43000')
  await page.getByRole('button', { name: '청구 연월을 등록 월로 사용' }).click()
  await expect(page.getByLabel('가계부 등록 월')).toHaveValue('2026-10')
  await page.getByRole('button', { name: '확인하고 등록' }).click()
  await expect(page.getByText('2026-10 고정 지출에 미납으로 등록했어요.')).toBeVisible()
  await expect(page.getByLabel('조회 월')).toHaveValue('2026-10')
  await expect(page.getByText('전기요금 수정', { exact: true })).toBeVisible()
  expect(saved).toEqual({ month: '2026-10', kind: 'ELECTRICITY', name: '전기요금 수정', amount: 43000, dueDate: '2026-12-15' })
})

test('인식한 수기 신고서 본문을 편집해 개인 메모에 저장하고 연다', async ({ page, baseURL }) => {
  let saved: { title: string; body: string } | null = null
  await page.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== baseURL) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
    if (url.pathname === '/api/me/home-memos') return route.fulfill({ json: { ids: null } })
    if (url.pathname === '/api/memo-folders') return route.fulfill({ json: [] })
    if (url.pathname === '/api/memos') return route.fulfill({ json: saved ? [{ ...saved, id: '7', color: '노랑', pinned: false,
      checklist: false, items: [], createdAt: '2026-11-29T00:00:00Z', updatedAt: '2026-11-29T00:00:00Z' }] : [] })
    if (url.pathname === '/api/documents/reports/preview') {
      return route.fulfill({ json: { draftId: reportDraft, text: '신고인 홍길동\n신고 사항 견본' } })
    }
    if (url.pathname === `/api/documents/reports/${reportDraft}/save`) {
      saved = req.postDataJSON()
      return route.fulfill({ json: { id: '7' } })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/my/memo')
  await page.getByRole('button', { name: '수기 신고서 초안 만들기' }).click()
  await page.getByLabel('문서 사진', { exact: false }).setInputFiles(photo)
  await page.getByRole('button', { name: '글자 읽기', exact: true }).click()
  await expect(page.getByLabel('신고서 내용')).toHaveValue('신고인 홍길동\n신고 사항 견본')
  expect(saved).toBeNull()
  await page.getByLabel('신고서 제목').fill('편집한 신고서')
  await page.getByLabel('신고서 내용').fill('확인하고 수정한 신고 내용')
  await page.getByRole('button', { name: '초안을 내 메모에 저장' }).click()
  await page.getByRole('link', { name: '저장한 초안 열기' }).click()
  await expect(page.getByLabel('메모 제목')).toHaveValue('편집한 신고서')
  await expect(page.getByLabel('메모 내용')).toHaveValue('확인하고 수정한 신고 내용')
})
