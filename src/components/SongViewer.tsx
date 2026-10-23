import { ArrowLeft, Expand, Heart, Minus, Plus } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { Song } from '../types/song'
import { renderChordPro } from '../utils/chordpro'
import { useAutoScroll } from '../hooks/useAutoScroll'
import { AutoScrollControls } from './AutoScrollControls'
import { TransposerControls } from './TransposerControls'

interface Props { song: Song; onBack: () => void; onFavorite: () => void }

export function SongViewer({ song, onBack, onFavorite }: Props) {
  const [semitones, setSemitones] = useState(0)
  const [fontSize, setFontSize] = useState(22)
  const [speed, setSpeed] = useState(30)
  const { playing, setPlaying } = useAutoScroll(speed)
  const container = useRef<HTMLElement>(null)
  const rendered = useMemo(() => {
    try { return renderChordPro(song.content, semitones) }
    catch { return { html: '<p>Não foi possível interpretar esta cifra como ChordPro.</p>', key: null } }
  }, [song.content, semitones])
  const toggleFullscreen = async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await container.current?.requestFullscreen()
  }
  return <main ref={container} className="min-h-screen bg-stage-950 text-zinc-100">
    <header className="sticky top-0 z-20 border-b border-zinc-800 bg-stage-950/95 px-4 py-3 backdrop-blur md:px-8"><div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
      <button onClick={onBack} className="icon-button" title="Voltar"><ArrowLeft /></button>
      <div className="min-w-0 text-center"><h1 className="truncate font-display text-lg font-bold sm:text-xl">{song.title}</h1><p className="truncate text-xs text-zinc-400">{song.artist} · Tom: <b className="text-amber-300">{rendered.key ?? (song.currentKey || song.originalKey || '—')}</b>{song.bpm ? ` · ${song.bpm} BPM` : ''}</p></div>
      <button onClick={onFavorite} className="icon-button" title="Favoritar"><Heart className={song.favorite ? 'fill-rose-500 text-rose-500' : ''} /></button>
    </div></header>
    <div className="fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2"><TransposerControls semitones={semitones} onChange={setSemitones} /><AutoScrollControls playing={playing} speed={speed} onToggle={() => setPlaying(!playing)} onSpeedChange={setSpeed} /></div>
    <div className="fixed right-4 top-20 z-30 grid gap-2"><button onClick={() => setFontSize((value) => Math.max(14, value - 2))} className="icon-button bg-stage-900" title="Diminuir fonte"><Minus /></button><button onClick={() => setFontSize((value) => Math.min(48, value + 2))} className="icon-button bg-stage-900" title="Aumentar fonte"><Plus /></button><button onClick={toggleFullscreen} className="icon-button bg-stage-900" title="Tela cheia"><Expand /></button></div>
    <article className="mx-auto max-w-4xl px-5 pb-40 pt-12 sm:px-10"><div style={{ fontSize }} className="chord-sheet font-mono leading-[1.8] text-zinc-200" dangerouslySetInnerHTML={{ __html: rendered.html }} /></article>
  </main>
}
