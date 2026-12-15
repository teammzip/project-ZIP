import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui'
import { geocode, GeocodeError } from '@/lib/geocode'
import styles from './SurveyPage.module.css'
import { addressOption, type AddressOption, type RegionResult } from './addressResult'

const cache = new Map<string, AddressOption[]>()

export function AddressSearch({ onSelect }: { onSelect: (address: string, point: AddressOption['point']) => void }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<AddressOption[] | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  const search = async () => {
    if (loading) return
    const keyword = query.trim().replace(/\s+/g, ' ')
    setError('')
    setResults(null)
    if (keyword.length < 2) { setError('동네 이름을 두 글자 이상 입력해 주세요.'); return }
    if (cache.has(keyword)) { setResults(cache.get(keyword)!); return }
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    try {
      const data = await geocode('REGION', keyword, controller.signal) as RegionResult[]
      const options = data.map(addressOption).filter((option): option is AddressOption => !!option)
      const addresses = [...new Map(options.map((option) => [option.address, option])).values()]
      if (!controller.signal.aborted) { cache.set(keyword, addresses); setResults(addresses) }
    } catch (error) {
      if (!controller.signal.aborted) setError(error instanceof GeocodeError ? error.message : '동네를 검색하지 못했어요. 잠시 후 다시 검색해 주세요.')
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  return <div className={styles.addressSearch}>
    <label htmlFor="region-keyword">동네 이름
      <input id="region-keyword" value={query} maxLength={80} placeholder="예) 합정동, 서울 마포구" disabled={loading}
        onChange={(e) => { setQuery(e.target.value); setResults(null); setError('') }}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void search() } }} />
    </label>
    <Button variant="line" onClick={() => void search()} loading={loading}>동네 검색</Button>
    {error && <p role="alert">{error}</p>}
    <div aria-live="polite">
      {results?.length === 0 && <p>검색 결과가 없어요. 시·군·구 또는 동·읍·면 이름으로 다시 검색해 주세요.</p>}
      {!!results?.length && <ul className={styles.addressResults} aria-label="간략한 주소 검색 결과">
        {results.map(({ address, point }) => <li key={address}><button type="button" onClick={() => onSelect(address, point)}>{address}<span>선택</span></button></li>)}
      </ul>}
    </div>
    <a className={styles.sub} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
  </div>
}
