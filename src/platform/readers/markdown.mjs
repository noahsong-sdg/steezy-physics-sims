import {Renderer} from 'marked';
/** HTML attribute/text escaping shared by the documentation readers. @param {string} value */
export const escape=value=>value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const baseRenderer=new Renderer();
/** @this {import('marked').Renderer} @param {import('marked').Tokens.Table} token */
export function readerTable(token){
 return baseRenderer.table.call(this,token).replace('<table>','<table tabindex="0" aria-label="Comparison table. If necessary, scroll horizontally.">');
}
