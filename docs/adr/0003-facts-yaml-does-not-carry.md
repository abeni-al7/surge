# 0003: Ask for the facts YAML does not carry

## Context

Whether requests fail depends on numbers no manifest holds: how long the app takes to start and to drain, and how long load balancers take to notice an endpoint change. Guessing silently would make a confident answer out of an assumption.

## Decision

Five facts (`boot`, `warmup`, `drain`, `lag`, `needs`) have defaults, can be set as `surge/...` annotations so they travel with the manifest, and are editable on the page and in the CLI. When none is given, a note says the numbers are assumed. `needs` defaults to the replica count times the autoscaler's CPU target, or two thirds without one.

## Consequences

The defaults (8 s to schedule and pull, 12 s to answer, 5 s to drain, 5 s for endpoint changes) are middle-of-the-road; clusters behind cloud load balancers often see longer lags, which makes the termination findings worse, not better.
