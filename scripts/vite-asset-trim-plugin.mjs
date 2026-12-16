import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import katex from 'katex';
import ts from 'typescript';

const VIRTUAL_TARGETS = {
  'virtual:beam-fusion-katex': {
    resolvedId: '\0virtual:beam-fusion-katex',
    sourceFile: 'src/studies/beam-fusion/chapters.ts',
    propertyName: 'equationLatex',
    katexOptions: {displayMode: true, throwOnError: false},
  },
  'virtual:xlight-katex': {
    resolvedId: '\0virtual:xlight-katex',
    sourceFile: 'src/studies/xlight/xlight-app.ts',
    propertyName: 'tex',
    katexOptions: {displayMode: true, throwOnError: true, trust: false},
  },
};

const RESOLVED_TO_SPECIFIER = new Map(
  Object.entries(VIRTUAL_TARGETS).map(([specifier, cfg]) => [cfg.resolvedId, specifier]),
);

const LEGACY_KATEX_FONT_SRC_RE =
  /,\s*url\([^)]+\.(?:woff|ttf)\)\s*format\(["'](?:woff|truetype)["']\)/g;
const LEGACY_KATEX_FONT_ASSET_RE = /(?:^|\/)KaTeX_[^/]+\.(?:woff|ttf)$/;
const KATEX_CSS_RE = /(?:^|[\\/])katex(?:\.min)?\.css$/;

/**
 * Extract static LaTeX string values assigned to a named property in a TS source file.
 * Supports plain string literals, no-substitution templates, and `String.raw` templates.
 * @param {string} filePath
 * @param {string} propertyName
 * @returns {string[]}
 */
function extractLatexPropertyValues(filePath, propertyName) {
  const sourceText = readFileSync(filePath, 'utf8');
  const sourceFile = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.ES2022, true);
  /** @type {string[]} */
  const values = [];

  /** @param {ts.Node} node */
  const visit = (node) => {
    if (ts.isPropertyAssignment(node)) {
      const name =
        ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : null;
      if (name === propertyName) {
        const init = node.initializer;
        if (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) {
          values.push(init.text);
        } else if (
          ts.isTaggedTemplateExpression(init) &&
          init.tag.getText(sourceFile) === 'String.raw' &&
          ts.isNoSubstitutionTemplateLiteral(init.template)
        ) {
          values.push(init.template.rawText ?? init.template.text);
        }
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  if (values.length === 0) {
    throw new Error(`No static "${propertyName}" LaTeX entries found in ${filePath}`);
  }
  return values;
}

/**
 * Strip legacy `.woff` and `.ttf` KaTeX `@font-face` fallbacks, keeping `.woff2` only.
 * @param {string} css
 * @returns {string}
 */
export function stripLegacyKatexFontSources(css) {
  return css.replace(LEGACY_KATEX_FONT_SRC_RE, '');
}

/**
 * Vite plugin that:
 *  1. Pre-renders static KaTeX equations at build/serve time for virtual modules
 *     (`virtual:beam-fusion-katex`, `virtual:xlight-katex`), removing the 259 KB
 *     runtime KaTeX bundle from `/beam-fusion` and `/xlight`.
 *  2. Strips legacy `.woff` and `.ttf` KaTeX font fallbacks from `katex(.min).css`
 *     and prunes legacy `KaTeX_*.{woff,ttf}` assets while keeping `.woff2`.
 *
 * @param {string} root
 * @returns {import('vite').Plugin[]}
 */
export function assetTrimPlugin(root) {
  /** @type {import('vite').Plugin} */
  const prePlugin = {
    name: 'atom-asset-trim-pre',
    enforce: 'pre',
    resolveId(id) {
      if (id in VIRTUAL_TARGETS) {
        return VIRTUAL_TARGETS[/** @type {keyof typeof VIRTUAL_TARGETS} */ (id)].resolvedId;
      }
      return null;
    },
    load(id) {
      const specifier = RESOLVED_TO_SPECIFIER.get(id);
      if (!specifier) return null;
      const cfg = VIRTUAL_TARGETS[/** @type {keyof typeof VIRTUAL_TARGETS} */ (specifier)];
      const absSource = resolve(root, cfg.sourceFile);
      this.addWatchFile(absSource);
      const expressions = extractLatexPropertyValues(absSource, cfg.propertyName);
      /** @type {Record<string, string>} */
      const rendered = {};
      for (const tex of expressions) {
        rendered[tex] = katex.renderToString(tex, cfg.katexOptions);
      }
      return `export const STATIC_KATEX = ${JSON.stringify(rendered)};\n`;
    },
    transform(code, id) {
      const cleanId = id.split('?')[0] ?? id;
      if (!KATEX_CSS_RE.test(cleanId)) return null;
      const trimmed = stripLegacyKatexFontSources(code);
      if (trimmed === code) return null;
      return {code: trimmed, map: null};
    },
  };

  /** @type {import('vite').Plugin} */
  const postPlugin = {
    name: 'atom-asset-trim-post',
    generateBundle(_options, bundle) {
      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type !== 'asset') continue;
        if (LEGACY_KATEX_FONT_ASSET_RE.test(fileName)) {
          delete bundle[fileName];
          continue;
        }
        if (fileName.endsWith('.css')) {
          const css =
            typeof item.source === 'string'
              ? item.source
              : Buffer.from(item.source).toString('utf8');
          if (css.includes('KaTeX_')) {
            const trimmed = stripLegacyKatexFontSources(css);
            if (trimmed !== css) {
              item.source = trimmed;
            }
          }
        }
      }
    },
  };

  return [prePlugin, postPlugin];
}
