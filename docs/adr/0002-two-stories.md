# 0002: Two stories: a good release and a bad one

## Context

Most rollout settings are chosen for the release that works. The settings that matter most in an incident are the ones that decide what a broken release does: whether it takes traffic, how many old pods are already gone when it stalls, and whether anyone is told.

## Decision

Every Deployment is played twice. In the good story the app answers after its warmup. In the bad story it never answers: with a readiness probe, new pods never become ready and the rollout stalls; without one, they are ready as soon as the container runs and take traffic they cannot serve.

## Consequences

The bad story is a simplification of a real bad release (which may answer slowly, or fail only some requests), chosen because it is the case `maxUnavailable`, readiness probes and `progressDeadlineSeconds` exist for. A pod without a readiness probe that is restarted by liveness is treated as listed and failing from its first start, which ignores the short spells it is marked not ready between restarts and so slightly overstates the failures.
