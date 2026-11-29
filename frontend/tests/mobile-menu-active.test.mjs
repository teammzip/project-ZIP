// 모바일 ☰ 전체 메뉴: 지금 있는 화면의 칸 하나만 파랗게, 그 칸을 다시 눌러도 메뉴가 닫히는지 (2026-11-28)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const nav = {}
vm.runInNewContext(ts.transpileModule(source('../src/components/layout/navItems.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: nav, require: () => ({}) })
// AppLayout 의 MenuPanel 과 같은 칸 목록
const tiles = [...nav.SIDEBAR_ITEMS, { to: '/my/noti', label: '알림', icon: 'bell' }, { to: '/my/settings/notices', label: '공지사항', icon: 'notice' }]
const on = (pathname) => nav.activeMenuTile(tiles, pathname)

test('알림 · 공지사항 화면에서는 그 칸만 켜지고 마이페이지 칸은 꺼진다', () => {
  assert.equal(on('/my/noti'), '/my/noti')
  assert.equal(on('/my/settings/notices'), '/my/settings/notices')
  assert.equal(on('/my/settings/notices/12'), '/my/settings/notices')
})

test('마이페이지의 다른 화면에서는 마이페이지 칸이 켜진다', () => {
  assert.equal(on('/my/calendar'), '/my')
  assert.equal(on('/my/budget/income'), '/my')
  assert.equal(on('/my/settings'), '/my')
})

test('홈은 정확히 / 일 때만, 다른 화면은 그 칸, 메뉴에 없는 화면은 아무 칸도 안 켜진다', () => {
  assert.equal(on('/'), '/')
  assert.equal(on('/community'), '/community')
  assert.equal(on('/map'), '/map')
  assert.equal(on('/mypage'), null) // /my 로 시작해도 다른 주소
  assert.equal(on('/admin'), null)
})

test('칸을 누르면 지금 화면이어도 메뉴를 닫는다', () => {
  const layout = source('../src/components/layout/AppLayout.tsx')
  const panel = layout.slice(layout.indexOf('function MenuPanel'))
  assert.match(panel, /const current = activeMenuTile\(tiles, pathname\)/)
  assert.match(panel, /<Link key=\{t\.to\} to=\{t\.to\} onClick=\{onClose\}/)
  assert.match(panel, /current === t\.to && styles\.menuOn/)
})
