import { useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent } from 'react'
import { Button, Modal } from '@/components/ui'
import { getErrorMessage } from '@/lib/apiClient'
import common from '@/styles/common.module.css'
import { useLedgerCategorySettings, type LedgerScope } from '../ledgerCategories'
import { LedgerIcon } from './LedgerIcons'
import styles from './LedgerCategoryDialog.module.css'

type Props = {
  scope: LedgerScope
  onClose: () => void
  onAdded: (name: string) => void
  onRenamed?: (oldName: string, newName: string) => void
}

/** 끄는 중인 줄: 몇 번째에서 시작했고 지금 몇 번째 자리 위에 있는지 */
type Drag = { from: number; over: number; dy: number; step: number }

/** 가계부 카테고리 관리 창. 한 줄 = 손잡이(≡) · 이름 · 이름 수정 · 삭제.
 * 순서는 손잡이를 끌어서 바꾸고(마우스 · 터치), 키보드는 손잡이에서 ↑ ↓ 키 (2026-12-05: ↑↓ 버튼 대신).
 * 놓으면 'move'(끈 카테고리를 놓은 자리의 카테고리 위치로) 한 번만 저장 */
export function LedgerCategoryDialog({ scope, onClose, onAdded, onRenamed }: Props) {
  const { categories, loading, failed, retry, change } = useLedgerCategorySettings(scope)
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<string>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [announce, setAnnounce] = useState('')
  const pending = useRef(false)
  const list = useRef<HTMLOListElement>(null)
  const start = useRef<{ y: number; mids: number[] } | null>(null)
  const run = async (work: () => Promise<void>) => {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    try { await work() }
    catch (cause) { setError(getErrorMessage(cause, cause instanceof Error && cause.name === 'Error' ? cause.message : '카테고리를 저장하지 못했어요.')) }
    finally { pending.current = false; setBusy(false) }
  }
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= categories.length) return
    const moving = categories[from].name
    void run(async () => {
      await change({ action: 'move', name: moving, target: categories[to].name })
      setAnnounce(`${moving}을(를) ${to + 1}번째로 옮겼어요.`)
    })
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const normalized = name.trim().replace(/\s+/g, ' ')
    if (!normalized) return
    void run(async () => {
      if (editing) {
        await change({ action: 'rename', name: editing, target: normalized })
        onRenamed?.(editing, normalized)
      } else {
        await change({ action: 'add', name: normalized })
        onAdded(normalized)
        onClose()
      }
      setEditing(undefined)
      setName('')
    })
  }

  // 끌기: 손잡이를 누르면 줄들의 가운데 높이를 재 두고, 움직인 만큼 끄는 줄을 따라 옮기고 지나친 줄은 한 칸씩 밀어 보여 줌
  const down = (index: number) => (event: PointerEvent<HTMLButtonElement>) => {
    if (busy || event.button !== 0) return
    const rows = [...(list.current?.children ?? [])].map((row) => row.getBoundingClientRect())
    if (!rows[index]) return
    event.currentTarget.setPointerCapture(event.pointerId)
    start.current = { y: event.clientY, mids: rows.map((rect) => rect.top + rect.height / 2) }
    const step = rows.length > 1 ? rows[1].top - rows[0].top : rows[index].height
    setDrag({ from: index, over: index, dy: 0, step })
  }
  const moveDrag = (event: PointerEvent<HTMLButtonElement>) => {
    if (!drag || !start.current) return
    const dy = event.clientY - start.current.y
    const center = start.current.mids[drag.from] + dy
    let over = 0
    start.current.mids.forEach((mid, i) => { if (center > mid - drag.step / 2) over = i })
    setDrag({ ...drag, dy, over })
  }
  const up = () => {
    if (!drag) return
    const { from, over } = drag
    setDrag(null)
    start.current = null
    move(from, over)
  }
  const keys = (index: number) => (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      move(index, index + (event.key === 'ArrowUp' ? -1 : 1))
    }
  }
  const shift = (index: number) => {
    if (!drag) return undefined
    if (index === drag.from) return `translateY(${drag.dy}px)`
    if (drag.over > drag.from && index > drag.from && index <= drag.over) return `translateY(${-drag.step}px)`
    if (drag.over < drag.from && index < drag.from && index >= drag.over) return `translateY(${drag.step}px)`
    return undefined
  }

  return <Modal open onClose={onClose} title="카테고리 관리" dismissible={!busy}>
    <div className={common.stack}>
      <h3>카테고리 관리</h3>
      {loading ? <p role="status">카테고리를 불러오는 중이에요.</p> : failed ? (
        <div role="alert">카테고리를 불러오지 못했어요. <Button variant="line" onClick={() => void retry()}>다시 조회</Button></div>
      ) : <>
        <p className={common.note}>≡ 를 끌어서 순서를 바꿔요. 이름을 바꾸면 기존 거래의 분류명도 바뀌고, 삭제해도 기존 거래는 남아요.</p>
        {categories.length > 0 ? <ol ref={list} className={styles.list} aria-label="카테고리 표시 순서">
          {categories.map(({ name: category }, index) => <li key={category}
            className={`${styles.row} ${drag?.from === index ? styles.lifted : ''} ${drag ? styles.moving : ''}`}
            style={{ transform: shift(index) }}>
            <button type="button" className={styles.grip} disabled={busy || categories.length < 2}
              aria-label={`${category} 순서 바꾸기 (위아래 화살표 키로 이동)`} title="끌어서 순서 바꾸기"
              onPointerDown={down(index)} onPointerMove={moveDrag} onPointerUp={up} onPointerCancel={() => { setDrag(null); start.current = null }}
              onKeyDown={keys(index)}>
              <LedgerIcon name="grip" size={18} />
            </button>
            <b className={styles.name}>{category}</b>
            <button type="button" className={styles.icon} disabled={busy} aria-label={category + ' 이름 수정'} title="이름 수정"
              onClick={() => { setEditing(category); setName(category); setError('') }}>
              <LedgerIcon name="edit" size={17} />
            </button>
            <button type="button" className={`${styles.icon} ${styles.danger}`} disabled={busy} aria-label={category + ' 삭제'} title="삭제" onClick={() => {
              if (!window.confirm(`‘${category}’ 카테고리를 삭제할까요?`)) return
              void run(async () => {
                await change({ action: 'delete', name: category })
                if (editing === category) { setEditing(undefined); setName('') }
              })
            }}>
              <LedgerIcon name="trash" size={17} />
            </button>
          </li>)}
        </ol> : <p>등록된 카테고리가 없어요.</p>}
        <p className={styles.sr} role="status">{announce}</p>
        <form className={common.form} onSubmit={submit}>
          <label>{editing ? '카테고리 이름 수정' : '새 카테고리 이름'}<input value={name} onChange={(event) => { setName(event.target.value); setError('') }} maxLength={24} placeholder="예) 반려동물, 장학금" required disabled={busy} /></label>
          <div className={common.actions}>
            <Button type="submit" disabled={busy || !name.trim()}>{editing ? '이름 저장' : '추가'}</Button>
            {editing && <Button variant="line" disabled={busy} onClick={() => { setEditing(undefined); setName(''); setError('') }}>수정 취소</Button>}
          </div>
        </form>
      </>}
      {error && <p className={common.formError} role="alert">{error}</p>}
    </div>
  </Modal>
}
