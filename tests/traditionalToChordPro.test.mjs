import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { build } from 'vite'

// Usa o mesmo empacotador do aplicativo para testar também o formatador HTML real.
const bundle = await build({
  configFile: false,
  logLevel: 'silent',
  build: {
    write: false,
    minify: false,
    lib: {
      entry: fileURLToPath(new URL('../src/utils/chordpro.ts', import.meta.url)),
      formats: ['es'],
    },
  },
})
const output = Array.isArray(bundle) ? bundle[0].output : bundle.output
const { code } = output.find((file) => file.type === 'chunk' && file.isEntry)
const { FULL_CHORD_REGEX, traditionalToChordPro, isChordPro, renderChordPro } = await import(
  `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
)

const originalCifra = await readFile(new URL('./fixtures/cifra-club.txt', import.meta.url), 'utf8')

function renderedLyrics(html) {
  return [...html.matchAll(/<div class="lyrics"[^>]*>(.*?)<\/div>/g)]
    .map(([, text]) => text.replace(/&#32;/g, ' ')).join('')
}

function renderedChords(html) {
  return [...html.matchAll(/<div class="chord"[^>]*>(.*?)<\/div>/g)]
    .map(([, chord]) => chord).filter(Boolean)
}

test('valida tokens completos, incluindo acidentes, modificadores e baixos', () => {
  const chords = ['G#', 'G#m', 'Bb', 'Cmaj7', 'Dmin7', 'Fdim', 'Eaug', 'Asus4', 'CM7', 'Cadd9', 'G7alt', 'C7(+9)', 'C7-5', 'D/F#', 'Bbm7/Db']
  for (const chord of chords) {
    assert.ok(FULL_CHORD_REGEX.test(chord), chord)
    assert.equal(traditionalToChordPro(`${chord}\ntexto`), `[${chord}]texto`)
  }
})

test('não aceita apenas o prefixo de um token inválido', () => {
  for (const token of ['G#palavra', 'Cmaj7xyz', 'H', 'Amigo', 'C/', '/G', 'G##']) {
    assert.equal(FULL_CHORD_REGEX.test(token), false, token)
    assert.equal(traditionalToChordPro(`${token}\ntexto`), `${token}\ntexto`)
  }
})

test('insere todos os acordes nas colunas originais da letra', () => {
  assert.equal(
    traditionalToChordPro('C   G#m   Bb/D\nabcdefghijklmnopqrst'),
    '[C]abcd[G#m]efghij[Bb/D]klmnopqrst',
  )
})

test('preserva recuo e espaços na letra', () => {
  assert.equal(traditionalToChordPro('  G#    D/F#\n  ab  cd ef'), '  [G#]ab  cd[D/F#] ef')
})

test('preserva letras acentuadas nas posições originais', () => {
  assert.equal(traditionalToChordPro('G#m  Bb\ncafé ação'), '[G#m]café [Bb]ação')
})

test('mantém acordes que estão depois do fim da letra', () => {
  assert.equal(traditionalToChordPro('C          G#\nola'), '[C]ola        [G#]')
})

test('converte linhas instrumentais sem consumir a próxima linha de acordes', () => {
  assert.equal(traditionalToChordPro('G#m    D/F#\nC   G#\nabcdefgh'), '[G#m]       [D/F#]\n[C]abcd[G#]efgh')
})

test('preserva linhas vazias entre uma introdução e a letra', () => {
  assert.equal(traditionalToChordPro('G#m\n\ntexto'), '[G#m]\n\ntexto')
})

test('converte um acorde no fim do arquivo', () => {
  assert.equal(traditionalToChordPro('texto\nG#'), 'texto\n[G#]')
})

test('não confunde uma linha mista de texto e acordes com uma linha de acordes', () => {
  assert.equal(traditionalToChordPro('A vida segue\nG# palavra'), 'A vida segue\nG# palavra')
})

test('expande múltiplas tabulações com a mesma largura nas duas linhas', () => {
  assert.equal(
    traditionalToChordPro('C\tG#m\tD/F#\n1234\t5678\tfim'),
    '[C]1234    [G#m]5678    [D/F#]fim',
  )
})

test('normaliza quebras de linha do Windows', () => {
  assert.equal(traditionalToChordPro('G#\r\ntexto\r\n\r\nBb\r\nlinha'), '[G#]texto\n\n[Bb]linha')
})

test('mantém metadados no formato ChordPro', () => {
  assert.equal(
    traditionalToChordPro('G#m\ntexto', { title: 'Exemplo', artist: 'Artista', key: 'G#m' }),
    '{title: Exemplo}\n{artist: Artista}\n{key: G#m}\n\n[G#m]texto',
  )
})

test('aceita entrada vazia', () => {
  assert.equal(traditionalToChordPro(''), '')
})

test('o botão permite converter cifras tradicionais com [Intro]', () => {
  assert.equal(isChordPro(originalCifra), false)
  assert.equal(isChordPro('[Intro] Em'), false)
  assert.equal(isChordPro('[Refrão]'), false)
  assert.equal(isChordPro('[Chorus]'), false)
  assert.equal(isChordPro('[Verse 1]'), false)
  assert.equal(isChordPro('[G#m]texto'), true)
  assert.equal(isChordPro('[D2]texto'), true)
  assert.equal(isChordPro('{soc}\ntexto\n{eoc}'), true)
  assert.equal(isChordPro('{comment: Intro}\n[Em]'), true)
})

test('converte marcações de seção sem misturá-las com a letra seguinte', () => {
  assert.equal(
    traditionalToChordPro('[Intro] Em\n\nEm\n  texto\n[Refrão]\nAm\noutra linha'),
    '{comment: Intro}\n[Em]\n\n[Em]  texto\n{comment: Refrão}\n[Am]outra linha',
  )
})

test('converte a cifra original preservando a letra e cada coluna dos acordes', () => {
  const converted = traditionalToChordPro(originalCifra)
  assert.ok(converted.startsWith('{comment: Intro}\n[Em]\n\n'))
  assert.equal(isChordPro(converted), true)

  // Confere os pares usando a posição no texto de origem, sem contar etiquetas.
  const originalLines = originalCifra.split('\n')
  const convertedLines = converted.split('\n')
  for (let index = 0; index < originalLines.length - 1; index++) {
    const chordLine = originalLines[index]
    if (!/^[A-Ga-z0-9#b/ ()+-]+$/.test(chordLine)) continue
    const tokens = [...chordLine.matchAll(/\S+/g)]
    if (!tokens.length || !tokens.every(([token]) => FULL_CHORD_REGEX.test(token))) continue
    const lyrics = originalLines[index + 1]
    if (!lyrics.trim()) continue

    const expectedLyrics = lyrics.padEnd(tokens[tokens.length - 1].index, ' ')
    const matching = convertedLines.find((line) => line.replace(/\[[^\]]+\]/g, '') === expectedLyrics)
    assert.ok(matching, `Letra preservada na linha ${index + 2}`)
    let column = 0
    const chordPositions = []
    for (const token of matching.matchAll(/\[([^\]]+)\]|([^[]+)/g)) {
      if (token[1]) chordPositions.push([token[1], column])
      else column += token[2].length
    }
    assert.deepEqual(chordPositions, tokens.map((token) => [token[0], token.index]))
  }
})

test('o HTML preserva espaços no início e no fim dos fragmentos de letra', () => {
  const lyrics = '  abc def ghi'
  const converted = traditionalToChordPro(`Em    D2    Am\n${lyrics}`)
  assert.equal(renderedLyrics(renderChordPro(converted).html), lyrics)
})

test('o HTML preserva fragmentos compostos somente por espaços', () => {
  const converted = traditionalToChordPro(' Em  D  Am  C')
  assert.equal(renderedLyrics(renderChordPro(converted).html), ' '.repeat(12))
})

test('a cifra completa mantém os espaços até o HTML, inclusive após transposição', () => {
  const converted = traditionalToChordPro(originalCifra)
  const expectedRows = converted.split('\n')
    .filter((line) => line.trim() && !line.startsWith('{'))
    .map((line) => line.replace(/\[[^\]]+\]/g, ''))

  for (const semitones of [0, 2]) {
    const { html } = renderChordPro(converted, semitones)
    const rows = html.split(/<div class="row(?: [^"]*)?">/).slice(1)
      .filter((row) => row.includes('class="lyrics"'))
      .map(renderedLyrics)
    assert.deepEqual(rows, expectedRows)
  }
})

test('sem transposição, o tom informado não altera a grafia dos acordes', () => {
  const chords = ['Em', 'D2', 'Am', 'C', 'G#', 'Bb', 'B', 'Cmaj7', 'F#sus4', 'D/F#', 'Bbm7/Db']
  const content = chords.map((chord) => `[${chord}]texto`).join('\n')
  for (const key of ['', 'Em', 'Eb', 'Gb', 'Ab', 'G#', 'Cb', 'Ebm']) {
    const { html } = renderChordPro((key ? `{key: ${key}}\n` : '') + content)
    assert.deepEqual(renderedChords(html), chords, `Tom: ${key || 'não informado'}`)
  }
})

test('a cifra enviada mantém todos os acordes no HTML mesmo com tom em bemol', () => {
  const converted = traditionalToChordPro(originalCifra, { key: 'Eb' })
  const expected = [...converted.matchAll(/\[([^\]]+)\]/g)].map(([, chord]) => chord)
  const rendered = renderChordPro(converted)
  assert.equal(rendered.key, 'Eb')
  assert.deepEqual(renderedChords(rendered.html), expected)
})

test('os controles de transposição continuam mudando os acordes quando solicitados', () => {
  const content = '{key: Em}\n[Em]texto [D2]mais [Am]fim [C]'
  assert.deepEqual(renderedChords(renderChordPro(content, 2).html), ['F#m', 'E2', 'Bm', 'D'])
  assert.deepEqual(renderedChords(renderChordPro(content, -2).html), ['Dm', 'C2', 'Gm', 'Bb'])
  assert.deepEqual(renderedChords(renderChordPro(content, 0).html), ['Em', 'D2', 'Am', 'C'])
})
