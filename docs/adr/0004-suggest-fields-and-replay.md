# 0004: Suggest fields, then replay them

## Context

A finding that says "add a preStop pause" leaves the reader to work out how long, and whether it breaks something else.

## Decision

`fix.ts` changes only rollout fields: `maxUnavailable: 0` (keeping or setting `maxSurge`), `minReadySeconds` above the load balancer lag, a readiness probe when there is none (TCP on the declared port; a marked guess otherwise), a startup probe when liveness would kill a slow start, a `preStop` sleep longer than the lag, and a grace period that covers the pause and the drain. Both stories are replayed on the result, and the page shows the before and after side by side. The `preStop` uses the native `sleep` action, so it works in images with no shell.

## Consequences

The suggestion can make a rollout slower (`maxUnavailable: 0` waits for each new pod). The comparison shows that cost next to the capacity and errors it saves. The native `sleep` hook needs Kubernetes 1.30 or newer; the README says so.
