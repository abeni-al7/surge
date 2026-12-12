// Writes the server's test document from the real share code, so the Go and
// TypeScript validators are checked against the same bytes. Run with
// UPDATE_FIXTURE=1 to regenerate.

import { readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { analyze, EXAMPLES, toShared } from '../src/index.ts'

const path = new URL('../../server/internal/api/testdata/case.json', import.meta.url)

describe('server fixture', () => {
  it('matches what the page shares for the Recreate worker', () => {
    const e = EXAMPLES.find((x) => x.id === 'recreate')!
    const doc = toShared(analyze({ text: e.text }), 'Image worker')
    const json = JSON.stringify(doc, null, 2) + '\n'
    if (process.env.UPDATE_FIXTURE) writeFileSync(path, json)
    expect(readFileSync(path, 'utf8')).toBe(json)
  })
})
