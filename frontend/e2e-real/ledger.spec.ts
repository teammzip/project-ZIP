import { randomBytes } from 'node:crypto'
import type { Page } from '@playwright/test'
import { expect, test } from './server'

const timeZone = 'Asia/Seoul'
const spendPage = '/my/budget/expense/spend'
const billsPage = '/my/budget/expense'
const expenses = '/api/ledger/spend'
const bills = '/api/bills/monthly'

type Member = ReturnType<typeof member>

function member(name: string) {
  const username = `e2e${randomBytes(4).toString('hex')}`
  return { name, username, email: `${username}@example.test`, password: `Zip!${randomBytes(5).toString('hex')}` }
}

function bearer(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` }
}

function responseFor(page: Page, method: string, path: string) {
  return page.waitForResponse((response) => response.request().method() === method && new URL(response.url()).pathname === path)
}

async function restrictExternalRequests(page: Page, origin: string) {
  await page.context().route('**/*', (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
}

async function signup(page: Page, account: Member, code: (email: string) => string) {
  await page.goto('/signup')
  await page.getByLabel('아이디', { exact: true }).fill(account.username)
  await page.getByLabel('비밀번호', { exact: true }).fill(account.password)
  await page.getByLabel('비밀번호 확인', { exact: true }).fill(account.password)
  await page.getByLabel('닉네임', { exact: true }).fill(account.name)
  await page.getByLabel('이메일', { exact: true }).fill(account.email)
  await page.getByRole('button', { name: '인증(필수)', exact: true }).click()
  const input = page.getByLabel('인증번호', { exact: true })
  await expect(input).toBeVisible()
  await input.fill(code(account.email))
  await page.getByRole('button', { name: '확인', exact: true }).click()
  await expect(page.getByRole('button', { name: '인증완료' })).toBeVisible()
  await page.getByRole('checkbox', { name: '필수 약관 전체 동의' }).check()
  const [response] = await Promise.all([
    responseFor(page, 'POST', '/api/auth/signup'),
    page.getByRole('button', { name: '가입하기', exact: true }).click(),
  ])
  expect(response.ok()).toBe(true)
  const { accessToken } = await response.json()
  await expect(page).toHaveURL(/\/onboarding$/)
  await page.getByRole('button', { name: '나중에 할게요' }).click()
  await expect(page).not.toHaveURL(/\/onboarding$/)
  return bearer(accessToken)
}

async function login(page: Page, account: Member) {
  await page.goto('/login')
  await page.getByLabel('아이디 또는 이메일').fill(account.username)
  await page.getByLabel('비밀번호', { exact: true }).fill(account.password)
  const [response] = await Promise.all([
    responseFor(page, 'POST', '/api/auth/login'),
    page.getByRole('button', { name: '로그인', exact: true }).click(),
  ])
  expect(response.status()).toBe(200)
  const { accessToken } = await response.json()
  await expect(page).not.toHaveURL(/\/login$/)
  return bearer(accessToken)
}

function nearbyMonth(month: string, offset: number) {
  const [year, number] = month.split('-').map(Number)
  return new Date(Date.UTC(year, number - 1 + offset, 1)).toISOString().slice(0, 7)
}

function monthEnd(month: string) {
  const [year, number] = month.split('-').map(Number)
  return new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10)
}

function spendRows(page: Page) {
  return page.getByRole('list', { name: '선택 월 기타 지출' }).getByRole('listitem')
}

async function recordExpense(page: Page, date: string, amount: string) {
  const form = page.getByRole('form', { name: '수입·기타 지출 기록' })
  await form.getByRole('radio', { name: '식비', exact: true }).click()
  await form.getByLabel('날짜').fill(date)
  await form.getByLabel('금액 (원)').fill(amount)
  const [response] = await Promise.all([
    responseFor(page, 'POST', expenses),
    form.getByRole('button', { name: '기록하기', exact: true }).click(),
  ])
  expect(response.status()).toBe(201)
  await expect(spendRows(page)).toHaveCount(1)
}

test('가계부는 회원별로 저장되고 서버 재시작과 인접 월의 고정 지출 재요청 뒤에도 정확하다', async ({ page, browser, baseURL, spring }) => {
  const origin = baseURL!
  await restrictExternalRequests(page, origin)
  const other = await browser.newPage({ baseURL, timezoneId: timeZone })
  await restrictExternalRequests(other, origin)
  const owner = member('테스트 첫 회원')
  const neighbor = member('테스트 둘째 회원')
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  const current = date.slice(0, 7)
  const previous = nearbyMonth(current, -1)
  const next = nearbyMonth(current, 1)
  const query = (month: string) => new URLSearchParams({ month, timeZone }).toString()

  try {
    const { headers: ownerHeaders, expenseId } = await test.step('첫 회원이 가입하고 지출을 작성·수정한다', async () => {
      const headers = await signup(page, owner, spring.emailCode)
      await page.goto(spendPage)
      await recordExpense(page, date, '17850')
      await expect(spendRows(page)).toContainText(['17,850원'])
      const saved = await page.request.get(`${expenses}?${query(current)}`, { headers })
      expect(saved.status()).toBe(200)
      const [expense] = await saved.json()
      expect(expense).toMatchObject({ date, cat: '식비', amount: 17850 })

      await spendRows(page).locator('summary').click()
      await spendRows(page).getByRole('button', { name: '수정', exact: true }).click()
      const form = page.getByRole('form', { name: '수입·기타 지출 기록' })
      await form.getByLabel('금액 (원)').fill('23100')
      const [edited] = await Promise.all([
        responseFor(page, 'PUT', `${expenses}/${expense.id}`),
        form.getByRole('button', { name: '저장', exact: true }).click(),
      ])
      expect(edited.status()).toBe(204)
      await expect(spendRows(page)).toContainText(['23,100원'])
      return { headers, expenseId: String(expense.id) }
    })

    const neighborHeaders = await test.step('두 번째 회원에게 첫 회원의 기록이 보이지 않고 수정도 거절된다', async () => {
      const headers = await signup(other, neighbor, spring.emailCode)
      await other.goto(spendPage)
      await expect(other.getByText('이 달에는 기록이 없어요.')).toBeVisible()
      const listed = await other.request.get(`${expenses}?${query(current)}`, { headers })
      expect(listed.status()).toBe(200)
      expect(await listed.json()).toEqual([])
      const denied = await other.request.put(`${expenses}/${expenseId}?${query(current)}`, {
        headers, data: { date, cat: '식비', amount: 1 },
      })
      expect(denied.status()).toBe(404)
      await recordExpense(other, date, '8640')
      await expect(spendRows(other)).toContainText(['8,640원'])
      await page.reload()
      await expect(spendRows(page)).toContainText(['23,100원'])
      return headers
    })

    const checkBills = async (month: string, paid: boolean, managementFee = '50,000원') => {
      await expect(page.getByLabel('조회 월')).toHaveValue(month)
      const rows = page.getByRole('list', { name: '선택 월 고정 지출' }).getByRole('listitem')
      await expect(rows).toHaveCount(2)
      const rent = rows.filter({ has: page.locator('b').filter({ hasText: /^월세$/ }) })
      const fee = rows.filter({ has: page.locator('b').filter({ hasText: /^관리비$/ }) })
      await expect(rent).toContainText('550,000원')
      await expect(fee).toContainText(managementFee)
      await expect(rent).toContainText(`${paid ? '납부 완료' : '미납'} · 납부 기한: ${monthEnd(month)}`)
      return { rent, fee }
    }

    await test.step('지난달과 이번 달의 월세·관리비를 각각 등록하고 지난달 월세를 납부 처리한다', async () => {
      const home = await page.request.put('/api/me/home-info', { headers: ownerHeaders, data: {
        kind: 'monthly', deposit: 10_000_000, rent: 550_000, rentDay: 31, mgmtIncluded: false, mgmtFee: 50_000,
        contractFee: 0, moveIn: previous, contractEnd: next, homeAddress: '서울특별시 종로구',
      } })
      expect(home.status()).toBe(200)
      await page.goto(`${billsPage}?month=${previous}`)
      const { rent, fee } = await checkBills(previous, false)
      await rent.locator('summary').click()
      await rent.getByRole('button', { name: '납부 완료', exact: true }).click()
      await checkBills(previous, true)
      await fee.locator('summary').click()
      await fee.getByRole('button', { name: '납부 완료', exact: true }).click()
      await expect(fee).toContainText('납부 완료 · 납부 기한')
      await page.getByLabel('조회 월').fill(current)
      await checkBills(current, false)
    })

    await test.step('가계부에서 계약 관리비 편집 폼을 열어 현재 월의 미납 관리비를 갱신한다', async () => {
      const { rent, fee } = await checkBills(current, false)
      await expect(page.getByRole('heading', { name: '전세 대출 이자', exact: true })).toHaveCount(0)
      const rentSettings = rent.getByLabel('월세 고정 지출 설정', { exact: true })
      await rentSettings.click()
      await expect(rent.getByRole('button', { name: '계약 관리비 수정', exact: true })).toHaveCount(0)
      await rentSettings.click()

      const openEditor = fee.getByRole('button', { name: '계약 관리비 수정', exact: true })
      await expect(openEditor).toBeHidden()
      await fee.getByLabel('관리비 고정 지출 설정', { exact: true }).click()
      await expect(openEditor).toBeVisible()
      await openEditor.click()
      const editor = page.getByRole('dialog', { name: '계약 관리비 수정', exact: true })
      const amount = editor.getByLabel('관리비 (원, 매달)', { exact: true })
      await expect(amount).toHaveValue('50,000')
      await amount.fill('61000')
      await page.keyboard.press('Escape')
      await expect(editor).toBeHidden()
      await expect(openEditor).toBeFocused()

      await openEditor.click()
      await expect(amount).toHaveValue('50,000')
      await amount.fill('62000')
      const [saved] = await Promise.all([
        responseFor(page, 'PUT', '/api/me/home-info'),
        editor.getByRole('button', { name: '저장', exact: true }).click(),
      ])
      expect(saved.status()).toBe(200)
      await expect(editor).toBeHidden()
      await expect(page.getByText('계약 정보를 저장했어요.')).toBeVisible()
      await checkBills(current, false, '62,000원')
    })

    await test.step('전세 대출 카드는 데스크톱과 모바일에서 월별 고정 지출 위에 표시된다', async () => {
      const home = await other.request.put('/api/me/home-info', { headers: neighborHeaders, data: {
        kind: 'jeonse', deposit: 0, rent: 0, rentDay: 25, mgmtIncluded: false, mgmtFee: 0,
        contractFee: 40_000_000, moveIn: previous, contractEnd: next,
        loan: { principal: 24_000_000, annualRate: 3, paymentDay: 25, startDate: `${current}-01` },
      } })
      expect(home.status()).toBe(200)
      await other.goto(`${billsPage}?month=${current}`)
      const monthTitle = `${Number(current.slice(5))}월 고정 지출`
      const loan = other.getByRole('article').filter({ has: other.getByRole('heading', { name: '전세 대출 이자', exact: true }) })
      // 2026-12-05 가계부 리디자인: 달은 머리의 '조회 월', 고정 지출 내용은 '카테고리 분석' 칸,
      // 기록 폼은 넓은 화면에서 오른쪽 '고정 지출 기록' 칸 · 좁은 화면에서 '＋ 고정 지출 기록' 버튼으로 여는 시트
      const monthly = other.getByRole('region', { name: '카테고리 분석' })
      const recording = other.getByRole('region', { name: '고정 지출 기록' })
      const openRecording = other.getByRole('button', { name: '고정 지출 기록', exact: true })
      await expect(loan.getByRole('button', { name: '대출 정보 수정' })).toBeVisible()
      await expect(loan).toContainText('60,000원')
      await expect(other.getByLabel('조회 월')).toHaveValue(current)
      await expect(monthly).toContainText(monthTitle)
      for (const width of [1280, 390]) {
        await other.setViewportSize({ width, height: 900 })
        await expect(width === 1280 ? recording : openRecording).toBeVisible()
        const [loanBox, monthBox] = await Promise.all([loan.boundingBox(), monthly.boundingBox()])
        if (!loanBox || !monthBox) throw new Error('고정 지출의 카드 위치를 확인할 수 없어요.')
        expect(loanBox.y + loanBox.height).toBeLessThan(monthBox.y)
        expect(loanBox.x).toBeCloseTo(monthBox.x)
        if (width === 1280) {
          const recordingBox = await recording.boundingBox()
          if (!recordingBox) throw new Error('고정 지출 기록 칸 위치를 확인할 수 없어요.')
          expect(recordingBox.x).toBeGreaterThan(monthBox.x + monthBox.width)
          expect(recordingBox.y).toBeGreaterThan(loanBox.y + loanBox.height)
        } else {
          // 좁은 화면: 대출 카드와 고정 지출 내용이 같은 폭, 기록 폼은 화면에 펼쳐 두지 않고 버튼으로 엶
          expect(loanBox.width).toBeCloseTo(monthBox.width)
          await expect(recording).toHaveCount(0)
        }
      }
    })

    await test.step('Spring 재시작 뒤 재로그인하고 동일 월 재요청에 금액·납부 상태가 보존되는지 확인한다', async () => {
      await spring.restart()
      const fresh = await browser.newPage({ baseURL, timezoneId: timeZone })
      try {
        await restrictExternalRequests(fresh, origin)
        const headers = await login(fresh, owner)
        await fresh.goto(spendPage)
        await fresh.getByLabel('조회 월').fill(current)
        await expect(spendRows(fresh)).toHaveCount(1)
        await expect(spendRows(fresh)).toContainText(['23,100원'])

        for (const month of [previous, current]) {
          const retries = await Promise.all([1, 2].map(() => fresh.request.post(`${bills}/auto-register?${query(month)}`, { headers })))
          expect(retries.map((response) => response.status())).toEqual([204, 204])
          const result = await fresh.request.get(`${bills}?${query(month)}`, { headers })
          expect(result.status()).toBe(200)
          expect(await result.json()).toMatchObject({ month,
            housingItems: [{ name: '월세', amount: 550_000, snapshot: true, paid: month === previous }],
            items: [{ name: '관리비', amount: month === previous ? 50_000 : 62_000, snapshot: true, paid: month === previous }],
          })
        }
        const future = await fresh.request.post(`${bills}/auto-register?${query(next)}`, { headers })
        expect(future.status()).toBe(400)
      } finally {
        await fresh.close()
      }
    })
  } finally {
    await other.close()
  }
})
