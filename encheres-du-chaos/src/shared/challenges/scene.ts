import { defi, oral, qcm, quiz } from './build.ts';
import type { Challenge } from '../challenge.ts';

/** Dessin, humour et improvisation, questions entre amis, défis mystères. */
export const SCENE: Challenge[] = [
  // ─── Dessin ───
  defi('dessin-01', 'dessin', 1, 'Pictogribouille', 'Dessine un mot simple. Un joueur doit le trouver avant la fin.', { kind: 'drawGuess',
    words: ['chat', 'maison', 'soleil', 'voiture', 'parapluie', 'fleur', 'poisson', 'vélo', 'arbre', 'bateau', 'glace', 'lunettes'] }),
  defi('dessin-02', 'dessin', 2, 'Pictogribouille corsé', 'Dessine un mot moins évident. Un joueur doit le trouver.', { kind: 'drawGuess',
    words: ['pirate', 'volcan', 'fantôme', 'karaoké', 'mariage', 'embouteillage', 'cascade', 'magicien', 'camping', 'cauchemar', 'jongleur', 'sirène'] }),
  defi('dessin-03', 'dessin', 3, 'Pictogribouille infernal', 'Dessine une expression ou une idée. Un joueur doit la trouver.', { kind: 'drawGuess',
    words: ['jalousie', 'coup de foudre', 'gravité', 'nostalgie', 'insomnie', 'réveillon', 'télétravail', 'décalage horaire', 'suspense', 'raclette'] }, { seconds: 90 }),
  defi('dessin-04', 'dessin', 1, 'Zoo express', 'Dessine un animal. Un joueur doit le trouver.', { kind: 'drawGuess',
    words: ['girafe', 'éléphant', 'pingouin', 'tortue', 'crocodile', 'escargot', 'requin', 'papillon', 'kangourou', 'pieuvre', 'hérisson', 'lapin'] }, { seconds: 60 }),
  defi('dessin-05', 'dessin', 2, 'Affiche de cinéma', 'Dessine l’affiche d’un film connu. Un joueur doit le trouver.', { kind: 'drawGuess',
    words: ['Titanic', 'Jurassic Park', 'King Kong', 'Star Wars', 'Harry Potter', 'Ratatouille', 'Le Roi lion', 'Les Dents de la mer', 'Spider-Man', 'La Reine des neiges'] }),
  defi('dessin-06', 'dessin', 1, 'Portrait sans pitié', 'Fais le portrait d’un joueur présent. Le public vote.', { kind: 'drawFree',
    instructions: 'Dessine le portrait d’un joueur sans dire de qui il s’agit. Le public doit le reconnaître, puis voter.' }),
  defi('dessin-07', 'dessin', 2, 'Les yeux fermés', 'Dessine un éléphant à vélo, les yeux fermés. Le public vote.', { kind: 'drawFree',
    instructions: 'Ferme les yeux et dessine un éléphant à vélo. Interdiction de tricher. Le public décide si on le reconnaît.' }),
  defi('dessin-08', 'dessin', 2, 'Logo de légende', 'Invente le logo de votre groupe d’amis. Le public vote.', { kind: 'drawFree',
    instructions: 'Dessine le logo officiel de ce groupe d’amis, et explique-le en une phrase. Le public vote.' }),

  // ─── Humour et improvisation ───
  defi('humour-01', 'humour', 1, 'La blague de la honte', 'Raconte une blague. Une seule personne qui sourit suffit.', oral('Raconte ta meilleure (ou ta pire) blague. Au moins une personne doit sourire.')),
  defi('humour-02', 'humour', 2, 'Téléachat', 'Vends un objet banal comme si c’était une révolution.', oral('Prends l’objet le plus proche de toi et vends-le comme au téléachat. Il te faut un slogan, un prix et un cadeau bonus.'), { seconds: 45 }),
  defi('humour-03', 'humour', 1, 'Imitation surprise', 'Imite un joueur présent jusqu’à ce qu’on le reconnaisse.', oral('Imite quelqu’un de la partie, sans dire son nom. Les autres doivent trouver qui c’est.'), { seconds: 40 }),
  defi('humour-04', 'humour', 2, 'Météo du chaos', 'Présente la météo d’une planète qui n’existe pas.', oral('Présente le bulletin météo d’une planète imaginaire. Au moins 3 phénomènes absurdes et une carte mimée.'), { seconds: 45 }),
  defi('humour-05', 'humour', 2, 'Excuse en béton', 'Invente l’excuse la plus folle pour un retard.', oral('Tu as 3 heures de retard à un mariage, et tu es le marié ou la mariée. Donne ton excuse avec un sérieux total.'), { seconds: 40 }),
  defi('humour-06', 'humour', 3, 'Doublage en direct', 'Joue une dispute entre deux objets, avec deux voix.', oral('Improvise une dispute entre un frigo et un micro-ondes. Deux voix différentes, une réconciliation à la fin.')),
  defi('humour-07', 'humour', 1, 'Accent imposé', 'Lis un texte très banal avec une voix de bande-annonce.', oral('Avec une voix de bande-annonce de film, raconte ta dernière journée de courses.'), { seconds: 40 }),
  defi('humour-08', 'humour', 2, 'Discours de victoire', 'Remercie tout le monde pour un prix ridicule.', oral('Tu reçois l’Oscar de la meilleure sieste. Fais ton discours et remercie au moins 3 joueurs.'), { seconds: 45 }),
  defi('humour-09', 'humour', 1, 'Bruitages maison', 'Fais deviner 3 bruits avec ta bouche.', oral('Imite trois sons au choix : une machine à café, une moto, un dauphin, une porte qui grince, un feu d’artifice. Les autres doivent en trouver 2.'), { seconds: 45 }),
  defi('humour-10', 'humour', 3, 'Histoire à contraintes', 'Raconte une histoire avec 3 mots imposés par les autres.', oral('Les autres te donnent 3 mots. Raconte une histoire qui les contient tous et qui se termine par « …et c’est depuis ce jour que je déteste les pigeons ».')),
  defi('humour-11', 'humour', 2, 'Le guide touristique', 'Fais visiter la pièce comme un monument historique.', oral('Fais visiter la pièce où tu te trouves comme si c’était un château classé. Au moins une date et une anecdote royale.'), { seconds: 45 }),
  defi('humour-12', 'humour', 3, 'Sérieux comme un pape', 'Tiens un discours absurde sans jamais rire.', oral('Défends l’idée que les chaussettes dépareillées devraient diriger le pays : trois arguments et un slogan. Si tu ris, c’est perdu.'), { seconds: 40 }),
  defi('humour-13', 'humour', 1, 'Rire sur commande', 'Fais 4 rires différents.', oral('Fais un rire de méchant, un rire gêné, un rire de grand-père et un rire contagieux. Le public juge.'), { seconds: 30 }),
  defi('humour-14', 'humour', 2, 'Horoscope express', 'Invente l’horoscope de 3 joueurs.', oral('Invente l’horoscope de l’année pour 3 joueurs (ou pour tout le monde si vous êtes moins). Amour, argent, catastrophe.')),

  // ─── Entre amis ───
  defi('amis-01', 'amis', 1, 'Lecture de foule', 'Devine quel joueur le groupe va désigner.', { kind: 'consensus', question: 'Qui arriverait en retard à son propre mariage ?' }),
  defi('amis-02', 'amis', 1, 'Lecture de foule', 'Devine quel joueur le groupe va désigner.', { kind: 'consensus', question: 'Qui survivrait le moins longtemps sur une île déserte ?' }),
  defi('amis-03', 'amis', 2, 'Le pouls du groupe', 'Devine quel joueur le groupe va désigner.', { kind: 'consensus', question: 'Qui pourrait devenir célèbre complètement par accident ?' }),
  defi('amis-04', 'amis', 2, 'Le pouls du groupe', 'Devine quel joueur le groupe va désigner.', { kind: 'consensus', question: 'Qui répond aux messages trois jours plus tard ?' }),
  defi('amis-05', 'amis', 2, 'Télépathie', 'Devine quel joueur le groupe va désigner.', { kind: 'consensus', question: 'Qui ferait le meilleur complice pour un casse ?' }),
  defi('amis-06', 'amis', 1, 'Télépathie', 'Devine quel joueur le groupe va désigner.', { kind: 'consensus', question: 'Qui adopterait un animal sur un coup de tête ?' }),
  defi('amis-07', 'amis', 2, 'La cote de popularité', 'Devine quel joueur le groupe va désigner.', { kind: 'consensus', question: 'À qui confierais-tu ton téléphone déverrouillé ?' }),
  defi('amis-08', 'amis', 1, 'Souvenir, souvenir', 'Raconte un souvenir avec un joueur présent.', oral('Raconte un souvenir drôle que tu partages avec un joueur présent. Cette personne doit confirmer qu’il est vrai.')),
  defi('amis-09', 'amis', 2, 'Vrai ou pipeau', 'Fais tomber le public dans le panneau.', oral('Raconte trois anecdotes sur toi : deux vraies, une fausse. Le public se met d’accord sur la fausse. Tu réussis s’il se trompe.'), { seconds: 90 }),
  defi('amis-10', 'amis', 1, 'Le bon côté', 'Trouve une qualité rare à chaque joueur.', oral('Donne une qualité sincère et originale à chaque joueur (5 joueurs suffisent). « Gentil » et « drôle » sont interdits.')),
  defi('amis-11', 'amis', 2, 'Je te connais par cœur', 'Réponds à 3 questions sur un joueur.', oral('Désigne un joueur. Il te pose 3 questions sur lui (plat préféré, peur, film culte…). Il te faut 2 bonnes réponses.'), { seconds: 75 }),
  defi('amis-12', 'amis', 3, 'Le grand réseau', 'Trouve un point commun rare avec 3 joueurs.', oral('Trouve un point commun surprenant avec 3 joueurs différents (ou tous si vous êtes moins). Les évidences ne comptent pas.'), { seconds: 90 }),

  // ─── Mystères : le contenu reste caché jusqu'à la fin des enchères ───
  defi('mystere-01', 'mystere', 1, 'Le cri du champion', 'Pousse un cri de victoire digne d’un film.', oral('Pousse le cri de victoire le plus épique possible, avec le geste qui va avec.'), { seconds: 20 }),
  defi('mystere-02', 'mystere', 2, 'Question pour du pognon', '3 questions-surprises, 2 bonnes réponses exigées.', quiz(2,
    qcm('Combien de pattes a une araignée ?', '8', '6', '10', '12'),
    qcm('Quelle couleur obtient-on en mélangeant du bleu et du jaune ?', 'Du vert', 'Du violet', 'De l’orange', 'Du marron'),
    qcm('Quel est le plus grand océan du monde ?', 'Le Pacifique', 'L’Atlantique', 'L’Indien', 'L’Arctique'))),
  defi('mystere-03', 'mystere', 2, 'Frénésie', 'Martèle l’écran pendant 10 secondes.', { kind: 'game', game: 'taps', level: 2 }),
  defi('mystere-04', 'mystere', 1, 'Paires cachées', 'Retrouve 6 paires de symboles.', { kind: 'game', game: 'pairs', level: 1 }),
  defi('mystere-05', 'mystere', 2, 'Danse de la défaite', 'Invente une chorégraphie de perdant magnifique.', oral('Invente et exécute une danse de la défaite d’au moins 15 secondes. Donne-lui un nom. À distance, active ta caméra.'), { seconds: 40 }),
  defi('mystere-06', 'mystere', 3, 'Le coffre-fort', '8 calculs difficiles contre la montre.', { kind: 'game', game: 'calc', level: 3 }),
  defi('mystere-07', 'mystere', 1, 'Les étoiles d’abord', 'Touche un maximum d’étoiles.', { kind: 'game', game: 'targets', level: 1 }),
  defi('mystere-08', 'mystere', 2, 'Déclaration enflammée', 'Déclare ta flamme à un objet.', oral('Fais une déclaration d’amour à ton téléphone, à une chaise ou à un aliment. Le public doit y croire.'), { seconds: 40 }),
  defi('mystere-09', 'mystere', 3, 'Mémoire d’outre-tombe', 'Répète une très longue séquence de couleurs.', { kind: 'game', game: 'sequence', level: 3 }),
  defi('mystere-10', 'mystere', 2, 'L’énigme du coffre', 'Une énigme, une réponse à taper, 3 essais.', {
    kind: 'text', question: 'Plus on en enlève, plus il est grand. Qui est-ce ?', answers: ['trou', 'un trou', 'le trou'] }, { seconds: 45 }),
];
