// 주소 찾기: 서버 모드는 백엔드만 부르고(브라우저 → Nominatim 직접 호출 없음), 실패는 서버 안내를 그대로 보여 줌
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const root = new URL('../src/', import.meta.url)
const code = ts.transpileModule(readFileSync(new URL('lib/geocode.ts', root), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
function setup({ isMockApi = false, post, fetch = async () => { throw new Error('브라우저가 직접 부름') } }) {
  const exports = {}
  vm.runInNewContext(code, {
    exports, URL, URLSearchParams, AbortSignal, Date, setTimeout, fetch,
    require: (name) => name === './apiMode' ? { isMockApi } : { apiClient: { post }, getErrorMessage: (error, fallback) => error.server ?? fallback },
  })
  return exports
}
const signal = () => new AbortController().signal

test('서버 모드는 주소를 URL이 아니라 본문으로 백엔드에 보낸다', async () => {
  const sent = []
  const api = setup({ post: async (...args) => { sent.push(args); return { data: [{ lat: '1' }] } } })
  assert.equal((await api.geocode('REGION', '합정동', signal()))[0].lat, '1')
  assert.equal(sent[0][0], '/geocode')
  assert.deepEqual({ ...sent[0][1] }, { purpose: 'REGION', query: '합정동' })
  assert.ok(sent[0][2].timeout > 14_000)
})

test('서버가 거절하면 안내 문구를 담은 GeocodeError, 취소하면 취소로 끝난다', async () => {
  const refused = setup({ post: async () => { throw { server: '주소를 너무 자주 찾았어요.' } } })
  await assert.rejects(refused.geocode('PLACE', '서울', signal()), { name: 'GeocodeError', message: '주소를 너무 자주 찾았어요.' })
  const controller = new AbortController()
  const canceled = setup({ post: async () => { controller.abort(); throw new Error('canceled') } })
  await assert.rejects(canceled.geocode('PLACE', '서울', controller.signal), { name: 'AbortError' })
})

test('가짜 API 모드만 Nominatim을 직접 부른다', async () => {
  const urls = []
  const api = setup({ isMockApi: true, fetch: async (url) => { urls.push(url); return { ok: true, json: async () => [] } } })
  await api.geocode('PLACE', '서울 마포구', signal())
  assert.equal(urls[0].searchParams.get('q'), '서울 마포구')
  assert.equal(urls[0].searchParams.get('layer'), 'address')
})

test('Nominatim 주소는 lib/geocode 와 가짜 모드 동네 인증에만 있다', () => {
  const files = readdirSync(root, { recursive: true }).map((file) => String(file).replaceAll('\\', '/')).filter((file) => /\.tsx?$/.test(file))
  const direct = files.filter((file) => readFileSync(new URL(file, root), 'utf8').includes('nominatim.openstreetmap.org'))
  assert.deepEqual(direct.sort(), ['features/life/locateRegion.ts', 'lib/geocode.ts'])
})
