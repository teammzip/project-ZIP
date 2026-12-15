// zod 의 eval 시험을 끄는 설정(src/lib/zod.ts)이 빌드에서 지워지거나 우회되지 않는지 확인
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))

test('화면 코드는 zod 를 직접 부르지 않고 @/lib/zod 를 쓴다', () => {
  const direct = readdirSync(new URL('../src', import.meta.url), { recursive: true })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => /\.tsx?$/.test(file) && file !== 'lib/zod.ts')
    .filter((file) => /from ['"]zod['"/]/.test(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')))
  assert.deepEqual(direct, [])
})

test('빌드한 코드에도 jitless 설정이 남는다', async () => {
  const result = await build({
    root, configFile: false, logLevel: 'silent',
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
    build: { write: false, lib: { entry: fileURLToPath(new URL('../src/features/auth/schema.ts', import.meta.url)), formats: ['es'], fileName: 'schema' } },
  })
  const code = [result].flat().flatMap((r) => r.output).map((o) => o.code ?? '').join('\n')
  assert.match(code, /jitless:\s*(!0|true)/)
})
