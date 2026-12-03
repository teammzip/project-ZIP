import { expect, test, type Page } from '@playwright/test'

// 내 정보: 가계부의 "내 집 정보에서 수정" 링크(?sheet=home)는 내 집 정보 창을 바로 열고,
// "알림 받기" 줄을 누르면 종류별 알림 스위치가 펼쳐져 바꾼 종류만 서버에 저장한다 (V12)
const user = { id: '1', username: 'member01', nickname: '청소고수', address: '', provider: 'email', role: 'USER', firstLogin: false, warnCount: 0, banCount: 0 }
const allOn = { event: true, rent: true, comment: true, notice: true, support: true, moderation: true }

async function signIn(page: Page) {
  const token = 'fixture.' + Buffer.from(JSON.stringify({ sid: user.id })).toString('base64url') + '.token'
  await page.addInitScript(({ user, token }) => {
    sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
  }, { user, token })
}

async function serve(page: Page, patches: unknown[]) {
  let types = { ...allOn }
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
    if (url.pathname === '/api/me/home-info') {
      return route.fulfill({ json: {
        settings: { rent: 0, rentDay: 15, moveIn: '', contractEnd: '', homeAddress: '', notiOn: true, notiTypes: types },
        contract: null, loan: null, loanDraft: null, charges: [], managementBill: null,
      } })
    }
    if (url.pathname === '/api/me/settings/notifications' && route.request().method() === 'PATCH') {
      const body = route.request().postDataJSON()
      patches.push(body)
      types = { ...types, ...body.notiTypes }
      return route.fulfill({ json: { notiOn: true, notiTypes: types } })
    }
    return route.fulfill({ status: 404, json: {} })
  })
}

test('?sheet=home 으로 들어오면 내 집 정보 창이 바로 열리고, 닫으면 주소에서 sheet 가 빠진다', async ({ page }) => {
  await signIn(page)
  await serve(page, [])
  await page.goto('/my/settings?sheet=home')
  const dialog = page.getByRole('dialog', { name: '내 집 정보' })
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/my\/settings$/)
})

test('알림 받기를 펼치면 종류별 스위치와 오는 경우가 보이고, 바꾼 종류만 저장한다', async ({ page }) => {
  await signIn(page)
  const patches: unknown[] = []
  await serve(page, patches)
  await page.goto('/my/settings')
  const expand = page.getByRole('button', { name: /알림 받기/ })
  await expect(expand).toHaveAttribute('aria-expanded', 'false')
  await expand.click()
  await expect(expand).toHaveAttribute('aria-expanded', 'true')

  const list = page.getByRole('list', { name: '알림 종류별 받기' })
  await expect(list.getByRole('listitem')).toHaveCount(6)
  await expect(list).toContainText('3일 전 오전 9시')
  await expect(page.getByRole('list', { name: '모든 알림에 공통인 규칙' })).toContainText('휴대폰 푸시')

  const comment = page.getByRole('checkbox', { name: '댓글 · 답글 알림 받기' })
  await expect(comment).toBeChecked()
  await comment.click()
  await expect(comment).not.toBeChecked()
  await expect(page.getByRole('status').filter({ hasText: '댓글 · 답글 알림을 껐어요.' })).toBeVisible()
  expect(patches).toEqual([{ notiTypes: { comment: false } }])
  await expect(page.getByRole('checkbox', { name: '일정 · 기념일 알림 받기' })).toBeChecked()
})
