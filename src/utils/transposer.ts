const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
const NOTE_INDEX: Record<string, number> = {
  C: 0, 'B#': 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, Fb: 4,
  F: 5, 'E#': 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11
}

// Captura acordes inteiros, inclusive baixo sobreposto: C#m7, Bb/D, F#sus4(add9).
export const CHORD_TOKEN = /(?<![A-Za-z0-9#b])([A-G](?:#|b)?(?:[a-zA-Z0-9+()°øΔ-]*)(?:\/[A-G](?:#|b)?)?)(?![A-Za-z0-9#b])/g

export function transposeNote(note: string, semitones: number, preferFlats = false): string {
  const index = NOTE_INDEX[note]
  if (index === undefined) return note
  const target = ((index + semitones) % 12 + 12) % 12
  return (preferFlats ? FLATS : SHARPS)[target]
}

export function transposeChord(chord: string, semitones: number): string {
  if (!semitones) return chord
  const preferFlats = chord.includes('b') && !chord.includes('#')
  return chord.replace(/^([A-G](?:#|b)?)(.*?)(?:\/([A-G](?:#|b)?))?$/, (_, root: string, suffix: string, bass?: string) => {
    const transposedRoot = transposeNote(root, semitones, preferFlats)
    return `${transposedRoot}${suffix}${bass ? `/${transposeNote(bass, semitones, preferFlats)}` : ''}`
  })
}

export function transposeContent(content: string, semitones: number): string {
  return content.replace(CHORD_TOKEN, (chord) => transposeChord(chord, semitones))
}

export function transposeKey(key: string, semitones: number): string {
  return key.replace(/[A-G](?:#|b)?/, (note) => transposeNote(note, semitones, key.includes('b')))
}
