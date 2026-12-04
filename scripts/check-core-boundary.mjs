#!/usr/bin/env node
/**
 * Architectural boundary guard (structure.md rule 1):
 * nothing under src/core/ may import from src/apps/ or src/hub/.
 *
 * Scans static imports, side-effect imports, re-exports, dynamic import() and require().
 * Exit 0 = clean, exit 1 = violations (printed as file:line).
 */
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CORE = join(ROOT, 'src', 'core')
const FORBIDDEN = [join(ROOT, 'src', 'apps'), join(ROOT, 'src', 'hub')]
const EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'])

/** Specifiers in `import … from '…'`, `export … from '…'`, `import '…'`, `import('…')`, `require('…')`. */
const SPECIFIER_PATTERNS = [
  /\b(?:import|export)\s[^'"`;]*?\bfrom\s*(['"`])([^'"`]+)\1/g,
  /\bimport\s*(['"`])([^'"`]+)\1/g,
  /\b(?:import|require)\s*\(\s*(['"`])([^'"`]+)\1\s*\)/g,
]

/** Root-relative aliases that would point into the repo (no path aliases are configured today). */
const ROOT_ALIASES = [/^src\//, /^\/src\//, /^@\//, /^~\//]

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return walk(path)
    return EXTENSIONS.has(extname(entry.name)) ? [path] : []
  })
}

/** Blanks out comments while keeping newlines, so match offsets still map to the right line. */
function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\/|(^|[^:\\])\/\/[^\n]*/g, (match, prefix = '') =>
    prefix + match.slice(prefix.length).replace(/[^\n]/g, ' '),
  )
}

function resolveSpecifier(file, specifier) {
  if (specifier.startsWith('.')) return resolve(dirname(file), specifier)
  const alias = ROOT_ALIASES.find((a) => a.test(specifier))
  // Every alias above denotes src/ (e.g. 'src/apps/x', '@/apps/x').
  return alias ? join(ROOT, 'src', specifier.replace(alias, '')) : null // null = bare package import
}

const isInside = (path, dir) => path === dir || path.startsWith(dir + sep)

const violations = []
for (const file of walk(CORE)) {
  const source = stripComments(readFileSync(file, 'utf8'))
  const seen = new Set()
  for (const pattern of SPECIFIER_PATTERNS) {
    for (const match of source.matchAll(pattern)) {
      const specifier = match[2]
      const target = resolveSpecifier(file, specifier)
      const offset = match.index + match[0].lastIndexOf(specifier)
      if (!target || seen.has(offset)) continue
      seen.add(offset)
      const forbidden = FORBIDDEN.find((dir) => isInside(target, dir))
      if (!forbidden) continue
      const line = source.slice(0, offset).split('\n').length
      const where = relative(ROOT, file).split(sep).join('/')
      const to = relative(ROOT, target).split(sep).join('/')
      violations.push({ where, line, text: `  ${where}:${line}  '${specifier}' → ${to}` })
    }
  }
}

if (violations.length > 0) {
  console.error(`✗ Core boundary violation: src/core/ must not import from src/apps/ or src/hub/ (${violations.length}):`)
  violations.sort((a, b) => a.where.localeCompare(b.where) || a.line - b.line)
  console.error(violations.map((v) => v.text).join('\n'))
  process.exit(1)
}
console.log('✓ Core boundary OK: src/core/ has no imports from src/apps/ or src/hub/')
