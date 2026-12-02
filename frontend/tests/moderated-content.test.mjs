// 받은 경고 · 정지 내역 창의 "운영자가 숨기거나 지운 내 글 · 댓글 · 리뷰": 종류 · 조치 이름과 열 수 있는 글 주소
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const source = readFileSync(new URL('../src/features/moderation/moderatedContent.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
const moderated = {}
vm.runInNewContext(outputText, { exports: moderated, require: () => ({}) })
const { moderatedAction, moderatedKind, moderatedLink } = moderated

test('종류와 조치를 화면 말로 바꾼다', () => {
  assert.equal(moderatedKind({ type: 'POST' }), '글')
  assert.equal(moderatedKind({ type: 'COMMENT' }), '댓글')
  assert.equal(moderatedKind({ type: 'REVIEW' }), '장소 리뷰')
  assert.equal(moderatedAction({ action: 'HIDDEN' }), '숨김')
  assert.equal(moderatedAction({ action: 'DELETED' }), '삭제')
})

test('아직 보이는 글에 달린 댓글만 글로 잇고, 숨기거나 지운 글과 리뷰는 잇지 않는다', () => {
  assert.equal(moderatedLink({ type: 'COMMENT', postId: '12', postVisible: true }), '/community?post=12')
  assert.equal(moderatedLink({ type: 'COMMENT', postId: '12', postVisible: false }), null)
  assert.equal(moderatedLink({ type: 'POST', postId: '12', postVisible: false }), null)
  assert.equal(moderatedLink({ type: 'POST', postId: '12', postVisible: true }), null)
  assert.equal(moderatedLink({ type: 'REVIEW', postId: null, postVisible: false }), null)
})
