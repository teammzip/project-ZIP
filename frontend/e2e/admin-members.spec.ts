import { expect, test, type Page } from '@playwright/test'

const admin = { id: '9000', username: 'admin01', nickname: '운영자', address: '', provider: 'email', role: 'ADMIN', firstLogin: false }
const member = (id: number) => ({
  id: String(id), nickname: '회원' + id, username: 'member' + id, provider: 'EMAIL', joinedAt: '2026-01-01',
  posts: 0, comments: 0, warns: 0, bans: 0, status: 'ACTIVE', until: null, permanent: false,
})
const rows = Array.from({ length: 1001 }, (_, i) => member(i + 1))
const author = rows[1000]
const post = {
  id: '42', region: { id: '1', name: '마포구' }, category: 'FREE', title: '신고된 게시글', body: '게시글 본문',
  author: { id: author.id, nickname: author.nickname }, createdAt: '2026-11-29T00:00:00Z', commentCount: 0, likes: 0,
}

async function setUpAdmin(page: Page) {
  const token = 'fixture.' + Buffer.from(JSON.stringify({ sid: admin.id })).toString('base64url') + '.token'
  await page.addInitScript(({ admin, token }) => {
    sessionStorage.setItem('zip-auth', JSON.stringify({ user: admin, token }))
  }, { admin, token })
}

test('회원 목록은 현재 페이지만 요청하고 페이지·검색·필터·기록을 서버에 연결한다', async ({ page }) => {
  await setUpAdmin(page)
  const queries: Record<string, string>[] = []
  const histories: string[] = []
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/auth/me') return route.fulfill({ json: admin })
    if (url.pathname === '/api/admin/stats') return route.fulfill({ json: { members: 1001, suspended: 0, totalBans: 0, totalWarns: 1, posts: 0, comments: 0 } })
    if (url.pathname === '/api/admin/posts') return route.fulfill({ json: { items: [], hasNext: false } })
    if (url.pathname === '/api/admin/reports') return route.fulfill({ json: [] })
    if (url.pathname === '/api/admin/members/51/sanctions') {
      histories.push(url.pathname)
      return route.fulfill({ json: [{ id: '3', type: 'WARNING', days: null, reason: '두 번째 페이지의 기록', startsAt: '2026-11-29T00:00:00Z' }] })
    }
    if (url.pathname === '/api/admin/members') {
      const params = Object.fromEntries(url.searchParams)
      queries.push(params)
      const offset = Number(params.page) * 50
      const filtered = rows.filter((row) => (!params.q || row.username.includes(params.q)) && !params.status)
      return route.fulfill({ json: { items: filtered.slice(offset, offset + 50), hasNext: filtered.length > offset + 50 } })
    }
    return route.fulfill({ status: 404, json: {} })
  })

  await page.goto('/admin')
  const table = page.getByRole('table')
  await expect(table.getByRole('row')).toHaveCount(51)
  expect(queries).toEqual([{ page: '0', sort: 'activity' }])
  await expect(page.getByText('전체 회원', { exact: true }).locator('..')).toContainText('1001')
  await page.getByRole('checkbox', { name: '현재 페이지 전체 선택' }).check()
  await expect(page.getByText('선택 50명')).toBeVisible()
  const next = page.getByRole('button', { name: '다음 페이지' })
  const previous = page.getByRole('button', { name: '이전 페이지' })
  await next.click()
  await expect(page.getByText('2페이지', { exact: true })).toBeVisible()
  const secondPageRow = table.getByRole('row').filter({ has: page.getByRole('cell', { name: '회원51', exact: true }) })
  await expect(secondPageRow).toBeVisible()
  expect(queries.at(-1)).toEqual({ page: '1', sort: 'activity' })
  await expect(page.getByText('선택 50명')).toHaveCount(0)
  await secondPageRow.getByRole('button', { name: '기록', exact: true }).click()
  await expect(table.getByText('두 번째 페이지의 기록', { exact: false })).toBeVisible()
  expect(histories).toHaveLength(1)
  await previous.click()
  await expect(table.getByRole('cell', { name: '회원1', exact: true })).toBeVisible()
  await next.click()
  await expect(table.getByRole('cell', { name: '회원51', exact: true })).toBeVisible()

  await page.getByRole('searchbox', { name: '회원 검색' }).fill('member1001')
  await expect(table.getByRole('cell', { name: '회원1001', exact: true })).toBeVisible()
  expect(queries.at(-1)).toEqual({ page: '0', sort: 'activity', q: 'member1001' })
  await expect(previous).toBeDisabled()
  await expect(next).toBeDisabled()
  await page.getByLabel('상태', { exact: true }).selectOption('TEMPORARY')
  await expect(table.getByText('해당하는 회원이 없어요.')).toBeVisible()
  await page.getByLabel('정렬', { exact: true }).selectOption('warns')
  await page.getByRole('spinbutton', { name: /정지/ }).fill('2')
  await page.getByRole('spinbutton', { name: /경고/ }).fill('1')
  await expect.poll(() => queries.at(-1)).toEqual({ page: '0', sort: 'warns', q: 'member1001', status: 'TEMPORARY', minBans: '2', minWarns: '1' })
})

test('신고 화면은 회원 목록 밖 작성자의 제재를 조회하고 회원 ID로 경고한다', async ({ page }) => {
  await setUpAdmin(page)
  const lookups: string[][] = []
  const sanctions: unknown[] = []
  let listRequests = 0
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/auth/me') return route.fulfill({ json: admin })
    if (path === '/api/admin/stats') return route.fulfill({ json: { members: 1001, suspended: 0, totalBans: 2, totalWarns: 3, posts: 1, comments: 0 } })
    if (path === '/api/admin/posts' && request.method() === 'GET') return route.fulfill({ json: { items: [post], hasNext: false } })
    if (path === '/api/admin/reports') return route.fulfill({ json: [{
      id: '6', targetType: 'POST', targetId: '42', postId: '42', target: { title: post.title, author: author.nickname, deleted: false },
      reason: 'SPAM', detail: '', reporter: { id: '1', nickname: '신고자' }, status: 'RECEIVED', createdAt: post.createdAt,
    }] })
    if (path === '/api/admin/members') {
      listRequests++
      return route.fulfill({ json: { items: rows.slice(0, 50), hasNext: true } })
    }
    if (path === '/api/admin/members/lookup') {
      lookups.push(request.postDataJSON().nicknames)
      return route.fulfill({ json: [{ ...author, warns: 3, bans: 2 }] })
    }
    if (path === '/api/admin/posts/42' && request.method() === 'DELETE') return route.fulfill({ status: 204 })
    if (path === '/api/admin/members/1001/sanctions' && request.method() === 'POST') {
      sanctions.push(request.postDataJSON())
      return route.fulfill({ json: { ...author, warns: 4, bans: 2 } })
    }
    return route.fulfill({ status: 404, json: {} })
  })

  await page.goto('/admin')
  await expect(page.getByRole('cell', { name: '회원1', exact: true })).toBeVisible()
  expect(lookups).toEqual([])
  await page.getByRole('button', { name: '신고 관리', exact: false }).click()
  const report = page.getByRole('article').filter({ hasText: post.title })
  await expect(report).toContainText('경고 3회 · 정지 2회')
  expect(lookups).toEqual([[author.nickname]])
  await report.getByRole('button', { name: '글 삭제' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('checkbox', { name: /경고도 줄래요/ }).check()
  await dialog.getByRole('textbox', { name: '경고 사유' }).fill('운영 정책 위반')
  await dialog.getByRole('button', { name: '삭제하고 경고', exact: true }).click()
  await expect.poll(() => sanctions).toEqual([{ type: 'WARNING', reason: '운영 정책 위반' }])
  expect(listRequests).toBe(1)
})
