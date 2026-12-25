import type { Challenge } from '../challenge.ts';
import { SAVOIRS } from './savoirs.ts';
import { SAVOIRS_2 } from './savoirs2.ts';
import { JEUX } from './jeux.ts';
import { SCENE } from './scene.ts';

/** Tous les défis du jeu. Pour en ajouter : une ligne `defi(...)` dans l'un des fichiers ci-dessus, avec un identifiant neuf. */
export const CHALLENGES: Challenge[] = [...SAVOIRS, ...SAVOIRS_2, ...JEUX, ...SCENE];
