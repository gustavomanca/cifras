import { Edit3, Heart, Music2, Trash2 } from 'lucide-react'
import type { Song } from '../types/song'

interface Props { songs: Song[]; onOpen: (song: Song) => void; onEdit: (song: Song) => void; onDelete: (song: Song) => void }

export function SongList({ songs, onOpen, onEdit, onDelete }: Props) {
  if (!songs.length) return <div className="rounded-2xl border border-dashed border-zinc-700 p-12 text-center text-zinc-400"><Music2 className="mx-auto mb-3" size={32} />Nenhuma música encontrada.</div>
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {songs.map((song) => <article key={song.id} className="group rounded-2xl border border-zinc-800 bg-zinc-900 p-5 transition hover:border-amber-400/50 hover:bg-zinc-800">
      <button onClick={() => onOpen(song)} className="w-full text-left">
        <div className="mb-3 flex items-start justify-between gap-3"><div><h2 className="font-display text-lg font-semibold text-zinc-100">{song.title}</h2><p className="text-sm text-zinc-400">{song.artist}</p></div>{song.favorite && <Heart size={18} className="shrink-0 fill-rose-500 text-rose-500" />}</div>
        <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-md bg-amber-400/15 px-2 py-1 font-bold text-amber-300">{song.currentKey || '—'}</span>{song.bpm && <span className="rounded-md bg-zinc-800 px-2 py-1 text-zinc-300">{song.bpm} BPM</span>}{song.rhythm && <span className="rounded-md bg-zinc-800 px-2 py-1 text-zinc-300">{song.rhythm}</span>}</div>
      </button>
      <div className="mt-4 flex justify-end gap-1 border-t border-zinc-800 pt-3 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"><button onClick={() => onEdit(song)} className="icon-button" aria-label="Editar"><Edit3 size={16} /></button><button onClick={() => onDelete(song)} className="icon-button hover:!text-rose-400" aria-label="Excluir"><Trash2 size={16} /></button></div>
    </article>)}
  </div>
}
