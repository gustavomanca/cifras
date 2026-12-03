import { ArrowDown, ArrowRight, ArrowUp, Check, ListMusic, ListOrdered, Music2, Play, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { MusicaCifra } from '../types/musicaCifra'
import { emptyFilters, filterRepertoire, repertoireGroups, type RepertoireFilters } from '../utils/repertoire'

export default function RepertoireHome({ catalog, filters, onFilters, onOpen, onReorder, resume, onResume }: {
  catalog: MusicaCifra[]
  filters: RepertoireFilters
  onFilters: (filters: RepertoireFilters) => void
  onOpen: (selection: MusicaCifra[], firstId: string, label: string) => void
  onReorder: (selection: string[], id: string, target: number) => void
  resume: { slide: MusicaCifra; label: string } | null
  onResume: () => void
}) {
  const [organizing, setOrganizing] = useState(false)
  const genres = useMemo(() => repertoireGroups(catalog, 'genero'), [catalog])
  const categories = useMemo(() => repertoireGroups(catalog, 'tags'), [catalog])
  const tempos = useMemo(() => repertoireGroups(catalog, 'andamento'), [catalog])
  const selection = useMemo(() => filterRepertoire(catalog, filters), [catalog, filters])
  const selectedIds = useMemo(() => selection.map((slide) => slide.id), [selection])
  const labels = [genres.find((group) => group.key === filters.genero)?.label, categories.find((group) => group.key === filters.tag)?.label, tempos.find((group) => group.key === filters.andamento)?.label].filter(Boolean)
  const label = labels.join(' · ') || 'Todo o repertório'
  const filtered = Boolean(filters.genero || filters.tag || filters.andamento)
  const toggle = (field: keyof RepertoireFilters, value: string) => onFilters({ ...filters, [field]: filters[field] === value ? '' : value })

  return <div className="repertoire-home">
    <div className="home-container">
      <header className="home-header">
        <div className="home-brand"><span className="brand-icon"><Music2 size={23} /></span><span>Cifra Palco</span></div>
        <span className="catalog-count">{catalog.length} cifras no repertório</span>
      </header>
      <section className="home-intro" aria-labelledby="home-title">
        <div><p className="home-eyebrow">SEU REPERTÓRIO, À MÃO</p><h1 id="home-title">O que vamos tocar?</h1><p>Escolha um estilo, combine categorias e leve a seleção para o palco.</p></div>
        {resume && <button className="resume-card" onClick={onResume}><span className="resume-icon"><Play size={19} /></span><span><small>Continuar de onde parou</small><strong>{resume.slide.titulo || `Slide ${resume.slide.slideIndex}`}</strong><span>{resume.label}</span></span><ArrowRight size={19} /></button>}
      </section>
      <section className="home-section" aria-labelledby="styles-title">
        <div className="section-heading"><h2 id="styles-title">Estilos</h2><span>Escolha o clima do momento</span></div>
        <div className="genre-grid">
          <button className={`genre-card ${!filters.genero ? 'is-selected' : ''}`} aria-pressed={!filters.genero} onClick={() => onFilters({ ...filters, genero: '' })}><ListMusic size={22} /><strong>Todos os estilos</strong><span>{catalog.length} cifras</span></button>
          {genres.map((genre) => <button key={genre.key} className={`genre-card ${filters.genero === genre.key ? 'is-selected' : ''}`} aria-pressed={filters.genero === genre.key} onClick={() => toggle('genero', genre.key)}><Music2 size={22} /><strong>{genre.label}</strong><span>{genre.count} {genre.count === 1 ? 'cifra' : 'cifras'}</span></button>)}
        </div>
      </section>
      <section className="home-section home-filters" aria-label="Refinar repertório">
        <div className="filter-row"><h2>Categorias</h2><div className="filter-options"><button className={`filter-chip ${!filters.tag ? 'is-selected' : ''}`} aria-pressed={!filters.tag} onClick={() => onFilters({ ...filters, tag: '' })}>Todas</button>{categories.map((group) => <button key={group.key} className={`filter-chip ${filters.tag === group.key ? 'is-selected' : ''}`} aria-pressed={filters.tag === group.key} onClick={() => toggle('tag', group.key)}>{group.label}<span>{group.count}</span></button>)}</div></div>
        <div className="filter-row"><h2>Andamento</h2><div className="filter-options"><button className={`filter-chip ${!filters.andamento ? 'is-selected' : ''}`} aria-pressed={!filters.andamento} onClick={() => onFilters({ ...filters, andamento: '' })}>Todos</button>{tempos.map((group) => <button key={group.key} className={`filter-chip ${filters.andamento === group.key ? 'is-selected' : ''}`} aria-pressed={filters.andamento === group.key} onClick={() => toggle('andamento', group.key)}>{group.label}<span>{group.count}</span></button>)}</div></div>
        <p className="filter-help">As categorias usam as tags das músicas. Edite estilos e tags em Mapeamento Rápido.</p>
      </section>
      <section className="home-section song-selection" aria-labelledby="selection-title">
        <div className="selection-heading"><div><p className="home-eyebrow">SUA SELEÇÃO</p><h2 id="selection-title">{label}</h2><p role="status">{selection.length} {selection.length === 1 ? 'cifra disponível' : 'cifras disponíveis'} · Setas e pedal percorrem esta seleção.</p></div><div className="selection-actions">{filtered && <button className="stage-button" onClick={() => onFilters({ ...emptyFilters })}><RotateCcw size={15} />Limpar filtros</button>}<button className={`stage-button order-toggle ${organizing ? 'is-active' : ''}`} disabled={!organizing && selection.length < 2} aria-pressed={organizing} aria-controls="home-song-list" onClick={() => setOrganizing((value) => !value)}>{organizing ? <Check size={16} /> : <ListOrdered size={16} />}{organizing ? 'Concluir organização' : 'Organizar ordem'}</button><button className="play-selection" disabled={!selection.length} onClick={() => onOpen(selection, selection[0].id, label)}><Play size={17} />Abrir seleção</button></div></div>
        {organizing && <p className="order-help">Use as setas ou informe a posição e toque em Mover. {filtered ? 'A posição vale dentro desta seleção; as outras músicas ficam no lugar. ' : ''}A ordem é salva automaticamente neste navegador e incluída em Salvar JSON.</p>}
        {selection.length ? <div id="home-song-list" className="home-song-list">{selection.map((slide, index) => <div className={`home-song-row ${organizing ? 'is-organizing' : ''}`} key={slide.id} data-song-id={slide.id}>
          <button className="home-song" onClick={() => onOpen(selection, slide.id, label)}><span className="song-position">{index + 1}</span><span className="song-info"><strong>{slide.titulo || `Slide ${slide.slideIndex}`}</strong><span>{[slide.artista, slide.genero, slide.andamento].filter(Boolean).join(' · ') || 'Sem metadados'}</span></span>{slide.tom && <span className="tom-badge">{slide.tom}</span>}<ArrowRight className="song-open" size={18} aria-hidden="true" /></button>
          {organizing && <SongOrderControls title={slide.titulo || `Slide ${slide.slideIndex}`} position={index} total={selection.length} onMove={(target) => onReorder(selectedIds, slide.id, target)} />}
        </div>)}</div> : <div className="selection-empty"><ListMusic size={30} /><h3>Nenhuma cifra nesta combinação</h3><p>Troque o estilo, a categoria ou o andamento para encontrar outras músicas.</p><button className="stage-button" onClick={() => onFilters({ ...emptyFilters })}>Limpar filtros</button></div>}
      </section>
    </div>
  </div>
}

function SongOrderControls({ title, position, total, onMove }: { title: string; position: number; total: number; onMove: (target: number) => void }) {
  return <div className="song-order-controls" role="group" aria-label={`Ordenar ${title}`}>
    <button type="button" className="stage-icon" disabled={position === 0} aria-label={`Mover ${title} para cima`} title="Mover para cima" onClick={() => onMove(position - 1)}><ArrowUp size={18} /></button>
    <button type="button" className="stage-icon" disabled={position === total - 1} aria-label={`Mover ${title} para baixo`} title="Mover para baixo" onClick={() => onMove(position + 1)}><ArrowDown size={18} /></button>
    <form key={position} className="song-order-position" onSubmit={(event) => {
      event.preventDefault()
      const input = event.currentTarget.elements.namedItem('position') as HTMLInputElement
      const target = Number(input.value)
      if (Number.isInteger(target) && target >= 1 && target <= total) onMove(target - 1)
    }}>
      <label><span>Posição</span><input className="slide-number" type="number" name="position" inputMode="numeric" min={1} max={total} step={1} required defaultValue={position + 1} aria-label={`Posição de ${title}`} onFocus={(event) => event.currentTarget.select()} /></label>
      <button type="submit" className="stage-button" aria-label={`Mover ${title} para a posição indicada`}>Mover</button>
    </form>
  </div>
}
