import { apiClient, getErrorMessage } from './apiClient'
import { isMockApi } from './apiMode'

/* 주소 · 동네 이름 → 좌표 (OpenStreetMap Nominatim).
 * 공개 서버는 "앱 전체 사용자를 합쳐 초당 1회 이하"라서 서버 모드는 백엔드(POST /api/geocode)가 간격 · 캐시를 맡아요.
 * 가짜 API 모드는 백엔드가 없어 개발자 브라우저에서 직접 부르고, 이 탭 안에서만 간격을 둬요. */

/** REGION 동네 검색 · PLACE 날씨 · 지도의 동네 좌표 · WORLD 국내로 알아볼 수 없는 주소의 시간대 */
export type GeocodePurpose = 'REGION' | 'PLACE' | 'WORLD'

// 서버의 검색 조건(backend GeocodeService.path)과 같게 유지
const MOCK_PARAMS: Record<GeocodePurpose, Record<string, string>> = {
  REGION: { countrycodes: 'kr', featureType: 'settlement', addressdetails: '1', limit: '20', 'accept-language': 'ko' },
  PLACE: { countrycodes: 'kr', layer: 'address', limit: '5', 'accept-language': 'ko' },
  WORLD: { limit: '2' },
}

// 서버가 앞사람 차례(최대 5초)와 Nominatim 응답(최대 8초)을 기다리는 시간보다 길게
const TIMEOUT = 15_000

/** 주소가 없어서가 아니라 서비스에 닿지 못한 경우. 다른 검색어로 이어서 찾지 않도록 구분 */
export class GeocodeError extends Error {
  override name = 'GeocodeError'
}

/** 결과 모양은 쓰는 쪽에서 확인 (Nominatim jsonv2 와 같은 필드) */
export async function geocode(purpose: GeocodePurpose, query: string, signal: AbortSignal): Promise<unknown> {
  try {
    if (isMockApi) return await mockGeocode(purpose, query, signal)
    return (await apiClient.post<unknown>('/geocode', { purpose, query }, { signal, timeout: TIMEOUT })).data
  } catch (error) {
    signal.throwIfAborted()
    throw new GeocodeError(getErrorMessage(error, '주소를 찾지 못했어요. 잠시 후 다시 시도해 주세요.'))
  }
}

let queue: Promise<unknown> = Promise.resolve()
let nextAt = 0
function mockGeocode(purpose: GeocodePurpose, query: string, signal: AbortSignal) {
  const request = queue.catch(() => undefined).then(async () => {
    const wait = nextAt - Date.now()
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
    signal.throwIfAborted()
    nextAt = Date.now() + 1100
    const url = new URL('https://nominatim.openstreetmap.org/search')
    url.search = new URLSearchParams({ q: query, format: 'jsonv2', ...MOCK_PARAMS[purpose] }).toString()
    const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]) })
    if (!response.ok) throw new Error('주소를 찾지 못했어요. 잠시 후 다시 시도해 주세요.')
    return response.json() as Promise<unknown>
  })
  queue = request
  return request
}
