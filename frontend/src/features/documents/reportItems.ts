const tableDivider = /^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?$/
const label = /^\p{L}/u
const number = /^[+−-]?\s*[₩￦]?\s*\d/
const chargeSuffixes = [
  '요금(?:액|계|합계|소계)?', '전기료', '가스비', '수도료', '수도세', '수신료', '사용료', '관리비', '수수료',
  '부가가치세', '부가세', '기금', '부담금', '연체료', '가산금', '이월금', '감액',
  '(?:할인|감면|절사|차감|미납)(?:액|금액)?', '(?:조정|청구|납부)(?:액|금액)',
].join('|')
const chargeLabel = new RegExp(String.raw`^(?:\d+원미만)?[가-힣]{0,20}(?:${chargeSuffixes})(?:\((?:당월|전월|이번달|지난달)\))?$`)
const chargeTotal = /^(?:총|청구|납부|당월|전월)?(?:합계|소계)$/
const amountPattern = String.raw`[+−-]?\s*[₩￦]?\s*(?:\d{1,3}(?:,\s*\d{3})+|\d+)\s*원?`
const standaloneAmount = new RegExp(`^${amountPattern}$`)
const inlineCharge = new RegExp(`^(.+?)\\s*[:·]?\\s*(${amountPattern})$`)

export type ReportItem = { kind: 'charge'; label: string; amount: string } | { kind: 'other'; text: string }

function isChargeLabel(text: string) {
  const compact = text.normalize('NFKC').replace(/\s/g, '')
  return chargeLabel.test(compact) || chargeTotal.test(compact)
}

function formatAmount(text: string) {
  const normalized = text.normalize('NFKC').trim()
  if (!standaloneAmount.test(normalized)) return null
  const digits = normalized.replace(/[\s,₩￦원]/g, '').replace('−', '-')
  return `${digits.replace(/\B(?=(\d{3})+$)/g, ',')}원`
}

export function reportItemText(item: ReportItem): string {
  if (item.kind === 'other') return item.text.trim()
  const label = item.label.trim()
  const amount = item.amount.trim()
  return label && amount ? `${label}: ${formatAmount(amount) ?? amount}` : ''
}

function readReportLines(text: string): string[] {
  const lines = text.split(/\r\n?|\n/).map((line) => line.trim())
  let inTable = false
  return lines.flatMap((line, index) => {
    if (tableDivider.test(line)) return ['']
    if (!line.includes('|')) {
      inTable = false
      return [line]
    }
    const next = lines[index + 1] ?? ''
    inTable = inTable || (next.includes('|') && tableDivider.test(next)) || (line.startsWith('|') && line.endsWith('|'))
    if (!inTable) return [line]

    const cells = line.replace(/^\||\|$/g, '').split(/(?<!\\)\|/)
      .map((cell) => cell.replace(/\\\|/g, '|').replace(/<br\s*\/?>/gi, ' ').trim())
    // Some notices place two label–value pairs on the same printed line.
    if (cells.length === 4 && label.test(cells[0]) && label.test(cells[2]) && cells[1] && cells[3]
      && (number.test(cells[1].normalize('NFKC')) || number.test(cells[3].normalize('NFKC')))) {
      return [`${cells[0]}: ${cells[1]}`, `${cells[2]}: ${cells[3]}`]
    }
    const values = cells.filter(Boolean)
    return values.length ? [values.join(values.length === 2 ? ': ' : ' · ')] : []
  })
}

export function readReportItems(text: string): ReportItem[] {
  const lines = readReportLines(text)
  const items: ReportItem[] = []
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    if (!line) continue
    const inline = inlineCharge.exec(line.normalize('NFKC'))
    if (inline && isChargeLabel(inline[1])) {
      items.push({ kind: 'charge', label: inline[1].trim(), amount: formatAmount(inline[2]) ?? inline[2] })
      continue
    }
    // Keep runs of standalone numbers editable when OCR loses their row alignment.
    const name = line.replace(/[:：]\s*$/, '').trim()
    const amount = isChargeLabel(name) ? formatAmount(lines[index + 1] ?? '') : null
    if (amount && !formatAmount(lines[index + 2] ?? '')) {
      items.push({ kind: 'charge', label: name, amount })
      index++
    } else items.push({ kind: 'other', text: line })
  }
  return items
}
