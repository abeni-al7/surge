// The Deployment controller's rounding for maxSurge and maxUnavailable.

/** maxSurge rounds up, maxUnavailable rounds down; if both come to 0, one pod may be unavailable. */
export function budgets(replicas: number, maxSurge: string, maxUnavailable: string): { surge: number; unavailable: number } {
  const value = (v: string, up: boolean) => {
    if (!v.endsWith('%')) return Number(v)
    const exact = (replicas * Number(v.slice(0, -1))) / 100
    return up ? Math.ceil(exact) : Math.floor(exact)
  }
  const surge = value(maxSurge, true)
  let unavailable = value(maxUnavailable, false)
  if (surge === 0 && unavailable === 0) unavailable = 1
  return { surge, unavailable: Math.min(unavailable, replicas) }
}
