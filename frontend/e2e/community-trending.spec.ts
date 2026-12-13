import { expect, test } from '@playwright/test'

test('동네 이야기 순위는 피드와 별도로 조회하고 한국 시간 새해에 열린 화면도 바뀐다', async ({ page, baseURL }) => {
  const beforeMidnight = new Date('2026-12-31T14:58:00Z')
  await page.clock.install({ time: beforeMidnight })
  await page.setViewportSize({ width: 1280, height: 800 })
  const user = {
    id: '1', username: 'trendqa', nickname: '동네 검증', provider: 'email', role: 'USER', firstLogin: false,
    address: '서울 마포구', region: { id: '2', name: '마포구' }, regionVerifiedAt: beforeMidnight.toISOString(),
  }
  const token = `fixture.${Buffer.from(JSON.stringify({ sid: user.id })).toString('base64url')}.token`
  await page.addInitScript(({ user, token }) => {
    sessionStorage.setItem('zip-auth', JSON.stringify({ user, token }))
  }, { user, token })

  const post = (id: string, title: string, createdAt: string) => ({
    id, title, createdAt, preview: '검증 본문', body: '검증 본문', author: user, region: user.region, category: 'FREE', views: 2, likes: 1, commentCount: 1,
  })
  const feedPost = post('10', '피드에 먼저 받은 글', '2026-12-30T10:00:00Z')
  const december = post('11', '12월 반응이 많은 글', '2026-11-30T15:00:00Z')
  const january = post('12', '1월에 올라온 글', '2026-12-31T15:00:00Z')
  const trendingRequests: URLSearchParams[] = []
  let currentPosts = [december]
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== baseURL) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
    if (url.pathname === '/api/posts/trending') {
      trendingRequests.push(url.searchParams)
      return route.fulfill({ json: url.searchParams.has('q') ? [] : currentPosts })
    }
    if (url.pathname === '/api/posts') return route.fulfill({ json: { items: [feedPost], hasNext: false } })
    if (url.pathname === '/api/posts/search-terms') return route.fulfill({ json: { terms: [] } })
    if (url.pathname === '/api/posts/12') return route.fulfill({ json: january })
    if (url.pathname === '/api/posts/12/views') return route.fulfill({ json: { counted: true } })
    return route.fulfill({ status: 404, json: {} })
  })

  await page.goto('/community')
  const ranking = page.locator('section').filter({ has: page.getByRole('heading', { name: /지금 뜨는 동네 이야기/ }) })
  await expect(ranking.getByRole('heading')).toContainText('12월')
  await expect(ranking.getByRole('listitem')).toContainText(december.title)
  await expect(ranking.getByText(feedPost.title)).toHaveCount(0)
  expect(Object.fromEntries(trendingRequests[0])).toEqual({ scope: 'here' })

  currentPosts = [january]
  await page.clock.fastForward(120_000)
  await expect(ranking.getByRole('heading')).toContainText('1월')
  await expect(ranking.getByRole('listitem')).toContainText(january.title)
  await expect(ranking.getByText(december.title)).toHaveCount(0)

  const search = page.getByRole('searchbox', { name: '동네 이야기 검색' })
  await search.fill('검색 결과 없음')
  await expect(ranking.getByRole('status')).toHaveText('이번 달에 해당하는 이야기가 없어요.')
  expect(trendingRequests.at(-1)?.get('q')).toBe('검색 결과 없음')
  await search.clear()
  await ranking.getByRole('button', { name: new RegExp(january.title) }).click()
  await expect(page).toHaveURL(/post=12$/)
  await page.setViewportSize({ width: 390, height: 800 })
  await expect(ranking).toBeHidden()
})
