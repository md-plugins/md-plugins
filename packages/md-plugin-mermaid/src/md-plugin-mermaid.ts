import type { MarkdownItPluginWithOptions } from '@md-plugins/shared'
import type { MarkdownItEnv } from '@md-plugins/shared'
import { resolvePluginOptions } from '@md-plugins/shared'
import type { MarkdownItOptions } from 'markdown-it'
import type { MarkdownIt } from 'markdown-it'
import type { Token } from 'markdown-it'
import type { MermaidPluginOptions } from './types'

const DEFAULT_MERMAID_PLUGIN_OPTIONS: Required<MermaidPluginOptions> = {
  languages: ['mermaid', 'mmd'],
  renderMode: 'component',
  componentName: 'MarkdownMermaid',
  codeProp: 'code',
  preClass: 'mermaid',
  pageScripts: ["import MarkdownMermaid from '@/.q-press/components/MarkdownMermaid.vue'"],
}

/**
 * Reads the language identifier from a fenced code token.
 */
function getFenceLang(token: Token): string {
  return token.info.trim().split(/\s+/, 1)[0] ?? ''
}

/**
 * Extracts dot-prefixed classes from a fenced code block info string.
 */
function getFenceClass(token: Token): string {
  const info = token.info.trim()
  // Scan once to avoid quadratic regex retries on unmatched opening braces.
  const attrsStart = info.indexOf('{')
  const attrsEnd = info.indexOf('}', attrsStart + 1)

  if (attrsStart === -1 || attrsEnd === -1) {
    return ''
  }

  const attrs = info.slice(attrsStart + 1, attrsEnd)
  const classNames = Array.from(attrs.matchAll(/(?:^|\s)\.([A-Za-z0-9_-]+)/g), (match) => match[1])

  return classNames.join(' ')
}

/**
 * Escapes a string as a Vue prop binding expression.
 */
function getVueBinding(md: MarkdownIt, value: string): string {
  return md.utils.escapeHtml(JSON.stringify(value))
}

/**
 * Renders Mermaid fenced code blocks as either a Vue component or a plain pre block.
 */
export const mermaidPlugin: MarkdownItPluginWithOptions<MermaidPluginOptions> = (
  md: MarkdownIt,
  options?: MermaidPluginOptions | { mermaidPlugin?: MermaidPluginOptions },
): void => {
  const resolvedOptions = resolvePluginOptions<MermaidPluginOptions, 'mermaidPlugin'>(
    options,
    'mermaidPlugin',
    DEFAULT_MERMAID_PLUGIN_OPTIONS,
  )

  const {
    languages = DEFAULT_MERMAID_PLUGIN_OPTIONS.languages,
    renderMode = DEFAULT_MERMAID_PLUGIN_OPTIONS.renderMode,
    componentName = DEFAULT_MERMAID_PLUGIN_OPTIONS.componentName,
    codeProp = DEFAULT_MERMAID_PLUGIN_OPTIONS.codeProp,
    preClass = DEFAULT_MERMAID_PLUGIN_OPTIONS.preClass,
    pageScripts = DEFAULT_MERMAID_PLUGIN_OPTIONS.pageScripts,
  } = resolvedOptions

  const mermaidLanguages = new Set(languages)
  const originalFenceRender = md.renderer.rules.fence

  md.renderer.rules.fence = (
    tokens: Token[],
    idx: number,
    options: Required<MarkdownItOptions>,
    env: MarkdownItEnv | undefined,
    self,
  ): string => {
    env ??= {}
    const token = tokens[idx]
    if (!token) {
      return ''
    }

    if (mermaidLanguages.has(getFenceLang(token)) === false) {
      return originalFenceRender
        ? originalFenceRender(tokens, idx, options, env, self)
        : self.renderToken(tokens, idx, options)
    }

    const className = getFenceClass(token)
    const classAttr = className ? ` class="${md.utils.escapeHtml(className)}"` : ''

    if (renderMode === 'pre') {
      return `<pre class="${md.utils.escapeHtml(
        [preClass, className].filter(Boolean).join(' '),
      )}"><code>${md.utils.escapeHtml(token.content)}</code></pre>`
    }

    if (pageScripts.length > 0) {
      env.pageScripts = env.pageScripts || new Set<string>()
      for (const script of pageScripts) {
        env.pageScripts.add(script)
      }
    }

    return `<${componentName}${classAttr} :${codeProp}="${getVueBinding(md, token.content)}"></${componentName}>`
  }
}
