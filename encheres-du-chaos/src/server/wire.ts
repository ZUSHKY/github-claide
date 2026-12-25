/** Lecture prudente de ce qui arrive du réseau, commune aux deux hébergements. */
import { MAX_MESSAGE_BYTES, MAX_PHOTO_MESSAGE, type C2S } from '../shared/protocol.ts';

export function decode(raw: unknown): C2S | null {
  if (typeof raw !== 'string' || raw.length > MAX_PHOTO_MESSAGE) return null;
  if (raw.length > MAX_MESSAGE_BYTES && !raw.startsWith('{"t":"photo"')) return null;
  try {
    const m = JSON.parse(raw) as C2S;
    return m && typeof m === 'object' && typeof m.t === 'string' ? m : null;
  } catch { return null; }
}

/** Seau à jetons : 40 messages par seconde en régime, 80 en pointe. */
export class Throttle {
  private tokens = 80; private last = 0;
  ok(now: number): boolean {
    this.tokens = Math.min(80, this.tokens + ((now - (this.last || now)) / 1000) * 40);
    this.last = now;
    if (this.tokens < 1) return false;
    this.tokens--;
    return true;
  }
}
export const PING = 'ping', PONG = 'pong';
