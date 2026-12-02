import scope from '../web-assets/marathon-reference/model-scope.json' with { type: 'json' };

/** Explain calculation types without promoting offline scientific results. */
export function setupModelScope(host: HTMLElement) {
  const doc = host.ownerDocument;
  const make = (tag: string, text: string) => {
    const node = doc.createElement(tag);
    node.textContent = text;
    return node;
  };
  const panel = doc.createElement('details');
  panel.id = 'model-scope';
  panel.className = 'fusion-model-notes';
  panel.append(make('summary', 'What these models can establish'), make('p', scope.purpose));
  const types = doc.createElement('dl');
  for (const display of scope.displays)
    types.append(make('dt', display.name), make('dd', display.meaning));
  panel.append(types);
  for (const objective of scope.objectives) {
    const section = doc.createElement('section');
    section.append(
      make('h3', objective.question),
      make('p', objective.available),
      make('p', `Still needed: ${objective.missing}`),
    );
    panel.append(section);
  }
  panel.append(
    make('p', scope.scope),
    make(
      'p',
      `Scope reviewed ${scope.reviewedOn}. This record does not certify experimental accuracy.`,
    ),
  );
  host.append(panel);
  return panel;
}
