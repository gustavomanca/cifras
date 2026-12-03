import type { MusicaCifra } from '../types/musicaCifra'
import { formatarNomePadrao, gerarChaveCanonica } from './slideMapping'

export type RepertoireFilters = { genero: string; tag: string; andamento: string }
export type RepertoireGroup = { key: string; label: string; count: number }
export const emptyFilters: RepertoireFilters = { genero: '', tag: '', andamento: '' }
const unclassified = '__empty__'
export const SLIDE_ORDER_KEY = 'cifra-palco:slide-order:v1'

export function orderRepertoire(catalog: MusicaCifra[], saved: unknown): MusicaCifra[] {
  const ids = Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : []
  const ordered = resolveQueue(catalog, ids)
  const known = new Set(ordered.map((slide) => slide.id))
  return [...ordered, ...catalog.filter((slide) => !known.has(slide.id))]
}

export function loadSlideOrder(storage: Pick<Storage, 'getItem'>, catalog: MusicaCifra[]): string[] {
  try {
    return orderRepertoire(catalog, JSON.parse(storage.getItem(SLIDE_ORDER_KEY) || 'null')).map((slide) => slide.id)
  } catch { return catalog.map((slide) => slide.id) }
}

// Troca apenas as posições das músicas escolhidas; as demais ficam no lugar.
export function mergeSlideOrder(order: string[], selection: string[]): string[] {
  const known = new Set(order)
  const desired = [...new Set(selection)].filter((id) => known.has(id))
  const selected = new Set(desired)
  let index = 0
  return order.map((id) => selected.has(id) ? desired[index++] : id)
}

export function moveSlideInOrder(order: string[], selection: string[], id: string, target: number): string[] {
  const selected = new Set(selection)
  const visible = order.filter((item) => selected.has(item))
  const index = visible.indexOf(id)
  if (index < 0 || !Number.isInteger(target) || target < 0 || target >= visible.length || index === target) return order
  visible.splice(index, 1)
  visible.splice(target, 0, id)
  return mergeSlideOrder(order, visible)
}

export function repertoireGroups(catalog: MusicaCifra[], field: 'genero' | 'tags' | 'andamento'): RepertoireGroup[] {
  const groups = new Map<string, RepertoireGroup>()
  for (const slide of catalog) {
    const values = field === 'tags' ? slide.tags : [slide[field]]
    const seen = new Set<string>()
    for (const value of values) {
      const key = gerarChaveCanonica(value) || unclassified
      if (seen.has(key) || (key === unclassified && field !== 'genero')) continue
      seen.add(key)
      const group = groups.get(key) ?? { key, label: key === unclassified ? 'Sem estilo' : formatarNomePadrao(value), count: 0 }
      group.count += 1
      groups.set(key, group)
    }
  }
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
}

export function filterRepertoire(catalog: MusicaCifra[], filters: RepertoireFilters): MusicaCifra[] {
  return catalog.filter((slide) => (
    (!filters.genero || (gerarChaveCanonica(slide.genero) || unclassified) === filters.genero)
    && (!filters.tag || slide.tags.some((tag) => gerarChaveCanonica(tag) === filters.tag))
    && (!filters.andamento || gerarChaveCanonica(slide.andamento) === filters.andamento)
  ))
}

// Uma edição nos metadados não altera a ordem do grupo que já está no palco.
// IDs removidos são ignorados ao recuperar a última sessão.
export function resolveQueue(catalog: MusicaCifra[], ids: string[]): MusicaCifra[] {
  const byId = new Map(catalog.map((slide) => [slide.id, slide]))
  return [...new Set(ids)].flatMap((id) => {
    const slide = byId.get(id)
    return slide ? [slide] : []
  })
}
