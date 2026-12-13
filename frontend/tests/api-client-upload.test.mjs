import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

/* 공통 파일 올리기(lib/apiClient.ts uploadFile): POST /files 에 multipart "file" 필드 하나로 보내고 서버 응답을 그대로 돌려줌 */
function setup() {
  const posts = []
  const client = () => ({
    post: async (path, body) => {
      posts.push({ path, body })
      return { data: { id: '7', name: 'profile.jpg', type: 'image/jpeg', size: 3, url: '/api/files/content/7' } }
    },
    interceptors: { request: { use() {} }, response: { use() {} } },
    defaults: {},
  })
  const axios = { create: client, isAxiosError: () => false, getAdapter: () => null, CanceledError: Error }
  const { outputText } = ts.transpileModule(readFileSync(new URL('../src/lib/apiClient.ts', import.meta.url), 'utf8').replace('import.meta.env.VITE_API_BASE_URL', 'undefined'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {}
  vm.runInNewContext(outputText, {
    exports, FormData, Blob, File,
    require: (name) => { assert.equal(name, 'axios'); return { __esModule: true, default: axios, ...axios } },
  })
  return { exports, posts }
}

test('이름을 주면 그 이름으로, 안 주면 File 의 이름으로 file 필드 하나만 보낸다', async () => {
  const { exports, posts } = setup()
  const saved = await exports.uploadFile(new Blob(['abc'], { type: 'image/jpeg' }), 'profile.jpg')
  assert.deepEqual(saved, { id: '7', name: 'profile.jpg', type: 'image/jpeg', size: 3, url: '/api/files/content/7' })
  await exports.uploadFile(new File(['x'], 'review.png', { type: 'image/png' }))
  assert.deepEqual(posts.map((p) => p.path), ['/files', '/files'])
  for (const [index, name] of ['profile.jpg', 'review.png'].entries()) {
    const form = posts[index].body
    assert.deepEqual([...form.keys()], ['file'])
    assert.equal(form.get('file').name, name)
  }
})
