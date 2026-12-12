# Product

<!-- impeccable:product-schema 1 -->

> Inferred from the owner's brief ("use the default choices"; the owner is away and asked for the work to continue without them); no interview was run. Facts marked (inferred) are open to correction.

## Platform

web

## Stack

delegated: a TypeScript core package (Deployment, PodDisruptionBudget and HorizontalPodAutoscaler reader, a second-by-second model of the Deployment controller's rolling update with probe timing and the pod termination sequence, findings, a suggested patch, a share format that keeps only rollout fields) that runs in the browser, in a Node CLI and in tests. React + Vite frontend, static. A small Go API stores shared cases for 30 days in Neon Postgres. Gemini is called from the browser with the user's own key.

## Users

Platform engineers, SREs and backend developers who own Kubernetes Deployments, and the reviewer of a pull request that changes one. Also whoever is on call after "the deploy caused a burst of 502s" or "the bad image took half the pods with it". They know what maxSurge is; few can say what it does with four replicas, a five-second load balancer and no preStop hook. (inferred)

## Product Purpose

Surge plays a rolling update second by second the way the Deployment controller and kubelet do it, twice: once for a release that works and once for one that never gets ready. It shows how many pods serve at each moment against what traffic needs, the seconds in which requests reach a pod that is not listening or is being killed, how long the rollout takes, and where a bad release stops. It then suggests rollout fields and replays both stories on them, with a patch to apply. Success: in two minutes an engineer knows whether their next deploy drops requests and has the fields to change.

## Positioning

Linters say "add a readiness probe". Dashboards show the 502s after the deploy. Surge shows the deploy itself, pod by pod, before it runs, and what each field changes.

## Operating Context

A browser tab beside a pull request that touches a Deployment, or beside an incident review. Input is pasted from a manifest, Helm output or `kubectl get deploy -o yaml`. A shared link goes into the PR. In CI the same check runs as `surge check deploy.yaml --fail-on errors`.

## Capabilities and Constraints

- Up to 20 Deployments and 300 kB per paste, 500 replicas; both stories play in the page in milliseconds.
- Manifests never leave the tab unless the user shares (a rewritten manifest with only rollout fields) or asks for an explanation (fields and numbers only).
- Facts YAML does not carry (start, warmup, drain, load balancer lag, pods needed) have defaults, `surge/...` annotations and inputs.
- Built-in examples are real failure shapes with made-up names.
- AI is optional and uses the user's own Gemini key.

## Evidence on Hand

No users or testimonials. Behaviour is fixed by tests: with 4 replicas, defaults and no readiness probe, a broken image finishes rolling out and takes all traffic; with a readiness probe it stalls with 3 pods serving and is reported failed after 600 s without rolling back; with no preStop pause each stopped pod refuses requests for the 5 s the load balancers take to hear; the suggested fields remove every failed request in all five examples.

## Product Principles

1. Show the rollout over time, pod by pod, not a checklist.
2. Every claim names the field it comes from and the second it happens.
3. A suggestion is shown working on both stories before it is offered.
4. Nothing beyond rollout fields leaves the tab.

## Accessibility & Inclusion

WCAG 2.2 AA. The timeline is a picture with a table underneath (pods and their times). Problems are told by words and shapes, never colour alone. Reduced motion respected. Keyboard reachable throughout.
