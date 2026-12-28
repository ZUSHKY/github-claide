type Enfant = Node | string | number | null | undefined | false;
type Props = Record<string, unknown>;
/** h('button.gros#ok', { onclick }, 'Texte') : le texte passe toujours par des nœuds, jamais par du HTML. */
export function h<K extends keyof HTMLElementTagNameMap = 'div'>(sel: string, props?: Props | Enfant | Enfant[], ...enfants: (Enfant | Enfant[])[]): HTMLElementTagNameMap[K] {
  const [, tag, reste] = sel.match(/^([a-z0-9]*)(.*)$/)!, el = document.createElement(tag || 'div');
  for (const m of reste.matchAll(/([.#])([\w-]+)/g)) if (m[1] === '#') el.id = m[2]; else el.classList.add(m[2]);
  if (props && typeof props === 'object' && !(props instanceof Node) && !Array.isArray(props)) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on') || k === 'value' || k === 'disabled') (el as unknown as Props)[k] = v;
      else if (k === 'style') el.style.cssText = String(v);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  } else enfants.unshift(props as Enfant | Enfant[]);
  el.append(...enfants.flat().filter((e): e is Node | string | number => e !== null && e !== undefined && e !== false).map((e) => (typeof e === 'number' ? String(e) : e)));
  return el as HTMLElementTagNameMap[K];
}
/** Uniquement pour les dessins écrits dans le code. */
export function svg(contenu: string, vue = '0 0 24 24', classe = 'ic'): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', vue); s.setAttribute('class', classe); s.setAttribute('aria-hidden', 'true'); s.innerHTML = contenu;
  return s;
}
/** Garde les nœuds, retire les morceaux absents d'un affichage conditionnel. */
export const garder = (...l: (Node | string | null | undefined | false)[]): Node[] => l.filter((x) => !!x).map((x) => (typeof x === 'string' ? document.createTextNode(x) : x as Node));
