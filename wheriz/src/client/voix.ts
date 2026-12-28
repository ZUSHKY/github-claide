import { memoire } from './memoire.ts';
let muet = memoire.muet();
let voix: SpeechSynthesisVoice | null = null;
const synth = window.speechSynthesis as SpeechSynthesis | undefined;
const choisir = () => { const l = synth?.getVoices() ?? []; voix = l.find((v) => v.lang === 'fr-FR' && v.localService) ?? l.find((v) => v.lang.startsWith('fr')) ?? null; };
choisir(); synth?.addEventListener?.('voiceschanged', choisir);
export function dire(t: string) {
  if (muet || !synth) return;
  // Une nouvelle consigne remplace l'ancienne : en conduite, seule la dernière compte.
  synth.cancel();
  const u = new SpeechSynthesisUtterance(t.replace(/\b([ADEN]) (\d)/g, '$1$2').replace(/(\d)\.(\d)/g, '$1,$2')); u.lang = 'fr-FR'; u.voice = voix; u.rate = 1.05;
  synth.speak(u);
}
export const estMuet = () => muet;
export function basculer(): boolean { muet = !muet; memoire.garderMuet(muet); if (muet) synth?.cancel(); return muet; }
export const taire = () => synth?.cancel();
let verrou: WakeLockSentinel | null = null, voulu = false;
/** Garde l'écran allumé pendant le guidage ; iOS relâche le verrou à chaque passage en arrière-plan. */
export async function eveiller(oui: boolean) {
  voulu = oui;
  if (!oui) { await verrou?.release().catch(() => undefined); verrou = null; return; }
  try { verrou = await navigator.wakeLock?.request('screen') ?? null; } catch { verrou = null; }
}
document.addEventListener('visibilitychange', () => { if (voulu && document.visibilityState === 'visible') void eveiller(true); });
