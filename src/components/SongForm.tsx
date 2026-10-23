import { Brackets, Wand2, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import type { Song, SongDraft } from '../types/song'
import { isChordPro, traditionalToChordPro } from '../utils/chordpro'

interface Props { song?: Song; onClose: () => void; onSave: (draft: SongDraft) => Promise<void> }
const empty: SongDraft = { title: '', artist: '', originalKey: '', currentKey: '', bpm: undefined, rhythm: '', tags: [], content: '', favorite: false }

export function SongForm({ song, onClose, onSave }: Props) {
  const [form, setForm] = useState<SongDraft>(empty)
  const [tagsInput, setTagsInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [conversionMessage, setConversionMessage] = useState('')
  const [saveError, setSaveError] = useState('')
  useEffect(() => {
    setForm(song ? { ...song } : empty)
    setTagsInput(song?.tags.join(', ') ?? '')
  }, [song])
  const update = <K extends keyof SongDraft>(key: K, value: SongDraft[K]) => setForm((prev) => ({ ...prev, [key]: value }))
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setSaveError('')
    try {
      const tags = tagsInput.split(',').map((tag) => tag.trim()).filter(Boolean)
      await onSave({ ...form, tags })
      onClose()
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Não foi possível salvar. Tente novamente.')
    } finally { setSaving(false) }
  }
  const convertToChordPro = () => {
    if (!form.content.trim()) return
    if (isChordPro(form.content)) { setConversionMessage('Esta cifra já parece estar no formato ChordPro.'); return }
    try {
      update('content', traditionalToChordPro(form.content, { title: form.title, artist: form.artist, key: form.currentKey || form.originalKey }))
      setConversionMessage('Cifra convertida para ChordPro. Revise o alinhamento antes de salvar.')
    } catch { setConversionMessage('Não foi possível converter automaticamente esta cifra.') }
  }
  return <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"><form onSubmit={submit} className="mx-auto my-4 max-w-3xl rounded-2xl border border-zinc-700 bg-stage-900 p-6 shadow-2xl">
    <div className="mb-6 flex items-center justify-between"><div><h2 className="font-display text-2xl font-bold">{song ? 'Editar música' : 'Nova música'}</h2><p className="text-sm text-zinc-400">As cifras ficam salvas somente neste aparelho.</p></div><button type="button" onClick={onClose} className="icon-button"><X /></button></div>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Título"><input required value={form.title} onChange={(e) => update('title', e.target.value)} /></Field>
      <Field label="Artista"><input required value={form.artist} onChange={(e) => update('artist', e.target.value)} /></Field>
      <Field label="Tom original"><input placeholder="Ex.: C#" value={form.originalKey} onChange={(e) => update('originalKey', e.target.value)} /></Field>
      <Field label="Tom atual"><input placeholder="Ex.: D" value={form.currentKey} onChange={(e) => update('currentKey', e.target.value)} /></Field>
      <Field label="BPM"><input type="number" min="1" value={form.bpm ?? ''} onChange={(e) => update('bpm', e.target.value ? Number(e.target.value) : undefined)} /></Field>
      <Field label="Ritmo / batida"><input placeholder="Ex.: Pop rock" value={form.rhythm} onChange={(e) => update('rhythm', e.target.value)} /></Field>
      <Field label="Tags / gêneros" className="sm:col-span-2"><input placeholder="Separadas por vírgula: worship, pop, natal" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} /></Field>
      <div className="sm:col-span-2"><div className="mb-1.5 flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-medium text-zinc-300">Cifra e letra (ChordPro)</span><button type="button" onClick={convertToChordPro} className="button-secondary py-1.5 text-xs"><Wand2 size={14} /> Converter cifra tradicional</button></div><textarea required rows={14} placeholder={'{title: Minha música}\n{artist: Artista}\n{key: Am}\n\n[Am]Letra da [D]música'} value={form.content} onChange={(e) => { update('content', e.target.value); setConversionMessage('') }} className="font-mono" /><p className="mt-2 flex items-center gap-1.5 text-xs text-zinc-500"><Brackets size={14} />Use ChordPro: <code>[Am]Letra da [D]música</code>. Tags como <code>{'{title: ...}'}</code>, <code>{'{artist: ...}'}</code> e <code>{'{key: ...}'}</code> são aceitas.</p>{conversionMessage && <p className="mt-2 text-xs text-amber-300">{conversionMessage}</p>}</div>
    </div>
    <label className="mt-5 flex items-center gap-3 text-sm text-zinc-200"><input type="checkbox" checked={form.favorite} onChange={(e) => update('favorite', e.target.checked)} className="h-4 w-4 accent-rose-500" />Favorita</label>
    {saveError && <p role="alert" className="mt-4 text-sm text-rose-300">{saveError}</p>}
    <div className="mt-6 flex justify-end gap-3"><button type="button" disabled={saving} onClick={onClose} className="button-secondary">Cancelar</button><button disabled={saving} className="button-primary">{saving ? 'Salvando…' : 'Salvar música'}</button></div>
  </form></div>
}

function Field({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={`grid gap-1.5 text-sm font-medium text-zinc-300 ${className}`}><span>{label}</span>{children}</label>
}
