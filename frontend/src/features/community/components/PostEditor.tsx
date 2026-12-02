import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { cx } from '@/lib/cx'
import { shrinkPhoto } from '@/lib/shrinkPhoto'
import { attachmentBudget, checkAttachments, MAX_ATTACHMENTS, PHOTO_TYPES, readAttachments, viewablePhoto } from '../attachments'
import { CAT_ICON } from '../data/display'
import { CATEGORIES } from '../data/seed'
import { bodySegments, joinSegments, PLAIN, sameStyle, type Align, type BodySegment, type Color, type Size, type TextStyle } from '../postBody'
import type { Attachment, Post, PostDraft } from '../types'
import { PhotoLightbox } from './PhotoLightbox'
import styles from './Community.module.css'


const TITLE_MAX = 60
/** 글자 수 한도 (사진 · 문단 모양 표시 줄은 빼고 셈. 서버 한도 2000자 안에 표시 줄이 들어갈 자리가 남아요) */
const BODY_MAX = 500
const GUIDE = `동네 이웃과 나누고 싶은 이야기를 적어 주세요.
사진은 넣을 자리에 커서를 두고 아래 📷, 정렬 · 크기 · 굵게 · 색 · 인용 · 목록은 바꿀 줄에서 아래 버튼으로 골라요.

· 자취 꿀팁, 궁금한 점, 우리 동네 소식 모두 좋아요.
· 다른 사람의 개인정보(연락처, 집 주소 등)는 올리지 말아 주세요.
· 욕설 · 비방 · 광고 글은 운영 정책에 따라 숨겨질 수 있어요.`

const ALIGNS: { align: Align; label: string }[] = [
  { align: 'left', label: '왼쪽 정렬' },
  { align: 'center', label: '가운데 정렬' },
  { align: 'right', label: '오른쪽 정렬' },
]
const SIZES: { size: Size; label: string }[] = [
  { size: 'small', label: '작게' },
  { size: 'normal', label: '보통' },
  { size: 'large', label: '크게' },
  { size: 'title', label: '제목' },
]
const COLORS: { color: Color; label: string }[] = [
  { color: 'default', label: '기본색' },
  { color: 'red', label: '빨강' },
  { color: 'blue', label: '파랑' },
  { color: 'green', label: '초록' },
  { color: 'gray', label: '회색' },
]
const ALIGN_CLASS: Record<Align, string | undefined> = { left: undefined, center: styles.alignCenter, right: styles.alignRight }
const SIZE_CLASS: Record<Size, string | undefined> = { small: styles.sizeSmall, normal: undefined, large: styles.sizeLarge, title: styles.sizeTitle }
const COLOR_CLASS: Record<Color, string | undefined> = { default: undefined, red: styles.colorRed, blue: styles.colorBlue, green: styles.colorGreen, gray: styles.colorGray }
/** 문단 모양 → CSS 클래스 (글쓰기 칸 · 글 상세 공통) */
const styleClass = (style: TextStyle) =>
  cx(ALIGN_CLASS[style.align], SIZE_CLASS[style.size], style.bold && styles.bold, COLOR_CLASS[style.color], style.quote && styles.quote)

/** 목록 글머리 (줄 앞 글자 그대로 저장) */
const BULLET = '• '

type Props = {
  open: boolean
  onClose: () => void
  /** 고칠 글 (없으면 새 글) */
  initial?: Post
  locked?: boolean
  /** 글이 올라갈 동네 (표시만) */
  region?: string
  /** 성공이면 null, 실패면 화면에 보일 오류 문구 */
  onSave: (draft: PostDraft) => Promise<string | null>
}

/** 글쓰기 화면: 위 ✕ · 글 쓰기 · 완료 → 주제 칩 → 큰 제목 → 블로그형 본문(글 · 사진을 원하는 자리에, 줄마다 정렬 · 글자 크기) → 아래 📷 · 정렬 · 크기 · 동네 · 글자 수.
 * 모바일은 화면 전체, PC 는 가운데 창. 쓰던 내용이 있으면 닫을 때 한 번 물어봄 */
export function PostComposer({ open, onClose, ...rest }: Props) {
  if (!open) return null
  return createPortal(<ComposerBody onClose={onClose} {...rest} />, document.body)
}

type TextBlock = { id: number; kind: 'text'; text: string; style: TextStyle }
type Block = TextBlock | { id: number; kind: 'file'; file: Attachment }
/** 커서 (글 칸 · 선택 시작 · 끝) */
type Caret = { id: number; pos: number; end: number }

let blockSeq = 0
const textBlock = (text = '', style: TextStyle = PLAIN): TextBlock => ({ id: ++blockSeq, kind: 'text', text, style })
const fileBlock = (file: Attachment): Block => ({ id: ++blockSeq, kind: 'file', file })

/** 저장된 본문 → 편집 블록. 맨 앞과 사진 뒤에는 항상 글 칸이 있어 어디든 이어 쓸 수 있음. 모양(정렬 · 크기)이 다른 문단은 다른 칸 */
function toBlocks(body: string, files: Attachment[]): Block[] {
  const blocks: Block[] = [textBlock()]
  for (const s of bodySegments(body, files)) {
    const last = blocks[blocks.length - 1]
    if (s.kind === 'file') blocks.push(fileBlock(s.file), textBlock())
    else if (last.kind === 'text' && !last.text) Object.assign(last, { text: s.text, style: s.style })
    else if (last.kind === 'text' && sameStyle(last.style, s.style)) last.text = `${last.text}\n${s.text}`
    else blocks.push(textBlock(s.text, s.style))
  }
  return blocks
}

/** 이웃한 같은 모양 글 칸을 한 칸으로 (커서가 합쳐지는 칸에 있으면 위치도 옮김) */
function mergeSame(list: Block[], caret: Caret | null) {
  const out: Block[] = []
  let at = caret
  for (const b of list) {
    const last = out[out.length - 1]
    if (b.kind === 'text' && last?.kind === 'text' && sameStyle(last.style, b.style)) {
      const offset = last.text && b.text ? last.text.length + 1 : last.text.length
      out[out.length - 1] = { ...last, text: [last.text, b.text].filter(Boolean).join('\n') }
      if (at?.id === b.id) at = { id: last.id, pos: at.pos + offset, end: at.end + offset }
    } else out.push(b)
  }
  return { list: out, caret: at }
}

const toSegments = (blocks: Block[]): BodySegment[] => blocks.map((b) => (b.kind === 'text' ? { kind: 'text', text: b.text, style: b.style } : { kind: 'file', file: b.file }))
const textLength = (blocks: Block[]) => blocks.reduce((n, b) => n + (b.kind === 'text' ? b.text.length : 0), 0)

/** 글 칸 높이를 내용에 맞춤 (블로그처럼 한 장으로 이어 보이게) */
function grow(el: HTMLTextAreaElement) {
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

function AlignIcon({ align }: { align: Align }) {
  const short = { left: [3, 15], center: [6, 18], right: [9, 21] }[align]
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1={short[0]} y1="10.5" x2={short[1]} y2="10.5" />
      <line x1="3" y1="15" x2="21" y2="15" />
      <line x1={short[0]} y1="19.5" x2={short[1]} y2="19.5" />
    </svg>
  )
}

function ComposerBody({ onClose, initial, locked, region, onSave }: Omit<Props, 'open'>) {
  const [cat, setCat] = useState<string>(initial?.cat ?? CATEGORIES[0])
  const [title, setTitle] = useState(initial?.title ?? '')
  const [blocks, setBlocks] = useState<Block[]>(() => toBlocks(initial?.body ?? '', initial?.attachments ?? []))
  const [start] = useState(() => joinSegments(bodySegments(initial?.body ?? '', initial?.attachments ?? [])))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [preparingPhotos, setPreparingPhotos] = useState(false)
  const [photoError, setPhotoError] = useState('')
  /** 커서가 있는 글 칸 (정렬 · 크기 버튼의 켜짐 표시용) */
  const [activeId, setActiveId] = useState<number | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  /** 마지막으로 커서가 있던 자리: 사진 · 정렬 · 크기를 그 자리에 적용 */
  const caret = useRef<Caret | null>(null)
  const textAreas = useRef(new Map<number, HTMLTextAreaElement>())
  /** 블록이 바뀐 뒤 커서를 옮길 곳 */
  const focusNext = useRef<Caret | null>(null)

  const saved = joinSegments(toSegments(blocks))
  const files = saved.attachments
  const count = textLength(blocks)
  const dirty =
    title !== (initial?.title ?? '') || saved.body !== start.body || files.length !== start.attachments.length || files.some((f, i) => f !== start.attachments[i])
  const blocked = busy || preparingPhotos || !!photoError
  const ready = !!title.trim() && !!saved.body.trim() && !locked && !blocked
  const activeBlock = blocks.find((b): b is TextBlock => b.kind === 'text' && b.id === activeId)
  const active = activeBlock?.style ?? PLAIN

  const close = () => {
    if (dirty && !window.confirm('쓰던 내용이 사라져요. 닫을까요?')) return
    onClose()
  }

  // 열려 있는 동안 뒤 화면 스크롤 막고, Esc 로 닫기
  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  // 글 칸 높이: 타이핑 중에는 그 칸만(onChange), 칸이 생기거나 없어질 때 · 창 너비가 바뀔 때만 전부 다시 잼
  const layoutKey = blocks.map((b) => (b.kind === 'text' ? `${b.id}${b.style.size}` : b.id)).join()
  useLayoutEffect(() => {
    textAreas.current.forEach(grow)
  }, [layoutKey])
  useEffect(() => {
    const regrow = () => textAreas.current.forEach(grow)
    window.addEventListener('resize', regrow)
    return () => window.removeEventListener('resize', regrow)
  }, [])

  useLayoutEffect(() => {
    const next = focusNext.current
    const el = next && textAreas.current.get(next.id)
    if (next && el) {
      el.focus()
      el.setSelectionRange(next.pos, next.end)
      caret.current = next
      setActiveId(next.id)
    }
    focusNext.current = null
  }, [blocks])

  const setText = (id: number, value: string) =>
    setBlocks((list) => {
      const others = list.reduce((n, b) => n + (b.kind === 'text' && b.id !== id ? b.text.length : 0), 0)
      const text = value.slice(0, Math.max(0, BODY_MAX - others))
      return list.map((b) => (b.id === id && b.kind === 'text' ? { ...b, text } : b))
    })

  const rememberCaret = (id: number, el: HTMLTextAreaElement) => {
    caret.current = { id, pos: el.selectionStart, end: el.selectionEnd }
    setActiveId(id)
  }

  /** 커서가 있던 글 칸 (없으면 마지막 글 칸)과 그 안의 커서 */
  const caretTarget = (list: Block[]) => {
    const texts = list.filter((b): b is TextBlock => b.kind === 'text')
    const marked = texts.find((b) => b.id === caret.current?.id)
    const at = marked ?? texts[texts.length - 1]
    const pos = marked ? Math.min(caret.current!.pos, at.text.length) : at.text.length
    const end = marked ? Math.min(caret.current!.end, at.text.length) : pos
    return { at, pos, end }
  }

  /** 칸 구조를 바꾸는 작업은 지금 목록에서 새 목록을 미리 계산해 한 번에 반영 (상태 갱신 함수 안에서 새 칸 번호를 만들거나
   * 커서를 정하면 개발 모드에서 두 번 실행될 때 번호가 어긋나 커서가 엉뚱한 칸으로 감). latest 는 사진을 읽는 동안처럼
   * 기다린 뒤에도 최신 목록을 보려고 둠 */
  const latest = useRef(blocks)
  useLayoutEffect(() => {
    latest.current = blocks
  }, [blocks])
  const commit = (next: Block[], focus: Caret | null) => {
    focusNext.current = focus
    latest.current = next
    setBlocks(next)
  }

  /** 고른 사진을 커서 자리에 넣음: 그 글 칸을 커서 위치에서 둘로 나누고 사이에 사진 (커서가 없었으면 맨 끝) */
  const addFiles = async (list: FileList | null) => {
    const picked = Array.from(list ?? [])
    if (fileInput.current) fileInput.current.value = ''
    if (!picked.length || locked || busy || preparingPhotos) return
    setPreparingPhotos(true)
    setPhotoError('')
    setError('')
    try {
      // 휴대폰 사진을 남은 용량에 맞춰 줄인 뒤 본문에 넣어요.
      const budget = attachmentBudget(files, picked.length)
      const shrunk = await Promise.all(picked.map((file) => (PHOTO_TYPES.includes(file.type) && budget > 0 ? shrinkPhoto(file, { maxBytes: budget }) : file)))
      const problem = checkAttachments(files, shrunk)
      if (problem) return setPhotoError(problem)
      const added = await readAttachments(shrunk)
      const now = latest.current
      const { at, pos } = caretTarget(now)
      const before = at.text.slice(0, pos).replace(/\n$/, '')
      const after = at.text.slice(pos).replace(/^\n/, '')
      const inserted: Block[] = [{ ...at, text: before }]
      added.forEach((file, i) => inserted.push(fileBlock(file), i === added.length - 1 ? textBlock(after, at.style) : textBlock()))
      const idx = now.indexOf(at)
      commit([...now.slice(0, idx), ...inserted, ...now.slice(idx + 1)], { id: inserted[inserted.length - 1].id, pos: 0, end: 0 })
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : '첨부 파일을 처리하지 못했어요.')
    } finally {
      setPreparingPhotos(false)
    }
  }

  /** 정렬 · 크기 · 굵게 · 색 · 인용: 커서가 있는 줄(선택했으면 선택한 줄들)을 떼어 그 모양으로. 칸 전체면 칸 모양만 바꿈 */
  const applyStyle = (patch: Partial<TextStyle>) => {
    const now = latest.current
    const { at, pos, end } = caretTarget(now)
    const style = { ...at.style, ...patch }
    const from = at.text.lastIndexOf('\n', pos - 1) + 1
    const newline = at.text.indexOf('\n', Math.max(end, pos))
    const to = newline < 0 ? at.text.length : newline
    const parts: TextBlock[] = []
    let mid: TextBlock
    if (from === 0 && to === at.text.length) {
      mid = { ...at, style }
      parts.push(mid)
    } else {
      if (from > 0) parts.push({ ...at, text: at.text.slice(0, from - 1) })
      mid = textBlock(at.text.slice(from, to), style)
      parts.push(mid)
      if (to < at.text.length) parts.push(textBlock(at.text.slice(to + 1), at.style))
    }
    const idx = now.indexOf(at)
    const merged = mergeSame([...now.slice(0, idx), ...parts, ...now.slice(idx + 1)], { id: mid.id, pos: pos - from, end: end - from })
    commit(merged.list, merged.caret)
  }

  /** 글 칸 하나의 글을 바꾸고 커서를 옮김 (글자 수 한도를 넘으면 바꾸지 않음) */
  const replaceText = (id: number, text: string, pos: number, end = pos) => {
    const now = latest.current
    const target = now.find((b): b is TextBlock => b.id === id && b.kind === 'text')
    if (!target || textLength(now) - target.text.length + text.length > BODY_MAX) return
    commit(
      now.map((b) => (b === target ? { ...target, text } : b)),
      { id, pos, end },
    )
  }

  /** 목록: 커서가 있는 줄(선택한 줄들) 앞에 "• " 를 붙이거나, 모두 붙어 있으면 뗌 */
  const toggleList = () => {
    const { at, pos, end } = caretTarget(latest.current)
    const from = at.text.lastIndexOf('\n', pos - 1) + 1
    const newline = at.text.indexOf('\n', Math.max(end, pos))
    const to = newline < 0 ? at.text.length : newline
    const lines = at.text.slice(from, to).split('\n')
    const remove = lines.every((line) => line.startsWith(BULLET))
    const changed = lines.map((line) => (remove ? line.slice(BULLET.length) : line.startsWith(BULLET) ? line : BULLET + line)).join('\n')
    const shift = changed.length - (to - from)
    const firstShift = remove ? -BULLET.length : lines[0].startsWith(BULLET) ? 0 : BULLET.length
    replaceText(at.id, at.text.slice(0, from) + changed + at.text.slice(to), Math.max(from, pos + firstShift), Math.max(from, end + shift))
  }

  /** 목록 줄에서 Enter: 다음 줄에도 "• " 를 붙임. 빈 목록 줄에서 Enter 면 목록을 끝냄 */
  const listEnter = (b: TextBlock, e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
    const el = e.currentTarget
    const pos = el.selectionStart
    if (pos !== el.selectionEnd) return
    const from = b.text.lastIndexOf('\n', pos - 1) + 1
    const line = b.text.slice(from, pos)
    if (!line.startsWith(BULLET)) return
    e.preventDefault()
    if (line === BULLET) replaceText(b.id, b.text.slice(0, from) + b.text.slice(pos), from)
    else replaceText(b.id, `${b.text.slice(0, pos)}\n${BULLET}${b.text.slice(pos)}`, pos + 1 + BULLET.length)
  }

  /** 사진 빼기: 위아래 글 칸이 같은 모양이면 한 칸으로 합침 */
  const removeFile = (id: number) => {
    const now = latest.current
    const i = now.findIndex((b) => b.id === id)
    const prev = now[i - 1]
    const next = now[i + 1]
    let rest = now.filter((b) => b.id !== id)
    // 사진 아래 빈 칸은 같이 없앰 (위 글 칸에서 이어 쓰면 되니까)
    if (prev?.kind === 'text' && next?.kind === 'text' && !next.text) rest = rest.filter((b) => b.id !== next.id)
    const focus = prev?.kind === 'text' ? { id: prev.id, pos: prev.text.length, end: prev.text.length } : null
    const merged = mergeSame(rest, focus)
    commit(merged.list, merged.caret)
  }

  /** 사진을 위 · 아래 사진과 자리 바꾸기 (글은 그대로) */
  const moveFile = (id: number, dir: -1 | 1) =>
    setBlocks((list) => {
      const photos = list.filter((b) => b.kind === 'file')
      const i = photos.findIndex((b) => b.id === id)
      const other = photos[i + dir]
      if (!other) return list
      return list.map((b) => (b.id === id ? other : b.id === other.id ? photos[i] : b))
    })

  /** 본문 아래 빈 곳을 누르면 마지막 글 칸 끝으로 */
  const focusEnd = () => {
    const el = textAreas.current.get(blocks[blocks.length - 1].id)
    if (el && document.activeElement !== el) {
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    }
  }

  const submit = async () => {
    if (blocked) return
    if (!ready) return setError(locked ? '이용 정지 중에는 글을 쓸 수 없어요.' : '제목과 내용을 입력해 주세요.')
    setError('')
    setBusy(true)
    const problem = await onSave({ cat, title: title.trim(), body: saved.body.trim(), attachments: files })
    setBusy(false)
    if (problem) return setError(problem)
    onClose()
  }

  const onlyText = blocks.length === 1
  const photoIds = blocks.filter((b) => b.kind === 'file').map((b) => b.id)
  /** 툴바 버튼을 눌러도 글 칸의 커서 · 선택을 잃지 않게 */
  const keepCaret = (e: MouseEvent) => e.preventDefault()

  return (
    <div className={styles.composerRoot}>
      <div className={styles.composerBackdrop} onClick={close} />
      <section className={styles.composer} role="dialog" aria-modal="true" aria-labelledby="composer-title">
        <header className={styles.composerBar}>
          <button type="button" className={styles.composerX} onClick={close} aria-label="닫기">
            ✕
          </button>
          <h2 id="composer-title">{initial ? '글 수정' : '글 쓰기'}</h2>
          <button type="button" className={cx(styles.composerDone, ready && styles.ready)} onClick={submit} disabled={blocked} aria-disabled={!ready}>
            {busy ? '저장 중…' : '완료'}
          </button>
        </header>

        <div className={styles.composerScroll}>
          {/* 주제 */}
          <div className={styles.composerCats} role="radiogroup" aria-label="주제">
            {CATEGORIES.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={cat === c} className={cx(styles.topic, cat === c && styles.on)} onClick={() => setCat(c)}>
                {CAT_ICON[c]} {c}
              </button>
            ))}
          </div>

          <input
            className={styles.composerTitle}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={TITLE_MAX}
            placeholder="제목"
            aria-label="제목"
            disabled={locked}
            autoFocus
          />

          {/* 본문: 글 칸과 사진이 이어지는 블로그형 */}
          <div className={styles.composerContent}>
            {blocks.map((b, i) =>
              b.kind === 'text' ? (
                <textarea
                  key={b.id}
                  ref={(el) => {
                    if (el) textAreas.current.set(b.id, el)
                    else textAreas.current.delete(b.id)
                  }}
                  className={cx(styles.composerBody, onlyText && styles.solo, styleClass(b.style))}
                  value={b.text}
                  rows={1}
                  onChange={(e) => {
                    setText(b.id, e.target.value)
                    rememberCaret(b.id, e.target)
                    grow(e.target)
                  }}
                  onSelect={(e) => rememberCaret(b.id, e.currentTarget)}
                  onFocus={(e) => rememberCaret(b.id, e.currentTarget)}
                  onKeyDown={(e) => listEnter(b, e)}
                  placeholder={onlyText ? GUIDE : i === blocks.length - 1 ? '이어서 쓰기…' : ''}
                  aria-label="내용"
                  disabled={locked}
                />
              ) : (
                <figure key={b.id} className={styles.composerPhoto}>
                  {b.file.type.startsWith('image/') ? <img src={b.file.data} alt={b.file.name} /> : <span className={styles.fileName}>📎 {b.file.name}</span>}
                  <div className={styles.photoTools}>
                    <button type="button" onClick={() => moveFile(b.id, -1)} disabled={locked || photoIds[0] === b.id} aria-label={`${b.file.name} 위로`}>
                      ↑
                    </button>
                    <button type="button" onClick={() => moveFile(b.id, 1)} disabled={locked || photoIds[photoIds.length - 1] === b.id} aria-label={`${b.file.name} 아래로`}>
                      ↓
                    </button>
                    <button type="button" onClick={() => removeFile(b.id)} disabled={locked} aria-label={`${b.file.name} 빼기`}>
                      ✕
                    </button>
                  </div>
                </figure>
              ),
            )}
            <div className={styles.composerFill} onClick={focusEnd} aria-hidden="true" />
          </div>
        </div>

        {preparingPhotos && <p className={styles.composerNotice} role="status">사진 준비 중…</p>}
        {(photoError || error) && (
          <div className={cx(styles.composerNotice, styles.composerError)}>
            <p role="alert">{photoError || error}</p>
            {photoError && <button type="button" onClick={() => setPhotoError('')}>사진 선택 취소</button>}
          </div>
        )}
        <footer className={styles.composerTools}>
          {/* 📷 는 항상 왼쪽에 보이고, 서식 도구는 좁은 화면에서 옆으로 밀어서 봄. 글자 수는 항상 오른쪽에 */}
          <button
            type="button"
            className={styles.toolBtn}
            onMouseDown={keepCaret}
            onClick={() => fileInput.current?.click()}
            disabled={locked || busy || preparingPhotos || files.length >= MAX_ATTACHMENTS}
            aria-label="커서 자리에 사진 넣기"
          >
            📷 <span>
              {files.length}/{MAX_ATTACHMENTS}
            </span>
          </button>
          <input ref={fileInput} type="file" multiple hidden accept={PHOTO_TYPES.join(',')} onChange={(e) => addFiles(e.target.files)} />
          <span className={styles.toolDivider} aria-hidden="true" />
          <div className={styles.toolScroll}>
            <div className={styles.alignTools} role="group" aria-label="글 정렬">
              {ALIGNS.map(({ align, label }) => (
                <button
                  key={align}
                  type="button"
                  className={cx(styles.alignBtn, active.align === align && styles.on)}
                  onMouseDown={keepCaret}
                  onClick={() => applyStyle({ align })}
                  disabled={locked}
                  aria-label={label}
                  aria-pressed={active.align === align}
                  title={label}
                >
                  <AlignIcon align={align} />
                </button>
              ))}
            </div>
            {/* 글자 크기: 고르면 커서가 있던 줄에 적용하고 그 칸으로 커서를 돌려줌 (caret 을 기억해 둬서 선택 상자로 포커스가 옮겨가도 됨) */}
            <select
              className={styles.sizeSelect}
              value={active.size}
              onChange={(e) => applyStyle({ size: e.target.value as Size })}
              disabled={locked}
              aria-label="글자 크기"
              title="글자 크기"
            >
              {SIZES.map(({ size, label }) => (
                <option key={size} value={size}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={cx(styles.alignBtn, styles.boldBtn, active.bold && styles.on)}
              onMouseDown={keepCaret}
              onClick={() => applyStyle({ bold: !active.bold })}
              disabled={locked}
              aria-label="굵게"
              aria-pressed={active.bold}
              title="굵게"
            >
              B
            </button>
            <select
              className={cx(styles.sizeSelect, COLOR_CLASS[active.color])}
              value={active.color}
              onChange={(e) => applyStyle({ color: e.target.value as Color })}
              disabled={locked}
              aria-label="글자색"
              title="글자색"
            >
              {COLORS.map(({ color, label }) => (
                <option key={color} value={color}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={cx(styles.alignBtn, active.quote && styles.on)}
              onMouseDown={keepCaret}
              onClick={() => applyStyle({ quote: !active.quote })}
              disabled={locked}
              aria-label="인용"
              aria-pressed={active.quote}
              title="인용"
            >
              ❝
            </button>
            <button type="button" className={styles.alignBtn} onMouseDown={keepCaret} onClick={toggleList} disabled={locked} aria-label="목록" title="목록 (• )">
              ☰
            </button>
          </div>
          {region && <span className={styles.toolRegion}>📍 {region}</span>}
          <span className={cx(styles.toolCount, count > BODY_MAX - 50 && styles.warn)}>
            {count}/{BODY_MAX}
          </span>
        </footer>
      </section>
    </div>
  )
}

/** 글 본문: 글 사이사이에 사진, 문단마다 정렬 (블로그형). 사진 표시가 없는 예전 글은 사진이 글 아래에.
 * 사진을 누르면 크게 보기(PhotoLightbox)가 열리고, 본문에 보이는 순서대로 이 글의 사진끼리 넘겨요 */
export function PostContent({ body, files }: { body: string; files?: Attachment[] }) {
  const [viewing, setViewing] = useState<number | null>(null)
  const segments = bodySegments(body, files)
  const photos = segments.flatMap((s) => (s.kind === 'file' && viewablePhoto(s.file) ? [s.file] : []))
  return (
    <div className={styles.detailContent}>
      {segments.map((s, i) =>
        s.kind === 'text' ? (
          <p key={i} className={cx(styles.detailBody, styleClass(s.style))}>
            {s.text}
          </p>
        ) : (
          <AttachmentItem key={i} file={s.file} onOpen={() => setViewing(photos.indexOf(s.file))} />
        ),
      )}
      {viewing !== null && <PhotoLightbox photos={photos} start={viewing} onClose={() => setViewing(null)} />}
    </div>
  )
}

/** 첨부 한 개: 사진은 바로 보이고 누르면 크게 보기, 예전에 브라우저에 저장된 다른 파일은 내려받기 링크 */
function AttachmentItem({ file: f, onOpen }: { file: Attachment; onOpen: () => void }) {
  const valid = f.data.startsWith('data:') || f.data.startsWith('/api/files/')
  return viewablePhoto(f) ? (
    <button type="button" className={styles.photo} onClick={onOpen} aria-label={`${f.name || '사진'} 크게 보기`} aria-haspopup="dialog">
      <img src={f.data} alt={f.name} />
    </button>
  ) : (
    <a href={valid ? f.data : undefined} download={f.name} className={styles.fileLink}>
      📎 {f.name}
    </a>
  )
}
