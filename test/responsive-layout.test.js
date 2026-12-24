import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const globalStyles = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
const appStyles = readFileSync(new URL('../src/App.css', import.meta.url), 'utf8')

describe('responsive page width', () => {
  it('allows the document root to shrink below 320px when needed', () => {
    const rootRules = globalStyles.match(/(?:^|\n)(?:html|body)\s*\{[^}]*\}/g) ?? []

    expect(rootRules).toHaveLength(2)
    expect(rootRules.join('\n')).not.toMatch(/\bmin-width\s*:/)
  })

  it('prevents focused mobile form fields and error messages from widening the page', () => {
    expect(appStyles).toMatch(
      /@media \(max-width: 720px\) \{[\s\S]*?\binput,\s*textarea\s*\{\s*font-size:\s*16px;/,
    )
    expect(appStyles).toMatch(
      /\.error-banner\s*\{[^}]*min-width:\s*0;[^}]*max-width:\s*100%;[^}]*overflow-wrap:\s*anywhere;/,
    )
    expect(appStyles).toMatch(
      /\.error-screen > p\s*\{[^}]*max-width:\s*100%;[^}]*overflow-wrap:\s*anywhere;/,
    )
  })
})
