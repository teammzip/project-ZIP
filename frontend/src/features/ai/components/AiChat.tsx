import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui'
import { loadMonthlyBudget } from '@/features/life'
import { fixedExpensePath } from '@/features/life/billNavigation'
import { getErrorMessage } from '@/lib/apiClient'
import { cx } from '@/lib/cx'
import { PHOTO_LIMIT_BYTES, shrinkPhoto } from '@/lib/shrinkPhoto'
import { SelectedTopicChip, SuggestedTopicChip, TopicPicker } from './TopicPicker'
import { askAi, createConversation, loadConversation, recordExchange, type ConversationPage } from '../api'
import type { ChatMsg, SavedSpendCard } from '../store'
import { BUDGET_LOAD_ERROR, SUMMARY_ASK, chatMessageText, getTopicSuggestion, keywordReply, topicById, usesAiReply, type Topic, type TopicAction, type TopicSuggestion } from '../topics'
import { budgetSummaryText } from '../budgetSummary'
import { BudgetSummaryCard } from './BudgetSummaryCard'
import styles from './AiChat.module.css'
import { BillPhotoQuestion } from './BillPhotoQuestion'
import { PhotoDebugCard } from './PhotoDebugCard'
import { describeFile, imageSize, photoArrived, photoDebug, photoDebugEnabled, photoPickStarted, sizeText } from '../photoDebug'
import { UsageGuide } from './UsageGuide'
import { NearbySearch } from './NearbySearch'
import { NEARBY_PROMPT } from '../nearbySearch'
import { supportGuide } from '../usageGuide'
import guideStyles from './UsageGuide.module.css'
import { useAuthStore } from '@/features/auth'
import type { RegisteredBill } from '@/features/documents/api'
import { AiIncomeDocumentImport } from '@/features/documents/IncomeDocumentImport'
import common from '@/styles/common.module.css'

type Props = {
  region: string
  name: string
  className?: string
  /** AI 화면 왼쪽 목록에서 고른 대화: 그 말풍선을 보여 주고 같은 대화방에 이어서 물음 */
  initial?: { id: string } & ConversationPage
  incomeOpen: boolean
  startIncomeDocument: boolean
  canImportIncome: boolean
  onOpenIncome: () => void
  onCloseIncome: () => void
  /** 대화방이 생기거나 답을 받은 뒤 (왼쪽 목록의 제목 · 순서를 새로 받음) */
  onActivity?: (id: string) => void
}

const billAction = (bill?: RegisteredBill): TopicAction => ({
  kind: 'link', to: fixedExpensePath(bill), label: '가계부에서 고지서 보기',
})

/** 서버에 저장된 말풍선 → 이 화면 말풍선 (지출 요약은 카드로, 고정 지출 등록은 바로 가기 버튼으로) */
const fromSaved = (m: ChatMsg & { id: string }): Msg => ({
  id: m.id,
  role: m.role,
  text: m.card ? '' : m.text,
  budget: m.card,
  suggestion: m.suggestion,
  nearbyKeyword: m.role === 'bot' ? m.nearbyKeyword : undefined,
  action: m.billRegistered ? billAction(m.reportBill) : null,
})

const PHOTO_MESSAGE = '사진을 첨부했어요.'
const PHOTO_ACCEPT = 'image/jpeg,image/png'

type PhotoAttachment = { file: File; url: string }
type AiRequest = { id: string | null; text: string; topic?: string; photo?: File }

type Msg = {
  id?: string
  role: 'user' | 'bot'
  text: string
  photo?: string
  action?: TopicAction | null
  suggestion?: TopicSuggestion
  budget?: SavedSpendCard
  nearbyKeyword?: string
  quotaRequest?: AiRequest
}

export function AiChat({ region, name, className, initial, incomeOpen, startIncomeDocument, canImportIncome, onOpenIncome, onCloseIncome, onActivity }: Props) {
  const accountId = useAuthStore((s) => s.user?.id)
  const sessionKey = useAuthStore((s) => s.sessionKey)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [photo, setPhoto] = useState<PhotoAttachment | null>(null)
  const [photoError, setPhotoError] = useState('')
  // 사진을 줄이는 동안만 '사진 준비 중' 표시 (마지막으로 고른 사진만 반영)
  const [photoPreparing, setPhotoPreparing] = useState(false)
  const photoPick = useRef(0)
  const photoUrls = useRef(new Set<string>())
  const ctx = { region, name, hasPhoto: false }

  const [msgs, setMsgs] = useState<Msg[]>(() => initial?.msgs.map(fromSaved) ?? [])
  const [olderMsgs, setOlderMsgs] = useState<Msg[]>([])
  const [nextBeforeId, setNextBeforeId] = useState(initial?.nextBeforeId ?? null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const olderRequest = useRef<AbortController | null>(null)
  const quotaRequest = msgs.at(-1)?.quotaRequest
  // 다른 화면에서 ?topic=trash&fill=치킨뼈 로 들어오면 그 분야를 바로 펼침
  const [guideSource, setGuideSource] = useState<'topic' | 'quota' | null>(() => params.get('topic') === 'guide' ? 'topic' : null)
  const guideOpen = !!guideSource
  const [topic, setTopic] = useState<Topic | null>(() => guideSource ? null : topicById(params.get('topic')))
  const [keyword, setKeyword] = useState(() => topic?.input ? params.get('fill') ?? '' : '')
  const summarySelected = topic?.id === 'summary'
  const nearbySelected = topic?.id === 'nearby'
  const [pending, setPending] = useState(false)
  const [plus, setPlus] = useState(false)
  const [copied, setCopied] = useState<string>()
  const scrollRef = useRef<HTMLDivElement>(null)
  const firstMessage = useRef<HTMLDivElement>(null)
  const scrollAnchor = useRef<{ node: HTMLDivElement; top: number } | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const topicTrigger = useRef<HTMLButtonElement>(null)
  const incomeRecordButton = useRef<HTMLButtonElement>(null)
  const quotaGuideTrigger = useRef<HTMLButtonElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const alive = useRef(true)
  const conversation = useRef<string | null>(initial?.id ?? null)

  useEffect(() => {
    alive.current = true
    const urls = photoUrls.current
    return () => {
      alive.current = false
      olderRequest.current?.abort()
      for (const url of urls) URL.revokeObjectURL(url)
      urls.clear()
    }
  }, [])

  // 답을 다 받으면(쓰는 중 → 끝) 왼쪽 목록에 알림: 새 대화방이 목록에 생기고 제목 · 순서가 맞춰짐
  const wasPending = useRef(false)
  const activity = useRef(onActivity)
  useEffect(() => {
    activity.current = onActivity
  })
  useEffect(() => {
    if (wasPending.current && !pending && conversation.current) activity.current?.(conversation.current)
    wasPending.current = pending
  }, [pending])

  // 주소의 ?topic= 은 한 번 읽고 지움 (새로고침해도 같은 분야가 계속 열리지 않게)
  useEffect(() => {
    if (params.has('topic')) {
      const next = new URLSearchParams(params)
      next.delete('topic')
      next.delete('fill')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

  useLayoutEffect(() => {
    const scroll = scrollRef.current
    if (!guideOpen && scroll) scroll.scrollTop = scroll.scrollHeight
  }, [msgs, pending, guideOpen, incomeOpen, startIncomeDocument])

  useLayoutEffect(() => {
    const anchor = scrollAnchor.current
    scrollAnchor.current = null
    if (anchor && scrollRef.current) scrollRef.current.scrollTop += anchor.node.getBoundingClientRect().top - anchor.top
  }, [olderMsgs])

  const loadOlder = async () => {
    const id = conversation.current
    if (!id || !nextBeforeId || olderRequest.current) return
    const request = new AbortController()
    olderRequest.current = request
    setHistoryLoading(true)
    setHistoryError('')
    try {
      const page = await loadConversation(id, nextBeforeId, request.signal)
      if (request.signal.aborted) return
      const node = firstMessage.current
      if (node) scrollAnchor.current = { node, top: node.getBoundingClientRect().top }
      setOlderMsgs((previous) => [...page.msgs.map(fromSaved), ...previous])
      setNextBeforeId(page.nextBeforeId)
    } catch (error) {
      if (!request.signal.aborted) setHistoryError(`이전 메시지를 불러오지 못했어요. ${getErrorMessage(error)}`)
    } finally {
      olderRequest.current = null
      if (!request.signal.aborted) setHistoryLoading(false)
    }
  }

  const openIncome = () => {
    setPlus(false)
    onOpenIncome()
    requestAnimationFrame(() => incomeRecordButton.current?.focus({ preventScroll: true }))
  }

  const closeIncome = () => {
    onCloseIncome()
    requestAnimationFrame(() => topicTrigger.current?.focus({ preventScroll: true }))
  }

  const pickTopic = (t: Topic, original?: string) => {
    if (t.id === 'guide') {
      setGuideSource('topic')
      setPlus(false)
      return
    }
    if (original === undefined && topic?.id === t.id) {
      setTopic(null)
      return
    }
    setTopic(t)
    if (t.id === 'nearby') setPlus(false)
    setKeyword(t.input ? original ?? '' : '')
    if (t.input) requestAnimationFrame(() => inputRef.current?.focus())
  }

  const closeGuide = () => {
    const trigger = guideSource === 'quota' ? quotaGuideTrigger : topicTrigger
    setGuideSource(null)
    requestAnimationFrame(() => (trigger.current ?? topicTrigger.current)?.focus({ preventScroll: true }))
  }

  const clearPhoto = () => {
    if (photo) {
      URL.revokeObjectURL(photo.url)
      photoUrls.current.delete(photo.url)
    }
    setPhoto(null)
    setPhotoError('')
  }

  // 휴대폰 카메라 사진은 보통 2MB 를 넘어서, 서버 한도(2MB)에 맞게 브라우저에서 먼저 줄인 뒤 첨부해요
  const onPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]
    e.target.value = ''
    setPlus(false)
    photoArrived()
    if (!picked) { photoDebug('사진 없이 돌아옴 (선택 취소 또는 파일 전달 안 됨)'); return }
    const pick = ++photoPick.current
    if (photoDebugEnabled()) {
      photoDebug(`사진 도착: ${describeFile(picked)}`)
      photoDebug(`사진 크기: ${await imageSize(picked)}`)
    }
    let f = picked
    if (PHOTO_ACCEPT.split(',').includes(picked.type)) {
      setPhotoError('')
      setPhotoPreparing(true)
      const started = performance.now()
      photoDebug('줄이기 시작')
      try {
        f = await shrinkPhoto(picked)
        photoDebug(`줄이기 끝: ${sizeText(f.size)}${f === picked ? ' (원본 그대로)' : ''}, ${((performance.now() - started) / 1000).toFixed(1)}초`)
      } catch (err) {
        photoDebug(`줄이기 오류: ${err instanceof Error ? err.message : String(err)}`)
        throw err
      } finally {
        if (alive.current && pick === photoPick.current) setPhotoPreparing(false)
      }
    } else photoDebug('JPG·PNG가 아니라 줄이지 않음')
    if (!alive.current) { photoDebug('첨부 중단: AI 화면이 닫히거나 다시 그려짐'); return }
    if (pick !== photoPick.current) { photoDebug('첨부 건너뜀: 그사이 다른 사진을 고름'); return }
    if (!PHOTO_ACCEPT.split(',').includes(f.type) || !f.size || f.size > PHOTO_LIMIT_BYTES) {
      photoDebug(`거절: ${f.type || '(형식 없음)'}, ${sizeText(f.size)} (JPG·PNG 2MB 이하만)`)
      setPhotoError('2MB 이하의 JPG 또는 PNG 사진을 선택해 주세요.')
      return
    }
    clearPhoto()
    const url = URL.createObjectURL(f)
    photoUrls.current.add(url)
    setPhoto({ file: f, url })
    photoDebug('첨부 완료')
  }

  const requestAi = async (request: AiRequest) => {
    const answer = await askAi(request.id, request.text, request.topic, request.photo)
    if (!alive.current) return true
    if (!answer) return false
    setMsgs((m) => [...m, {
      role: 'bot',
      text: answer.text,
      quotaRequest: answer.kind === 'gemini-quota' ? request : undefined,
    }])
    setPending(false)
    return true
  }

  const showSupportGuide = (request: AiRequest) => {
    const { name, path, steps, to, link } = supportGuide
    const instructions = steps.map((step, i) => `${i + 1}. ${step}`).join('\n')
    setMsgs((m) => [...m,
      { role: 'user', text: name },
      { role: 'bot', text: `${path}\n\n${instructions}`, action: { kind: 'link', to, label: link }, quotaRequest: request },
    ])
  }

  const retryQuestion = async (request: AiRequest) => {
    if (pending) return
    setPending(true)
    setMsgs((m) => [...m, { role: 'user', text: request.text || PHOTO_MESSAGE }])
    inputRef.current?.focus({ preventScroll: true })
    if (await requestAi(request)) return
    setMsgs((m) => [...m, { role: 'bot', text: 'AI 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.', quotaRequest: request }])
    setPending(false)
  }

  const text = chatMessageText(topic, keyword)
  const isSummary = summarySelected || ((!topic || topic.id === 'qna') && SUMMARY_ASK.test(text))
  const sentPhoto = isSummary || nearbySelected ? null : photo
  const canSend = (!!text || !!sentPhoto) && !pending && !photoPreparing
  const send = () => {
    if (!canSend) return
    const t = topic
    const redirect = sentPhoto ? null : getTopicSuggestion(t, text)
    setMsgs((m) => [...m, { role: 'user', text: text || PHOTO_MESSAGE, photo: sentPhoto?.url }])
    // 말풍선에 쓰는 사진 주소는 지우지 않고 첨부 칸만 비움
    if (!redirect) {
      if (sentPhoto) setPhoto(null)
      if (summarySelected) setTopic(null)
      if (nearbySelected) setMsgs((m) => [...m, { role: 'bot', text: NEARBY_PROMPT, nearbyKeyword: text }])
    } else {
      setMsgs((m) => [...m, { role: 'bot', ...redirect }])
    }
    setKeyword('')
    setPending(true)
    // 대화방: 이 화면에서 처음 물을 때 만들고 계속 이어 씀 (서버를 못 쓰면 null → 이 화면에서만 대화)
    void (async () => {
      if (!conversation.current) conversation.current = await createConversation('AI_PAGE', isSummary ? 'summary' : t?.id)
      if (!alive.current || useAuthStore.getState().sessionKey !== sessionKey) return
      const id = conversation.current
      if (redirect) {
        await recordExchange(id, text, redirect.text, { type: 'LINK', data: { to: '/ai', ...redirect.suggestion } })
        if (alive.current) setPending(false)
        return
      }
      if (nearbySelected) {
        void recordExchange(id, text, NEARBY_PROMPT, { type: 'LINK', data: { to: '/map', nearbyKeyword: text } })
        if (alive.current) setPending(false)
        return
      }
      if (isSummary) {
        if (!alive.current) return
        const summary = await loadMonthlyBudget().catch(() => null)
        if (!alive.current) return
        setMsgs((m) => [...m, summary
          ? { role: 'bot', text: '', budget: summary }
          : { role: 'bot', text: BUDGET_LOAD_ERROR }])
        if (summary) void recordExchange(id, text, budgetSummaryText(summary), { type: 'SPEND_SUMMARY', data: summary })
        setPending(false)
        return
      }
      // 서버 모드는 대화방을 못 만들었어도(id 없음) askAi 가 연결 실패 안내를 돌려줌. 데모 답변은 모의 모드에서만
      if ((sentPhoto || usesAiReply(t)) && await requestAi({ id, text, topic: t?.id ?? (sentPhoto ? undefined : 'qna'), photo: sentPhoto?.file })) return
      await new Promise((resolve) => setTimeout(resolve, 500))
      if (!alive.current) return
      const out = t?.reply?.(text, ctx) ?? keywordReply(text)
      setMsgs((m) => [...m, { role: 'bot', text: out, action: t?.action?.(text) ?? null }])
      void recordExchange(id, text, out)
      setPending(false)
    })()
  }

  const runAction = (a: TopicAction, text: string, key: string) => {
    if (a.kind === 'link') return navigate(a.to)
    // 문자 복사: 첫 문단(안내)과 마지막 문단(※ 메모)을 빼고 본문만
    const body = text.split('\n\n').slice(1, -1).join('\n\n')
    navigator.clipboard.writeText(body).then(
      () => setCopied(key),
      () => setCopied(undefined),
    )
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }

  return (
    <div className={cx(styles.chat, className)}>
      {guideOpen && <UsageGuide onBack={closeGuide} onNavigate={closeGuide} />}
      <div className={guideStyles.conversation} hidden={guideOpen}>
        <div ref={scrollRef} className={styles.scroll} role="log" aria-label="AI 대화">
          {nextBeforeId && (
            <div className={styles.history}>
              <Button variant="line" disabled={historyLoading} onClick={() => void loadOlder()}>
                {historyLoading ? '이전 메시지 불러오는 중…' : '이전 메시지 불러오기'}
              </Button>
              {historyError && <p role="alert">{historyError}</p>}
            </div>
          )}
          {!msgs.length && !incomeOpen && (
            <div className={styles.empty}>
              <b>무엇을 도와드릴까요?</b>
              <small>주제를 고르거나 바로 물어보세요.</small>
            </div>
          )}
          {[...olderMsgs, ...msgs].map((m, i) => {
            const key = m.id ?? `local-${i - olderMsgs.length}`
            return (
              <div key={key} ref={i === 0 ? firstMessage : undefined} className={cx(styles.msg, m.role === 'user' ? styles.user : styles.bot, (m.budget || m.nearbyKeyword) && styles.detailMessage)}>
                {m.photo && <img src={m.photo} alt="첨부한 사진" className={styles.sentPhoto} />}
                {m.nearbyKeyword ? <NearbySearch keyword={m.nearbyKeyword} /> : m.text && <p>{m.text}</p>}
                {m.budget && <BudgetSummaryCard card={m.budget} onGo={() => navigate('/my/budget')} />}
                {m.suggestion && <SuggestedTopicChip suggestion={m.suggestion} disabled={pending} onPick={pickTopic} />}
                {m.action && (
                  <button type="button" className={styles.actionBtn} onClick={() => runAction(m.action!, m.text, key)}>
                    {copied === key ? '복사됐어요' : m.action.label}
                  </button>
                )}
              </div>
            )
          })}
          {quotaRequest && (
            <div className={styles.quotaMenu} role="group" aria-label="AI 사용량 소진 시 선택할 수 있는 기능">
              <button ref={quotaGuideTrigger} type="button" onClick={() => { setGuideSource('quota'); setPlus(false) }}>사용 방법</button>
              <button type="button" onClick={() => showSupportGuide(quotaRequest)}>{supportGuide.name}</button>
              <button type="button" onClick={() => void retryQuestion(quotaRequest)}>질문 다시 보내기</button>
            </div>
          )}
          {pending && (
            <div className={cx(styles.msg, styles.bot, styles.typing)} aria-label="답변 쓰는 중">
              <i />
              <i />
              <i />
            </div>
          )}
          {incomeOpen && <div role="group" aria-label="수입 기록" className={cx(styles.msg, styles.bot, styles.detailMessage, common.stack)}>
            <Button ref={incomeRecordButton} variant="line" block onClick={() => navigate('/my/budget/income', { state: { openIncomeRecord: true } })}>수입 직접 입력</Button>
            {canImportIncome && <>
              <AiIncomeDocumentImport key={String(startIncomeDocument)} startOpen={startIncomeDocument} />
              <div><Link className={common.link} to="/my/budget/income?source=document">문서 등록 내역 보기</Link></div>
            </>}
            <div><Button variant="ghost" onClick={closeIncome}>수입 기록 닫기</Button></div>
          </div>}
        </div>

        <TopicPicker activeId={topic?.id} suggestPhoto={!!photo} triggerRef={topicTrigger} onPick={pickTopic} onIncome={openIncome} />
        {topic?.id === 'bill' && <BillPhotoQuestion key={accountId} entryPoint="AI_PAGE" getConversationId={() => conversation.current}
          onExchange={(question, answer, { conversationId, registered, bill }) => {
            if (!alive.current) return
            conversation.current = conversationId
            setMsgs((m) => [...m, { role: 'user', text: question }, { role: 'bot', text: answer,
              action: registered ? billAction(bill) : null }])
            activity.current?.(conversationId)
          }} />}

        {photo && (
          <div className={styles.attached}>
            <img src={photo.url} alt="첨부한 사진" />
            <button type="button" onClick={clearPhoto} aria-label="사진 빼기">
              ✕
            </button>
          </div>
        )}
        {photoPreparing && <p role="status" className={styles.photoNotice}>사진 준비 중…</p>}
        {photoError && <p role="alert" className={styles.photoNotice}>{photoError}</p>}
        {photoDebugEnabled() && <PhotoDebugCard />}
        {sentPhoto && <p className={styles.photoNotice}>보내면 Gemini가 사진과 최근 대화를 참고해 답해요.</p>}

        <div className={styles.barWrap}>
          {topic && <SelectedTopicChip topic={topic} onClear={() => setTopic(null)} />}
          {plus && (
            <>
              <div className={styles.backdrop} onClick={() => setPlus(false)} />
              <div className={styles.plusMenu} role="menu">
                <button type="button" role="menuitem" onClick={() => { photoPickStarted('카메라'); cameraRef.current?.click() }}>
                  <span aria-hidden="true">📷</span> 카메라로 찍기
                </button>
                <button type="button" role="menuitem" onClick={() => { photoPickStarted('파일'); fileRef.current?.click() }}>
                  <span aria-hidden="true">🖼️</span> 사진·파일 고르기
                </button>
              </div>
            </>
          )}
          <form
            className={styles.bar}
            onSubmit={(e) => {
              e.preventDefault()
              send()
            }}
          >
            <button type="button" className={cx(styles.plus, plus && styles.plusOn)} onClick={() => setPlus((v) => !v)} disabled={nearbySelected} aria-label="사진 첨부" aria-haspopup="menu" aria-expanded={plus}>
              <svg viewBox="0 0 24 24" width={26} height={26} aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
            <textarea ref={inputRef} rows={1} value={keyword} onChange={(e) => setKeyword(e.target.value)} onKeyDown={onKey} placeholder={summarySelected ? '보내기를 눌러 수입 대비 지출을 확인하세요' : topic?.input?.placeholder ?? '궁금한 키워드나 질문을 입력하세요'} aria-label={topic?.input?.label ?? '질문 입력'} disabled={summarySelected} />
            <button type="submit" className={styles.send} disabled={!canSend} aria-label="보내기">
              <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true">
                <path d="M12 19V6M6 11l6-6 6 6" />
              </svg>
            </button>
          </form>
          {/* 카메라는 accept 를 image/* 로 둬야 안드로이드 브라우저가 고르기 창 대신 카메라를 바로 열어요. 형식(JPEG · PNG)은 onPhoto 에서 걸러요 */}
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void onPhoto(e)} />
          <input ref={fileRef} type="file" accept={PHOTO_ACCEPT} hidden onChange={(e) => void onPhoto(e)} />
        </div>
      </div>
    </div>
  )
}
