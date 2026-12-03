import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { transformWithEsbuild } from 'vite'

const moduleUrl = async (source, filename) => {
  const { code } = await transformWithEsbuild(source, filename, { target: 'es2020' })
  return `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
}
const mappingUrl = await moduleUrl(await readFile(new URL('../src/utils/slideMapping.ts', import.meta.url), 'utf8'), 'slideMapping.ts')
const source = (await readFile(new URL('../src/utils/repertoire.ts', import.meta.url), 'utf8')).replace("'./slideMapping'", JSON.stringify(mappingUrl))
const { emptyFilters, filterRepertoire, repertoireGroups, resolveQueue, orderRepertoire, loadSlideOrder, moveSlideInOrder, mergeSlideOrder, SLIDE_ORDER_KEY } = await import(await moduleUrl(source, 'repertoire.ts'))

const slide = { id: 'a', slideIndex: 1, titulo: 'Primeira', artista: '', tom: '', genero: 'Forró', andamento: 'animada', tags: ['clássicas', 'Classicas'], arquivo: '/a.jpg' }
const catalog = [slide, { ...slide, id: 'b', genero: 'FORRO', andamento: 'lenta', tags: ['romântica'] }, { ...slide, id: 'c', genero: 'Reggae', tags: ['clássicas'] }, { ...slide, id: 'd', genero: '', tags: [] }]

test('grupos unificam acentos e caixa e contam cada slide uma vez por categoria', () => {
  assert.deepEqual(repertoireGroups(catalog, 'genero'), [
    { key: 'forro', label: 'Forró', count: 2 },
    { key: 'reggae', label: 'Reggae', count: 1 },
    { key: '__empty__', label: 'Sem estilo', count: 1 },
  ])
  assert.deepEqual(repertoireGroups(catalog, 'tags'), [
    { key: 'classicas', label: 'Clássicas', count: 2 },
    { key: 'romantica', label: 'Romântica', count: 1 },
  ])
})

test('estilo, categoria e andamento podem ser usados sozinhos e combinados', () => {
  assert.deepEqual(filterRepertoire(catalog, emptyFilters), catalog)
  assert.deepEqual(filterRepertoire(catalog, { ...emptyFilters, genero: 'forro' }).map(s => s.id), ['a', 'b'])
  assert.deepEqual(filterRepertoire(catalog, { ...emptyFilters, tag: 'classicas' }).map(s => s.id), ['a', 'c'])
  assert.deepEqual(filterRepertoire(catalog, { genero: 'forro', tag: 'classicas', andamento: 'animada' }).map(s => s.id), ['a'])
  assert.deepEqual(filterRepertoire(catalog, { genero: 'forro', tag: 'classicas', andamento: 'lenta' }), [])
  assert.deepEqual(filterRepertoire(catalog, { ...emptyFilters, genero: '__empty__' }).map(s => s.id), ['d'])
})

test('fila preserva ordem, ignora IDs excluídos e não duplica músicas', () => {
  assert.deepEqual(resolveQueue(catalog, ['c', 'removido', 'a', 'c']).map(s => s.id), ['c', 'a'])
  assert.deepEqual(resolveQueue(catalog, ['removido']), [])
  assert.deepEqual(repertoireGroups([], 'genero'), [])
})

test('editar o gênero da música atual atualiza os grupos sem removê-la da fila aberta', () => {
  const ids = filterRepertoire(catalog, { ...emptyFilters, genero: 'forro' }).map(s => s.id)
  const edited = catalog.map(s => s.id === 'a' ? { ...s, genero: 'Pop' } : s)
  assert.deepEqual(filterRepertoire(edited, { ...emptyFilters, genero: 'forro' }).map(s => s.id), ['b'])
  assert.deepEqual(resolveQueue(edited, ids).map(s => s.id), ['a', 'b'])
  assert.equal(resolveQueue(edited, ids)[0].genero, 'Pop')
})

test('ordem salva mantém músicas novas no final e ignora IDs removidos ou duplicados', () => {
  const ordered = orderRepertoire(catalog, ['c', 'removido', 'a', 'c'])
  assert.deepEqual(ordered.map(s => s.id), ['c', 'a', 'b', 'd'])
  assert.equal(new Set(ordered.map(s => s.id)).size, catalog.length)
  assert.deepEqual(orderRepertoire(catalog, { invalido: true }), catalog)
  const storage = { getItem(key) { assert.equal(key, SLIDE_ORDER_KEY); return JSON.stringify(['d', 'b']) } }
  assert.deepEqual(loadSlideOrder(storage, catalog), ['d', 'b', 'a', 'c'])
  assert.deepEqual(loadSlideOrder({ getItem: () => '{erro' }, catalog), ['a', 'b', 'c', 'd'])
  assert.deepEqual(loadSlideOrder({ getItem() { throw Error('bloqueado') } }, catalog), ['a', 'b', 'c', 'd'])
})

test('move para qualquer posição nos dois sentidos sem perder ou duplicar músicas', () => {
  const ids = catalog.map(s => s.id)
  assert.deepEqual(moveSlideInOrder(ids, ids, 'd', 0), ['d', 'a', 'b', 'c'])
  assert.deepEqual(moveSlideInOrder(ids, ids, 'a', 3), ['b', 'c', 'd', 'a'])
  assert.deepEqual(moveSlideInOrder(ids, ids, 'd', 1), ['a', 'd', 'b', 'c'])
  for (const target of [-1, 4, 1.5, NaN]) assert.deepEqual(moveSlideInOrder(ids, ids, 'a', target), ids)
  assert.deepEqual(moveSlideInOrder(ids, ids, 'removido', 0), ids)
  assert.deepEqual(moveSlideInOrder(ids, ids, 'a', 0), ids)
})

test('ordenar seleção filtrada altera apenas seus espaços no repertório completo', () => {
  const ids = ['a', 'b', 'c', 'd', 'e']
  const selection = ['a', 'c', 'e']
  assert.deepEqual(moveSlideInOrder(ids, selection, 'e', 0), ['e', 'b', 'a', 'd', 'c'])
  assert.deepEqual(moveSlideInOrder(ids, selection, 'a', 2), ['c', 'b', 'e', 'd', 'a'])
  assert.deepEqual(moveSlideInOrder(ids, selection, 'b', 0), ids)
  const filtered = filterRepertoire(orderRepertoire(catalog, ['b', 'd', 'a', 'c']), { ...emptyFilters, genero: 'forro' })
  assert.deepEqual(filtered.map(s => s.id), ['b', 'a'])
})

test('ordem do JSON pode ser restaurada sem mudar IDs, metadados ou posições de itens fora do backup', () => {
  const ids = ['a', 'b', 'c', 'd']
  const exported = orderRepertoire(catalog, ['d', 'c', 'a', 'b'])
  const restoredIds = mergeSlideOrder(ids, JSON.parse(JSON.stringify(exported)).map(s => s.id))
  assert.deepEqual(restoredIds, ['d', 'c', 'a', 'b'])
  assert.deepEqual(orderRepertoire(catalog, restoredIds), exported)
  assert.deepEqual(mergeSlideOrder(ids, ['c', 'a']), ['c', 'b', 'a', 'd'])
  assert.deepEqual(mergeSlideOrder(ids, ['c', 'removido', 'c', 'a']), ['c', 'b', 'a', 'd'])
})
