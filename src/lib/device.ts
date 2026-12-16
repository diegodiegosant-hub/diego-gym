// Som, vibração e tela sempre acesa durante o treino.
import { settings } from './store'

let ctx: AudioContext | null = null

export function unlockAudio() {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    /* sem áudio */
  }
}

export function beep(times = 1, freq = 880) {
  if (settings().sound === false) return
  unlockAudio()
  if (!ctx) return
  for (let i = 0; i < times; i++) {
    const t = ctx.currentTime + i * 0.22
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = freq
    o.type = 'sine'
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.4, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
    o.connect(g).connect(ctx.destination)
    o.start(t)
    o.stop(t + 0.2)
  }
}

export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* iPhone não vibra pela web */
  }
}

let lock: { release: () => Promise<void> } | null = null

export async function keepAwake(on: boolean) {
  try {
    const wl = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
    if (on && wl && !lock) lock = await wl.request('screen')
    if (!on && lock) {
      await lock.release()
      lock = null
    }
  } catch {
    /* sem suporte */
  }
}

export function fmtClock(totalS: number) {
  const s = Math.max(0, Math.round(totalS))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

export function fmtHM(d: Date) {
  return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`
}
