export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`

/** 75 -> "1 min 15 s", 40 -> "40 s". */
export function secs(n: number): string {
  const s = Math.round(n)
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  const r = s % 60
  return r ? `${m} min ${r} s` : `${m} min`
}

export const pct = (x: number) => `${Math.round(x * 100)}%`
