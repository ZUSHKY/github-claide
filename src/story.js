// Textes de l'histoire de Kõra : cerfs-volants sacrés, fragments de la légende, secrets des renards,
// gardiens des dimensions et fin de l'histoire. Tout est original.

// Un cerf-volant sacré caché dans chaque dimension (même ordre que les dimensions du jeu).
export const KITES = [
  { name: 'Cerf-volant du Torii vermillon', jp: '朱', color: 0xd23a26, place: 'les temples' },
  { name: 'Cerf-volant des Nuées', jp: '雲', color: 0x6fa8e8, place: 'le monde des nuages' },
  { name: 'Cerf-volant du Palais des mers', jp: '海', color: 0x1f9fb0, place: 'le palais sous la mer' },
  { name: 'Cerf-volant des Érables', jp: '楓', color: 0xe8662a, place: "les monts d'automne" },
  { name: 'Cerf-volant des Lanternes', jp: '灯', color: 0xc0306a, place: 'le marché des esprits' },
  { name: 'Cerf-volant du Givre', jp: '雪', color: 0x8ab0e0, place: 'le temple sous la neige' },
  { name: 'Cerf-volant de la Lune', jp: '月', color: 0xe8c04a, place: 'la bambouseraie' },
];

// Fragments de la légende, trouvés dans des rouleaux rares sur la passerelle (dans l'ordre).
export const LEGENDS = [
  { title: "Le souffle d'avant", text: "Avant les hommes, avant les temples, il n'y avait que le vent. Il courait d'une montagne à l'autre sans jamais se poser, et il s'ennuyait d'être seul." },
  { title: 'Le masque', text: "Un vieux sculpteur de masques, sourd et presque aveugle, entendit pourtant le vent pleurer. Il tailla pour lui un visage de bois de hinoki, laqué de rouge, et le posa au sommet de la plus haute passerelle." },
  { title: 'Kõra', text: "Le vent entra dans le masque et y trouva un cœur. Il prit le nom de Kõra, « l'esprit du vent », et pour la première fois de son existence, il eut envie de rester quelque part." },
  { title: 'Les sept cerfs-volants', text: "Pour que les sept mondes restent reliés, les anciens firent voler sept cerfs-volants sacrés. Leurs fils, tendus entre ciel et terre, tenaient les dimensions cousues comme les pages d'un même livre." },
  { title: 'Les offrandes', text: "Chaque passant qui traversait la passerelle laissait une pièce percée au pied des fils. Les pièces chantaient dans le vent : c'est ce chant qui gardait les cerfs-volants en l'air." },
  { title: "L'orgueil de la Tempête", text: "La Grande Tempête, sœur jalouse du vent, ne supportait pas de voir les mondes en paix. Elle voulait un ciel à elle seule, sans fil, sans chant, sans passerelle." },
  { title: 'La nuit des fils coupés', text: "Une nuit sans lune, elle trancha les sept fils d'un seul éclair. Les cerfs-volants s'envolèrent chacun vers un monde différent, et les offrandes roulèrent dans toutes les directions." },
  { title: 'Les renards envoûtés', text: "Pour empêcher quiconque de réparer les fils, la Tempête souffla son orage sur les renards messagers d'Inari. Leurs yeux devinrent couleur d'éclair, et ils se mirent à chasser tout ce qui court." },
  { title: 'La course', text: "Kõra fut le seul à ne pas fuir. Un masque ne peut pas marcher, mais le vent, lui, peut courir : il s'élança sur la passerelle, les renards de l'orage à ses trousses." },
  { title: 'Les gardiens', text: "Dans chaque monde, un grand esprit veille encore : le renard blanc, le tengu des nuées, la tortue-île, le cerf d'automne, la lanterne aux mille ans, la chouette des neiges et le lièvre de la lune. Ils saluent Kõra quand il passe." },
  { title: 'Le chant revient', text: "À chaque pièce ramassée, le chant des offrandes revient un peu. Les gardiens l'entendent, et les mondes se rapprochent, juste assez pour que Kõra puisse passer de l'un à l'autre." },
  { title: 'La promesse', text: "On raconte que le jour où les sept cerfs-volants voleront de nouveau ensemble, Kõra trouvera le chemin du Cœur de la Tempête… et que ce jour-là, même l'orage aura besoin d'un ami." },
];

// Ce que l'on apprend peu à peu sur les renards (affiché sur l'écran de fin de partie).
export const FOX_LORE = [
  "Les renards de l'orage étaient autrefois les messagers d'Inari : ils portaient le riz des rizières jusqu'aux temples.",
  "Leurs yeux brillent couleur d'éclair : c'est la Tempête qui regarde à travers eux.",
  "Un renard envoûté ne mord jamais. Il veut seulement rattraper, comme s'il avait oublié pourquoi.",
  "On dit que le chant des pièces leur rappelle quelque chose : plus Kõra en ramasse, plus ils hésitent.",
  "Chaque renard porte encore au cou un grelot du temple. Si tu tends l'oreille, tu peux l'entendre derrière toi.",
  "Les plus vieux renards ont neuf queues. Ce sont eux qui résistent le mieux à l'orage, et eux qui courent le plus vite.",
  "Un renard a été vu, un soir, déposant une pièce au pied d'un torii. Peut-être que l'envoûtement s'affaiblit.",
  "Les renards ne craignent qu'une chose : la lumière des sept cerfs-volants réunis.",
];

// Gardiens des dimensions (même ordre que les dimensions ; le dernier garde le monde secret).
export const GUARDIANS = [
  'le grand renard blanc', 'le tengu des nuées', 'la tortue-île', "le cerf d'automne",
  'la lanterne aux mille ans', 'la chouette des neiges', 'le lièvre de la lune', 'la Grande Tempête',
];

// Fin de l'histoire : les sept cerfs-volants réunis.
export const ENDING = {
  kicker: '七 · Les sept cerfs-volants',
  title: 'Le ciel est recousu',
  text: [
    "Les sept cerfs-volants s'élèvent ensemble au-dessus de la passerelle. Leurs fils se retrouvent, se nouent, et le chant des offrandes résonne dans tous les mondes à la fois.",
    "Les renards s'arrêtent net. L'éclair quitte leurs yeux. Le plus vieux d'entre eux, aux neuf queues, s'incline devant Kõra.",
    "Mais tout au fond du ciel, une porte s'est ouverte : le Cœur de la Tempête. La Grande Tempête t'y attend… et elle ne semble plus si sûre d'elle.",
  ],
  unlock: 'Nouvelle dimension secrète : le Cœur de la Tempête',
};

// Noms des dimensions (pour les messages).
export const DIM_NAMES = ['Temples', 'Nuages', 'Palais des mers', "Monts d'automne", 'Marché des esprits', 'Temple sous la neige', 'Bambouseraie', 'Cœur de la Tempête'];
