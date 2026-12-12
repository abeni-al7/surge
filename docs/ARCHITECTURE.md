# Architecture

Surge is three parts. Everything that reads a Deployment or plays a rollout runs in the browser (or the CLI); the server only stores shared links.

```
paste YAML ──> core/workload.ts ──> Workload (rollout fields + facts)
                                       │
                     ┌─────────────────┼──────────────────┐
                     ▼                 ▼                  ▼
              sim.ts: good story   sim.ts: bad story   fix.ts: suggested fields
                     └────────┬────────┘                  │
                              ▼                           ▼
                     findings.ts, report.ts   <── the same two stories replayed
                              │
              web/ (React)  ──┼── cli.ts (CI)
                              │
             share: manifest.ts rewrites the Workload ──> server/ (Go) ──> Neon Postgres
```

## core

- `workload.ts` reads every YAML document (and `kind: List` items), keeps Deployments, and matches a PodDisruptionBudget by selector and an HorizontalPodAutoscaler by target name. It keeps only what a rollout depends on: replicas, strategy, `minReadySeconds`, `progressDeadlineSeconds`, `terminationGracePeriodSeconds`, and for the first container its port, probes and `preStop` hook. Environment, arguments, volumes and the rest are never read into the model. Facts YAML does not carry (start time, warmup, drain, load balancer lag, pods needed) come from `surge/...` annotations or defaults, and the page lets you edit them.
- `budget.ts` turns `maxSurge` and `maxUnavailable` into pod counts with the controller's rounding.
- `sim.ts` plays one rollout a second at a time. Each tick it does what the Deployment controller's rolling update does: scale the new ReplicaSet up while the total stays within `replicas + maxSurge`, then scale the old one down while enough pods stay available, counting new pods that are not yet available against the budget. Terminating pods do not count, as in Kubernetes. Each new pod gets a timeline from its probes (startup gates liveness and readiness; a failing startup or liveness probe restarts the container with the kubelet's back-off). Each deleted pod gets one from the termination sequence: endpoint removal and `preStop` start together, SIGTERM follows the hook, SIGKILL comes at the grace period. From those timelines it counts, per second, the pods serving, the pods listed in the load balancers but not answering, and the share of requests that fail.
- `findings.ts` turns the two stories into findings, worst first, each naming the fields it comes from.
- `fix.ts` proposes the smallest set of changed fields and writes a strategic merge patch; `report.ts` replays both stories on it.
- `manifest.ts` writes a Workload back out as a minimal Deployment. This is what a link stores.

## web

React and Vite, no state library. The page keeps the pasted YAML and facts in the tab, analyses on a deferred value, and draws the stories from `Rollout.ticks` and `Rollout.pods`.

## server

The share server from the other projects in this repo with Surge's case rules: origin allow-list, JSON only, 64 kB body limit, rate limits per client, a 30-day lifetime, delete keys stored as hashes, and a validator that refuses manifests carrying environment, arguments, commands or credential-looking pairs. It never runs the simulation.

## Limits

20 Deployments per paste, 300 kB of YAML, 500 replicas, and an hour of simulated time per story.
