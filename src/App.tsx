import { ChevronLeft, ChevronRight, Download, Expand, Minimize, Pencil, Search, Upload, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { slides } from './data/slides'
import type { MetadadosCifra, MusicaCifra } from './types/musicaCifra'
import { applyMapping, cleanMetadata, findDuplicateSlides, getDuplicateGroups, loadMapping, MAPPING_KEY, matchesSlide, parseMappingJson, type SlideMapping } from './utils/slideMapping'

// Rotinas compartilhadas pelo formulário, busca, armazenamento e JSON.
export { gerarChaveCanonica, formatarNomePadrao, normalizarTom } from './utils/slideMapping'
export type { MusicaCifra } from './types/musicaCifra'

const POSITION_KEY = 'cifra-palco:current-slide:v1'
const SLIDE_ID_KEY = 'cifra-palco:current-slide-id:v1'
const titleOf = (slide: MusicaCifra) => slide.titulo || `Slide ${slide.slideIndex}`

function readMapping(): SlideMapping {
  try { return loadMapping(localStorage, slides) } catch { return {} }
}

function readPosition() {
  try {
    const savedId = localStorage.getItem(SLIDE_ID_KEY)
    const savedIndex = slides.findIndex((slide) => slide.id === savedId)
    if (savedIndex >= 0) return savedIndex
    const position = Number(localStorage.getItem(POSITION_KEY))
    if (Number.isInteger(position) && position >= 0) {
      const originalIndex = slides.findIndex((slide) => slide.slideIndex === position + 1)
      if (originalIndex >= 0) return originalIndex
    }
  } catch { /* Começa no primeiro slide. */ }
  return 0
}

export default function App() {
  const [mapping, setMapping] = useState(readMapping)
  const mappingRef = useRef(mapping)
  const [mappingRevision, setMappingRevision] = useState(0)
  const [position, setPosition] = useState(readPosition)
  const [searchOpen, setSearchOpen] = useState(false)
  const [mappingOpen, setMappingOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement))
  const [notice, setNotice] = useState('')
  const searchButton = useRef<HTMLButtonElement>(null)
  const catalog = useMemo(() => applyMapping(slides, mapping), [mapping])
  const current = catalog[position]
  const move = (delta: number) => setPosition((value) => Math.max(0, Math.min(slides.length - 1, value + delta)))

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const editing = event.target instanceof HTMLElement && (event.target.matches('input, textarea, select') || event.target.isContentEditable)
      if (((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') || (event.key === '/' && !editing)) {
        event.preventDefault()
        setSearchOpen(true)
        return
      }
      if (searchOpen || editing || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); move(1) }
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); move(-1) }
      if (event.key === 'Escape') setMappingOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [searchOpen])

  useEffect(() => {
    try {
      localStorage.setItem(POSITION_KEY, String(position))
      localStorage.setItem(SLIDE_ID_KEY, slides[position].id)
    } catch { /* Navegação funciona sem persistência. */ }
    for (const next of [slides[position - 1], slides[position + 1]]) {
      if (next) { const image = new Image(); image.src = `${import.meta.env.BASE_URL}${next.arquivo.slice(1)}` }
    }
  }, [position])

  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(''), 5000)
    return () => window.clearTimeout(timeout)
  }, [notice])

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen()
      else setNotice('Use a opção de tela cheia do navegador neste aparelho.')
    } catch { setNotice('Não foi possível abrir a tela cheia. Use a opção do navegador.') }
  }

  const persistMapping = (updated: SlideMapping, message: string) => {
    mappingRef.current = updated
    setMapping(updated)
    try {
      localStorage.setItem(MAPPING_KEY, JSON.stringify(updated))
      setNotice(message)
    } catch { setNotice('Metadados disponíveis nesta sessão. O navegador não permitiu salvar; exporte o JSON para guardar.') }
  }

  const saveMetadata = (metadata: MetadadosCifra, next: boolean) => {
    const cleaned = cleanMetadata(metadata)
    const duplicates = findDuplicateSlides(applyMapping(slides, mappingRef.current), { id: current.id, ...cleaned })
    const warning = duplicates.length ? ` Música já mapeada no(s) slide(s) ${duplicates.map((slide) => slide.slideIndex).join(', ')}.` : ''
    persistMapping({ ...mappingRef.current, [current.id]: cleaned }, `Metadados do slide ${current.slideIndex} salvos.${warning}`)
    if (next) move(1)
  }

  const exportMapping = (metadata: MetadadosCifra) => {
    // Inclui o formulário atual mesmo que a pessoa ainda não tenha pressionado Salvar.
    const updated = { ...mappingRef.current, [current.id]: cleanMetadata(metadata) }
    persistMapping(updated, 'Mapeamento salvo. Baixando JSON com todos os slides.')
    const url = URL.createObjectURL(new Blob([JSON.stringify(applyMapping(slides, updated), null, 2)], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'mapeamento-slides.json'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const importMapping = async (file: File) => {
    try {
      const imported = parseMappingJson(await file.text(), slides)
      const updated = { ...mappingRef.current, ...imported }
      const duplicates = getDuplicateGroups(applyMapping(slides, updated))
      const warning = duplicates.length ? ` ${duplicates.length} música(s) com slides repetidos; sinalizados na busca e no mapeamento.` : ''
      persistMapping(updated, `${Object.keys(imported).length} slide(s) importado(s).${warning}`)
      setMappingRevision((value) => value + 1)
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : 'Não foi possível importar o JSON.') }
  }

  return <main className="stage" aria-label="Leitor de slides para palco">
    <div className="slide-area"><SlideImage key={current.id} slide={current} /></div>
    <nav className="stage-toolbar" aria-label="Controles do palco">
      <div className="slide-navigation">
        <button className="stage-icon" aria-label="Slide anterior" title="Anterior (← / PageUp)" disabled={position === 0} onClick={() => move(-1)}><ChevronLeft size={22} /></button>
        <span className="slide-counter" aria-live="polite" aria-atomic="true">{position + 1} / {slides.length}</span>
        <button className="stage-icon" aria-label="Próximo slide" title="Próximo (→ / PageDown)" disabled={position === slides.length - 1} onClick={() => move(1)}><ChevronRight size={22} /></button>
      </div>
      <span className="current-title" title={titleOf(current)}><span className="title-text">{titleOf(current)}</span>{current.tom && <span className="tom-badge" aria-label={`Tom: ${current.tom}`}>{current.tom}</span>}</span>
      <div className="toolbar-actions">
        <button ref={searchButton} className="stage-button" onClick={() => setSearchOpen(true)} title="Buscar música (Ctrl+K, ⌘K ou /)"><Search size={18} /><span>Buscar</span><kbd>/</kbd></button>
        <button className={`stage-button ${mappingOpen ? 'is-active' : ''}`} aria-expanded={mappingOpen} aria-controls="quick-mapping" onClick={() => setMappingOpen((open) => !open)} title="Mapeamento Rápido"><Pencil size={17} /><span className="mapping-label">Mapeamento Rápido</span></button>
        <button className="stage-icon fullscreen-button" aria-label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'} title={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'} onClick={() => void toggleFullscreen()}>{fullscreen ? <Minimize size={19} /> : <Expand size={19} />}</button>
      </div>
    </nav>
    {mappingOpen && <MappingDrawer key={`${current.id}:${mappingRevision}`} slide={current} catalog={catalog} onSave={saveMetadata} onClose={() => setMappingOpen(false)} onExport={exportMapping} onImport={importMapping} last={position === slides.length - 1} />}
    {searchOpen && <QuickSearch slides={catalog} onClose={() => { setSearchOpen(false); searchButton.current?.focus() }} onSelect={(slide) => { setPosition(slides.findIndex((item) => item.id === slide.id)); setSearchOpen(false); searchButton.current?.focus() }} />}
    {notice && <div className="stage-notice" role="status">{notice}</div>}
  </main>
}

function SlideImage({ slide }: { slide: MusicaCifra }) {
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  return <>
    {!loaded && !failed && <p className="image-status" role="status">Carregando slide {slide.slideIndex}…</p>}
    {failed ? <p className="image-status" role="alert">Não foi possível carregar o slide {slide.slideIndex}.<br /><small>{slide.arquivo}</small></p> : <img className="stage-slide" src={`${import.meta.env.BASE_URL}${slide.arquivo.slice(1)}`} alt={titleOf(slide)} onLoad={() => setLoaded(true)} onError={() => setFailed(true)} draggable={false} />}
  </>
}

function MappingDrawer({ slide, catalog, onSave, onClose, onExport, onImport, last }: {
  slide: MusicaCifra
  catalog: MusicaCifra[]
  onSave: (metadata: MetadadosCifra, next: boolean) => void
  onClose: () => void
  onExport: (metadata: MetadadosCifra) => void
  onImport: (file: File) => Promise<void>
  last: boolean
}) {
  const [draft, setDraft] = useState<MetadadosCifra>(() => ({ titulo: slide.titulo, artista: slide.artista, tom: slide.tom, genero: slide.genero, andamento: slide.andamento, tags: slide.tags }))
  const [tagsText, setTagsText] = useState(slide.tags.join(', '))
  const fileInput = useRef<HTMLInputElement>(null)
  const titleInput = useRef<HTMLInputElement>(null)
  const metadata = () => cleanMetadata({ ...draft, tags: tagsText.split(',') })
  const duplicates = useMemo(() => findDuplicateSlides(catalog, { id: slide.id, titulo: draft.titulo, artista: draft.artista }), [catalog, slide.id, draft.titulo, draft.artista])
  const patch = (field: 'titulo' | 'artista' | 'tom' | 'genero' | 'andamento', value: string) => setDraft((current) => ({ ...current, [field]: value }))
  const save = (next: boolean) => {
    const cleaned = metadata()
    setDraft(cleaned)
    setTagsText(cleaned.tags.join(', '))
    onSave(cleaned, next)
    if (!next || last) titleInput.current?.focus()
  }
  return <section id="quick-mapping" className="mapping-drawer" aria-label="Mapeamento Rápido">
    <div className="mapping-heading"><div><strong>Mapeamento Rápido</strong><p>Slide {slide.slideIndex} · Preencha os dados e continue para o próximo.</p></div><button className="stage-icon" onClick={onClose} aria-label="Fechar mapeamento"><X size={19} /></button></div>
    <form className="mapping-form" onSubmit={(event) => { event.preventDefault(); save(!last) }}>
      <div className="metadata-fields">
        <label className="mapping-input">Título da música<input ref={titleInput} autoFocus value={draft.titulo} onChange={(event) => patch('titulo', event.target.value)} placeholder="Título neste slide…" autoComplete="off" /></label>
        <label className="mapping-input">Artista<input value={draft.artista} onChange={(event) => patch('artista', event.target.value)} placeholder="Nome do artista…" autoComplete="off" /></label>
        <label className="mapping-input">Tom<input list="tons-sugeridos" value={draft.tom} onChange={(event) => patch('tom', event.target.value)} placeholder="Ex.: F#m" autoComplete="off" /></label>
        <label className="mapping-input">Gênero<input list="genre-options" value={draft.genero} onChange={(event) => patch('genero', event.target.value)} placeholder="Selecione ou digite…" autoComplete="off" /></label>
        <label className="mapping-input">Andamento<input list="tempo-options" value={draft.andamento} onChange={(event) => patch('andamento', event.target.value)} placeholder="Selecione ou digite…" autoComplete="off" /></label>
        <label className="mapping-input tags-input">Tags, separadas por vírgula<input value={tagsText} onChange={(event) => setTagsText(event.target.value)} placeholder="romantica, refrão alto, acústico" autoComplete="off" /></label>
      </div>
      <datalist id="tons-sugeridos">{['C', 'Cm', 'D', 'Dm', 'E', 'Em', 'F', 'Fm', 'F#m', 'G', 'Gm', 'A', 'Am', 'Bb', 'B', 'Bm'].map((value) => <option key={value} value={value} />)}</datalist>
      <datalist id="genre-options">{['Pop Rock', 'Sertanejo', 'Pagode', 'Reggae', 'Forró'].map((value) => <option key={value} value={value} />)}</datalist>
      <datalist id="tempo-options">{['lenta', 'media', 'animada', 'agitada'].map((value) => <option key={value} value={value} />)}</datalist>
      {duplicates.length > 0 && <p className="duplicate-warning" role="status">Música já mapeada: {duplicates.map((item) => `slide ${item.slideIndex} — ${titleOf(item)}`).join('; ')}. Título e artista coincidem. Você pode manter os slides se forem partes ou versões diferentes.</p>}
      <div className="mapping-actions">
        <button className="stage-button primary" type="submit">{last ? 'Salvar e concluir' : 'Salvar e próximo'}<ChevronRight size={16} /></button>
        <button className="stage-button" type="button" onClick={() => save(false)}>Salvar sem avançar</button>
        <button className="stage-button" type="button" onClick={() => {
          const cleaned = metadata()
          setDraft(cleaned)
          setTagsText(cleaned.tags.join(', '))
          onExport(cleaned)
        }} title="Salvar formulário e baixar todos os metadados em JSON"><Download size={16} />Salvar JSON</button>
        <button className="stage-button" type="button" onClick={() => fileInput.current?.click()}><Upload size={16} />Importar JSON</button>
        <input ref={fileInput} type="file" hidden accept="application/json,.json" onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void onImport(file)
        }} />
      </div>
    </form>
    <p className="mapping-help">Enter salva e avança; no último slide, salva sem avançar. Dados salvos neste navegador. Salvar JSON inclui o formulário atual e todos os slides.</p>
  </section>
}

function QuickSearch({ slides: catalog, onSelect, onClose }: { slides: MusicaCifra[]; onSelect: (slide: MusicaCifra) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const results = catalog.filter((slide) => matchesSlide(slide, query))
  const duplicateIds = useMemo(() => new Set(getDuplicateGroups(catalog).flatMap((group) => group.map((slide) => slide.id))), [catalog])

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    input.current?.focus()
    return () => element.close()
  }, [])

  useEffect(() => {
    dialog.current?.querySelector(`[data-result="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, query])

  return <dialog ref={dialog} className="search-dialog" aria-labelledby="search-title" onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }} onKeyDown={(event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive((value) => Math.max(0, Math.min(results.length - 1, value + 1))) }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActive((value) => Math.max(0, value - 1)) }
    if (event.key === 'Enter' && event.target !== event.currentTarget.querySelector('[aria-label="Fechar busca"]')) { event.preventDefault(); if (results[active]) onSelect(results[active]) }
  }}>
    <div className="search-content">
      <header className="search-heading"><h1 id="search-title">Buscar música</h1><button className="stage-icon" onClick={onClose} aria-label="Fechar busca"><X size={20} /></button></header>
      <label className="search-input"><Search size={20} /><input ref={input} autoFocus aria-label="Buscar por título, artista, tom, gênero, andamento, tags ou slide" placeholder="Título, artista, tom, gênero, andamento, tag ou slide…" value={query} onChange={(event) => { setQuery(event.target.value); setActive(0) }} autoComplete="off" aria-controls="search-results" /></label>
      <div id="search-results" className="search-results" aria-label="Resultados da busca">
        {results.length ? results.map((slide, index) => <button key={slide.id} data-result={index} className={`search-result ${index === active ? 'is-selected' : ''}`} onFocus={() => setActive(index)} onClick={() => onSelect(slide)}><span><span className="result-title">{titleOf(slide)}{slide.tom && <span className="tom-badge" aria-label={`Tom: ${slide.tom}`}>{slide.tom}</span>}</span><span className="result-metadata">{[slide.artista, slide.genero, slide.andamento, ...slide.tags].filter(Boolean).join(' · ')}</span></span><small>Slide {slide.slideIndex}{duplicateIds.has(slide.id) && <span className="duplicate-badge">Música repetida</span>}</small></button>) : <p className="search-empty">Nenhuma música encontrada. Cadastre os metadados em Mapeamento Rápido.</p>}
      </div>
      <footer className="search-footer"><span>↑ ↓ selecionar · Enter abrir · Esc fechar</span><span aria-live="polite">{results.length} resultados</span></footer>
    </div>
  </dialog>
}
