import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui'
import { cx } from '@/lib/cx'
import { todayStr } from '@/lib/date'
import { readJSON, writeJSON } from '@/lib/storage'
import { useNotiActions, useNotis } from '../notifications'
import styles from './HomePhotoCard.module.css'

/* 홈 알림 카드 (팀장님 시안)
 * - HomeNotiCard: 맨 위 줄 메모 옆 알림 칸 (components/home-noti.js)
 *   안 읽은 알림만 보여 줌. 읽은 알림은 "알림 전체 보기"(/my/noti)에서 봄
 *   "닫기"를 누른 알림은 오늘 하루 안 보임(localStorage 'zip-home-noti-closed'). 다음 날이면 다시 나옴 */
const KEY = 'zip-home-noti-closed'
/** 홈 알림 칸에 한 번에 보여 줄 알림 수 */
const MAX_SHOWN = 3

function readClosed(): string[] {
  const c = readJSON<{ date: string; ids: string[] }>(KEY)
  return c && c.date === todayStr() && Array.isArray(c.ids) ? c.ids : []
}

/** 메모 옆 알림 칸: 알림이 세로로 쌓여 있고, 맨 위부터 "닫기"를 누르면 옆으로 날아가며 아래 알림이 올라옴.
 * 닫기 = 읽음 (종 · 메뉴 숫자와 알림함에서도 같이 사라짐). 알림 내용을 누르면 그 화면으로 가면서 읽음.
 * 3개까지 보이고(팀장님 시안 #30) 나머지는 "+N개 더 있어요". 다 닫아도 칸은 남아 "새 알림이 없어요" + 닫은 알림 다시 보기 */
export function HomeNotiCard() {
  const { notis, notiRead, notiOn } = useNotis()
  const { markRead } = useNotiActions()
  const navigate = useNavigate()
  const [closed, setClosed] = useState(readClosed)
  const [leaving, setLeaving] = useState<string | null>(null)
  // 홈에는 아직 안 읽은 알림만 (서버 알림은 서버의 읽음 표시, 모의 모드 알림은 이 브라우저의 읽음 기록 — useNotis 가 합쳐 줌)
  const list = notiOn ? notis.filter((x) => !notiRead[x.id] && !closed.includes(x.id)) : []
  const shown = list.slice(0, MAX_SHOWN)
  const more = list.length - shown.length

  const save = (ids: string[]) => {
    writeJSON(KEY, { date: todayStr(), ids })
    setClosed(ids)
  }
  const close = (id: string) => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setLeaving(id) // 옆으로 날아간 뒤 지우고, 아래 알림이 올라옴
    setTimeout(
      () => {
        setLeaving(null)
        save([...readClosed(), id]) // 서버에 읽음이 저장되기 전까지 바로 숨겨 둠
        void markRead([id]).catch(() => {})
      },
      reduce ? 0 : 320,
    )
  }

  return (
    <section className={styles.noti} aria-label="알림">
      <div className={styles.notiHead}>
        <b>🔔 알림</b>
        {list.length > 0 && <span className={styles.count}>{list.length}개</span>}
        <Link to="/my/noti" className={styles.all}>
          알림 전체 보기
        </Link>
      </div>
      {list.length === 0 ? (
        <div className={styles.empty}>
          <span aria-hidden="true">🔔</span>
          <b>{notiOn ? '새 알림이 없어요' : '알림이 꺼져 있어요'}</b>
          <small>{notiOn ? '알림이 생기면 여기에 쌓여요.' : '내 정보에서 알림 받기를 켜 보세요.'}</small>
          {notiOn && closed.length > 0 && (
            <Button variant="line" onClick={() => save([])}>
              닫은 알림 다시 보기
            </Button>
          )}
        </div>
      ) : (
        <div className={styles.stack} aria-live="polite">
          {shown.map((item) => (
            <div key={item.id} className={cx(styles.row, leaving === item.id && styles.out)}>
              <span className={styles.ico}>{item.ico}</span>
              {item.to ? (
                <button
                  type="button"
                  className={cx(styles.text, styles.textBtn)}
                  onClick={() => {
                    void markRead([item.id]).catch(() => {})
                    navigate(item.to!)
                  }}
                  aria-label={`${item.t} 알림 열기`}
                >
                  <b>{item.t}</b>
                  <small>{item.s}</small>
                </button>
              ) : (
                <div className={styles.text}>
                  <b>{item.t}</b>
                  <small>{item.s}</small>
                </div>
              )}
              <span className={styles.time}>{item.time}</span>
              <button type="button" className={styles.close} onClick={() => close(item.id)} aria-label={`${item.t} 알림 닫기`} disabled={leaving === item.id}>
                닫기
              </button>
            </div>
          ))}
        </div>
      )}
      {more > 0 && (
        <button type="button" className={styles.more} onClick={() => navigate('/my/noti')}>
          +{more}개 더 있어요
        </button>
      )}
    </section>
  )
}
