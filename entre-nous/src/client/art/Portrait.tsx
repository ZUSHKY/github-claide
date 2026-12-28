/** Les seize suspects, en 3D. L'ordre fait foi : le numéro du portrait est enregistré par le serveur. */
import parrain from '../images/parrain.webp';
import diva from '../images/diva.webp';
import bucheron from '../images/bucheron.webp';
import intello from '../images/intello.webp';
import disco from '../images/disco.webp';
import colonel from '../images/colonel.webp';
import rouquine from '../images/rouquine.webp';
import punk from '../images/punk.webp';
import mamie from '../images/mamie.webp';
import dandy from '../images/dandy.webp';
import voyante from '../images/voyante.webp';
import surfeur from '../images/surfeur.webp';
import pirate from '../images/pirate.webp';
import hacker from '../images/hacker.webp';
import chipie from '../images/chipie.webp';
import fetard from '../images/fetard.webp';

const SUSPECTS: [nom: string, image: string][] = [
  ['Le Parrain', parrain], ['La Diva', diva], ['Le Bûcheron', bucheron], ['L’Intello', intello], ['La Disco', disco], ['Le Colonel', colonel], ['La Rouquine', rouquine], ['Le Punk', punk],
  ['La Mamie', mamie], ['Le Dandy', dandy], ['La Voyante', voyante], ['Le Surfeur', surfeur], ['La Pirate', pirate], ['Le Hacker', hacker], ['La Chipie', chipie], ['Le Fêtard', fetard],
];
export const NOMS_SUSPECTS = SUSPECTS.map(([nom]) => nom);
export const imagePortrait = (n: number) => (SUSPECTS[n] ?? SUSPECTS[0]!)[1];
export const Portrait = ({ n, titre }: { n: number; titre?: string }) => <img className="portrait" src={imagePortrait(n)} width={400} height={400} alt={titre ?? ''} draggable={false} />;
