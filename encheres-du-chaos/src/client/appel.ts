/** Requête vers le serveur qui ne reste jamais bloquée : 7 secondes au plus par essai, trois essais. */
export async function appel(url: string, init: RequestInit = {}): Promise<Response> {
  for (let i = 0; ; i++) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
    try {
      const r = await fetch(url, { ...init, signal: c.signal });
      if (r.status < 500 || i >= 2) return r;
    } catch (e) { if (i >= 2) throw e; } finally { clearTimeout(t); }
    await new Promise((r) => setTimeout(r, 500 * (i + 1)));
  }
}
