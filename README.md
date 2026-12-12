# Surge

See a Kubernetes rollout before it runs.

Paste a Deployment. Surge plays the rolling update second by second the way the Deployment controller and the kubelet do it: the surge and unavailable budgets with Kubernetes' rounding, each new pod through image pull, start, probes and `minReadySeconds`, each old pod through endpoint removal, `preStop`, SIGTERM and the grace period. It plays it twice, once for a release that works and once for a release that never gets ready, and draws both as a handover board. The top line counts the pods serving against what traffic needs. Below it there is one strip per pod, hatched red for every second the pod is sent requests it cannot answer.

From that it reports how long the rollout takes, the lowest number of pods serving, the seconds in which requests fail, and where a bad release stops. Findings name the field each problem comes from. It then suggests rollout fields and replays both releases with them, with a patch to apply.

**Live:** https://surge-rollouts.vercel.app (open an example, or paste your own; manifests stay in the tab)

![Surge on a Deployment with the defaults](docs/media/surge-demo.gif)

## Examples

| Deployment | What Surge finds | With the suggested fields |
| --- | --- | --- |
| 4 replicas, defaults, a liveness probe, no readiness probe or `preStop` | A broken image finishes rolling out in 22 s and takes all the traffic; new pods get requests 7 s before they answer; each stopping pod refuses requests for 5 s; at the low point no pod serves | No failed request; never fewer than 4 serving; a bad release stops with every old pod still serving |
| 2 replicas, `maxSurge: 0`, `maxUnavailable: 1` | Half the capacity goes at once, and for a moment none serves while the load balancers catch up | Rolls with 2 serving throughout |
| A slow start (70 s) with a liveness probe that gives up after 31 s | Even a good release never finishes: liveness restarts every new pod | A startup probe: done in under 5 minutes |
| `strategy: Recreate` | No pod serves for 33 s | Rolling update, nothing dropped |
| `maxUnavailable: 0`, readiness every 2 s, `minReadySeconds` above the lag, a `preStop` sleep, enough grace | Rolls cleanly | Nothing to change |

## Use it

In the browser: paste a manifest (several Deployments are fine; pick one in the header), check the facts YAML does not hold (start time, warmup, drain, load balancer lag, pods needed), read the verdict and the board, switch to the bad release, then switch to Suggested and copy the patch. The facts can also live in the manifest as `surge/warmup: "70"` style annotations. Share makes a 30-day link holding a copy of the Deployment that Surge writes itself (rollout fields only); Explain asks Gemini with your own key.

In CI:

```sh
node core/src/cli.ts check k8s/deploy.yaml                          # exit 1 when requests fail or worse
node core/src/cli.ts check k8s/deploy.yaml --needs 6 --lag 10 --fail-on capacity
helm template . | node core/src/cli.ts check - --deployment api --format markdown
```

The suggested `preStop` uses the native `sleep` action, which needs Kubernetes 1.30 or newer.

## Run it locally

```sh
npm install
npm test                           # core and web tests
cd server && go test ./...         # share server
cd server && go run ./cmd/surge-api   # in-memory store on :8800
cd web && npm run dev              # http://localhost:5190
```

## How it is built

- `core/`: TypeScript, one dependency (`yaml`). The Deployment reader, the controller's budget rounding, the second-by-second simulation with probe timing, restarts and the termination sequence, findings, the suggested fields and patch, the manifest writer for sharing, and the CLI.
- `web/`: React and Vite. The design is a ward's shift-handover board: magnetic strips for pods, the count on the floor against the safe-staffing line, red marker for problems and blue marker for the suggestion.
- `server/`: Go and Neon Postgres. Stores shared cases for 30 days behind an origin check, body limit, rate limits and a hashed delete key, and refuses any manifest carrying environment, arguments, commands or credentials.

[Specification](docs/SPEC.md), [architecture](docs/ARCHITECTURE.md), [decision records](docs/adr/), [deploying](docs/DEPLOY.md).

Surge models the controller and kubelet, not your load balancer or service mesh: retries in a mesh hide some of the failures it reports, and slower load balancers make them worse. The examples use made-up names.
