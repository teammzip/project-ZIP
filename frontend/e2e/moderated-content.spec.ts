import { expect, test, type Page } from '@playwright/test'

// 운영 조치 알림(/my/settings?sheet=sanctions)에서 여는 받은 경고 · 정지 내역 창: 운영자가 숨기거나 지운 내 글 · 댓글 · 리뷰도 보여 준다
const user = { id: '1', username: 'member01', nickname: '청소고수', address: '', provider: 'email', role: 'USER', firstLogin: false, warnCount: 1, banCount: 0 }

async function signIn(page: Page) {
  const token = 'fixture.' + Buffer.from(JSON.stringify({ sid: user.id })).toString('base64url') + '.token'
  await page.addInitScript(({ user, token }) => {
    sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
  }, { user, token })
}

async function serve(page: Page, moderated: unknown[]) {
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
    if (url.pathname === '/api/me/sanctions') {
      return route.fulfill({ json: [{ id: '7', type: 'WARNING', days: null, reason: '도배', at: '2026-11-01T01:00:00Z', revoked: false }] })
    }
    if (url.pathname === '/api/me/moderated-content') return route.fulfill({ json: moderated })
    return route.fulfill({ status: 404, json: {} })
  })
}

test('내역 창에 운영자가 숨기거나 지운 글 · 댓글 · 리뷰를 보여 주고, 아직 보이는 글의 댓글만 글로 잇는다', async ({ page }) => {
  await signIn(page)
  await serve(page, [
    { type: 'REVIEW', action: 'DELETED', text: '불친절해요', placeName: '카페', postId: null, postVisible: false, reason: null, at: '2026-11-04T01:00:00Z' },
    { type: 'POST', action: 'HIDDEN', text: '신고로 숨겨진 글', placeName: null, postId: '42', postVisible: false, reason: '신고 처리로 숨김', at: '2026-11-03T01:00:00Z' },
    { type: 'COMMENT', action: 'DELETED', text: '운영자가 지운 댓글', placeName: null, postId: '43', postVisible: true, reason: '도배', at: '2026-11-02T01:00:00Z' },
  ])

  await page.goto('/my/settings?sheet=sanctions')
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('도배', { exact: true })).toBeVisible()
  const section = dialog.getByRole('region', { name: '운영자가 숨기거나 지운 내 글 · 댓글 · 리뷰' })
  const rows = section.getByRole('listitem')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0)).toContainText('장소 리뷰 삭제')
  await expect(rows.nth(0)).toContainText('불친절해요')
  await expect(rows.nth(0)).toContainText('카페')
  await expect(rows.nth(1)).toContainText('글 숨김')
  await expect(rows.nth(1)).toContainText('사유: 신고 처리로 숨김')
  await expect(rows.nth(1).getByRole('link')).toHaveCount(0)
  await expect(rows.nth(2)).toContainText('댓글 삭제')
  await expect(rows.nth(2).getByRole('link', { name: '댓글이 달린 글 보기' })).toHaveAttribute('href', '/community?post=43')
})

test('숨기거나 지운 글이 없으면 빈 안내를 보여 준다', async ({ page }) => {
  await signIn(page)
  await serve(page, [])
  await page.goto('/my/settings?sheet=sanctions')
  const section = page.getByRole('dialog').getByRole('region', { name: '운영자가 숨기거나 지운 내 글 · 댓글 · 리뷰' })
  await expect(section.getByText('숨기거나 지운 글이 없어요.')).toBeVisible()
})
