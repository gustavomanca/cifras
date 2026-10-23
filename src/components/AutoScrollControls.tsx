import { Pause, Play } from 'lucide-react'

interface Props { playing: boolean; speed: number; onToggle: () => void; onSpeedChange: (speed: number) => void }

export function AutoScrollControls({ playing, speed, onToggle, onSpeedChange }: Props) {
  return <div className="flex items-center gap-3 rounded-xl border border-zinc-700 bg-stage-900/95 px-3 py-2 shadow-xl">
    <button onClick={onToggle} className="rounded-lg bg-amber-400 p-2 text-zinc-950 hover:bg-amber-300" title={playing ? 'Pausar rolagem' : 'Iniciar rolagem'}>
      {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
    </button>
    <label className="flex items-center gap-2 text-xs font-medium text-zinc-300">
      Velocidade
      <input aria-label="Velocidade da rolagem" type="range" min="5" max="120" value={speed} onChange={(e) => onSpeedChange(Number(e.target.value))} className="accent-amber-400" />
    </label>
  </div>
}
