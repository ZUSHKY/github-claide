/** Messages échangés entre les téléphones d'un convoi. */
export interface Endroit { nom: string; lat: number; lon: number }
export interface Pos { lat: number; lon: number; cap: number | null; vitesse: number | null; reste: number | null; arrivee: number | null }
export const PHRASES = { pause: 'On fait une pause ?', essence: 'Je dois faire le plein', attends: 'Je vous attends', perdu: 'Je suis perdu, aidez-moi', ok: 'Ça marche !', arrive: 'Je suis arrivé' } as const;
export type Phrase = keyof typeof PHRASES;
export const SIGNAUX = { danger: 'Danger', bouchon: 'Bouchon', travaux: 'Travaux', accident: 'Accident', vehicule: 'Véhicule arrêté', meteo: 'Mauvaise visibilité' } as const;
export type TypeSignal = keyof typeof SIGNAUX;
export interface Signal { id: number; k: TypeSignal; lat: number; lon: number; de: string; t: number }
export interface Membre { id: string; nom: string; couleur: number; enLigne: boolean; vu: number; pos: Pos | null }
// ─────────── Pause votée ───────────
export const SERVICES = { toilettes: 'Toilettes', manger: 'Restauration', enfants: 'Espace bébé', boutique: 'Boutique', recharge: 'Recharge' } as const;
export type Service = keyof typeof SERVICES;
export const ATOUTS = { rapide: 'Le moins de détour', complete: 'La plus complète', prix: 'Le carburant le moins cher', autre: 'Autre choix' } as const;
export type Atout = keyof typeof ATOUTS;
export interface OptionPause { nom: string; lat: number; lon: number; atout: Atout; services: Service[]; /** Détour en secondes pour la voiture qui propose. */ detour: number; prix: number | null; carburant: string }
/** `voix` : membre → numéro du choix, ou -1 pour « Je passe ». `resultat` : null tant que le vote est ouvert, -1 si personne n'a choisi. */
export interface Vote { id: number; de: string; options: OptionPause[]; voix: Record<string, number>; fin: number; resultat: number | null }
export const VOTE_MS = 120_000;
export interface Vue { vote: Vote | null; moi: string; maintenant: number; membres: Membre[]; destination: Endroit | null; arret: (Endroit & { de: string }) | null; signaux: Signal[] }
/** `mode` : créer un convoi, y entrer par le lien, entrer avec un code tapé à la main (il doit exister), ou revenir après une coupure. */
export type C2S =
  | { t: 'salut'; jeton: string; nom: string; couleur: number; mode: 'cree' | 'lien' | 'code' | 'retour'; destination: Endroit | null }
  | { t: 'pos'; pos: Pos | null } | { t: 'phrase'; k: Phrase } | { t: 'signal'; k: TypeSignal; lat: number; lon: number }
  | { t: 'destination'; e: Endroit } | { t: 'arret'; e: Endroit | null } | { t: 'quitte' }
  | { t: 'vote-ouvrir'; options: OptionPause[] } | { t: 'vote'; i: number } | { t: 'vote-fermer' };
export type Fin = 'introuvable' | 'complet' | 'ailleurs';
export type S2C = { t: 'vue'; v: Vue } | { t: 'phrase'; de: string; k: Phrase } | { t: 'fin'; raison: Fin };

export const MAX = 12, COULEURS = 8, SIGNAL_MS = 30 * 60_000, OUBLI_MS = 10 * 60_000;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** Huit signes tirés au sort : plus de mille milliards de codes, impossible à deviner. */
export const nouveauCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map((o) => ALPHABET[o % 32]).join('');
export const normaliser = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const estCode = (c: string) => new RegExp(`^[${ALPHABET}]{8}$`).test(c);
export const joli = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;

// ─────────── « Suis-moi » : une personne roule, ses proches regardent ───────────
export interface EtatSuivi { lat: number; lon: number; cap: number | null; ville: string; but: { lat: number; lon: number }; arrivee: number; reste: number; simule: boolean; /** Couleur de la voiture. */ couleur: number; /** Mètres déjà parcourus. */ fait: number }
export interface VueSuivi { nom: string; enLigne: boolean; vu: number; maintenant: number; etat: EtatSuivi | null; fini: 'arrive' | 'arrete' | null; /** Absent si le tracé n'a pas changé. */ trace?: string }
export type SuiviC2S = { t: 'meneur'; jeton: string; nom: string } | { t: 'voir' } | { t: 'etat'; e: EtatSuivi } | { t: 'trace'; trace: string } | { t: 'fini'; arrive: boolean };
export type SuiviS2C = { t: 'suivi'; v: VueSuivi } | { t: 'spectateurs'; n: number } | { t: 'fin' };
export const estCodeSuivi = (c: string) => new RegExp(`^[${ALPHABET}]{12}$`).test(c);
/**
 * Le code du lien est l'empreinte du jeton secret de la personne qui roule. Connaître le lien permet donc de regarder,
 * jamais de se faire passer pour elle, et le serveur n'a rien à retenir pour le vérifier.
 */
export async function codeSuivi(jeton: string): Promise<string> {
  const o = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`wheriz-suivi:${jeton}`)));
  return [...o.slice(0, 12)].map((x) => ALPHABET[x % 32]).join('');
}
