/** The label that opens a model's ranked list of limits. */
export function caveatsLabel(doc: Document = document) {
  const label = doc.createElement('p');
  label.className = 'caveats-label';
  label.textContent = 'Caveats:';
  return label;
}
