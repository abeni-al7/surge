# 0001: Simulate the controller, not a formula

## Context

The question people ask about a rollout ("how low does capacity go, and does anything fail?") depends on how several timers interact: probe periods, `minReadySeconds`, endpoint propagation, the `preStop` pause and the grace period. A closed formula for the worst moment exists only for simple cases and is easy to get wrong.

## Decision

Play the rollout one second at a time with the same scaling rules as the Deployment controller's rolling update (`reconcileNewReplicaSet` and `reconcileOldReplicaSets`): scale up within `replicas + maxSurge`, scale down while `replicas - maxUnavailable` pods stay available, and count new pods that are not available against the scale-down. Terminating pods are not counted, matching the default pod replacement policy.

## Consequences

The numbers come with a timeline the page can draw and the reader can check pod by pod. One-second steps are coarse for probe timeouts below a second, which Kubernetes does not allow anyway. The controller reconciles a little after each change in reality; Surge reconciles in the same second, which slightly flatters rollout speed and never hides a capacity drop.
