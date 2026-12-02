/**
 * Show a styled list in place of the operating-system menu.
 * The original select keeps the value, the options, and the change events.
 */
const mounted = new WeakSet<HTMLSelectElement>();
let count = 0;
export function mountSelectMenu(select: HTMLSelectElement) {
  if (mounted.has(select) || select.multiple) return;
  mounted.add(select);
  const doc = select.ownerDocument,
    view = doc.defaultView!,
    id = `select-menu-${++count}`;
  const label = select.labels?.[0]?.cloneNode(true) as HTMLElement | undefined;
  label?.querySelectorAll('select').forEach((node) => node.remove());
  const name = select.getAttribute('aria-label') ?? label?.textContent?.trim() ?? '';
  const menu = doc.createElement('span'),
    button = doc.createElement('button'),
    value = doc.createElement('span'),
    list = doc.createElement('span');
  menu.className = 'select-menu';
  value.className = 'select-menu-value';
  list.className = 'select-menu-list';
  button.type = 'button';
  button.className = 'select-menu-button';
  button.append(value);
  button.setAttribute('role', 'combobox');
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', id);
  button.setAttribute('aria-label', name);
  const description = select.getAttribute('aria-describedby');
  if (description) button.setAttribute('aria-describedby', description);
  list.id = id;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', name);
  list.hidden = true;
  select.before(menu);
  menu.append(select, button, list);
  select.classList.add('select-menu-native');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');
  let active = -1,
    typed = '',
    typedAt = 0;
  const available = (option: HTMLOptionElement) => !option.disabled && !option.hidden;
  const items = () => [...list.children] as HTMLElement[];
  function show() {
    const index = select.selectedIndex,
      text = select.options[index]?.text ?? '';
    if (value.textContent !== text) value.textContent = text;
    button.disabled = select.disabled;
    if (select.disabled) close();
    items().forEach((item, i) => item.setAttribute('aria-selected', String(i === index)));
  }
  function build() {
    list.replaceChildren(
      ...[...select.options].map((option, i) => {
        const item = doc.createElement('span');
        item.id = `${id}-${i}`;
        item.setAttribute('role', 'option');
        item.textContent = option.text;
        item.hidden = option.hidden;
        if (option.disabled) item.setAttribute('aria-disabled', 'true');
        item.addEventListener('click', (event) => {
          event.preventDefault();
          choose(i);
        });
        return item;
      }),
    );
    show();
  }
  function activate(index: number) {
    active = index;
    items().forEach((item, i) => item.classList.toggle('is-active', i === index));
    const item = items()[index];
    if (!item) {
      button.removeAttribute('aria-activedescendant');
      return;
    }
    button.setAttribute('aria-activedescendant', item.id);
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }
  function step(from: number, direction: 1 | -1) {
    for (let i = from + direction; i >= 0 && i < select.options.length; i += direction)
      if (available(select.options[i])) return i;
    return from;
  }
  function open() {
    if (select.disabled || !list.hidden) return;
    list.hidden = false;
    list.style.maxHeight = '';
    const box = button.getBoundingClientRect(),
      below = view.innerHeight - box.bottom - 12,
      above = box.top - 12;
    const upward = list.offsetHeight > below && above > below;
    menu.classList.toggle('is-upward', upward);
    list.style.maxHeight = `${Math.max(120, Math.min(400, upward ? above : below))}px`;
    button.setAttribute('aria-expanded', 'true');
    activate(select.selectedIndex);
  }
  function close() {
    if (list.hidden) return;
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    activate(-1);
  }
  function choose(index: number) {
    const option = select.options[index];
    if (!option || !available(option)) return;
    const changed = index !== select.selectedIndex;
    close();
    if (!changed) return;
    select.selectedIndex = index;
    select.dispatchEvent(new view.Event('input', { bubbles: true }));
    select.dispatchEvent(new view.Event('change', { bubbles: true }));
  }
  // Assignments in application code do not cause events. Show them directly.
  for (const key of ['value', 'selectedIndex'] as const) {
    const native = Object.getOwnPropertyDescriptor(view.HTMLSelectElement.prototype, key)!;
    Object.defineProperty(select, key, {
      configurable: true,
      get() {
        return native.get!.call(select) as unknown;
      },
      set(next: unknown) {
        native.set!.call(select, next);
        show();
      },
    });
  }
  select.addEventListener('change', show);
  select.addEventListener('focus', () => button.focus());
  const changes = new view.MutationObserver(build);
  changes.observe(select, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['disabled', 'hidden'],
  });
  // Keep focus on the button while the pointer uses the list.
  list.addEventListener('mousedown', (event) => event.preventDefault());
  button.addEventListener('click', () => {
    if (list.hidden) open();
    else close();
  });
  button.addEventListener('blur', close);
  button.addEventListener('keydown', (event) => {
    const { key } = event;
    if (event.ctrlKey || event.metaKey) return;
    if (key === 'Tab') {
      if (!list.hidden) choose(active);
      return;
    }
    if (key === 'Escape') {
      if (!list.hidden) {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
      return;
    }
    if (key.length === 1 && key !== ' ') {
      event.preventDefault();
      open();
      const now = event.timeStamp;
      typed = now - typedAt > 700 ? key.toLowerCase() : typed + key.toLowerCase();
      typedAt = now;
      // One repeated letter moves through the options that start with that letter.
      const repeated = [...typed].every((letter) => letter === typed[0]),
        query = repeated ? typed[0] : typed,
        length = select.options.length;
      for (let i = 0; i < length; i++) {
        const index = (Math.max(active, 0) + i + (repeated ? 1 : 0)) % length,
          option = select.options[index];
        if (available(option) && option.text.toLowerCase().startsWith(query)) {
          activate(index);
          break;
        }
      }
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(key)) return;
    event.preventDefault();
    if (list.hidden) open();
    else if (key === 'Enter' || key === ' ' || (event.altKey && key === 'ArrowUp')) {
      choose(active);
      return;
    } else if (key === 'ArrowDown' || key === 'ArrowUp')
      activate(step(active, key === 'ArrowDown' ? 1 : -1));
    if (key === 'Home') activate(step(-1, 1));
    if (key === 'End') activate(step(select.options.length, -1));
  });
  build();
}
/** Include menus that a lesson adds after the page starts. */
export function mountSelectMenus(doc: Document) {
  const scan = (root: ParentNode) => root.querySelectorAll('select').forEach(mountSelectMenu);
  scan(doc);
  new doc.defaultView!.MutationObserver((records) => {
    for (const record of records)
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1 || !node.isConnected) continue;
        if ((node as Element).matches('select')) mountSelectMenu(node as HTMLSelectElement);
        else scan(node as Element);
      }
  }).observe(doc.body, { childList: true, subtree: true });
}
