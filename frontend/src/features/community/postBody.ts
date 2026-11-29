/* 블로그형 본문: 서버 API · DB 를 바꾸지 않고 본문 글자에 표시 줄을 남겨요.
 * - 사진 위치: "[사진 N]" 한 줄 (N 은 첨부 순서, 1부터). 서버는 첨부를 순서(sort_order)대로 저장해요.
 * - 문단 모양: "[가운데 · 크게]" … "[/가운데 · 크게]" 로 감싼 줄들. 정렬(가운데 · 오른쪽) · 글자 크기(작게 · 크게 · 제목) ·
 *   굵게 · 글자색(빨강 · 파랑 · 초록 · 회색) · 인용을 " · " 로 이어 써요. 표시가 없으면 왼쪽 · 보통 · 기본색.
 * - 목록은 줄 앞의 "• " 글자 그대로라 따로 표시하지 않아요.
 * 표시가 없는 예전 글의 사진은 본문 아래에 이어서 보여요. */
import type { Attachment } from './types'

export type Align = 'left' | 'center' | 'right'
export type Size = 'small' | 'normal' | 'large' | 'title'
export type Color = 'default' | 'red' | 'blue' | 'green' | 'gray'
export type TextStyle = { align: Align; size: Size; bold: boolean; color: Color; quote: boolean }

export const PLAIN: TextStyle = { align: 'left', size: 'normal', bold: false, color: 'default', quote: false }
export const sameStyle = (a: TextStyle, b: TextStyle) => a.align === b.align && a.size === b.size && a.bold === b.bold && a.color === b.color && a.quote === b.quote

const PHOTO = /^\[사진 (\d+)\]$/
const ALIGN_WORD: Partial<Record<Align, string>> = { center: '가운데', right: '오른쪽' }
const SIZE_WORD: Partial<Record<Size, string>> = { small: '작게', large: '크게', title: '제목' }
const COLOR_WORD: Partial<Record<Color, string>> = { red: '빨강', blue: '파랑', green: '초록', gray: '회색' }
const WORDS = new Map<string, Partial<TextStyle>>([
  ...Object.entries(ALIGN_WORD).map(([align, word]) => [word, { align: align as Align }] as const),
  ...Object.entries(SIZE_WORD).map(([size, word]) => [word, { size: size as Size }] as const),
  ['굵게', { bold: true }],
  ...Object.entries(COLOR_WORD).map(([color, word]) => [word, { color: color as Color }] as const),
  ['인용', { quote: true }],
])

/** 문단 모양 → 표시 이름 ("가운데 · 크게 · 굵게"). 기본 모양이면 빈 글자 */
const styleName = (style: TextStyle) =>
  [ALIGN_WORD[style.align], SIZE_WORD[style.size], style.bold && '굵게', COLOR_WORD[style.color], style.quote && '인용'].filter(Boolean).join(' · ')

/** "[가운데 · 크게]" 같은 여는 줄 → 모양. 모르는 말 · 같은 종류 두 번이면 null */
function openStyle(line: string): TextStyle | null {
  const inner = /^\[([^/\]][^\]]*)\]$/.exec(line)?.[1]
  if (!inner) return null
  const style: Partial<TextStyle> = {}
  for (const word of inner.split(' · ')) {
    const part = WORDS.get(word)
    if (!part || Object.keys(part).some((k) => k in style)) return null
    Object.assign(style, part)
  }
  return { ...PLAIN, ...style }
}

export const photoMark = (n: number) => `[사진 ${n}]`

export type BodySegment = { kind: 'text'; text: string; style: TextStyle } | { kind: 'file'; file: Attachment }

/** 본문 + 첨부 → 글 · 사진 차례. 쓰지 않은 첨부는 맨 뒤에, 없는 번호 · 두 번째 같은 번호 · 닫히지 않은 모양 표시는 글자 그대로 */
export function bodySegments(body: string, files: Attachment[] = []): BodySegment[] {
  const out: BodySegment[] = []
  const used = new Set<number>()
  const lines = body.split('\n')
  let buf: string[] = []
  let style = PLAIN
  let close: string | null = null
  const flush = () => {
    const text = buf.join('\n').replace(/^\n+|\n+$/g, '')
    if (text.trim()) out.push({ kind: 'text', text, style })
    buf = []
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    const n = Number(PHOTO.exec(line)?.[1]) - 1
    if (n >= 0 && n < files.length && !used.has(n)) {
      flush()
      used.add(n)
      out.push({ kind: 'file', file: files[n] })
      continue
    }
    if (close === null) {
      const open = openStyle(line)
      const end = `[/${line.slice(1)}`
      if (open && lines.slice(i + 1).some((l) => l.trim() === end)) {
        flush()
        style = open
        close = end
        continue
      }
    } else if (line === close) {
      flush()
      style = PLAIN
      close = null
      continue
    }
    buf.push(lines[i])
  }
  flush()
  files.forEach((file, i) => !used.has(i) && out.push({ kind: 'file', file }))
  return out
}

/** 글 · 사진 차례 → 서버에 보낼 본문과 첨부 (사진 순서대로 번호를 다시 매김) */
export function joinSegments(segments: BodySegment[]) {
  const parts: string[] = []
  const files: Attachment[] = []
  for (const s of segments) {
    if (s.kind === 'file') {
      files.push(s.file)
      parts.push(photoMark(files.length))
      continue
    }
    const text = s.text.replace(/^\n+|\s+$/g, '')
    if (!text.trim()) continue
    const name = styleName(s.style)
    if (name) parts.push(`[${name}]`, text, `[/${name}]`)
    else parts.push(text)
  }
  return { body: parts.join('\n'), attachments: files }
}

/** 표시 줄을 뺀 글만 (목록 미리보기 · 관리자 목록용) */
export const plainBody = (body: string) =>
  bodySegments(body)
    .map((s) => (s.kind === 'text' ? s.text.split('\n').filter((line) => !PHOTO.test(line.trim())).join('\n') : ''))
    .filter(Boolean)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
