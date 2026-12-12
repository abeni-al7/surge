# 0005: Share a rewritten manifest, not the paste

## Context

Real Deployment YAML holds environment variables, secret references, command lines and private registry hosts. Redacting known patterns from the paste always misses something.

## Decision

A link stores a manifest Surge writes itself from the model: only rollout fields, the image as name and tag, exec handlers replaced by a `<command>` placeholder, and the facts. The server re-checks the same rules and refuses anything carrying `env`, `envFrom`, `valueFrom`, `args`, a real command or a credential-looking pair, then stores its own re-encoding of the document.

## Consequences

Whoever opens a link sees the rollout, not the application's configuration. Fields Surge does not read are lost from shared links by design.
