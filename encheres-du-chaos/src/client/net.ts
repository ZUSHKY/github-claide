/** Lien avec le serveur : une seule connexion, reprise automatique, horloge calée sur celle du serveur. */
import { useSyncExternalStore } from 'react';
import type { AvatarId } from '../shared/config.ts';
import type { C2S, Fx, Role, RoomView, S2C, SessionView, StrokeMsg } from '../shared/protocol.ts';
import { PROTOCOLE } from '../shared/protocol.ts';
import { majForcee } from './maj.ts';
import { place } from './store.ts';

type Status = 'idle' | 'connecting' | 'online' | 'lost';
type Bye = Extract<S2C, { t: 'bye' }>['reason'];
export interface Snapshot { status: Status; room: RoomView | null; session: SessionView | null; bye: Bye | null; /** Change à chaque reconnexion. */ epoch: number }

class Net {
  private ws: WebSocket | null = null;
  private listeners = new Set<() => void>();
  private snap: Snapshot = { status: 'idle', room: null, session: null, bye: null, epoch: 0 };
  private hello: Extract<C2S, { t: 'hello' }> | null = null;
  private code = '';
  private tries = 0;
  private retry: number | undefined;
  private beat: number | undefined;
  private lastHeard = 0;
  private offset = 0;
  private bestRtt = Infinity;
  strokes: StrokeMsg[] = [];
  private photos = new Map<string, string>();
  private selfie: string | null = null;
  photoDe = (a: AvatarId): string | null => { const p = this.snap.room?.players.find((x) => x.avatar === a); return p?.photo ? this.photos.get(p.id) ?? null : null; };
  onFx = new Set<(fx: Fx) => void>();
  onError = new Set<(msg: string) => void>();
  onStroke = new Set<(s: StrokeMsg | null) => void>();

  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  get = () => this.snap;
  private set(p: Partial<Snapshot>) { this.snap = { ...this.snap, ...p }; this.listeners.forEach((f) => f()); }

  /** L'heure du serveur, à quelques millisecondes près. */
  now = () => Date.now() + this.offset;

  open(code: string, role: Role, token: string, name?: string, avatar?: AvatarId, selfie: string | null = null) {
    this.close();
    this.selfie = selfie; this.photos.clear();
    this.code = code;
    this.hello = { t: 'hello', role, token, ...(name ? { name } : {}), ...(avatar ? { avatar } : {}) };
    this.strokes = [];
    this.set({ status: 'connecting', room: null, session: null, bye: null });
    this.dial();
  }
  close() {
    clearTimeout(this.retry); clearInterval(this.beat);
    const ws = this.ws; this.ws = null; this.hello = null;
    ws?.close();
    this.set({ status: 'idle', room: null, session: null });
  }

  private dial() {
    clearTimeout(this.retry); clearInterval(this.beat);
    this.ws?.close();
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${this.code}`);
    this.ws = ws;
    this.lastHeard = Date.now();
    // Une tentative qui traîne (réseau mobile qui bascule) est abandonnée au profit d'une neuve.
    const slow = window.setTimeout(() => { if (ws === this.ws && ws.readyState === WebSocket.CONNECTING) ws.close(); }, 7000);
    ws.onopen = () => {
      clearTimeout(slow);
      if (ws !== this.ws || !this.hello) return;
      ws.send(JSON.stringify(this.hello));
      this.bestRtt = Infinity;
      for (const d of [0, 250, 700, 1500, 4000]) setTimeout(() => { if (ws === this.ws) this.send({ t: 'sync', c: Date.now() }); }, d);
      this.beat = window.setInterval(() => {
        if (Date.now() - this.lastHeard > 14_000) { this.lost(ws); return; }
        if (ws.readyState === WebSocket.OPEN) ws.send('ping');
      }, 5000);
    };
    ws.onmessage = (e) => {
      if (ws !== this.ws) return;
      this.lastHeard = Date.now();
      if (e.data === 'pong') return;
      this.receive(JSON.parse(e.data as string) as S2C);
    };
    ws.onclose = () => { clearTimeout(slow); this.lost(ws); };
  }
  private lost(ws: WebSocket) {
    if (ws !== this.ws) return;
    this.ws = null; clearInterval(this.beat);
    try { ws.close(); } catch { /* déjà fermée */ }
    if (!this.hello || this.snap.bye) return;
    this.set({ status: 'lost' });
    this.tries++;
    this.retry = window.setTimeout(() => this.dial(), Math.min(5000, 300 * 1.7 ** Math.min(this.tries, 7)));
  }
  /** Retour au premier plan : iOS coupe les connexions en arrière-plan sans toujours prévenir. */
  wake = () => {
    if (!this.hello || this.snap.bye) return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) { this.tries = 0; this.dial(); return; }
    const ws = this.ws, at = Date.now();
    ws.send('ping');
    setTimeout(() => { if (ws === this.ws && this.lastHeard < at) this.lost(ws); }, 1800);
    this.send({ t: 'sync', c: Date.now() });
  };

  private receive(m: S2C) {
    switch (m.t) {
      case 'welcome': this.tries = 0; this.set({ epoch: this.snap.epoch + 1 }); if (this.hello) place.set(this.code, { token: this.hello.token, role: m.role, at: Date.now() });
        // Après l'enregistrement de la place : on la retrouve en revenant.
        if (m.protocole !== PROTOCOLE) { majForcee(m.protocole); break; }
        if (this.selfie) { this.send({ t: 'photo', d: this.selfie }); this.selfie = null; }
        break;
      case 'photo': if (m.d) this.photos.set(m.id, m.d); else this.photos.delete(m.id); this.set({}); break;
      case 'state': {
        const before = this.snap.room;
        if (m.s.game?.round !== before?.game?.round) { this.strokes = []; }
        if (this.bestRtt === Infinity) this.offset = m.s.now - Date.now();
        this.set({ status: 'online', room: m.s, session: m.s.game?.session ?? null });
        break;
      }
      case 'session': this.set({ session: m.s }); break;
      case 'sync': {
        const rtt = Date.now() - m.c;
        if (rtt >= 0 && rtt <= this.bestRtt * 1.1) { this.bestRtt = Math.min(rtt, this.bestRtt); this.offset = m.now + rtt / 2 - Date.now(); }
        break;
      }
      case 'fx': this.onFx.forEach((f) => f(m.fx)); break;
      case 'stroke': this.strokes.push(m.s); this.onStroke.forEach((f) => f(m.s)); break;
      case 'strokes': this.strokes = m.all; this.onStroke.forEach((f) => { f(null); m.all.forEach(f); }); break;
      case 'clear': this.strokes = []; this.onStroke.forEach((f) => f(null)); break;
      case 'error': this.onError.forEach((f) => f(m.msg)); break;
      case 'bye':
        if (m.reason === 'kicked' || m.reason === 'gone' || m.reason === 'left') place.drop(this.code);
        this.set({ bye: m.reason, status: 'idle' });
        this.ws?.close(); this.ws = null; clearInterval(this.beat);
        break;
    }
  }
  send = (m: C2S) => {
    if (this.ws?.readyState === WebSocket.OPEN) { this.ws.send(JSON.stringify(m)); return true; }
    if (!['sync', 'stroke', 'reading'].includes(m.t)) this.onError.forEach((f) => f('Connexion perdue, on te reconnecte…'));
    return false;
  };
}
export const net = new Net();
export const useNet = () => useSyncExternalStore(net.subscribe, net.get);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') net.wake(); });
window.addEventListener('online', net.wake);
window.addEventListener('pageshow', (e) => { if (e.persisted) net.wake(); });
