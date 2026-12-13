// 사진 줄이기(lib/shrinkPhoto)와 첨부 규칙: 휴대폰 사진이 2MB 제한에 걸리지 않게 올리기 전에 줄이는지 (2026-11-28)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const load = (path, require = () => undefined) => {
  const exports = {}
  vm.runInNewContext(ts.transpileModule(source(path), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports, require })
  return exports
}
const shrink = load('../src/lib/shrinkPhoto.ts')
const MB = 1024 * 1024

test('긴 변이 기준보다 크면 비율을 지켜 줄이고, 작으면 그대로 둔다', () => {
  const big = shrink.fitSize(4032, 3024, 1600)
  assert.equal(big.width, 1600)
  assert.equal(big.height, 1200)
  const tall = shrink.fitSize(3000, 6000, 1600)
  assert.equal(tall.width, 800)
  assert.equal(tall.height, 1600)
  const small = shrink.fitSize(1200, 900, 1600)
  assert.equal(small.width, 1200)
  assert.equal(small.height, 900)
})

test('용량이 한도를 넘거나 긴 변이 기준보다 크면 줄인다', () => {
  assert.equal(shrink.needsShrink(5 * MB, 1000, 800, 1600, 2 * MB), true)
  assert.equal(shrink.needsShrink(500_000, 4032, 3024, 1600, 2 * MB), true)
  assert.equal(shrink.needsShrink(500_000, 1200, 900, 1600, 2 * MB), false)
})

test('다시 저장한 파일 이름은 확장자만 .jpg 로 바꾼다', () => {
  assert.equal(shrink.jpegName('IMG_0001.HEIC.png'), 'IMG_0001.HEIC.jpg')
  assert.equal(shrink.jpegName('bill.png'), 'bill.jpg')
  assert.equal(shrink.jpegName('noext'), 'noext.jpg')
})

test('브라우저가 아니거나 사진이 아니면 원본을 그대로 돌려준다', async () => {
  const doc = { name: 'a.pdf', type: 'application/pdf', size: 10 }
  assert.equal(await shrink.shrinkPhoto(doc), doc)
  const photo = { name: 'a.jpg', type: 'image/jpeg', size: 5 * MB }
  assert.equal(await shrink.shrinkPhoto(photo), photo) // node 에는 document 가 없음
})

const attachments = load('../src/features/community/attachments.ts')
const file = (name, size, type = 'image/jpeg') => ({ name, size, type })

test('커뮤니티 첨부는 서버(CommunityService)와 같게 최대 20장 · 한 장 2MB · 합계 20MB 를 본다', () => {
  const { checkAttachments } = attachments
  assert.equal(checkAttachments([], [file('a.jpg', 1.9 * MB), file('b.jpg', 1.9 * MB)]), null)
  assert.match(checkAttachments([], [file('a.jpg', 2.5 * MB)]), /한 장에 2MB/)
  assert.match(checkAttachments(Array.from({ length: 10 }, (_, n) => file(n + '.jpg', 1.9 * MB)), [file('x.jpg', 1.9 * MB)]), /합계 20MB/)
  assert.match(checkAttachments([], [file('a.gif', 100, 'image/gif')]), /JPEG · PNG/)
  assert.match(checkAttachments(Array.from({ length: 20 }, (_, n) => file(n + '.jpg', 10)), [file('21.jpg', 10)]), /최대 20장/)
})

test('새 사진 한 장에 쓸 용량은 남은 합계를 장수로 나눈 만큼이라, 줄인 사진들이 합계 20MB 안에 들어간다', () => {
  const { attachmentBudget } = attachments
  const twenty = attachmentBudget([], 20)
  assert.ok(twenty > 0.9 * MB && twenty * 20 <= 20 * MB, String(twenty))
  const one = attachmentBudget([], 1)
  assert.ok(one < 2 * MB && one > 1.8 * MB, String(one)) // 한 장이면 서버 업로드 한도보다 조금 작게
  const half = attachmentBudget([file('a.jpg', 19 * MB)], 2)
  assert.ok(half * 2 + 19 * MB <= 20 * MB, String(half))
  assert.equal(attachmentBudget([file('a.jpg', 20 * MB)], 1), 0) // 이미 꽉 참
})

test('글쓰기 · 리뷰 · 고지서 사진은 크기 검사 전에 줄인다', () => {
  assert.match(source('../src/features/community/components/PostEditor.tsx'), /attachmentBudget\(files, picked\.length\)[\s\S]*shrinkPhoto\(file, \{ maxBytes: budget \}\)[\s\S]*checkAttachments\(files, shrunk\)/)
  assert.match(source('../src/features/map/components/PlaceReviews.tsx'), /shrinkPhoto\(file\)[\s\S]*PHOTO_BYTES/)
  const bill = source('../src/features/ai/components/BillPhotoQuestion.tsx')
  assert.match(bill, /shrinkPhoto\(photo, \{ maxSide: 2400/)
  assert.match(bill, /readBillPhoto\(id, \{[^}]*photo: sending \}\)/)
  assert.match(source('../src/features/ai/api.ts'), /body\.append\('photo', photo\)/)
})

test('AI 질문은 서버의 Gemini 대기(30초)보다 길게 기다린다', () => {
  const api = source('../src/features/ai/api.ts')
  assert.match(api, /AI_REPLY_TIMEOUT = 45_000/)
  assert.match(api, /\(path, body, \{ timeout: AI_REPLY_TIMEOUT \}\)/)
})

test('가짜 모드는 설문을 끝낼 때만 "처음 로그인 아님"을 저장한다 (로그인할 때 끄지 않음)', () => {
  const mock = source('../src/features/auth/api/mockAuthApi.ts')
  const respond = mock.slice(mock.indexOf('function respondLogin'), mock.indexOf('function toResponse'))
  assert.doesNotMatch(respond, /firstLogin: false/)
  assert.match(mock, /async finishOnboarding\(\)[\s\S]*firstLogin: false/)
  assert.match(source('../src/features/onboarding/SurveyPage.tsx'), /if \(isMockApi\) void authApi\.finishOnboarding\?\.\(\)/)
})
