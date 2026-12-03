import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import test from 'node:test'
import { transformWithEsbuild } from 'vite'

const source = await readFile(new URL('../src/utils/slideMapping.ts', import.meta.url), 'utf8')
const { code: outputText } = await transformWithEsbuild(source, 'slideMapping.ts', { target: 'es2020' })
const { applyMapping, cleanMetadata, findDuplicateSlides, formatarNomePadrao, gerarChaveCanonica, getDuplicateGroups, loadMapping, MAPPING_KEY, LEGACY_MAPPING_KEY, matchesSlide, normalizarTom, parseMappingJson, tomParaBusca } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const first = { id: 'slide-1', slideIndex: 1, titulo: '', artista: '', tom: '', genero: '', andamento: '', tags: [], arquivo: '/cifras/um.jpg' }
const second = { ...first, id: 'slide-2', slideIndex: 2, arquivo: '/cifras/dois.jpg' }
const catalog = [first, second]
const metadata = { titulo: 'Canção', artista: 'Artista', tom: '', genero: 'Forró', andamento: 'animada', tags: ['romântica', 'refrão alto'] }
const storage = (values) => ({ getItem: (key) => values[key] ?? null })

test('todos os slides reais têm o modelo completo e apontam para imagens existentes', async () => {
  const data = await readFile(new URL('../src/data/slides.ts', import.meta.url), 'utf8')
  const { code } = await transformWithEsbuild(data, 'slides.ts', { target: 'es2020' })
  const { slides } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
  assert.ok(slides.length > 0)
  assert.equal(new Set(slides.map((slide) => slide.id)).size, slides.length)
  for (const slide of slides) {
    for (const field of ['id', 'titulo', 'artista', 'tom', 'genero', 'andamento', 'arquivo']) assert.equal(typeof slide[field], 'string', field)
    assert.equal(Number.isInteger(slide.slideIndex), true)
    assert.ok(Array.isArray(slide.tags))
    assert.ok(slide.tags.every((tag) => typeof tag === 'string'))
    await access(new URL(`../public${slide.arquivo}`, import.meta.url))
  }
  const restored = parseMappingJson(JSON.stringify(slides), slides)
  assert.deepEqual(applyMapping(slides, restored), slides)
})

test('recupera títulos antigos, prioriza os novos metadados e ignora IDs desconhecidos', () => {
  const mapping = loadMapping(storage({
    [LEGACY_MAPPING_KEY]: JSON.stringify({ 'slide-1': 'Título antigo', 'slide-2': 'Preservado', outro: 'Ignorar' }),
    [MAPPING_KEY]: JSON.stringify({ 'slide-1': metadata, outro: metadata }),
  }), catalog)
  assert.deepEqual(mapping['slide-1'], metadata)
  assert.deepEqual(mapping['slide-2'], { ...metadata, titulo: 'Preservado', artista: '', genero: '', andamento: '', tags: [] })
  assert.equal(Object.keys(mapping).length, 2)
})

test('JSON local corrompido mantém os títulos antigos; armazenamento bloqueado não impede abrir', () => {
  const mapping = loadMapping(storage({ [LEGACY_MAPPING_KEY]: '{"slide-1":"Recuperado"}', [MAPPING_KEY]: '{quebrado' }), catalog)
  assert.equal(mapping['slide-1'].titulo, 'Recuperado')
  assert.deepEqual(loadMapping({ getItem() { throw new Error('bloqueado') } }, catalog), {})
})

test('limpa espaços e tags vazias ou repetidas; aceita andamento personalizado', () => {
  assert.deepEqual(cleanMetadata({ ...metadata, titulo: ' Canção ', andamento: ' moderada ', tags: [' acústico ', '', 'acústico', '  ', 'refrão alto'] }), {
    ...metadata, andamento: 'moderada', tags: ['acústico', 'refrão alto'],
  })
})

test('exportar e importar mantém todos os metadados e os caminhos originais', () => {
  const saved = { 'slide-1': metadata }
  const exported = applyMapping(catalog, saved)
  const imported = parseMappingJson(JSON.stringify(exported), catalog)
  assert.deepEqual(applyMapping(catalog, imported), exported)
  assert.deepEqual(exported[1], second)
  assert.equal(exported[0].arquivo, first.arquivo)
  assert.equal(catalog[0].titulo, '')
})

test('importa backups anteriores que contêm somente título', () => {
  const imported = parseMappingJson(JSON.stringify([{ id: first.id, slideIndex: 1, titulo: 'Antiga', arquivo: first.arquivo }]), catalog)
  assert.deepEqual(imported['slide-1'], { titulo: 'Antiga', artista: '', tom: '', genero: '', andamento: '', tags: [] })
})

test('recusa JSON inválido, slides incompatíveis, duplicatas e tags inválidas', () => {
  const valid = { ...first, ...metadata }
  for (const text of ['{erro', '{}', '[]', '[null]', JSON.stringify([{ ...valid, id: 'desconhecido' }]), JSON.stringify([{ ...valid, arquivo: '/outro.jpg' }]), JSON.stringify([{ ...valid, slideIndex: 2 }]), JSON.stringify([valid, valid]), JSON.stringify([{ ...valid, tags: 'romantica' }]), JSON.stringify([{ ...valid, tags: [7] }]), JSON.stringify([{ ...valid, andamento: null }])]) {
    assert.throws(() => parseMappingJson(text, catalog))
  }
})

test('busca combina campos, ignora acentos e encontra o número do slide', () => {
  const slide = { ...first, ...metadata }
  for (const query of ['', 'cancao', 'Artista', 'forro animada', 'romantica refrao', '1']) assert.equal(matchesSlide(slide, query), true, query)
  assert.equal(matchesSlide(slide, 'pagode'), false)
  assert.equal(matchesSlide(first, 'slide 1'), true)
})

test('chave canônica ignora caixa, acentos compostos ou decompostos e pontuação', () => {
  for (const text of ['  CANÇÃO de AMOR! ', 'Canção-de-Amor', 'Canc\u0327a\u0303o de amor', 'cancao_de_amor']) {
    assert.equal(gerarChaveCanonica(text), 'cancaodeamor')
  }
  assert.equal(gerarChaveCanonica(' --- '), '')
  assert.equal(gerarChaveCanonica('Show 123!'), 'show123')
})

test('Title Case preserva conectivos minúsculos após a primeira palavra', () => {
  assert.equal(formatarNomePadrao('  O   AMOR DA MINHA VIDA '), 'O Amor da Minha Vida')
  assert.equal(formatarNomePadrao('JORGE E MATEUS'), 'Jorge e Mateus')
  assert.equal(formatarNomePadrao('DE JANEIRO A JANEIRO'), 'De Janeiro a Janeiro')
  assert.equal(formatarNomePadrao(''), '')
})

test('salvar normaliza títulos, artistas, Unicode e tags equivalentes', () => {
  assert.deepEqual(cleanMetadata({ titulo: '  CANC\u0327A\u0303O   DE AMOR ', artista: ' JORGE E MATEUS ', genero: ' POP   ROCK ', andamento: ' ANIMADA ', tags: [' ACÚSTICO ', 'acustico', 'acu\u0301stico', ' REFRÃO  ALTO ', 'refrão-alto', '!!!'] }), {
    titulo: 'Canção de Amor', artista: 'Jorge e Mateus', tom: '', genero: 'Pop Rock', andamento: 'animada', tags: ['acústico', 'refrão alto'],
  })
})

test('duplicatas usam título e artista canônicos, excluem o próprio slide e títulos vazios', () => {
  const original = { ...first, titulo: 'CANÇÃO-DE-AMOR!', artista: 'JORGE & MATEUS' }
  const duplicate = { ...second, titulo: 'Canção de Amor', artista: 'Jorge Mateus' }
  const otherArtist = { ...duplicate, id: 'slide-3', artista: 'Outro Artista' }
  const all = [original, duplicate, otherArtist, { ...first, id: 'slide-4' }]
  assert.deepEqual(findDuplicateSlides(all, original), [duplicate])
  assert.deepEqual(findDuplicateSlides(all, duplicate), [original])
  assert.deepEqual(findDuplicateSlides(all, otherArtist), [])
  assert.deepEqual(findDuplicateSlides(all, { ...first, titulo: '!!!' }), [])
  assert.deepEqual(getDuplicateGroups(all), [[original, duplicate]])
  assert.deepEqual(getDuplicateGroups(catalog), [])
})

test('importação normaliza músicas equivalentes sem remover seus slides', () => {
  const input = [{ ...first, titulo: '  CANÇÃO DE AMOR ', artista: 'JORGE E MATEUS' }, { ...second, titulo: 'cancao-de-amor', artista: 'jorge e mateus' }]
  const imported = applyMapping(catalog, parseMappingJson(JSON.stringify(input), catalog))
  assert.equal(imported.length, 2)
  assert.equal(imported[0].titulo, 'Canção de Amor')
  assert.equal(imported[0].artista, 'Jorge e Mateus')
  assert.equal(getDuplicateGroups(imported).length, 1)
  assert.equal(matchesSlide(imported[0], 'cancao-de-amor'), true)
  assert.equal(matchesSlide(imported[1], 'canção de amor'), true)
})

test('normaliza tom e mantém maiúsculas, acidentes e modo menor', () => {
  for (const [input, expected] of [['f#m', 'F#m'], ['g', 'G'], ['bb', 'Bb'], ['  BM ', 'Bm'], ['', ''], ['   ', '']]) {
    assert.equal(normalizarTom(input), expected)
    assert.equal(cleanMetadata({ ...metadata, tom: input }).tom, expected)
  }
})

test('tom participa das buscas combinadas sem confundir Fm e F#m', () => {
  const sharp = { ...first, ...metadata, tom: 'F#m', genero: 'Reggae' }
  assert.equal(matchesSlide(sharp, 'F#m reggae'), true)
  assert.equal(matchesSlide(sharp, 'Fm reggae'), false)
  assert.equal(matchesSlide({ ...sharp, tom: 'Fm' }, 'F#m reggae'), false)
  assert.equal(matchesSlide({ ...first, ...metadata, tom: 'G' }, 'G animada'), true)
  assert.equal(matchesSlide({ ...first, ...metadata, tom: 'Gm' }, 'G animada'), false)
  assert.equal(matchesSlide({ ...first, ...metadata, artista: 'Jorge e Mateus' }, 'jorge e mateus'), true)
})

test('buscar uma nota exige o tom correspondente mesmo se a letra aparecer no título ou artista', () => {
  const song = { ...first, titulo: 'Gosto de Você', artista: 'Grupo G', tom: 'Am' }
  assert.equal(matchesSlide(song, 'G'), false)
  assert.equal(matchesSlide(song, 'g animada'), false)
  assert.equal(matchesSlide({ ...song, tom: 'G' }, 'g'), true)
  assert.equal(matchesSlide({ ...song, tom: 'Gm' }, 'G'), false)
  assert.equal(matchesSlide({ ...song, tom: 'G' }, 'Gm'), false)
})

test('filtro de tom combina com texto e sintaxe tom: sem confundir notas e conectivos', () => {
  const song = { ...first, titulo: 'De Janeiro a Janeiro', artista: 'Jorge e Mateus', tom: 'G (D)', genero: 'Reggae' }
  assert.equal(matchesSlide(song, 'reggae', 'G'), true)
  assert.equal(matchesSlide(song, 'reggae', 'Gm'), false)
  assert.equal(matchesSlide(song, 'tom:G reggae'), true)
  assert.equal(matchesSlide(song, 'tom:Gm reggae'), false)
  assert.equal(matchesSlide(song, 'tom:invalido'), false)
  assert.equal(matchesSlide({ ...song, tom: '' }, '', 'G'), false)
  assert.equal(matchesSlide(song, 'jorge e mateus'), true)
  assert.equal(matchesSlide(song, 'janeiro a janeiro'), true)
  assert.equal(matchesSlide(song, 'JANEIRO A JANEIRO'), true)
})

test('tom principal aceita observações e acidentes musicais preservando sustenido, bemol e menor', () => {
  for (const [input, expected] of [['G (D)', 'G'], [' g(d) ', 'G'], ['C#m (E)', 'C#m'], ['F♯m', 'F#m'], ['B♭', 'Bb'], ['Bb', 'Bb'], ['Fm', 'Fm'], ['F#m', 'F#m'], ['Guitarra', ''], ['', '']]) {
    assert.equal(tomParaBusca(input), expected, input)
  }
})

test('JSON e localStorage mantêm o tom normalizado e aceitam registros antigos sem tom', () => {
  const { tom: removed, ...legacy } = metadata
  const oldMapping = loadMapping(storage({ [MAPPING_KEY]: JSON.stringify({ 'slide-1': legacy }) }), catalog)
  assert.equal(oldMapping['slide-1'].tom, '')
  const saved = loadMapping(storage({ [MAPPING_KEY]: JSON.stringify({ 'slide-1': { ...metadata, tom: ' f#M ' } }) }), catalog)
  assert.equal(saved['slide-1'].tom, 'F#m')
  const exported = applyMapping(catalog, saved)
  const imported = parseMappingJson(JSON.stringify(exported), catalog)
  assert.deepEqual(applyMapping(catalog, imported), exported)
  assert.throws(() => parseMappingJson(JSON.stringify([{ ...first, tom: 123 }]), catalog))
})
