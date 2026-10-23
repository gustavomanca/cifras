import ChordSheetJS, { defaultPangoRenderer } from 'chordsheetjs'
import { FULL_CHORD_REGEX } from './traditionalToChordPro'

export { FULL_CHORD_REGEX, traditionalToChordPro } from './traditionalToChordPro'

const chordProParser = new ChordSheetJS.ChordProParser()
const htmlFormatter = new ChordSheetJS.HtmlDivFormatter({
  normalizeChords: false,
  normalizeChordSuffix: false,
  cssClasses: { annotation: 'chord' },
  pangoRenderer: {
    convert(text: string): string {
      // O minificador do formatador remove espaços isolados e recuos. Entidades
      // mantêm essas colunas até o navegador, sem alterar atributos do HTML.
      return defaultPangoRenderer.convert(text).replace(
        /(<(?:[^>"']|"[^"]*"|'[^']*')*>)| /g,
        (_match, tag: string | undefined) => tag ?? '&#32;',
      )
    },
  },
})

export function isChordPro(content: string): boolean {
  if (/\{\s*(?:title|artist|key|comment|start_of_\w+|end_of_\w+|soc|eoc|sov|eov)\s*(?::|})/i.test(content)) return true
  // Marcações como [Intro] e [Refrão] são seções da cifra tradicional.
  return Array.from(content.matchAll(/\[([^\]\r\n]+)\]/g))
    .some(([, token]) => FULL_CHORD_REGEX.test(token) || /^N\.?C\.?$/.test(token))
}

/** Faz parse, transposição e renderização com o próprio ChordSheetJS. */
export function renderChordPro(content: string, semitones = 0): { html: string; key: string | null } {
  const song = chordProParser.parse(content)
  const transposed = semitones === 0 ? song : song.transpose(semitones)
  // Mesmo com normalizeChords=false, o renderizador aplica a grafia do tom
  // (por exemplo, Em -> Fbm). Anotações são rótulos literais: usamos esse recurso
  // apenas na cópia de exibição, depois de qualquer transposição solicitada.
  const displaySong = transposed.mapItems((item) => {
    if (item instanceof ChordSheetJS.ChordLyricsPair && item.chords && !item.annotation) {
      const label = item.chords.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      return item.set({ annotation: label })
    }
    return item
  })
  return { html: htmlFormatter.format(displaySong), key: transposed.getSingleMetadataValue('key') }
}
