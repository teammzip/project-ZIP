import { expect, test, type Page } from '@playwright/test'

const user = { id: '101', username: 'memo01', nickname: '메모 검증', address: '', provider: 'email', role: 'USER', firstLogin: false }
const token = `fixture.${Buffer.from(JSON.stringify({ sid: user.id })).toString('base64url')}.token`

function memo(id: number) {
  const timestamp = new Date(Date.UTC(2026, 11, id)).toISOString()
  return { id: String(id), title: `검증 메모 ${id}`, body: `미리보기 ${id}`, color: '노랑', pinned: id === 2,
    checklist: false, items: [], createdAt: timestamp, updatedAt: timestamp }
}

async function openHome(page: Page, origin: string, count: number, width: number) {
  const memos = Array.from({ length: count }, (_, i) => memo(i + 1))
  await page.setViewportSize({ width, height: 700 })
  await page.addInitScript(({ user, token }) => {
    sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
  }, { user, token })
  await page.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== origin) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
    if (url.pathname === '/api/me/home-memos') return route.fulfill({ json: { ids: count >= 3 ? ['3', '2', '1'] : null } })
    if (url.pathname === '/api/memos') {
      if (request.method() === 'POST') {
        const saved = { ...memo(memos.length + 1), ...request.postDataJSON() }
        memos.push(saved)
        return route.fulfill({ status: 201, json: saved })
      }
      return route.fulfill({ json: memos })
    }
    if (url.pathname === '/api/notifications') return route.fulfill({ json: { items: [], unreadCount: 0 } })
    if (['/api/events', '/api/event-categories', '/api/event-presets', '/api/memo-folders', '/api/notices/popups'].includes(url.pathname)) {
      return route.fulfill({ json: [] })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/')
}

test('모바일 홈 메모는 알림과 같은 창에서 모든 메모를 세로로 스크롤하고 선택한 메모를 연다', async ({ page, baseURL }) => {
  await openHome(page, baseURL!, 8, 390)
  await page.getByRole('button', { name: '알림 보기', exact: true }).click()
  const alerts = page.getByRole('dialog', { name: '알림', exact: true })
  await expect(alerts.getByRole('link', { name: '알림 전체 보기' })).toBeVisible()
  await alerts.getByRole('button', { name: '닫기', exact: true }).click()

  await page.getByRole('button', { name: '메모 8개 보기' }).click()
  const dialog = page.getByRole('dialog', { name: '메모', exact: true })
  const list = dialog.getByRole('list', { name: '메모 목록' })
  const rows = list.getByRole('listitem')
  await expect(rows).toHaveCount(8)
  await expect(rows.first()).toContainText('검증 메모 2')
  await expect(rows.nth(1)).toContainText('검증 메모 8')
  await expect(rows.last()).toContainText('검증 메모 1')
  await expect(dialog.getByRole('link', { name: '메모 전체 보기' })).toHaveAttribute('href', '/my/memo')
  expect(await list.evaluate((node) => {
    const [first, second] = Array.from(node.children, (row) => row.getBoundingClientRect())
    return node.scrollHeight > node.clientHeight && second.top >= first.bottom
  })).toBe(true)
  await rows.last().getByRole('button', { name: /검증 메모 1/ }).click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/my\/memo\?id=1$/)
  await expect(page.getByRole('textbox', { name: '메모 제목' })).toHaveValue('검증 메모 1')
})

test('모바일 빈 메모 창에서 빠른 메모를 저장하고 메모장으로 이동할 수 있다', async ({ page, baseURL }) => {
  await openHome(page, baseURL!, 0, 360)
  await page.getByRole('button', { name: '메모 0개 보기' }).click()
  const dialog = page.getByRole('dialog', { name: '메모', exact: true })
  await expect(dialog.getByText('아직 메모가 없어요.')).toBeVisible()
  await dialog.getByRole('textbox', { name: '빠른 메모' }).fill('홈에서 쓴 메모')
  const saved = page.waitForResponse((response) => response.url().endsWith('/api/memos') && response.request().method() === 'POST')
  await dialog.getByRole('button', { name: '메모 저장' }).click()
  expect((await saved).status()).toBe(201)
  await expect(dialog.getByRole('listitem')).toContainText('홈에서 쓴 메모')
  await expect(page.getByRole('button', { name: '메모 1개 보기' })).toHaveCount(1)
  await expect(dialog.getByText('아직 메모가 없어요.')).toHaveCount(0)
  await dialog.getByRole('link', { name: '메모 전체 보기' }).click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/my\/memo$/)
})

test('PC 홈 메모 창은 기존에 고른 세 장을 저장된 순서대로 보여 준다', async ({ page, baseURL }) => {
  await openHome(page, baseURL!, 8, 1280)
  await page.getByRole('button', { name: '메모 8개 보기' }).click()
  const dialog = page.getByRole('dialog', { name: '메모', exact: true })
  await expect(dialog.getByRole('article')).toHaveCount(3)
  await expect(dialog.getByRole('article').first()).toContainText('검증 메모 3')
  await expect(dialog.getByRole('article').last()).toContainText('검증 메모 1')
  await expect(dialog.getByRole('button', { name: '메모 고르기' })).toBeVisible()
})
