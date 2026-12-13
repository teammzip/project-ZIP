import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

function load(path, dependencies, globals = {}) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {}
  vm.runInNewContext(outputText, { exports, require: (name) => dependencies[name], ...globals })
  return exports
}

/** 응답 모양 → 화면 모양 변환 (서버 요청 없음) */
const responses = load('../src/features/community/serverResponses.ts', {})

function apiWith(client, uploads = []) {
  const uploadFile = async (file) => {
    uploads.push(file)
    return { id: `up${uploads.length}`, name: file.name, type: file.type, size: file.size, url: `/api/files/content/up${uploads.length}` }
  }
  const dependencies = { '@/lib/apiClient': { apiClient: client, uploadFile }, './attachments': { PHOTO_TYPES: ['image/jpeg', 'image/png'] }, './serverResponses': responses }
  return load('../src/features/community/server.ts', dependencies, { fetch, File }).communityApi
}

const summary = {
  id: '10', region: { id: '2', name: '서울특별시 마포구' }, category: 'TIP', title: '사진 글',
  preview: '본문 전체를 보존해요', author: { id: '1', nickname: '마포주민' },
  mine: true, createdAt: '2026-12-12T01:00:00Z', updatedAt: '2026-12-12T02:00:00Z',
  views: 12, likes: 3, liked: true, reported: false, homeTip: false, commentCount: 1,
  thumbnail: '/api/files/content/photo',
}
const detail = {
  ...summary,
  body: '[사진 1]\n[가운데]\n본문 전체를 보존해요\n[/가운데]',
  attachments: [{ id: '50', name: 'photo.png', type: 'image/png', size: 1000, url: summary.thumbnail }],
  comments: [{ id: '70', author: { id: '2', nickname: '이웃' }, body: '확인했어요', mine: false,
    reported: true, staff: false, parentId: null, createdAt: '2026-12-12T02:00:00Z' }],
}

test('댓글 등록은 답글 ID를 선택해 보내고 수정은 본문만 보낸다', async () => {
  const writes = []
  const save = (method) => async (path, body) => {
    writes.push({ method, path, body: JSON.parse(JSON.stringify(body)) })
    return { data: detail.comments[0] }
  }
  const api = apiWith({ post: save('POST'), patch: save('PATCH') })
  await api.addComment(10, '첫 댓글')
  await api.addComment(10, '답글', '70')
  await api.updateComment('71', '수정한 답글')
  assert.deepEqual(writes, [
    { method: 'POST', path: '/posts/10/comments', body: { body: '첫 댓글' } },
    { method: 'POST', path: '/posts/10/comments', body: { body: '답글', parentId: '70' } },
    { method: 'PATCH', path: '/comments/71', body: { body: '수정한 답글' } },
  ])
})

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
    assert.equal(post.body, summary.preview)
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
  const draft = { cat: '꿀팁', title: summary.title, body: detail.body, attachments: [] }
  for (const post of [await api.post(10), await api.create(draft), await api.update(10, draft)]) {
    assert.equal(post.comments[0].id, '70')
    assert.equal(post.comments[0].text, '확인했어요')
    assert.equal(post.comments[0].reported, true)
    assert.equal(post.attachments[0].id, '50')
    assert.equal(post.attachments[0].data, summary.thumbnail)
  }
  assert.deepEqual(JSON.parse(JSON.stringify(writes)), ['/posts', '/posts/10'].map((path) => ({
    path, body: { category: 'TIP', title: summary.title, body: detail.body, attachmentIds: [] },
  })))
})

test('사진과 댓글이 없는 상세는 빈 배열로 변환한다', async () => {
  const api = apiWith({ get: async () => ({ data: { ...summary, body: detail.body, thumbnail: null, attachments: [], comments: [] } }) })
  const post = await api.post(10)
  assert.equal(post.thumbnail, undefined)
  assert.equal(post.attachments.length, 0)
  assert.equal(post.comments.length, 0)
})

test('새 사진은 공통 업로드로 먼저 올리고, 이미 올린 사진은 id 그대로 순서를 지켜 보낸다', async () => {
  const writes = [], uploads = []
  const api = apiWith({ post: async (path, body) => { writes.push(body); return { data: detail } } }, uploads)
  const png = 'data:image/png;base64,iVBORw0KGgo='
  await api.create({ cat: '자유', title: '사진', body: '본문', attachments: [
    { id: '50', name: 'old.png', type: 'image/png', size: 1, data: '/api/files/content/50' },
    { name: 'new.png', type: 'image/png', size: 8, data: png },
  ] })
  assert.equal(uploads.length, 1)
  assert.equal(uploads[0].name, 'new.png')
  assert.equal(uploads[0].type, 'image/png')
  assert.deepEqual(JSON.parse(JSON.stringify(writes[0].attachmentIds)), ['50', 'up1'])
  assert.equal(writes[0].category, 'FREE')
})

test('사진이 아닌 첨부는 올리기 전에 거절한다', async () => {
  const uploads = []
  const api = apiWith({ post: async () => assert.fail('저장 요청을 보내면 안 됨') }, uploads)
  await assert.rejects(api.create({ cat: '자유', title: 't', body: 'b', attachments: [{ name: 'a.pdf', type: 'application/pdf', size: 1, data: 'data:application/pdf;base64,AA==' }] }), /사진\(JPEG · PNG\)만/)
  assert.equal(uploads.length, 0)
})

test('응답 변환: 쪽 정보 보존 · 답글 부모 없음은 undefined · 모르는 분류 코드는 그대로', () => {
  const page = responses.toPostPage({ items: [summary], hasNext: false, suggestedQuery: '사진' })
  assert.equal(page.hasNext, false)
  assert.equal(page.suggestedQuery, '사진')
  assert.equal(page.items[0].cat, '꿀팁')
  assert.equal(responses.toComment(detail.comments[0]).parentId, undefined)
  assert.equal(responses.toComment({ ...detail.comments[0], parentId: '69', staff: true }).parentId, '69')
  assert.equal(responses.categoryName('NOTICE'), 'NOTICE')
  assert.equal(responses.CATEGORY_CODE['동네'], 'TOWN')
})
