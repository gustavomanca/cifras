import { Minus, Plus } from 'lucide-react'

interface Props { semitones: number; onChange: (value: number) => void }

export function TransposerControls({ semitones, onChange }: Props) {
  return <div className="flex items-center gap-2 rounded-xl border border-zinc-700 bg-stage-900/95 p-2 shadow-xl">
    <button onClick={() => onChange(semitones - 1)} className="icon-button" aria-label="Baixar um semitom"><Minus size={18} /></button>
    <span className="min-w-20 text-center text-xs font-semibold text-amber-300">{semitones > 0 ? '+' : ''}{semitones} st</span>
    <button onClick={() => onChange(semitones + 1)} className="icon-button" aria-label="Subir um semitom"><Plus size={18} /></button>
  </div>
}
