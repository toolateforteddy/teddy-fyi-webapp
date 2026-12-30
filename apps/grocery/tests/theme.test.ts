/**
 * Lives outside src/ for the same reason tests/manifest.test.ts does: it reads
 * files off disk, and tsconfig.app.json deliberately has no node types.
 *
 * What it guards is the one thing the type system cannot: the palette is
 * declared in CSS, named again in TypeScript, and copied a third time into an
 * inline script in index.html -- because a <meta> tag cannot read a custom
 * property and a module cannot run before first paint. Three copies of a colour
 * drift silently; a light-mode launch that flashes black, or an Android title
 * bar in the wrong scheme, is the kind of bug nobody files.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { THEME_COLORS, STATUS_BAR_STYLES } from '../src/features/theme/theme'

const ROOT = join(import.meta.dirname, '..')
// Comments stripped first: the prose names tokens, and a sentence
// mentioning --palette-text-primary otherwise reads as a declaration of it that
// runs on until the next semicolon.
const stylesheet = (path: string) =>
  readFileSync(join(ROOT, path), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const css = stylesheet('src/palette.css')
const sharedCss = stylesheet('../../packages/shared/theme.css')
const html = readFileSync(join(ROOT, 'index.html'), 'utf8')

/** The `--palette-*` declarations of one block, by name. */
function paletteBlock(selector: string, css: string): Record<string, string> {
  const start = css.indexOf(selector + ' {')
  expect(start, `${selector} block`).toBeGreaterThan(-1)
  const body = css.slice(start, css.indexOf('\n}', start))
  const out: Record<string, string> = {}
  for (const [, name, value] of body.matchAll(/(--(?:palette|shadow)-[a-z-]+):\s*([^;]+);/g)) {
    out[name] = value.trim()
  }
  return out
}

const dark = paletteBlock(':root', css)
const light = paletteBlock(":root[data-theme='light']", css)

describe('the palette', () => {
  it('declares every token in both schemes', () => {
    expect(Object.keys(light).sort()).toEqual(Object.keys(dark).sort())
  })

  it('redeclares every shared token, so none of the other apps\' colours show through', () => {
    const shared = Object.keys(paletteBlock(':root', sharedCss))

    expect(shared.filter((token) => !(token in dark))).toEqual([])
  })

  it('keeps text readable on every surface it is set on', () => {
    // WCAG contrast. 4.5 is body text; `faint` is placeholders and ticked-off items.
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const contrast = (a: string, b: string) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
      return (hi + 0.05) / (lo + 0.05)
    }
    const surfaces = ['canvas', 'inset', 'surface-tile', 'surface-raised']
    const pairs: [string, string, number][] = [
      ...['text-primary', 'text-secondary', 'text-muted', 'text-subtle', 'danger', 'success', 'warning', 'pending'].flatMap(
        (ink) => surfaces.map((surface): [string, string, number] => [ink, surface, 4.5])
      ),
      ...['canvas', 'surface-tile'].map((surface): [string, string, number] => ['text-faint', surface, 3.5]),
      ['on-header', 'header', 4.5],
      ['on-header-muted', 'header', 4.5],
      ['on-primary', 'primary', 4.5],
      ['on-success', 'success', 4.5],
      ['on-danger', 'danger-solid', 4.5],
    ]

    const failing = [dark, light].flatMap((scheme) =>
      pairs
        .map(([ink, surface, min]) => ({ ink, surface, min, got: contrast(scheme[`--palette-${ink}`], scheme[`--palette-${surface}`]) }))
        .filter(({ got, min }) => got < min)
        .map(({ ink, surface, got }) => `${scheme === dark ? 'dark' : 'light'}: ${ink} on ${surface} ${got.toFixed(2)}`)
    )

    expect(failing).toEqual([])
  })

  it('is not one scheme with a few values changed', () => {
    // Not a style rule -- a token that is the same in both is usually a token
    // somebody forgot. The two that are the same on purpose: a scrim is a wash
    // over the page behind a dialog, and a pale wash pushes nothing back; and
    // text on a red fill is white either way, because the fill is dark in both.
    const shared = Object.keys(dark).filter((k) => dark[k] === light[k])

    expect(shared.sort()).toEqual(['--palette-on-danger', '--palette-scrim'])
  })

  it('agrees with the theme-color TypeScript uses', () => {
    expect(THEME_COLORS.dark.toLowerCase()).toBe(dark['--palette-header'].toLowerCase())
    expect(THEME_COLORS.light.toLowerCase()).toBe(light['--palette-header'].toLowerCase())
  })
})

describe("index.html's pre-paint script", () => {
  it('reads the same storage key the app writes', () => {
    expect(html).toContain("localStorage.getItem('grocery_theme')")
  })

  it('paints the same two page colours', () => {
    expect(html).toContain(`'${THEME_COLORS.light}'`)
    expect(html).toContain(`'${THEME_COLORS.dark}'`)
  })

  it('sets the same two iOS status bar styles', () => {
    expect(html).toContain(`'${STATUS_BAR_STYLES.light}'`)
    expect(html).toContain(`'${STATUS_BAR_STYLES.dark}'`)
  })

  it('falls back to dark when anything throws', () => {
    // localStorage throws in a locked-down browser, and matchMedia is missing in
    // some embedded ones. Either way this app was dark for its whole life.
    expect(html).toMatch(/catch \(e\) \{\s*document\.documentElement\.setAttribute\('data-theme', 'dark'\)/)
  })
})
