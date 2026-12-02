// 글 사진 크게 보기: 사진은 내려받기 링크 대신 크게 보기 버튼, 크게 보기 창의 넘기기 · 원본 저장, 목록 사진(thumbnail)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const require = createRequire(import.meta.url)
const compile = (path) => ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText
const classes = new Proxy({}, { get: (_, name) => (typeof name === 'string' ? name : undefined) })

function load(path, mocks = {}) {
  const exports = {}
  vm.runInNewContext(compile(path), {
    exports,
    require: (name) => (name in mocks ? mocks[name] : name.endsWith('.css') ? classes : require(name)),
  })
  return exports
}

// 공용 Modal 은 열린 내용만 그대로 그림 (초점 · Esc 는 Modal 자체 검사 범위)
const Modal = ({ open, title, className, children }) => (open ? React.createElement('div', { role: 'dialog', 'aria-label': title, className }, children) : null)
const attachments = load('../src/features/community/attachments.ts')
const lightbox = load('../src/features/community/components/PhotoLightbox.tsx', { '@/components/ui': { Modal }, '../attachments': attachments })
const postBody = load('../src/features/community/postBody.ts')
const types = load('../src/features/community/types.ts')

const photo = (name, data = `/api/files/content/${name}`) => ({ name, type: 'image/png', size: 1, data })

test('넘기기는 처음 · 끝에서 멈추고 보여 줄 수 있는 사진 주소만 고른다', () => {
  assert.equal(attachments.stepPhoto(0, 3, -1), 0)
  assert.equal(attachments.stepPhoto(1, 3, 1), 2)
  assert.equal(attachments.stepPhoto(2, 3, 1), 2)
  assert.equal(attachments.stepPhoto(5, 3, 0), 2)
  assert.equal(attachments.viewablePhoto(photo('a.png')), true)
  assert.equal(attachments.viewablePhoto(photo('b.png', 'data:image/png;base64,AA')), true)
  assert.equal(attachments.viewablePhoto(photo('c.png', 'https://example.com/c.png')), false)
  assert.equal(attachments.viewablePhoto({ name: 'memo.pdf', type: 'application/pdf', size: 1, data: 'data:application/pdf;base64,AA' }), false)
})

test('크게 보기 창은 몇 번째 사진인지 · 원본 저장 · 이전 · 다음 · 닫기를 보여 준다', () => {
  const html = renderToStaticMarkup(React.createElement(lightbox.PhotoLightbox, { photos: [photo('a.png'), photo('b.png'), photo('c.png')], start: 1, onClose: () => {} }))
  assert.match(html, /role="dialog"/)
  assert.match(html, /2 \/ 3/)
  assert.match(html, /<img[^>]*src="\/api\/files\/content\/b.png"/)
  assert.match(html, /<a[^>]*href="\/api\/files\/content\/b.png"[^>]*download="b.png"[^>]*>원본 저장<\/a>/)
  assert.match(html, /aria-label="이전 사진"/)
  assert.match(html, /aria-label="다음 사진"/)
  assert.match(html, /aria-label="닫기"/)

  const single = renderToStaticMarkup(React.createElement(lightbox.PhotoLightbox, { photos: [photo('a.png')], start: 0, onClose: () => {} }))
  assert.match(single, /1 \/ 1/)
  assert.doesNotMatch(single, /이전 사진|다음 사진/)
  const last = renderToStaticMarkup(React.createElement(lightbox.PhotoLightbox, { photos: [photo('a.png'), photo('b.png')], start: 1, onClose: () => {} }))
  assert.match(last, /<button[^>]*disabled=""[^>]*aria-label="다음 사진"/)
})

test('글 상세의 사진은 내려받기 대신 크게 보기 버튼이고, 사진이 아닌 예전 첨부는 내려받기 링크로 남는다', () => {
  const editor = load('../src/features/community/components/PostEditor.tsx', {
    '../postBody': postBody,
    './PhotoLightbox': lightbox,
    '@/lib/cx': { cx: (...values) => values.filter(Boolean).join(' ') },
    '@/lib/shrinkPhoto': { shrinkPhoto: async (file) => file },
    '../attachments': attachments,
    '../data/display': { CAT_ICON: {} },
    '../data/seed': { CATEGORIES: [] },
  })
  const files = [photo('a.png'), photo('b.png'), { name: 'memo.pdf', type: 'application/pdf', size: 1, data: 'data:application/pdf;base64,AA' }]
  const html = renderToStaticMarkup(React.createElement(editor.PostContent, { body: '[사진 2]\n본문\n[사진 1]', files }))
  assert.equal((html.match(/aria-haspopup="dialog"/g) ?? []).length, 2)
  assert.match(html, /aria-label="b.png 크게 보기"/)
  assert.doesNotMatch(html, /<a[^>]*download="(a|b).png"/)
  assert.match(html, /<a[^>]*href="data:application\/pdf;base64,AA"[^>]*download="memo.pdf"/)
})

test('목록 사진은 서버가 준 thumbnail, 없으면 첨부 중 첫 사진 (서버 파일 주소도)', () => {
  assert.equal(types.thumbnailOf({ thumbnail: '/api/files/content/t', attachments: [] }), '/api/files/content/t')
  assert.equal(types.thumbnailOf({ attachments: [{ name: 'x', type: 'application/pdf', size: 1, data: 'data:x' }, photo('a.png')] }), '/api/files/content/a.png')
  assert.equal(types.thumbnailOf({ attachments: [photo('d.png', 'data:image/png;base64,AA')] }), 'data:image/png;base64,AA')
  assert.equal(types.thumbnailOf({ thumbnail: 'javascript:alert(1)', attachments: [] }), undefined)
  assert.equal(types.thumbnailOf({}), undefined)
})
