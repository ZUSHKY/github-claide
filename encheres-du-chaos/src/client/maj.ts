/**
 * Mise à jour automatique. Une page peut rester ouverte des heures : sans cela, deux amis joueraient avec deux versions.
 *  - au calme (accueil, entrée, salon), elle se recharge dès qu'une nouvelle version est en ligne ;
 *  - en pleine partie, seulement si le serveur ne parle plus la même langue (voir PROTOCOLE).
 * La place, le score et les cartes sont conservés : ils vivent sur le serveur.
 */
declare const __VERSION__: string;
const CLE = 'edc:maj';

function recharger(vers: string): void {
  // Garde-fou : jamais plus de trois rechargements pour une même version.
  try {
    const [v, n] = (sessionStorage.getItem(CLE) ?? '|0').split('|') as [string, string];
    const fois = v === vers ? Number(n) : 0;
    if (fois >= 3) return;
    sessionStorage.setItem(CLE, `${vers}|${fois + 1}`);
  } catch { return; }
  location.reload();
}

export const majForcee = (protocole: number): void => recharger(`p${protocole}`);

const occupe = () => document.querySelector('dialog[open]') !== null || /INPUT|TEXTAREA/.test(document.activeElement?.tagName ?? '');
export async function verifierVersion(): Promise<void> {
  if (document.hidden) return;
  try {
    const r = await fetch('/version.json', { cache: 'no-store' });
    if (!r.ok) return;
    const { version } = (await r.json()) as { version?: string };
    if (version && version !== __VERSION__ && !occupe()) recharger(version);
  } catch { /* hors ligne, ou développement : on verra plus tard */ }
}
