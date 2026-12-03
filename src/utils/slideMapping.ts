import type { MetadadosCifra, MusicaCifra } from '../types/musicaCifra'

export function gerarChaveCanonica(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim()
}

export function formatarNomePadrao(texto: string): string {
  const conectivos = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'com', 'por', 'a', 'o'])
  return texto
    .trim()
    .split(/\s+/)
    .map((palavra, index) => {
      const lower = palavra.toLowerCase()
      if (index > 0 && conectivos.has(lower)) return lower
      return lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join(' ')
}

export function normalizarTom(tom: string): string {
  if (!tom) return ''
  const limpo = tom.trim()
  if (!limpo) return ''
  return limpo.charAt(0).toUpperCase() + limpo.slice(1).toLowerCase()
}

// O tom principal vem antes de observações, como em "G (D)".
export function tomParaBusca(tom: string): string {
  const match = tom.trim().replace(/♯/g, '#').replace(/♭/g, 'b').match(/^([a-g](?:#|b)?m?)(?=$|[\s(/])/i)
  return match ? normalizarTom(match[1]) : ''
}

export const MAPPING_KEY = 'cifra-palco:slide-metadata:v2'
export const LEGACY_MAPPING_KEY = 'cifra-palco:slide-titles:v1'
export type SlideMapping = Record<string, MetadadosCifra>

export function cleanMetadata(value: MetadadosCifra): MetadadosCifra {
  const cleanText = (text: string) => text.normalize('NFC').trim().replace(/\s+/g, ' ')
  const tags = new Map<string, string>()
  for (const tag of value.tags) {
    const cleaned = cleanText(tag).toLowerCase()
    const key = gerarChaveCanonica(cleaned)
    if (key && !tags.has(key)) tags.set(key, cleaned)
  }
  return {
    titulo: formatarNomePadrao(cleanText(value.titulo)),
    artista: formatarNomePadrao(cleanText(value.artista)),
    tom: normalizarTom(value.tom),
    genero: formatarNomePadrao(cleanText(value.genero)),
    andamento: cleanText(value.andamento).toLowerCase(),
    tags: [...tags.values()],
  }
}

type SongIdentity = Pick<MusicaCifra, 'titulo' | 'artista'>

function songKey(slide: SongIdentity): string | null {
  const title = gerarChaveCanonica(slide.titulo)
  return title ? `${title}:${gerarChaveCanonica(slide.artista)}` : null
}

export function findDuplicateSlides(catalog: MusicaCifra[], candidate: SongIdentity & { id: string }): MusicaCifra[] {
  const key = songKey(candidate)
  return key ? catalog.filter((slide) => slide.id !== candidate.id && songKey(slide) === key) : []
}

export function getDuplicateGroups(catalog: MusicaCifra[]): MusicaCifra[][] {
  const groups = new Map<string, MusicaCifra[]>()
  for (const slide of catalog) {
    const key = songKey(slide)
    if (!key) continue
    const group = groups.get(key) ?? []
    group.push(slide)
    groups.set(key, group)
  }
  return [...groups.values()].filter((group) => group.length > 1)
}

function parseMetadata(value: unknown): MetadadosCifra | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const item = value as Record<string, unknown>
  if (typeof item.titulo !== 'string') return null
  for (const field of ['artista', 'tom', 'genero', 'andamento']) {
    if (item[field] !== undefined && typeof item[field] !== 'string') return null
  }
  if (item.tags !== undefined && (!Array.isArray(item.tags) || !item.tags.every((tag) => typeof tag === 'string'))) return null
  return cleanMetadata({
    titulo: item.titulo,
    artista: item.artista as string ?? '',
    tom: item.tom as string ?? '',
    genero: item.genero as string ?? '',
    andamento: item.andamento as string ?? '',
    tags: item.tags as string[] ?? [],
  })
}

export function loadMapping(storage: Pick<Storage, 'getItem'>, catalog: MusicaCifra[]): SlideMapping {
  const mapping: SlideMapping = {}
  // Lê as duas versões separadamente para um JSON corrompido não impedir a recuperação.
  for (const key of [LEGACY_MAPPING_KEY, MAPPING_KEY]) {
    try {
      const value: unknown = JSON.parse(storage.getItem(key) || '{}')
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      for (const slide of catalog) {
        const saved: unknown = (value as Record<string, unknown>)[slide.id]
        const metadata = parseMetadata(key === LEGACY_MAPPING_KEY ? { ...slide, titulo: saved } : saved)
        if (metadata) mapping[slide.id] = metadata
      }
    } catch { /* O leitor continua disponível se o armazenamento estiver bloqueado. */ }
  }
  return mapping
}

export function applyMapping(catalog: MusicaCifra[], mapping: SlideMapping): MusicaCifra[] {
  return catalog.map((slide) => ({ ...slide, ...cleanMetadata(mapping[slide.id] ?? slide) }))
}

export function parseMappingJson(text: string, catalog: MusicaCifra[]): SlideMapping {
  let value: unknown
  try { value = JSON.parse(text) } catch { throw new Error('JSON inválido. Escolha um arquivo exportado pelo leitor.') }
  if (!Array.isArray(value) || !value.length) throw new Error('O JSON precisa conter uma lista de músicas.')
  const mapping: SlideMapping = {}
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') throw new Error('Há uma música inválida no JSON.')
    const slide = catalog.find((item) => item.id === entry.id)
    if (!slide || entry.arquivo !== slide.arquivo || entry.slideIndex !== slide.slideIndex) {
      throw new Error('O JSON contém slides diferentes dos disponíveis neste leitor.')
    }
    if (Object.prototype.hasOwnProperty.call(mapping, slide.id)) throw new Error(`Slide repetido no JSON: ${slide.slideIndex}.`)
    const metadata = parseMetadata(entry)
    if (!metadata) throw new Error(`Metadados inválidos no slide ${slide.slideIndex}.`)
    mapping[slide.id] = metadata
  }
  return mapping
}

export function matchesSlide(slide: MusicaCifra, query: string, tom = ''): boolean {
  const slideTom = tomParaBusca(slide.tom)
  if (tom && (!tomParaBusca(tom) || slideTom !== tomParaBusca(tom))) return false
  const fields = [slide.titulo || `Slide ${slide.slideIndex}`, slide.artista, slide.genero, slide.andamento, ...slide.tags, String(slide.slideIndex)]
  const haystack = fields.map(gerarChaveCanonica).join(' ')
  const words = query.trim().split(/\s+/).filter(Boolean)
  return words.every((word) => {
    if (/^tom:/i.test(word)) {
      const key = tomParaBusca(word.slice(4))
      return Boolean(key) && slideTom === key
    }
    // Em uma frase, "a" e "e" continuam sendo conectivos da busca textual.
    if (/^[a-g](?:#|b|♯|♭)?m?$/i.test(word) && (words.length === 1 || !['a', 'e'].includes(word.toLowerCase()))) {
      return slideTom === tomParaBusca(word)
    }
    return haystack.includes(gerarChaveCanonica(word))
  })
}
