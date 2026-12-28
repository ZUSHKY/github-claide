import type { ResumeSalon } from '../shared/protocol.ts';
type Rep<T> = { ok: true; d: T } | { ok: false; statut: number; erreur: string };
async function appel<T>(url: string, init?: RequestInit): Promise<Rep<T>> {
  try {
    const r = await fetch(url, { ...init, cache: 'no-store' }), d = await r.json() as T & { erreur?: string };
    return r.ok ? { ok: true, d } : { ok: false, statut: r.status, erreur: d.erreur ?? 'Le serveur a un petit coup de mou.' };
  } catch { return { ok: false, statut: 0, erreur: 'Pas de réseau. Vérifie ta connexion et réessaie.' }; }
}
export const api = {
  resume: (code: string) => appel<ResumeSalon>(`/api/salons/${code}`),
  creer: (jeton: string, format: number) => appel<{ code: string }>(`/api/salons?format=${format}`, { method: 'POST', headers: { 'x-jeton': jeton } }),
};
