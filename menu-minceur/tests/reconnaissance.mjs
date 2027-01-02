/**
 * Vérifie que le scanner relie les produits aux bons articles de la liste et repère les produits plus caloriques que le plan.
 *   node tests/reconnaissance.mjs
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir = new URL('../public/', import.meta.url);
const COURSES = new Function(fs.readFileSync(new URL('data.js', dir), 'utf8') + ';return COURSES')();
const arts = [];
for (const w of ['A', 'B', 'P']) for (const [, items] of COURSES[w]) for (const i of items) if (!arts.some((a) => a.nom === i[0])) arts.push({ nom: i[0], id: i[0] });
const win = { PoidsChiche: { esc: (s) => s } };
const doc = { getElementById: () => ({ addEventListener() {} }), addEventListener() {} };
new Function('window', 'document', 'navigator', fs.readFileSync(new URL('scan.js', dir), 'utf8'))(win, doc, {});
const { classer, verdict, REGLES } = win.PoidsChicheScan;

// Chaque article des listes a sa règle.
for (const a of arts) assert.ok(REGLES.some((r) => r[0] === a.nom), 'Pas de règle pour ' + a.nom);

const P = (nom, kcal100 = null, categories = '') => ({ trouve: true, nom, generique: '', categories, kcal100 });
// [produit, article attendu (ou null), reconnu automatiquement ?, alerte calories attendue ?]
const CAS = [
  [P('Filets de poulet jaune x2', 110, 'chicken breasts'), 'Filets de poulet', true],
  [P('Steak haché pur bœuf 5% MG', 125), 'Bœuf haché 5 %', true, false],
  [P('Steak haché pur bœuf 15% MG', 215), 'Bœuf haché 5 %', true, true],
  [P('Jambon blanc supérieur découenné', 110), 'Jambon blanc', true],
  [P('Thon albacore au naturel', 110), 'Thon au naturel', true, false],
  [P("Thon à l'huile d'olive", 190), null],
  [P('Skyr nature', 60), 'Skyr nature', true, false],
  [P('Skyr fraise', 85), null],
  [P('Fromage blanc 0% MG', 45), 'Fromage blanc 0 %', true],
  [P('Feta AOP', 270), 'Feta', true],
  [P('Mozzarella light', 160), 'Mozzarella light', true, false],
  [P('Mozzarella di latte', 250), 'Mozzarella light', true, true],
  [P('Carré frais 0%', 62), 'Fromage frais 0 % (type Carré frais)', true],
  [P('Cheddar en tranches', 400), 'Cheddar en tranches (aussi pour B)', true],
  [P('Emmental râpé', 380), 'Emmental râpé', true],
  [P('Parmigiano Reggiano AOP', 400), 'Parmesan (aussi pour B)', true],
  [P('Spaghetti complètes', 350), 'Pâtes complètes (aussi pour B)', true],
  [P('Pâtes aux œufs coquillettes', 360), 'Pâtes complètes (aussi pour B)', true],
  [P('Tortillas de blé x8', 300), 'Tortillas', true],
  [P('Pains burger complets x4', 260), 'Pains burger complets', true],
  [P('Pain de mie complet sans croûte', 250), 'Pain de mie complet', true],
  [P('Haricots rouges', 100), 'Haricots rouges', true],
  [P('Maïs doux', 80), 'Maïs', true],
  [P('Pois chiches', 120), 'Pois chiches', true],
  [P('Filets de cabillaud surgelés', 80), null],
  [P('Pavés de saumon atlantique x2', 205), 'Pavés de saumon surgelés (ou frais « pour sushi »)', true, false],
  [P('Saumon fumé 4 tranches', 180), null],
  [P('Colin d\'Alaska pané', 200), null],
  [P('Crevettes cuites décortiquées', 90), 'Crevettes décortiquées surgelées', true],
  [P('Crème fraîche légère 15%', 160), 'Crème légère 15 %', true, false],
  [P('Crème fraîche épaisse entière 30%', 300), 'Crème légère 15 %', true, true],
  [P('Riz basmati', 350), 'Riz basmati', true],
  [P('Lentilles vertes', 330), 'Lentilles vertes', true],
  [P('Brocolis en fleurettes', 30, 'frozen broccoli'), 'Brocolis surgelés', true],
  [P('Haricots verts extra-fins', 25), null],
  [P('Câpres surfines au vinaigre'), 'Câpres', true],
  [P('Épinards hachés', 25), 'Épinards surgelés', true],
  [P('Petits pois doux', 75), 'Petits pois surgelés', true],
  [P('Lait de coco allégé', 90), 'Lait de coco léger', true, false],
  [P('Lait de coco', 190), 'Lait de coco léger', true, true],
  [P("Huile d'olive vierge extra"), "Huile d'olive", true],
  [P('Sauce soja salée'), 'Sauce soja salée', true],
  [P('Sauce soja sucrée'), null],
  [P('Miel de fleurs'), 'Miel', true],
  [P('Moutarde de Dijon'), 'Moutarde', true],
  [P('Tomato ketchup'), 'Ketchup', true],
  [P('Mayonnaise allégée', 300), 'Mayonnaise légère', true, false],
  [P('Mayonnaise de Dijon', 700), 'Mayonnaise légère', true, true],
  [P('Double concentré de tomates'), 'Concentré de tomate', true],
  [P('Vinaigre balsamique de Modène'), 'Vinaigre balsamique', true],
  [P('Cornichons extra-fins'), 'Cornichons', true],
  [P('Olives vertes dénoyautées'), 'Olives', true],
  [P('Beurre doux'), 'Beurre', true],
  [P('Lait demi-écrémé UHT'), 'Lait demi-écrémé', true],
  [P("Flocons d'avoine"), "Flocons d'avoine", true],
  [P('Beurre de cacahuète crunchy'), 'Beurre de cacahuète', true],
  [P('Chocolat noir 70% cacao'), 'Chocolat noir 70 %', true],
  [P('Compote pomme sans sucres ajoutés'), 'Compotes sans sucre ajouté', true],
  [P('Pommes de terre de consommation'), 'Pommes de terre (aussi pour B)', true],
  [P('Tomates concassées', 25), 'Tomates concassées', true],
  [P('Coulis de tomates', 35), 'Coulis de tomate (aussi pour B)', true],
  [P('Œufs frais plein air x12'), 'Œufs', true],
  [P('Chapelure'), 'Chapelure', true],
  [P('Paprika fumé'), 'Paprika doux et fumé', true],
  [P('Graines de sésame'), 'Graines de sésame', true],
  [P('Nutella pâte à tartiner', 539), null],
  [P('Filet de poulet rôti en tranches', 110), null],
];
let echecs = 0;
for (const [prod, attendu, auto, alerte] of CAS) {
  const res = classer(prod, arts), top = res[0]?.art.nom ?? null;
  const estAuto = !!res.length && (res.length === 1 || res[0].score >= res[1].score + 1.5);
  const v = top ? verdict(prod, top) : null;
  const okNom = attendu === null ? !estAuto || top === null : top === attendu && (!auto || estAuto);
  const okAlerte = alerte === undefined || (v && v.ok === !alerte);
  if (!okNom || !okAlerte) { echecs++; console.log(`✘ ${prod.nom} → ${top ?? 'rien'}${estAuto ? ' (auto)' : ' (choix)'}${res[1] ? ' | 2e : ' + res[1].art.nom : ''}${v ? ' | ' + v.txt : ''}`); }
}
console.log(`${CAS.length - echecs}/${CAS.length} cas corrects`);
process.exit(echecs ? 1 : 0);
