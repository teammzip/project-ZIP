import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

function load(file) {
  const source = readFileSync(new URL(`../src/features/community/${file}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {}
  vm.runInNewContext(outputText, { exports, require: () => ({}) })
  return exports
}

const { bodySegments, joinSegments, plainBody, PLAIN } = load('postBody')
const photo = (name) => ({ name, type: 'image/jpeg', size: 1, data: `data:${name}` })
const shape = (segments) => Array.from(segments, (s) => (s.kind === 'file' ? `<${s.file.name}>` : s.style.align === 'left' && s.style.size === 'normal' ? s.text : `${s.style.align}/${s.style.size}:${s.text}`))

test('글 사이 사진 표시 자리에 사진을 넣고, 쓰지 않은 사진은 맨 뒤에 둔다', () => {
  const files = [photo('a'), photo('b'), photo('c')]
  assert.deepEqual(shape(bodySegments('첫 문단\n[사진 2]\n둘째 문단\n\n이어서\n[사진 1]', files)), ['첫 문단', '<b>', '둘째 문단\n\n이어서', '<a>', '<c>'])
})

test('표시가 없는 예전 글은 사진이 글 아래에 온다', () => {
  assert.deepEqual(shape(bodySegments('예전 글', [photo('a')])), ['예전 글', '<a>'])
})

test('없는 번호나 두 번째 같은 번호는 글자 그대로 둔다', () => {
  assert.deepEqual(shape(bodySegments('[사진 1]\n[사진 1]\n[사진 9]', [photo('a')])), ['<a>', '[사진 1]\n[사진 9]'])
})

test('편집 차례를 본문 · 첨부로 바꾸면 사진 순서대로 번호를 다시 매기고 되읽으면 같은 차례가 된다', () => {
  const segments = [
    { kind: 'text', text: '처음\n', style: { ...PLAIN, align: 'left', size: 'normal' } },
    { kind: 'file', file: photo('b') },
    { kind: 'text', text: '', style: { ...PLAIN, align: 'left', size: 'normal' } },
    { kind: 'file', file: photo('a') },
    { kind: 'text', text: '끝', style: { ...PLAIN, align: 'left', size: 'normal' } },
  ]
  const saved = joinSegments(segments)
  assert.equal(saved.body, '처음\n[사진 1]\n[사진 2]\n끝')
  assert.deepEqual(Array.from(saved.attachments, (f) => f.name), ['b', 'a'])
  assert.deepEqual(shape(bodySegments(saved.body, saved.attachments)), ['처음', '<b>', '<a>', '끝'])
})

test('목록 미리보기에는 사진 표시를 뺀 글만 보인다', () => {
  assert.equal(plainBody('처음\n[사진 1]\n\n\n[사진 2]\n끝'), '처음\n\n끝')
})

test('가운데 · 오른쪽 정렬 문단을 표시 줄로 저장하고 되읽는다', () => {
  const saved = joinSegments([
    { kind: 'text', text: '왼쪽', style: { ...PLAIN, align: 'left', size: 'normal' } },
    { kind: 'text', text: '제목처럼\n두 줄', style: { ...PLAIN, align: 'center', size: 'normal' } },
    { kind: 'file', file: photo('a') },
    { kind: 'text', text: '서명', style: { ...PLAIN, align: 'right', size: 'normal' } },
  ])
  assert.equal(saved.body, '왼쪽\n[가운데]\n제목처럼\n두 줄\n[/가운데]\n[사진 1]\n[오른쪽]\n서명\n[/오른쪽]')
  assert.deepEqual(shape(bodySegments(saved.body, saved.attachments)), ['왼쪽', 'center/normal:제목처럼\n두 줄', '<a>', 'right/normal:서명'])
  assert.equal(plainBody(saved.body), '왼쪽\n제목처럼\n두 줄\n서명')
})

test('닫히지 않은 정렬 표시는 글자 그대로 둔다', () => {
  assert.deepEqual(shape(bodySegments('[가운데]\n그냥 글')), ['[가운데]\n그냥 글'])
})

test('글자 크기와 정렬을 함께 저장하고, 모르는 말이 섞인 표시는 글자 그대로 둔다', () => {
  const saved = joinSegments([
    { kind: 'text', text: '우리 동네 맛집', style: { ...PLAIN, align: 'center', size: 'title' } },
    { kind: 'text', text: '작은 메모', style: { ...PLAIN, align: 'left', size: 'small' } },
  ])
  assert.equal(saved.body, '[가운데 · 제목]\n우리 동네 맛집\n[/가운데 · 제목]\n[작게]\n작은 메모\n[/작게]')
  assert.deepEqual(shape(bodySegments(saved.body)), ['center/title:우리 동네 맛집', 'left/small:작은 메모'])
  assert.deepEqual(shape(bodySegments('[가운데 · 밑줄]\n글\n[/가운데 · 밑줄]')), ['[가운데 · 밑줄]\n글\n[/가운데 · 밑줄]'])
  assert.deepEqual(shape(bodySegments('[가운데 · 오른쪽]\n글\n[/가운데 · 오른쪽]')), ['[가운데 · 오른쪽]\n글\n[/가운데 · 오른쪽]'])
})

test('굵게 · 글자색 · 인용을 함께 저장하고 되읽는다', () => {
  const style = { ...PLAIN, size: 'large', bold: true, color: 'red', quote: true }
  const saved = joinSegments([{ kind: 'text', text: '꼭 확인하세요', style }])
  assert.equal(saved.body, '[크게 · 굵게 · 빨강 · 인용]\n꼭 확인하세요\n[/크게 · 굵게 · 빨강 · 인용]')
  const [read] = Array.from(bodySegments(saved.body))
  assert.deepEqual({ ...read.style }, style)
  assert.equal(plainBody(saved.body), '꼭 확인하세요')
  // 같은 종류 두 번(빨강 · 파랑)은 모양 표시가 아님
  assert.deepEqual(shape(bodySegments('[빨강 · 파랑]\n글\n[/빨강 · 파랑]')), ['[빨강 · 파랑]\n글\n[/빨강 · 파랑]'])
})
