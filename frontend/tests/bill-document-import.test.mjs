import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import vm from 'node:vm'
import { AxiosError } from 'axios'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const code = ts.transpileModule(readFileSync(new URL('../src/features/documents/BillDocumentImport.tsx', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText

test('가계부 고지서 확인을 재시도하고 초안이 없으면 같은 사진으로 다시 읽는다', async () => {
  const exports = {}, state = [], reads = [], registrations = [], saved = []
  let slot = 0
  const month = '2026-12'
  vm.runInNewContext(code, { exports, require: (name) => {
    if (name === 'react') return { useState(initial) {
      const index = slot++
      if (!(index in state)) state[index] = initial
      return [state[index], (value) => { state[index] = value }]
    } }
    if (name === '@tanstack/react-query') return { useQueryClient: () => ({ invalidateQueries() {} }) }
    if (name === '@/features/auth') return { useAuthStore: { getState: () => ({ sessionKey: 'test-session' }) } }
    if (name === '@/lib/apiClient') return { getErrorMessage: (error) => error.message }
    if (name === '@/components/ui') return { Button: 'button' }
    if (name === './DocumentPhotoInput') return { DocumentPhotoInput: 'photo-input' }
    if (name === './BillReportPrompt') return { BillReportPrompt: 'bill-report-prompt' }
    if (name === './api') return {
      BILL_NAMES: { WATER: '수도요금' },
      readBillPhoto: async (photo) => {
        reads.push(photo)
        return { draftId: `draft-${reads.length}`, kind: 'WATER', amount: 42000, dueDate: '2026-12-06' }
      },
      registerBillPhoto: async (draft) => {
        registrations.push(draft)
        if (registrations.length === 1) throw new Error('연결 실패')
        if (registrations.length === 2) throw new AxiosError('만료', undefined, undefined, undefined, { status: 410 })
        return { id: '42', month }
      },
    }
    if (name.endsWith('.css')) return { default: {} }
    return require(name)
  } })
  function find(predicate) {
    slot = 0
    function visit(node) {
      if (Array.isArray(node)) return node.map(visit).find(Boolean)
      if (!node?.props) return undefined
      return predicate(node) ? node : visit(node.props.children)
    }
    return visit(exports.BillDocumentImport({ month, currentMonth: month, timeZone: 'Asia/Seoul', canImport: true, onRegistered: (value) => saved.push(value) }))
  }
  const submit = async () => {
    find((node) => node.type === 'form').props.onSubmit({ preventDefault() {} })
    await new Promise(setImmediate)
  }
  const photo = new File(['bill'], 'bill.png', { type: 'image/png' })
  find((node) => node.type === 'button').props.onClick()
  find((node) => node.type === 'photo-input').props.onChange(photo)
  await submit()
  await submit()
  assert.equal(find((node) => node.props.role === 'alert').props.children, '연결 실패')
  await submit()
  assert.deepEqual(registrations, ['draft-1', 'draft-1'])
  assert.equal(find((node) => node.type === 'photo-input').props.photo, photo)
  await submit()
  await submit()
  assert.deepEqual(reads, [photo, photo])
  assert.deepEqual(registrations, ['draft-1', 'draft-1', 'draft-2'])
  assert.deepEqual(saved, [month])
})
