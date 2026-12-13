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
    if (url.pathname === '/api/admin/reports/counts') return route.fulfill({ json: { pending: 0, done: 0 } })
    if (url.pathname === '/api/admin/reports') return route.fulfill({ json: { items: [], hasNext: false } })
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

test('신고 화면은 게시글 목록 없이 대상 상세를 읽고 회원 ID로 경고한다', async ({ page }) => {
  await setUpAdmin(page)
  const lookups: string[][] = []
  const sanctions: unknown[] = []
  let listRequests = 0
  let postListRequests = 0
  const postRequests: string[] = []
  let reportListRequests = 0
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/auth/me') return route.fulfill({ json: admin })
    if (path === '/api/admin/stats') return route.fulfill({ json: { members: 1001, suspended: 0, totalBans: 2, totalWarns: 3, posts: 1, comments: 0 } })
    if (path === '/api/admin/posts' && request.method() === 'GET') {
      postListRequests++
      return route.fulfill({ json: { items: [], hasNext: false } })
    }
    if (path === '/api/admin/reports/counts') return route.fulfill({ json: { pending: 1, done: 0 } })
    if (path === '/api/admin/reports') reportListRequests++
    if (path === '/api/admin/reports') return route.fulfill({ json: { hasNext: false, items: [{
      id: '6', targetType: 'POST', targetId: '42', postId: '42', target: { title: post.title, author: author.nickname, deleted: false },
      reason: 'SPAM', detail: '', reporter: { id: '1', nickname: '신고자' }, status: 'RECEIVED', createdAt: post.createdAt,
    }] } })
    if (path === '/api/admin/members') {
      listRequests++
      return route.fulfill({ json: { items: rows.slice(0, 50), hasNext: true } })
    }
    if (path === '/api/admin/members/lookup') {
      lookups.push(request.postDataJSON().nicknames)
      return route.fulfill({ json: [{ ...author, warns: 3, bans: 2 }] })
    }
    if (path === '/api/admin/posts/42' && request.method() === 'DELETE') return route.fulfill({ status: 204 })
    if (path === '/api/admin/posts/42' && request.method() === 'GET') {
      postRequests.push(path)
      return route.fulfill({ json: { id: post.id, title: post.title, author: post.author, body: post.body, comments: [], attachments: [] } })
    }
    if (path === '/api/admin/members/1001/sanctions' && request.method() === 'POST') {
      sanctions.push(request.postDataJSON())
      return route.fulfill({ json: { ...author, warns: 4, bans: 2 } })
    }
    return route.fulfill({ status: 404, json: {} })
  })

  await page.goto('/admin')
  await expect(page.getByRole('cell', { name: '회원1', exact: true })).toBeVisible()
  expect(lookups).toEqual([])
  // 신고 목록은 신고 탭을 열기 전에는 받지 않고, 배지는 건수 조회로 보임
  await expect(page.getByRole('button', { name: /신고 관리\s*1/ })).toBeVisible()
  expect(reportListRequests).toBe(0)
  await page.getByRole('button', { name: '신고 관리', exact: false }).click()
  const report = page.getByRole('article').filter({ hasText: post.title })
  await expect(report).toContainText('경고 3회 · 정지 2회')
  expect(lookups).toEqual([[author.nickname]])
  expect(postRequests).toEqual([])
  await report.getByRole('button', { name: '글 삭제' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('checkbox', { name: /경고도 줄래요/ }).check()
  await dialog.getByRole('textbox', { name: '경고 사유' }).fill('운영 정책 위반')
  await dialog.getByRole('button', { name: '삭제하고 경고', exact: true }).click()
  await expect.poll(() => sanctions).toEqual([{ type: 'WARNING', reason: '운영 정책 위반' }])
  expect(listRequests).toBe(1)
  expect(postListRequests).toBe(0)
  expect(postRequests).toEqual(['/api/admin/posts/42'])
  expect(reportListRequests).toBeGreaterThan(0)
})

test('게시글 목록은 페이지와 검색을 서버에 맡기고 펼친 글의 상세만 읽는다', async ({ page }) => {
  await setUpAdmin(page)
  const queries: Record<string, string>[] = []
  const details: string[] = []
  const deleted: string[] = []
  const replies: string[] = []
  const secondId = '9007199254741011'
  const commentId = '9007199254741012'
  const postReportQueries: Record<string, string>[] = []
  const { body, ...summary } = post
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const request = route.request()
    const { pathname: path, searchParams } = new URL(request.url())
    if (path === '/api/auth/me') return route.fulfill({ json: admin })
    if (path === '/api/admin/stats') return route.fulfill({ json: { members: 1, suspended: 0, totalBans: 0, totalWarns: 0, posts: 2, comments: 1 } })
    if (path === '/api/admin/members') return route.fulfill({ json: { items: [], hasNext: false } })
    if (path === '/api/admin/reports/counts') return route.fulfill({ json: { pending: 0, done: 0 } })
    if (path === '/api/admin/reports') {
      if (searchParams.get('postId') !== secondId) return route.fulfill({ json: { items: [], hasNext: false } })
      // 펼친 글의 신고는 처리 상태와 상관없이 글 번호로 받음
      postReportQueries.push(Object.fromEntries(searchParams))
      return route.fulfill({ json: { hasNext: false, items: [{
        id: '7', targetType: 'POST', targetId: secondId, postId: secondId, target: { title: '이전 게시글', author: post.author.nickname, deleted: false },
        reason: 'SPAM', detail: '광고 링크', reporter: { id: '1', nickname: '신고자' }, status: 'DISMISSED', createdAt: post.createdAt,
      }] } })
    }
    if (path === '/api/admin/members/lookup') return route.fulfill({ json: [] })
    if (path === '/api/regions') return route.fulfill({ json: [{ id: '1', name: '마포구', parentId: null, level: 1 }] })
    if (path === '/api/admin/posts') {
      queries.push(Object.fromEntries(searchParams))
      const older = searchParams.get('page') === '1' || searchParams.has('q')
      const items = older ? [{ ...summary, id: secondId, title: '이전 게시글', reportCount: 1, commentCount: deleted.length && replies.length < 2 ? 0 : 1 }]
        : [{ ...summary, reportCount: 0 }]
      return route.fulfill({ json: { items, hasNext: !older } })
    }
    if (path === `/api/admin/posts/${secondId}`) {
      details.push(path)
      if (details.length === 1) return route.fulfill({ status: 503, json: {} })
      return route.fulfill({ json: { id: secondId, title: '이전 게시글', author: post.author, body,
        attachments: [{ id: '44', name: 'test.png', type: 'image/png', size: 10, url: '/api/files/content/test' }],
        comments: replies.length === 2 ? [{ id: '43', author: { id: admin.id, nickname: admin.nickname }, body: replies[1], staff: true, parentId: null }]
          : deleted.length ? [] : [{ id: commentId, author: post.author, body: '운영 안내 본문', staff: true, parentId: null }],
      } })
    }
    if (path === `/api/admin/comments/${commentId}` && request.method() === 'DELETE') {
      deleted.push(path)
      return route.fulfill({ status: 204 })
    }
    if (path === `/api/admin/posts/${secondId}/comments` && request.method() === 'POST') {
      replies.push(request.postDataJSON().body)
      return replies.length === 1 ? route.fulfill({ status: 503, json: { message: '댓글 저장 실패' } }) : route.fulfill({ status: 201, json: {} })
    }
    return route.fulfill({ status: 404, json: {} })
  })

  await page.goto('/admin')
  await page.getByRole('button', { name: '게시글 관리', exact: true }).click()
  await expect(page.getByRole('button', { name: post.title, exact: true })).toBeVisible()
  expect(details).toEqual([])
  await page.getByRole('button', { name: '다음 페이지' }).click()
  const row = page.getByRole('row').filter({ has: page.getByRole('button', { name: '이전 게시글', exact: true }) })
  await expect(row.getByRole('cell', { name: '1', exact: true })).toBeVisible()
  expect(queries.at(-1)).toEqual({ page: '1' })
  await row.getByRole('button', { name: '이전 게시글' }).click()
  await page.getByRole('button', { name: '다시 시도' }).click()
  await expect(page.getByText('운영 안내 본문')).toBeVisible()
  await expect(page.getByText('첨부 1개: test.png')).toBeVisible()
  await expect(page.getByText('🚨 신고 1건')).toBeVisible()
  await expect(page.getByText(/광고 링크/)).toBeVisible()
  expect(postReportQueries[0]).toEqual({ postId: secondId, page: '0', size: '50' })
  await page.getByRole('button', { name: '댓글 삭제', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: '삭제', exact: true }).click()
  await expect(page.getByText('댓글이 없어요.', { exact: true })).toBeVisible()
  expect(deleted).toEqual([`/api/admin/comments/${commentId}`])
  const reply = page.getByRole('textbox', { name: '운영자 댓글' })
  await reply.fill('다시 등록할 안내')
  await row.getByRole('button', { name: '이전 게시글' }).click()
  await row.getByRole('button', { name: '이전 게시글' }).click()
  await expect(reply).toHaveValue('다시 등록할 안내')
  await page.getByRole('button', { name: '등록', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: '댓글 저장 실패' })).toBeVisible()
  await expect(reply).toHaveValue('다시 등록할 안내')
  await page.getByRole('button', { name: '등록', exact: true }).click()
  await expect(page.getByText('다시 등록할 안내', { exact: true })).toBeVisible()
  await expect(reply).toHaveValue('')
  await page.getByRole('searchbox', { name: '게시글 검색' }).fill('작성자')
  await page.getByLabel('분류', { exact: true }).selectOption('자유')
  await page.getByLabel('동네', { exact: true }).selectOption('1')
  await page.getByRole('checkbox', { name: '신고된 글만' }).check()
  await expect.poll(() => queries.at(-1)).toEqual({ page: '0', q: '작성자', category: 'FREE', regionId: '1', reportedOnly: 'true' })
  await expect(page.getByRole('button', { name: '이전 페이지' })).toBeDisabled()
})

test('게시글 검색 조건을 페이지 이동·재시도·삭제 뒤에도 적용한다', async ({ page, baseURL }) => {
  await setUpAdmin(page)
  const requests: Record<string, string>[] = []
  const { body: _body, ...summary } = post
  const searchFilters = { q: '이사', category: 'FREE', regionId: '1', reportedOnly: 'true' }
  let secondPageUnavailable = true
  let removed = false
  await page.route((url) => url.origin !== baseURL, (route) => route.abort())
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    if (pathname === '/api/auth/me') return route.fulfill({ json: admin })
    if (pathname === '/api/admin/stats') return route.fulfill({ json: { members: 1, suspended: 0, totalBans: 0, totalWarns: 0, posts: 51, comments: 0 } })
    if (pathname === '/api/admin/members') return route.fulfill({ json: { items: [], hasNext: false } })
    if (pathname === '/api/admin/reports/counts') return route.fulfill({ json: { pending: 0, done: 0 } })
    if (pathname === '/api/admin/reports') return route.fulfill({ json: { items: [], hasNext: false } })
    if (pathname === '/api/admin/members/lookup') return route.fulfill({ json: [] })
    if (pathname === '/api/regions') return route.fulfill({ json: [{ id: '1', name: '마포구', parentId: null, level: 1 }] })
    if (pathname === '/api/admin/posts/43' && request.method() === 'DELETE') {
      removed = true
      return route.fulfill({ status: 204 })
    }
    if (pathname !== '/api/admin/posts') return route.fulfill({ status: 404, json: {} })
    requests.push(Object.fromEntries(searchParams))
    if (searchParams.get('page') === '1') {
      if (secondPageUnavailable) return route.fulfill({ status: 503, json: {} })
      return route.fulfill({ json: { items: removed ? [] : [{ ...summary, id: '43', title: '이사 두 번째 페이지', reportCount: 1 }], hasNext: false } })
    }
    if (searchParams.get('q') === '없는 검색어') {
      return route.fulfill({ json: { items: [], hasNext: false } })
    }
    const title = searchParams.has('q') ? '이사 첫 페이지' : '전체 게시글'
    return route.fulfill({ json: { items: [{ ...summary, title, reportCount: 1 }], hasNext: !removed } })
  })

  await page.goto('/admin')
  await page.getByRole('button', { name: '게시글 관리', exact: true }).click()
  await expect(page.getByRole('button', { name: '전체 게시글', exact: true })).toBeVisible()
  const search = page.getByRole('searchbox', { name: '게시글 검색' })
  await search.fill(' 이사 ')
  const category = page.getByLabel('분류', { exact: true })
  const region = page.getByLabel('동네', { exact: true })
  const reports = page.getByRole('checkbox', { name: '신고된 글만' })
  await category.selectOption('자유')
  await region.selectOption('1')
  await reports.check()
  await expect.poll(() => requests.at(-1)).toEqual({ ...searchFilters, page: '0' })
  await expect(page.getByRole('button', { name: '이사 첫 페이지', exact: true })).toBeVisible()

  await page.getByRole('button', { name: '다음 페이지' }).click()
  const listError = page.getByRole('alert').filter({ hasText: '게시글을 불러오지 못했어요.' })
  await expect(listError).toBeVisible()
  expect(requests.at(-1)).toEqual({ ...searchFilters, page: '1' })
  await expect(page.getByText('2페이지', { exact: true })).toBeVisible()
  secondPageUnavailable = false
  await listError.getByRole('button', { name: '다시 시도' }).click()
  const second = page.getByRole('row').filter({ has: page.getByRole('button', { name: '이사 두 번째 페이지', exact: true }) })
  await expect(second).toBeVisible()
  expect(requests.at(-1)).toEqual({ ...searchFilters, page: '1' })

  await second.getByRole('button', { name: '삭제', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: '삭제', exact: true }).click()
  await expect(page.getByRole('button', { name: '이사 첫 페이지', exact: true })).toBeVisible()
  await expect.poll(() => requests.at(-1)).toEqual({ ...searchFilters, page: '0' })
  await expect(page.getByRole('button', { name: '이전 페이지' })).toBeDisabled()
  await expect(page.getByRole('button', { name: '다음 페이지' })).toBeDisabled()

  await search.fill('없는 검색어')
  await expect(page.getByText('조건에 맞는 게시글이 없어요.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '조건 초기화' }).click()
  await expect(page.getByRole('button', { name: '전체 게시글', exact: true })).toBeVisible()
  await expect.poll(() => requests.at(-1)).toEqual({ page: '0' })
  await expect(search).toHaveValue('')
  await expect(category).toHaveValue('')
  await expect(region).toHaveValue('')
  await expect(reports).not.toBeChecked()
})
