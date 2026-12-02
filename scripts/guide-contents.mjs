/** @param {readonly (readonly [string,string])[]} chapters @param {string} [label] @param {ReadonlySet<string>} [deepDives] */
export function guideContents(chapters, label = 'Contents', deepDives) {
  /** @param {string} value */
  const escape = (value) =>
    value
      .replaceAll('&', '&amp;')
      .replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
  const deepCount = deepDives ? chapters.filter(([id]) => deepDives.has(id)).length : 0;
  const filterBar = deepCount
    ? `<div class="guide-tier-bar"><p class="guide-tier-note">Core sections cover the interactive simulator; <strong>Deep dive</strong> items (${deepCount}) are optional graduate verification studies.</p><button type="button" class="guide-tier-toggle" data-deep-dive-toggle aria-pressed="false">Core tutorial only</button></div>`
    : '';
  return `<nav class="guide-contents" aria-label="${escape(label)}"><p class="guide-contents-title" aria-hidden="true">${escape(label)}</p>${filterBar}<ol>${chapters
    .map(([id, itemLabel], index) => {
      const isDeep = Boolean(deepDives?.has(id));
      return `<li${isDeep ? ' class="toc-deep-dive" data-deep-dive-toc' : ''}><a href="#${escape(id)}"><span aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>${escape(itemLabel)}</a>${isDeep ? '<span class="toc-badge" aria-hidden="true">Deep dive</span>' : ''}</li>`;
    })
    .join('')}</ol></nav>`;
}
