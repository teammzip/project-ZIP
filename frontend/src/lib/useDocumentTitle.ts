import { useEffect } from 'react'

/** index.html 의 기본 제목. 검색 결과 · 브라우저 탭에 보여요 */
export const SITE_TITLE = 'ZIP – 자취생 생활 도우미'

/** 공개 화면의 브라우저 탭 제목. 화면을 떠나면 이전 제목으로 되돌려서, 로그인 뒤 화면에 남지 않아요 */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    const previous = document.title
    document.title = title
    return () => {
      document.title = previous
    }
  }, [title])
}
