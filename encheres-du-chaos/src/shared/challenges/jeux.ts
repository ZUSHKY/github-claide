import { defi, qcm, quiz } from './build.ts';
import type { Challenge } from '../challenge.ts';

/** Estimation, rapidité, mémoire, logique, duels. */
export const JEUX: Challenge[] = [
  // ─── Estimation (tolérance en %) ───
  defi('estim-01', 'estimation', 1, 'À vue de nez', 'Un nombre à estimer, à 25 % près.', {
    kind: 'estimate', question: 'Combien de marches faut-il monter pour atteindre le sommet de l’Arc de Triomphe ?', answer: 284, unit: 'marches', tolerance: 25 }),
  defi('estim-02', 'estimation', 2, 'La grande dame', 'Une hauteur à estimer, à 10 % près.', {
    kind: 'estimate', question: 'Quelle est la hauteur de la tour Eiffel, antennes comprises ?', answer: 330, unit: 'mètres', tolerance: 10 }),
  defi('estim-03', 'estimation', 2, 'Tête en l’air', 'Une distance à estimer, à 15 % près.', {
    kind: 'estimate', question: 'Quelle est la distance moyenne entre la Terre et la Lune ?', answer: 384400, unit: 'km', tolerance: 15 }),
  defi('estim-04', 'estimation', 1, 'Montagnes russes', 'Une altitude à estimer, à 12 % près.', {
    kind: 'estimate', question: 'Quelle est l’altitude de l’Everest ?', answer: 8849, unit: 'mètres', tolerance: 12 }),
  defi('estim-05', 'estimation', 3, 'Au kilomètre près', 'Une distance à estimer, à 10 % près.', {
    kind: 'estimate', question: 'Quelle est la distance à vol d’oiseau entre Paris et New York ?', answer: 5837, unit: 'km', tolerance: 10 }),
  defi('estim-06', 'estimation', 1, 'Combien de jours ?', 'Un nombre à estimer, à 10 % près.', {
    kind: 'estimate', question: 'Combien d’heures y a-t-il dans une année de 365 jours ?', answer: 8760, unit: 'heures', tolerance: 10 }),
  defi('estim-07', 'estimation', 3, 'La vie en secondes', 'Un grand nombre à estimer, à 10 % près.', {
    kind: 'estimate', question: 'Combien de secondes y a-t-il dans une semaine ?', answer: 604800, unit: 'secondes', tolerance: 10 }),
  defi('estim-08', 'estimation', 2, 'Long fleuve tranquille', 'Une longueur à estimer, à 15 % près.', {
    kind: 'estimate', question: 'Quelle est la longueur de la Loire ?', answer: 1006, unit: 'km', tolerance: 15 }),
  defi('estim-09', 'estimation', 2, 'Année mystère', 'Une année à trouver, à 5 ans près environ.', {
    kind: 'estimate', question: 'En quelle année le Titanic a-t-il coulé ?', answer: 1912, unit: '', tolerance: 0.27 }),
  defi('estim-10', 'estimation', 3, 'Vitesse de pointe', 'Une vitesse à estimer, à 10 % près.', {
    kind: 'estimate', question: 'À quelle vitesse le son se propage-t-il dans l’air, à 20 °C ?', answer: 1235, unit: 'km/h', tolerance: 10 }),
  defi('estim-11', 'estimation', 1, 'Le croupier', 'Un total à calculer de tête, à 4 % près.', {
    kind: 'estimate', question: 'Combien de cartes y a-t-il en tout dans trois jeux de 54 cartes et deux jeux de 32 ?', answer: 226, unit: 'cartes', tolerance: 4 }, { seconds: 20 }),
  defi('estim-12', 'estimation', 2, 'On a marché sur…', 'Une année à trouver, à 3 ans près environ.', {
    kind: 'estimate', question: 'En quelle année un humain a-t-il marché sur la Lune pour la première fois ?', answer: 1969, unit: '', tolerance: 0.16 }),

  // ─── Rapidité ───
  defi('rapide-01', 'rapidite', 1, 'Chasse aux étoiles', 'Touche un maximum d’étoiles en 20 secondes.', { kind: 'game', game: 'targets', level: 1 }),
  defi('rapide-02', 'rapidite', 2, 'Étoiles et bombes', 'Touche les étoiles, évite les bombes, 20 secondes.', { kind: 'game', game: 'targets', level: 2 }),
  defi('rapide-03', 'rapidite', 1, 'Réflexe de grand-mère', 'Tape dès que le signal change. Moyenne sur 4 essais.', { kind: 'game', game: 'reflex', level: 1 }),
  defi('rapide-04', 'rapidite', 2, 'Réflexe de chat', 'Tape dès que le signal change. Exigeant.', { kind: 'game', game: 'reflex', level: 2 }),
  defi('rapide-05', 'rapidite', 3, 'Réflexe de cowboy', 'Tape dès que le signal change. Quasi inhumain.', { kind: 'game', game: 'reflex', level: 3 }),
  defi('rapide-06', 'rapidite', 2, 'Doigts de feu', 'Martèle l’écran pendant 10 secondes. Il en faudra 65.', { kind: 'game', game: 'taps', level: 2 }),
  defi('rapide-07', 'rapidite', 3, 'Doigts en fusion', 'Martèle l’écran pendant 10 secondes. Il en faudra 80.', { kind: 'game', game: 'taps', level: 3 }),
  defi('rapide-08', 'rapidite', 2, 'Virelangue express', 'Un virelangue à répéter 3 fois vite et sans bafouiller.', { kind: 'oral',
    instructions: 'Répète 3 fois de suite, vite et sans erreur : « Les chaussettes de l’archiduchesse sont-elles sèches, archi-sèches ? »' }, { seconds: 30 }),
  defi('rapide-09', 'rapidite', 1, 'Rafale de prénoms', 'Huit prénoms avec la même initiale, à toute vitesse.', { kind: 'oral',
    instructions: 'Donne 8 prénoms qui commencent par la lettre M. Pas de répétition, pas d’invention.' }, { seconds: 20 }),

  // ─── Mémoire ───
  defi('memoire-01', 'memoire', 1, 'Disco mémoire', 'Répète une séquence de couleurs qui s’allonge, jusqu’à 5.', { kind: 'game', game: 'sequence', level: 1 }),
  defi('memoire-02', 'memoire', 2, 'Disco éléphant', 'Répète une séquence de couleurs qui s’allonge, jusqu’à 6.', { kind: 'game', game: 'sequence', level: 2 }),
  defi('memoire-03', 'memoire', 3, 'Disco génie', 'Répète une séquence de couleurs qui s’allonge, jusqu’à 8.', { kind: 'game', game: 'sequence', level: 3 }),
  defi('memoire-04', 'memoire', 1, 'Petites paires', 'Retrouve 6 paires de symboles en 40 secondes.', { kind: 'game', game: 'pairs', level: 1 }),
  defi('memoire-05', 'memoire', 2, 'Belles paires', 'Retrouve 8 paires de symboles en 45 secondes.', { kind: 'game', game: 'pairs', level: 2 }),
  defi('memoire-06', 'memoire', 3, 'Paires royales', 'Retrouve 10 paires de symboles en 50 secondes.', { kind: 'game', game: 'pairs', level: 3 }),
  defi('memoire-07', 'memoire', 2, 'Dans ma valise', 'Mémorise et récite une liste de 9 objets.', { kind: 'oral',
    instructions: 'Lis cette liste une fois à voix haute, retourne ton téléphone, puis récite-la : brosse, cactus, réveil, chaussette, tambour, citron, boussole, moustache, parapluie. 7 objets suffisent.' }, { seconds: 60 }),
  defi('memoire-08', 'memoire', 1, 'Portrait-robot', 'Décris un joueur les yeux fermés.', { kind: 'oral',
    instructions: 'Ferme les yeux. Décris la tenue complète du joueur que les autres choisissent : au moins 4 détails exacts.' }),

  // ─── Logique ───
  defi('logique-01', 'logique', 1, 'Calcul de comptoir', '6 calculs faciles en 30 secondes.', { kind: 'game', game: 'calc', level: 1 }),
  defi('logique-02', 'logique', 2, 'Calculette humaine', '7 calculs corsés en 30 secondes.', { kind: 'game', game: 'calc', level: 2 }),
  defi('logique-03', 'logique', 3, 'Cerveau en surchauffe', '8 calculs difficiles en 40 secondes.', { kind: 'game', game: 'calc', level: 3 }),
  defi('logique-04', 'logique', 2, 'La suite logique', '3 suites de nombres à compléter, 2 bonnes réponses exigées.', quiz(2,
    qcm('2, 4, 8, 16… et ensuite ?', '32', '24', '30', '20'),
    qcm('1, 1, 2, 3, 5, 8… et ensuite ?', '13', '11', '12', '16'),
    qcm('1, 4, 9, 16… et ensuite ?', '25', '20', '24', '32')), { seconds: 45 }),
  defi('logique-05', 'logique', 2, 'L’énigme du soir', 'Une énigme, une réponse à taper, 3 essais.', {
    kind: 'text', question: 'Plus je sèche, plus je suis mouillée. Qui suis-je ?', answers: ['serviette', 'une serviette', 'la serviette'] }, { seconds: 45 }),
  defi('logique-06', 'logique', 3, 'Le champ de mines', '3 questions-pièges, sans aucune faute.', quiz(3,
    qcm('Une batte et une balle coûtent 1,10 €. La batte coûte 1 € de plus que la balle. Combien coûte la balle ?', '5 centimes', '10 centimes', '15 centimes', '1 centime'),
    qcm('Tu doubles le deuxième d’une course. À quelle place es-tu ?', 'Deuxième', 'Premier', 'Troisième', 'Dernier'),
    qcm('Combien de mois ont au moins 28 jours ?', '12', '1', '11', '4')), { seconds: 50 }),
  defi('logique-07', 'logique', 1, 'Rangement express', '5 nombres à ranger du plus petit au plus grand.', {
    kind: 'order', question: 'Du plus petit au plus grand', items: ['Une demi-douzaine', 'Le nombre de jours d’une semaine', 'Une douzaine', 'Un quart de cent', 'Trois dizaines'] }, { seconds: 30 }),
  defi('logique-08', 'logique', 2, 'Devine-moi', 'Une énigme, une réponse à taper, 3 essais.', {
    kind: 'text', question: 'J’ai des villes mais pas de maisons, des forêts mais pas d’arbres, des rivières mais pas d’eau. Qui suis-je ?', answers: ['carte', 'une carte', 'la carte', 'une carte géographique', 'carte routière', 'un plan', 'plan', 'mappemonde', 'une mappemonde'] }, { seconds: 45 }),
  defi('logique-09', 'logique', 1, 'Nuit et matin', 'Une énigme, une réponse à taper, 3 essais.', {
    kind: 'text', question: 'Je commence la nuit et je finis le matin. Quelle lettre suis-je ?', answers: ['n', 'la lettre n', 'le n'] }, { seconds: 45 }),

  // ─── Duels ───
  defi('duel-01', 'duel', 2, 'Duel de gâchettes', 'Choisis un adversaire : le plus rapide l’emporte.', { kind: 'duelGame', game: 'reflex', level: 2 }),
  defi('duel-02', 'duel', 2, 'Duel de tape-tape', 'Choisis un adversaire : 10 secondes pour taper plus que lui.', { kind: 'duelGame', game: 'taps', level: 2 }),
  defi('duel-03', 'duel', 2, 'Duel de cerveaux', 'Choisis un adversaire : un maximum de calculs en 30 secondes.', { kind: 'duelGame', game: 'calc', level: 1 }),
  defi('duel-04', 'duel', 3, 'Duel de snipers', 'Choisis un adversaire : étoiles à toucher, bombes à éviter.', { kind: 'duelGame', game: 'targets', level: 3 }),
  defi('duel-05', 'duel', 2, 'Duel d’éléphants', 'Choisis un adversaire : la plus longue séquence de couleurs gagne.', { kind: 'duelGame', game: 'sequence', level: 3 }),
  defi('duel-06', 'duel', 1, 'Duel de paires', 'Choisis un adversaire : le premier à trouver ses 6 paires.', { kind: 'duelGame', game: 'pairs', level: 1 }),
  defi('duel-07', 'duel', 2, 'Le premier qui rit', 'Choisis un adversaire : le premier qui rit a perdu.', { kind: 'duelOral',
    instructions: 'Regardez-vous dans les yeux. Grimaces et blagues autorisées, contact interdit. Le premier qui rit a perdu.' }),
  defi('duel-08', 'duel', 2, 'Battle de compliments', 'Choisis un adversaire : le plus beau compliment gagne.', { kind: 'duelOral',
    instructions: 'Chacun son tour, faites-vous des compliments de plus en plus grandioses. Le public garde le plus éblouissant.' }),
  defi('duel-09', 'duel', 1, 'Ni oui ni non', 'Choisis un adversaire : le premier qui dit oui ou non a perdu.', { kind: 'duelOral',
    instructions: 'Posez-vous des questions sans jamais répondre « oui » ni « non ». Le premier qui craque a perdu.' }),
];
