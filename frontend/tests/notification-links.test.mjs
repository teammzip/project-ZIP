// 알림을 눌렀을 때 갈 화면: 운영 조치 · 경고 알림(link = sanctions)은 받은 경고 · 정지 내역 창, 경고 알림 읽음은 경고 안내 창과 연결
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const source = readFileSync(new URL('../src/features/life/notifications.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
const notifications = {}
vm.runInNewContext(outputText, { exports: notifications, require: () => ({}) })
const { linkTo, warningRefs } = notifications

test('운영 조치 · 경고 알림은 내 정보의 경고 · 정지 내역 창을 연다', () => {
  assert.equal(linkTo({ type: 'SYSTEM', link: 'sanctions', refId: '7' }), '/my/settings?sheet=sanctions')
  assert.equal(linkTo({ type: 'SYSTEM', link: 'sanctions', refId: null }), '/my/settings?sheet=sanctions')
  // 숨긴 · 지운 댓글은 아직 보이는 글로
  assert.equal(linkTo({ type: 'SYSTEM', link: 'community', refId: '12' }), '/community?post=12')
  assert.equal(linkTo({ type: 'SYSTEM', link: 'support', refId: '3' }), '/my/settings/support/3')
  assert.equal(linkTo({ type: 'SYSTEM', link: null, refId: null }), undefined)
})

test('읽은 알림 중 경고 알림의 경고 번호만 고른다 (전부 읽음이면 보이는 경고 알림 전부)', () => {
  const items = [
    { id: '1', link: 'sanctions', refId: '70' },
    { id: '2', link: 'sanctions', refId: null },
    { id: '3', link: 'community', refId: '70' },
    { id: '4', link: 'sanctions', refId: '71' },
  ]
  assert.deepEqual([...warningRefs(items, ['1', '2', '3'])], ['70'])
  assert.deepEqual([...warningRefs(items, null)], ['70', '71'])
  assert.deepEqual([...warningRefs(items, ['9'])], [])
})
