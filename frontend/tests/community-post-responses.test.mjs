import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

function apiWith(client) {
  const source = readFileSync(new URL('../src/features/community/server.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {}
  const dependencies = { '@/lib/apiClient': { apiClient: client }, './attachments': { PHOTO_TYPES: [] } }
  vm.runInNewContext(outputText, { exports, require: (name) => dependencies[name] })
  return exports.communityApi
}

const summary = {
  id: '10', region: { id: '2', name: '서울특별시 마포구' }, category: 'TIP', title: '사진 글',
  body: '[사진 1]\n[가운데]\n본문 전체를 보존해요\n[/가운데]', author: { id: '1', nickname: '마포주민' },
  mine: true, createdAt: '2026-12-12T01:00:00Z', updatedAt: '2026-12-12T02:00:00Z',
  views: 12, likes: 3, liked: true, reported: false, homeTip: false, commentCount: 1,
  thumbnail: '/api/files/content/photo',
}
const detail = {
  ...summary,
  attachments: [{ id: '50', name: 'photo.png', type: 'image/png', size: 1000, url: summary.thumbnail }],
  comments: [{ id: '70', author: { id: '2', nickname: '이웃' }, body: '확인했어요', mine: false,
    reported: true, staff: false, parentId: null, createdAt: '2026-12-12T02:00:00Z' }],
}

test('목록·내 글·인기 글·월간 순위는 본문과 썸네일을 보존하며 상세 배열 없이 변환한다', async () => {
  const calls = []
  const api = apiWith({ get: async (path, options) => {
    calls.push({ path, options })
    return { data: path === '/posts' || path === '/posts/mine'
      ? { items: [summary], hasNext: true, suggestedQuery: '사진 글' } : [summary] }
  } })
  const signal = new AbortController().signal
  const page = await api.posts('near', '꿀팁', ' 사진 ', 'relevance', 2, signal, '3')
  assert.equal(page.hasNext, true)
  assert.equal(page.suggestedQuery, '사진 글')
  assert.equal(calls[0].options.params.regionId, '3')
  assert.equal(calls[0].options.params.q, '사진')
  assert.equal(calls[0].options.params.category, 'TIP')
  const mine = await api.myPosts(0, signal)
  const popular = await api.popularPosts()
  const trending = await api.trendingPosts('near', '전체', '', signal)
  for (const post of [page.items[0], mine.items[0], popular[0], trending[0]]) {
    assert.equal(post.body, summary.body)
    assert.equal(post.thumbnail, summary.thumbnail)
    assert.equal(post.commentCount, 1)
    assert.equal(post.likes, 3)
    assert.equal(post.liked, true)
    assert.equal(post.comments.length, 0)
    assert.equal(post.attachments.length, 0)
  }
  assert.deepEqual(calls.map(({ path }) => path), ['/posts', '/posts/mine', '/posts/popular', '/posts/trending'])
})

test('상세 조회·등록·수정 응답에서 댓글과 첨부를 읽고 저장 요청을 유지한다', async () => {
  const writes = []
  const save = async (path, body) => { writes.push({ path, body }); return { data: detail } }
  const api = apiWith({ get: async () => ({ data: detail }), post: save, patch: save })
  const draft = { cat: '꿀팁', title: summary.title, body: summary.body, attachments: [] }
  for (const post of [await api.post(10), await api.create(draft), await api.update(10, draft)]) {
    assert.equal(post.comments[0].id, '70')
    assert.equal(post.comments[0].text, '확인했어요')
    assert.equal(post.comments[0].reported, true)
    assert.equal(post.attachments[0].id, '50')
    assert.equal(post.attachments[0].data, summary.thumbnail)
  }
  assert.deepEqual(JSON.parse(JSON.stringify(writes)), ['/posts', '/posts/10'].map((path) => ({
    path, body: { category: 'TIP', title: summary.title, body: summary.body, attachmentIds: [] },
  })))
})

test('사진과 댓글이 없는 상세는 빈 배열로 변환한다', async () => {
  const api = apiWith({ get: async () => ({ data: { ...summary, thumbnail: null, attachments: [], comments: [] } }) })
  const post = await api.post(10)
  assert.equal(post.thumbnail, undefined)
  assert.equal(post.attachments.length, 0)
  assert.equal(post.comments.length, 0)
})
