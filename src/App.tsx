import { ChevronLeft, ChevronRight, Download, Expand, House, ListMusic, Minimize, Pencil, Search, Upload, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { slides } from './data/slides'
import RepertoireHome from './components/RepertoireHome'
import type { MetadadosCifra, MusicaCifra } from './types/musicaCifra'
import { applyMapping, cleanMetadata, findDuplicateSlides, getDuplicateGroups, loadMapping, MAPPING_KEY, matchesSlide, parseMappingJson, tomParaBusca, type SlideMapping } from './utils/slideMapping'
import { emptyFilters, loadSlideOrder, mergeSlideOrder, moveSlideInOrder, orderRepertoire, resolveQueue, SLIDE_ORDER_KEY, type RepertoireFilters } from './utils/repertoire'

// Rotinas compartilhadas pelo formulário, busca, armazenamento e JSON.
export { gerarChaveCanonica, formatarNomePadrao, normalizarTom } from './utils/slideMapping'
export type { MusicaCifra } from './types/musicaCifra'

const POSITION_KEY = 'cifra-palco:current-slide:v1'
const SLIDE_ID_KEY = 'cifra-palco:current-slide-id:v1'
const SESSION_KEY = 'cifra-palco:stage-session:v1'
const titleOf = (slide: MusicaCifra) => slide.titulo || `Slide ${slide.slideIndex}`
type StageSession = { ids: string[]; label: string }

function readSession(): StageSession | null {
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
    if (saved && Array.isArray(saved.ids) && saved.ids.every((id: unknown) => typeof id === 'string') && typeof saved.label === 'string') {
      const remaining = resolveQueue(slides, saved.ids)
      if (remaining.some((slide) => slide.id === localStorage.getItem(SLIDE_ID_KEY))) return { ids: remaining.map((slide) => slide.id), label: saved.label }
    }
  } catch { /* Catálogo completo se não houver uma sessão válida. */ }
  return null
}

const readView = () => window.location.hash === '#palco' ? 'stage' : 'home'

function readMapping(): SlideMapping {
  try { return loadMapping(localStorage, slides) } catch { return {} }
}

function readOrder(): string[] {
  try { return loadSlideOrder(localStorage, slides) } catch { return slides.map((slide) => slide.id) }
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
  const [view, setView] = useState(readView)
  const [filters, setFilters] = useState<RepertoireFilters>({ ...emptyFilters })
  const [session, setSession] = useState(readSession)
  const [order, setOrder] = useState(readOrder)
  const [hasPlayed, setHasPlayed] = useState(() => {
    try { return slides.some((slide) => slide.id === localStorage.getItem(SLIDE_ID_KEY)) } catch { return false }
  })
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchTom, setSearchTom] = useState('')
  const [mappingOpen, setMappingOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement))
  const [notice, setNotice] = useState('')
  const searchButton = useRef<HTMLButtonElement>(null)
  const catalog = useMemo(() => applyMapping(slides, mapping), [mapping])
  const orderedCatalog = useMemo(() => orderRepertoire(catalog, order), [catalog, order])
  const current = catalog[position]
  const queue = useMemo(() => session ? resolveQueue(catalog, session.ids) : orderedCatalog, [catalog, orderedCatalog, session])
  const queuePosition = queue.findIndex((slide) => slide.id === current.id)
  const queueLabel = session?.label || 'Todo o repertório'
  const openSearch = (tom = '') => { setSearchTom(tom); setSearchOpen(true) }
  const selectPosition = (index: number) => {
    const slide = queue[index]
    if (slide) setPosition(catalog.findIndex((item) => item.id === slide.id))
  }
  const move = (delta: number) => selectPosition(Math.max(0, Math.min(queue.length - 1, queuePosition + delta)))
  const goHome = () => { window.location.hash = 'inicio'; setView('home'); setMappingOpen(false) }
  const openStage = () => { window.location.hash = 'palco'; setView('stage'); setHasPlayed(true) }
  const openSelection = (selection: MusicaCifra[], firstId: string, label: string) => {
    setSession({ ids: selection.map((slide) => slide.id), label })
    setPosition(catalog.findIndex((slide) => slide.id === firstId))
    setMappingOpen(false)
    openStage()
  }

  useEffect(() => {
    const update = () => { setView(readView()); setMappingOpen(false) }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const editing = event.target instanceof HTMLElement && (event.target.matches('input, textarea, select') || event.target.isContentEditable)
      if (((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') || (event.key === '/' && !editing)) {
        event.preventDefault()
        openSearch()
        return
      }
      if (searchOpen || editing || view !== 'stage' || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); move(1) }
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); move(-1) }
      if (event.key === 'Escape') setMappingOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [searchOpen, view, queue, queuePosition])

  useEffect(() => {
    if (view !== 'stage') return
    try {
      localStorage.setItem(POSITION_KEY, String(position))
      localStorage.setItem(SLIDE_ID_KEY, slides[position].id)
      localStorage.setItem(SESSION_KEY, JSON.stringify({ ids: queue.map((slide) => slide.id), label: queueLabel }))
    } catch { /* Navegação funciona sem persistência. */ }
    for (const next of [queue[queuePosition - 1], queue[queuePosition + 1]]) {
      if (next) { const image = new Image(); image.src = `${import.meta.env.BASE_URL}${next.arquivo.slice(1)}` }
    }
  }, [position, view, queue, queuePosition, queueLabel])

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

  const persistOrder = (ids: string[], message?: string) => {
    setOrder(ids)
    // Mantém a música atual e atualiza a sequência usada por Continuar.
    setSession((previous) => previous ? { ...previous, ids: ids.filter((id) => previous.ids.includes(id)) } : previous)
    try {
      localStorage.setItem(SLIDE_ORDER_KEY, JSON.stringify(ids))
      // A home também pode alterar uma sessão que já estava salva.
      const saved = session ? { ...session, ids: ids.filter((id) => session.ids.includes(id)) } : null
      if (saved) localStorage.setItem(SESSION_KEY, JSON.stringify(saved))
      if (message) setNotice(message)
      return true
    } catch {
      setNotice('Ordem disponível nesta sessão. Exporte o JSON para guardar; o navegador não permitiu salvar.')
      return false
    }
  }

  const reorder = (selection: string[], id: string, target: number) => {
    const currentOrder = orderedCatalog.map((slide) => slide.id)
    const updated = moveSlideInOrder(currentOrder, selection, id, target)
    if (updated !== currentOrder) persistOrder(updated, 'Ordem salva neste navegador. Setas e pedal seguem esta sequência.')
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
    const url = URL.createObjectURL(new Blob([JSON.stringify(orderRepertoire(applyMapping(slides, updated), order), null, 2)], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'mapeamento-slides.json'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const importMapping = async (file: File) => {
    try {
      const text = await file.text()
      const imported = parseMappingJson(text, slides)
      const updated = { ...mappingRef.current, ...imported }
      const duplicates = getDuplicateGroups(applyMapping(slides, updated))
      const warning = duplicates.length ? ` ${duplicates.length} música(s) com slides repetidos; sinalizados na busca e no mapeamento.` : ''
      const ids = (JSON.parse(text) as MusicaCifra[]).map((slide) => slide.id)
      const orderSaved = persistOrder(mergeSlideOrder(orderedCatalog.map((slide) => slide.id), ids))
      persistMapping(updated, `${Object.keys(imported).length} slide(s) importado(s), com metadados e ordem.${warning}${orderSaved ? '' : ' A ordem está disponível apenas nesta sessão; exporte o JSON para guardar.'}`)
      setMappingRevision((value) => value + 1)
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : 'Não foi possível importar o JSON.') }
  }

  return <main className="stage" aria-label="Leitor de slides para palco">
    {view === 'home' ? <RepertoireHome catalog={orderedCatalog} filters={filters} onFilters={setFilters} onOpen={openSelection} onReorder={reorder} resume={hasPlayed ? { slide: current, label: queueLabel } : null} onResume={openStage} /> : <div className="slide-area"><SlideImage key={current.id} slide={current} /></div>}
    <nav className="stage-toolbar" aria-label="Controles do palco">
      <button className={`stage-button home-button ${view === 'home' ? 'is-active' : ''}`} aria-label="Início" aria-current={view === 'home' ? 'page' : undefined} onClick={goHome} title="Voltar ao início e trocar estilos"><House size={19} /><span>Início</span></button>
      {view === 'stage' && <div className="slide-navigation">
        <button className="stage-icon" aria-label="Slide anterior" title="Anterior (← / PageUp)" disabled={queuePosition === 0} onClick={() => move(-1)}><ChevronLeft size={22} /></button>
        <SlideJump key={`${current.id}:${queue.length}:${queuePosition}`} position={queuePosition} total={queue.length} onSelect={selectPosition} />
        <button className="stage-icon" aria-label="Próximo slide" title="Próximo (→ / PageDown)" disabled={queuePosition === queue.length - 1} onClick={() => move(1)}><ChevronRight size={22} /></button>
      </div>}
      {view === 'stage' ? <div className="current-title" title={`${queueLabel} · ${titleOf(current)}`}><button className="queue-context" onClick={goHome} title="Trocar estilo ou categoria"><ListMusic size={14} /><span>{queueLabel}</span></button><span className="title-text">{titleOf(current)}</span>{current.tom && <button className="tom-badge tom-search-button" aria-label={`Buscar músicas no tom ${current.tom}`} title="Buscar próximas músicas no mesmo tom" onClick={() => openSearch(tomParaBusca(current.tom))}>{current.tom}<Search size={12} /></button>}</div> : <span className="toolbar-hint">Escolha na home ou busque qualquer música</span>}
      <div className="toolbar-actions">
        <button ref={searchButton} className="stage-button" onClick={() => openSearch()} title="Buscar música (Ctrl+K, ⌘K ou /)"><Search size={18} /><span>Buscar</span><kbd>/</kbd></button>
        {view === 'stage' && <button className={`stage-button ${mappingOpen ? 'is-active' : ''}`} aria-label="Mapeamento Rápido" aria-expanded={mappingOpen} aria-controls="quick-mapping" onClick={() => setMappingOpen((open) => !open)} title="Mapeamento Rápido"><Pencil size={17} /><span className="mapping-label">Mapeamento Rápido</span></button>}
        <button className="stage-icon fullscreen-button" aria-label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'} title={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'} onClick={() => void toggleFullscreen()}>{fullscreen ? <Minimize size={19} /> : <Expand size={19} />}</button>
      </div>
    </nav>
    {view === 'stage' && mappingOpen && <MappingDrawer key={`${current.id}:${mappingRevision}`} slide={current} catalog={catalog} onSave={saveMetadata} onClose={() => setMappingOpen(false)} onExport={exportMapping} onImport={importMapping} last={queuePosition === queue.length - 1} />}
    {searchOpen && <QuickSearch slides={orderedCatalog} initialTom={searchTom} currentSlide={view === 'stage' ? current : undefined} onClose={() => { setSearchOpen(false); searchButton.current?.focus() }} onSelect={(slide) => {
      if (view === 'home' || !queue.some((item) => item.id === slide.id)) {
        if (view === 'stage') setNotice('Música fora da seleção. Navegação alterada para todo o repertório.')
        openSelection(orderedCatalog, slide.id, 'Todo o repertório')
      }
      else { setPosition(catalog.findIndex((item) => item.id === slide.id)); setMappingOpen(false) }
      setSearchOpen(false)
      searchButton.current?.focus()
    }} />}
    {notice && <div className="stage-notice" role="status">{notice}</div>}
  </main>
}

function SlideJump({ position, total, onSelect }: { position: number; total: number; onSelect: (position: number) => void }) {
  const [number, setNumber] = useState(String(position + 1))
  const input = useRef<HTMLInputElement>(null)

  return <form className="slide-jump" aria-label="Ir para imagem" onSubmit={(event) => {
    event.preventDefault()
    const target = Number(number)
    if (!Number.isInteger(target) || target < 1 || target > total) return
    onSelect(target - 1)
    input.current?.blur()
  }}>
    <input ref={input} className="slide-number" type="number" inputMode="numeric" min={1} max={total} step={1} required aria-label="Número da imagem" title={`Posição na seleção: de 1 a ${total}`} value={number} onFocus={(event) => event.currentTarget.select()} onChange={(event) => setNumber(event.target.value)} onKeyDown={(event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setNumber(String(position + 1))
        event.currentTarget.blur()
      }
    }} />
    <span className="slide-counter">/ {total}</span>
    <button className="stage-button slide-go" type="submit">Ir</button>
  </form>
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

function QuickSearch({ slides: catalog, initialTom, currentSlide, onSelect, onClose }: { slides: MusicaCifra[]; initialTom: string; currentSlide?: MusicaCifra; onSelect: (slide: MusicaCifra) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [tom, setTom] = useState(initialTom)
  const [active, setActive] = useState(0)
  const currentTom = tomParaBusca(currentSlide?.tom || '')
  const tones = useMemo(() => [...new Set(catalog.map((slide) => tomParaBusca(slide.tom)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [catalog])
  const results = catalog.filter((slide) => matchesSlide(slide, query, tom) && (!tom || slide.id !== currentSlide?.id))
  const duplicateIds = useMemo(() => new Set(getDuplicateGroups(catalog).flatMap((group) => group.map((slide) => slide.id))), [catalog])

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    input.current?.focus()
    return () => element.close()
  }, [])

  useEffect(() => {
    dialog.current?.querySelector(`[data-result="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, query, tom])

  return <dialog ref={dialog} className="search-dialog" aria-labelledby="search-title" onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }} onKeyDown={(event) => {
    if (event.target instanceof HTMLElement && (event.target.matches('select') || event.target.closest('.search-tone-controls'))) return
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive((value) => Math.max(0, Math.min(results.length - 1, value + 1))) }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActive((value) => Math.max(0, value - 1)) }
    if (event.key === 'Enter' && event.target !== event.currentTarget.querySelector('[aria-label="Fechar busca"]')) { event.preventDefault(); if (results[active]) onSelect(results[active]) }
  }}>
    <div className="search-content">
      <header className="search-heading"><h1 id="search-title">Buscar música</h1><button className="stage-icon" onClick={onClose} aria-label="Fechar busca"><X size={20} /></button></header>
      <label className="search-input"><Search size={20} /><input ref={input} autoFocus aria-label="Buscar por título, artista, tom, gênero, andamento, tags ou slide" placeholder="Título, artista, tom, gênero, andamento, tag ou slide…" value={query} onChange={(event) => { setQuery(event.target.value); setActive(0) }} autoComplete="off" aria-controls="search-results" /></label>
      <div className="search-tone-controls">
        <div className="search-tone-field"><label htmlFor="search-tone">Tom</label><select id="search-tone" value={tom} onChange={(event) => { setTom(event.target.value); setActive(0) }}><option value="">Todos os tons</option>{tones.map((tone) => <option key={tone} value={tone}>{tone}</option>)}</select></div>
        {currentTom && <button className={`stage-button ${tom === currentTom ? 'is-active' : ''}`} aria-pressed={tom === currentTom} onClick={() => { setTom(tom === currentTom ? '' : currentTom); setActive(0) }}>Mesmo tom: {currentTom}</button>}
      </div>
      <p className="search-tone-help">{tom ? `Tom ${tom} · Combine com estilo, andamento ou tags na busca.${currentSlide ? ' A cifra atual fica fora da lista.' : ''}` : 'Busque G, F#m ou combine: tom:G reggae.'}</p>
      <div id="search-results" className="search-results" aria-label="Resultados da busca">
        {results.length ? results.map((slide, index) => <button key={slide.id} data-result={index} className={`search-result ${index === active ? 'is-selected' : ''}`} onFocus={() => setActive(index)} onClick={() => onSelect(slide)}><span><span className="result-title">{titleOf(slide)}{slide.tom && <span className="tom-badge" aria-label={`Tom: ${slide.tom}`}>{slide.tom}</span>}</span><span className="result-metadata">{[slide.artista, slide.genero, slide.andamento, ...slide.tags].filter(Boolean).join(' · ')}</span></span><small>Slide {slide.slideIndex}{duplicateIds.has(slide.id) && <span className="duplicate-badge">Música repetida</span>}</small></button>) : <p className="search-empty">Nenhuma música encontrada. Cadastre os metadados em Mapeamento Rápido.</p>}
      </div>
      <footer className="search-footer"><span>Todo o repertório · ↑ ↓ · Enter abrir · Esc fechar</span><span aria-live="polite">{results.length} resultados</span></footer>
    </div>
  </dialog>
}
