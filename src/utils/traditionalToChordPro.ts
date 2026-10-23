export const FULL_CHORD_REGEX =
  /^[A-G](#|b)?(m|maj|min|dim|aug|sus|M)?(?:[0-9]|add|alt|[()+-])*(?:\/[A-G](#|b)?)?$/

interface ChordToken {
  chord: string
  column: number
}

// Tabs avançam até a próxima coluna múltipla de oito, em ambas as linhas.
function expandTabs(line: string): string {
  return line.split('\t').reduce((expanded, part, index) =>
    index === 0 ? part : expanded + ' '.repeat(8 - expanded.length % 8) + part, '')
}

function readChordLine(line: string): ChordToken[] | null {
  const tokens = Array.from(line.matchAll(/\S+/g))
  if (!tokens.length || !tokens.every(([token]) => FULL_CHORD_REGEX.test(token))) return null
  return tokens.map((match) => ({ chord: match[0], column: match.index! }))
}

function readSectionLine(line: string): { label: string; chords: ChordToken[] | null } | null {
  const match = /^\s*\[([^\]{}\r\n]+)\](?:\s+(.*))?\s*$/.exec(line)
  if (!match || FULL_CHORD_REGEX.test(match[1])) return null
  const remainder = match[2] ?? ''
  const chords = readChordLine(remainder)
  if (remainder.trim() && !chords) return null
  return { label: match[1].trim(), chords }
}

function mergeChords(chords: ChordToken[], lyrics: string): string {
  const paddedLyrics = lyrics.padEnd(chords[chords.length - 1].column, ' ')
  const parts: string[] = []
  let cursor = 0

  for (const { chord, column } of chords) {
    // As posições sempre se referem à letra original, sem contar as etiquetas.
    parts.push(paddedLyrics.slice(cursor, column), `[${chord}]`)
    cursor = column
  }
  parts.push(paddedLyrics.slice(cursor))
  return parts.join('')
}

/** Converte acordes sobre a letra preservando os tokens e suas colunas. */
export function traditionalToChordPro(content: string, metadata: { title?: string; artist?: string; key?: string } = {}): string {
  const lines = content.replace(/\r\n?/g, '\n').split('\n').map(expandTabs)
  const result: string[] = []

  for (let index = 0; index < lines.length; index++) {
    const section = readSectionLine(lines[index])
    if (section) {
      result.push(`{comment: ${section.label}}`)
      if (section.chords) result.push(mergeChords(section.chords, ''))
      continue
    }

    const chords = readChordLine(lines[index])
    if (!chords) {
      result.push(lines[index])
      continue
    }

    const next = lines[index + 1]
    const hasLyrics = next !== undefined && next.trim() !== '' && !readChordLine(next)
      && !readSectionLine(next) && !/^\s*\{[^}]+\}\s*$/.test(next)
    result.push(mergeChords(chords, hasLyrics ? next : ''))
    if (hasLyrics) index++
  }

  const directives = [
    metadata.title ? `{title: ${metadata.title}}` : '',
    metadata.artist ? `{artist: ${metadata.artist}}` : '',
    metadata.key ? `{key: ${metadata.key}}` : ''
  ].filter(Boolean).join('\n')

  return [directives, result.join('\n')].filter(Boolean).join('\n\n')
}
