// 서버 모드 동네 인증 판정: 다른 기기에서 인증해 이 브라우저에 동네 이름이 없어도 서버 인증을 인정하는지
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const transpile = (path) => ts.transpileModule(source(path), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
const locate = {}
vm.runInNewContext(transpile('../src/features/life/locateRegion.ts'), { exports: locate })
const exports = {}
vm.runInNewContext(ts.transpileModule(source('../src/features/life/regionVerification.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports, require: (name) => name === './locateRegion' ? locate : undefined })
const { serverRegionName, serverRegionVerification } = exports

const now = Date.parse('2026-11-26T05:00:00Z')
const at = '2026-11-26T04:44:28Z'

test('다른 기기에서 인증해 이 브라우저에 동네 이름이 없으면 서버의 회원 동네로 인증을 인정한다', () => {
  const result = serverRegionVerification('', '중구', at, 'member-a', now)
  assert.equal(result.verified, true)
  assert.equal(result.region, '중구')
  assert.equal(result.left, 30)
})

test('이 브라우저에 동네 이름이 있으면 그 자세한 이름을 그대로 보여 준다', () => {
  const result = serverRegionVerification('서울 중구 명동', '중구', at, 'member-a', now)
  assert.equal(result.verified, true)
  assert.equal(result.region, '서울 중구 명동')
})

test('이 브라우저의 동네가 서버가 인증한 시 · 군 · 구와 다르면 서버 동네를 인증한 동네로 보여 준다', () => {
  const result = serverRegionVerification('경기도 수원시 팔달구 인계동', '경기 고양시', at, 'member-a', now)
  assert.equal(result.verified, true)
  assert.equal(result.region, '경기 고양시')
  // 이름만 같은 다른 시 · 도의 구도 다른 동네
  assert.equal(serverRegionVerification('부산 중구 중앙동', '서울 중구', at, 'member-a', now).region, '서울 중구')
  // 시 · 도 표기만 다르면 같은 동네라 자세한 이름을 유지
  assert.equal(serverRegionVerification('경기도 고양시 일산동구 장항동', '경기 고양시', at, 'member-a', now).region, '경기도 고양시 일산동구 장항동')
  // 서버 인증이 없으면 고른 동네 이름을 그대로 두고 인증으로 보지 않음
  const expired = serverRegionVerification('경기도 수원시 팔달구 인계동', '경기 고양시', null, 'member-a', now)
  assert.equal(expired.region, '경기도 수원시 팔달구 인계동')
  assert.equal(expired.verified, false)
})

test('서버 인증 시각이 없거나 동네가 없거나 로그인 전이면 인증으로 보지 않는다', () => {
  assert.equal(serverRegionVerification('', '중구', null, 'member-a', now).verified, false)
  assert.equal(serverRegionVerification('', null, at, 'member-a', now).verified, false)
  assert.equal(serverRegionVerification('', undefined, at, 'member-a', now).verified, false)
  assert.equal(serverRegionVerification('', '중구', at, undefined, now).verified, false)
})

test('30일이 지나면 다시 인증해야 한다', () => {
  const later = Date.parse('2026-12-26T04:44:29Z')
  assert.equal(serverRegionVerification('', '중구', at, 'member-a', later).verified, false)
})

test('useRegionVerify 는 서버 모드에서 로그인 응답의 회원 동네를 넘긴다', () => {
  const derive = source('../src/features/life/derive.ts')
  assert.match(derive, /serverRegionName\(s\.user\?\.region\)/)
  assert.match(derive, /serverRegionVerification\(region, serverRegion, serverAt, userId, now\)/)
})

test('서버 동네 이름은 시 · 도를 붙여 짧게 쓰고, 전체 이름이 없으면 구 이름을 쓴다', () => {
  assert.equal(serverRegionName({ name: '중구', fullName: '서울특별시 중구' }), '서울 중구')
  assert.equal(serverRegionName({ name: '중구', fullName: '부산광역시 중구' }), '부산 중구')
  assert.equal(serverRegionName({ name: '중구' }), '중구')
  assert.equal(serverRegionName(null), '')
})

test('인증 직후 회원 상태에 전체 동네 이름을 보존한다', async () => {
  const component = {}
  const button = Symbol('Button')
  const data = {
    region: { id: '8', name: '중구', fullName: '부산광역시 중구' },
    dong: '중앙동', verifiedAt: at, expiresAt: '2026-12-26T04:44:28Z',
  }
  let user = { id: 'member-a' }
  let selectedRegion
  const authStore = { getState: () => ({ user, updateUser: (updated) => { user = updated } }) }
  const jsx = (type, props) => ({ type, props })
  const modules = {
    react: { useEffect: () => {}, useRef: (current) => ({ current }), useState: (initial) => [initial, () => {}] },
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: Symbol('Fragment') },
    '@/features/auth/store/authStore': { useAuthStore: authStore },
    '@/features/auth/api': { isMockApi: false },
    '@/components/ui': { Button: button, Modal: Symbol('Modal') },
    '@/lib/apiClient': { apiClient: { post: async () => ({ data }) } },
    '../derive': { useRegionVerify: () => ({ region: '', verified: false }) },
    '../locateRegion': { ...locate, locatePoint: async () => ({ latitude: 35.1, longitude: 129.0 }) },
    '../store': { useLifeStore: (select) => select({ verifyRegion: (name) => { selectedRegion = name } }) },
    './verify.module.css': { default: {} },
  }
  const { outputText } = ts.transpileModule(source('../src/features/life/components/RegionVerify.tsx'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  })
  vm.runInNewContext(outputText, { exports: component, require: (name) => modules[name] })
  function findButton(node) {
    if (node?.type === button) return node
    const children = node?.props?.children
    return (Array.isArray(children) ? children : [children]).flatMap((child) => child?.props ? [findButton(child)] : []).find(Boolean)
  }
  const dialog = component.RegionVerifyDialog({ open: true, onClose: () => {} })
  await findButton(dialog).props.onClick()
  assert.equal(user.region.fullName, '부산광역시 중구')
  assert.equal(user.regionVerifiedAt, at)
  assert.equal(serverRegionName(user.region), '부산 중구')
  assert.equal(selectedRegion, '부산 중구 중앙동')
})

test('내 정보 동네 인증 칸: 인증이 아니거나 만료됐으면 남은 날을 보여 주지 않고, 7일 안이면 D-N 으로 강조한다', () => {
  const { verifyExpiry, VERIFY_WARN_DAYS } = exports
  assert.equal(verifyExpiry(false, 20), null)
  assert.equal(verifyExpiry(true, 0), null)
  assert.deepEqual({ ...verifyExpiry(true, 30) }, { label: 'D-30', soon: false })
  assert.deepEqual({ ...verifyExpiry(true, VERIFY_WARN_DAYS + 1) }, { label: 'D-8', soon: false })
  assert.deepEqual({ ...verifyExpiry(true, VERIFY_WARN_DAYS) }, { label: 'D-7', soon: true })
  assert.deepEqual({ ...verifyExpiry(true, 3) }, { label: 'D-3', soon: true })
  // 인증 후 27일 + 1시간이 지난 시점은 남은 날이 3일(올림)이라 D-3
  const result = serverRegionVerification('', '중구', at, 'member-a', Date.parse(at) + 27 * 86400000 + 3600000)
  assert.equal(result.left, 3)
  assert.equal(verifyExpiry(result.verified, result.left).label, 'D-3')
})
