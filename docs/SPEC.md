# Surge: specification

## Problem

A Kubernetes rolling update looks safe in YAML and is not always safe in practice. The common ways it goes wrong are well known to people who have been paged for them and invisible to everyone else:

- With 3 replicas and the default `maxUnavailable: 25%`, the rounding rules allow 0 pods down, but with 2 replicas and `maxUnavailable: 1` half the capacity goes away at once.
- A pod without a readiness probe is sent traffic the moment its container starts, before the app listens.
- A pod being removed keeps receiving requests for a few seconds after it is told to stop, because endpoints and load balancers update later. Without a `preStop` pause, the app exits and those requests fail.
- `terminationGracePeriodSeconds` shorter than the `preStop` pause plus the app's drain time means the kubelet kills the pod mid-request.
- When the new version never becomes ready, the rollout stalls with `maxUnavailable` old pods already gone, and stays that way: `progressDeadlineSeconds` only marks it failed, it does not roll back.

Engineers find these out from an incident. Surge shows them before the change merges.

## Users

Platform and backend engineers who own Deployments, and reviewers of pull requests that change them.

## What it does

1. Read one or more Deployments from pasted YAML (a manifest, a `kubectl get deploy -o yaml` output, or Helm-rendered output). Take replicas, strategy, `minReadySeconds`, `progressDeadlineSeconds`, `terminationGracePeriodSeconds`, and for the main container the readiness, startup and liveness probes and the `preStop` hook. Optional PodDisruptionBudget and HorizontalPodAutoscaler documents for the same app are read for context.
2. Ask for the few facts YAML does not carry, with defaults: how long a new pod takes to start serving (image pull plus app start), how long the app takes to finish in-flight work after SIGTERM, how long endpoint removal takes to reach the load balancers, and how many ready pods the traffic needs.
3. Simulate the rollout second by second the way the Deployment controller does it: surge and unavailable budgets with Kubernetes' rounding, new pods going through scheduled, started, ready (probe timing) and available (`minReadySeconds`), old pods through terminating (endpoint removal, `preStop`, SIGTERM, drain, SIGKILL at the grace period).
4. Two stories: a good release, and a bad release whose new pods never pass readiness.
5. Report: how long the rollout takes, the lowest number of pods serving traffic against the number needed, how long capacity stays under need, the seconds in which requests reach a pod that is not listening or that is being killed, and for the bad release where it stops and what capacity it leaves.
6. Findings, worst first, each citing the field it comes from.
7. A suggested set of fields (strategy budgets, readiness probe, `preStop` sleep, grace period, `minReadySeconds`, `progressDeadlineSeconds`) replayed on both stories, with a YAML patch to copy.
8. Share a link (fields only, no env values, images reduced to name:tag) and Explain with the user's own Gemini key.
9. A CLI: `surge check deploy.yaml --needs 4 --fail-on drops`.

## Out of scope

StatefulSets and DaemonSets, cluster capacity (pods that cannot be scheduled), service mesh retries, HPA scaling during the rollout. They are named in the notes where they would change the answer.

## Acceptance

A reviewer can paste a Deployment and say, without reading the Kubernetes docs: how long it rolls, the worst moment for capacity, whether any request fails, what a bad image would do, and which fields to change.
