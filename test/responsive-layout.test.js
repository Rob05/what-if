import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const globalStyles = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')

describe('responsive page width', () => {
  it('allows the document root to shrink below 320px when needed', () => {
    const rootRules = globalStyles.match(/(?:^|\n)(?:html|body)\s*\{[^}]*\}/g) ?? []

    expect(rootRules).toHaveLength(2)
    expect(rootRules.join('\n')).not.toMatch(/\bmin-width\s*:/)
  })
})
