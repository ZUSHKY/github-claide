/* Poids Chiche — scanner de codes-barres : reconnaît l'article, le coche dans la liste et compare ses calories au plan.
   Lecture des codes : ZXing (vendor/zxing.min.js, Apache 2.0). Fiches produits : Open Food Facts, via /api/produit/<code>. */
'use strict';
{
const PC = window.PoidsChiche;
const $ = (id) => document.getElementById(id);
const esc = PC.esc;
const norm = (s) => ' ' + String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';

/* Règles : [article de la liste, mots qui le reconnaissent, mots qui l'excluent, kcal/100 g prévues par le plan, portion type en g].
   Un « mot » peut être une expression : tous ses mots doivent être présents. */
const REGLES = [
  ['Filets de poulet', ['filet poulet', 'filets poulet', 'blanc poulet', 'blancs poulet', 'escalope poulet', 'chicken breast', 'chicken breasts'], ['roti', 'rotis', 'cuit', 'cuits', 'tranche', 'tranches', 'jambon', 'pane', 'panes', 'nuggets', 'cordon', 'hams', 'slices'], 110, 150],
  ['Bœuf haché 5 %', ['hache boeuf', 'haches boeuf', 'boeuf hache', 'steak hache', 'steaks haches', 'viande hachee', 'ground beef', 'minced beef'], ['vegetal', 'vegetarien', 'soja', 'porc', 'volaille', 'boulette', 'boulettes', 'plant'], 125, 150],
  ['Jambon blanc', ['jambon', 'ham', 'hams'], ['cru', 'crus', 'sec', 'fume', 'serrano', 'parme', 'bayonne', 'poulet', 'dinde', 'volaille', 'poultry', 'chicken'], 115, 80],
  ['Thon au naturel', ['thon', 'tuna'], ['huile', 'oil', 'sauce', 'mayonnaise', 'salade', 'rillettes', 'tomate', 'escabeche'], 115, 120],
  ['Œufs', ['oeuf', 'oeufs', 'egg', 'eggs'], ['pates', 'pasta', 'chocolat', 'paques', 'mayonnaise', 'noodles'], null, null],
  ['Skyr nature', ['skyr', 'skyrs'], ['fruits', 'vanille', 'fraise', 'myrtille', 'framboise', 'citron', 'mangue', 'peche', 'coco', 'boire', 'drink'], 65, 150],
  ['Fromage blanc 0 %', ['fromage blanc', 'fromages blancs', 'faisselle', 'fromage frais battu', 'quark'], ['fruits', 'vanille', 'fraise'], 50, 150],
  ['Feta', ['feta'], [], 280, 30],
  ['Mozzarella light', ['mozzarella'], [], 170, 100],
  ['Fromage frais 0 % (type Carré frais)', ['carre frais', 'fromage frais', 'st moret', 'saint moret', 'fromage a tartiner', 'cream cheese'], ['battu', 'faisselle', 'ail', 'herbes'], 90, 40],
  ['Cheddar en tranches (aussi pour B)', ['cheddar'], [], 400, 20],
  ['Emmental râpé', ['emmental', 'fromage rape', 'grated cheese'], [], 390, 25],
  ['Parmesan (aussi pour B)', ['parmesan', 'parmigiano', 'grana padano'], [], 400, 15],
  ['Patates douces', ['patate douce', 'patates douces', 'sweet potato', 'sweet potatoes'], ['frites', 'chips'], null, null],
  ['Pommes de terre (aussi pour B)', ['pomme terre', 'pommes terre', 'potato', 'potatoes'], ['douce', 'douces', 'sweet', 'chips', 'frites', 'puree', 'fries'], null, null],
  ['Pâtes complètes (aussi pour B)', ['pates', 'spaghetti', 'penne', 'fusilli', 'pasta', 'macaroni', 'tagliatelle', 'coquillettes'], ['pizza', 'farcies', 'sauce', 'bolognaise'], 360, 100],
  ['Tortillas', ['tortilla', 'tortillas', 'wrap', 'wraps', 'fajitas'], ['chips'], 310, 40],
  ['Pains burger complets', ['burger', 'hamburger', 'buns', 'bun'], ['steak', 'sauce', 'surgele'], 270, 75],
  ['Pain de mie complet', ['pain mie', 'pains mie', 'sandwich bread', 'toast'], ['burger', 'buns'], 260, 40],
  ['Poivrons', ['poivron', 'poivrons', 'bell pepper', 'bell peppers'], ['sauce', 'tapenade'], null, null],
  ['Poivron', ['poivron', 'poivrons', 'bell pepper', 'bell peppers'], ['sauce', 'tapenade'], null, null],
  ['Courgette', ['courgette', 'courgettes', 'zucchini'], [], null, null],
  ['Carottes (aussi pour B)', ['carotte', 'carottes', 'carrot', 'carrots'], ['jus', 'gateau', 'petits pois'], null, null],
  ['Salade romaine', ['salade', 'laitue', 'romaine', 'lettuce', 'batavia', 'mache', 'iceberg'], ['composee', 'pates', 'riz', 'piemontaise', 'thon', 'fruits', 'cesar'], null, null],
  ['Salade', ['salade', 'laitue', 'romaine', 'lettuce', 'batavia', 'mache', 'iceberg'], ['composee', 'pates', 'riz', 'piemontaise', 'thon', 'fruits', 'cesar'], null, null],
  ['Tomates', ['tomate', 'tomates', 'tomato', 'tomatoes'], ['cerise', 'cerises', 'cherry', 'concassee', 'concassees', 'coulis', 'concentre', 'sauce', 'puree', 'ketchup', 'sechees', 'pelees', 'chopped', 'paste'], null, null],
  ['Tomates cerises', ['tomate cerise', 'tomates cerises', 'cherry tomato', 'cherry tomatoes'], [], null, null],
  ['Concombre', ['concombre', 'concombres', 'cucumber'], ['tzatziki'], null, null],
  ['Avocats', ['avocat', 'avocats', 'avocado', 'avocados'], ['huile', 'oil'], null, null],
  ['Citrons', ['citron', 'citrons', 'lemon', 'lemons'], ['yaourt', 'skyr', 'tarte', 'the', 'boisson', 'limonade'], null, null],
  ['Citron', ['citron', 'citrons', 'lemon', 'lemons'], ['yaourt', 'skyr', 'tarte', 'the', 'boisson', 'limonade'], null, null],
  ['Pommes', ['pomme', 'pommes', 'apple', 'apples'], ['terre', 'compote', 'jus', 'chips', 'tarte', 'puree', 'juice'], null, null],
  ['Bananes', ['banane', 'bananes', 'banana', 'bananas'], ['chips'], null, null],
  ['Tomates concassées', ['concassee', 'concassees', 'tomates pelees', 'chopped tomatoes', 'diced tomatoes', 'tomates en morceaux'], [], 30, 100],
  ['Coulis de tomate (aussi pour B)', ['coulis', 'passata', 'puree tomate', 'tomato puree', 'sauce tomate nature'], ['cuisinee', 'bolognaise', 'fruits', 'framboise'], 40, 100],
  ['Haricots rouges', ['haricots rouges', 'haricot rouge', 'red kidney', 'kidney beans'], ['chili'], 110, 80],
  ['Maïs', ['mais doux', 'mais', 'sweet corn', 'corn'], ['pop', 'popcorn', 'galettes', 'farine', 'huile', 'flakes', 'corn flakes'], 90, 50],
  ['Pois chiches', ['pois chiche', 'pois chiches', 'chickpea', 'chickpeas'], ['houmous', 'hummus', 'falafel'], 120, 60],
  ['Cabillaud ou colin surgelé', ['cabillaud', 'colin', 'lieu', 'merlu', 'cod', 'pollock', 'hoki', 'poisson blanc', 'white fish'], ['pane', 'panes', 'batonnets', 'beignets', 'fish sticks', 'breaded', 'sauce'], 90, 200],
  ['Pavés de saumon surgelés (ou frais « pour sushi »)', ['saumon', 'salmon', 'pave saumon', 'paves saumon'], ['fume', 'fumes', 'smoked', 'rillettes', 'tartare', 'gravlax', 'pate', 'terrine', 'oeufs', 'sauce'], 200, 130],
  ['Crevettes décortiquées surgelées', ['crevette', 'crevettes', 'shrimp', 'shrimps', 'prawn', 'prawns', 'gambas'], ['chips', 'beignets'], 95, 180],
  ['Crème légère 15 %', ['creme legere', 'creme fraiche', 'creme liquide', 'creme epaisse', 'cream'], ['glacee', 'dessert', 'desserts', 'chocolat', 'caramel', 'brulee', 'ice', 'cheese', 'coco'], 165, 50],
  ['Riz basmati', ['riz', 'rice'], ['gateau', 'galettes', 'lait', 'vinaigre', 'vinegar', 'cantonais', 'cakes', 'milk', 'noodles'], 360, 100],
  ['Lentilles vertes', ['lentille', 'lentilles', 'lentils'], [], 330, 90],
  ['Brocolis surgelés', ['brocoli', 'brocolis', 'broccoli'], [], null, null],
  ['Haricots verts surgelés', ['haricots verts', 'haricot vert', 'green beans'], [], null, null],
  ['Épinards surgelés', ['epinard', 'epinards', 'spinach'], [], 30, 100],
  ['Petits pois surgelés', ['petits pois', 'petit pois', 'green peas', 'peas'], ['carottes', 'carrots'], 80, 80],
  ['Champignons', ['champignon', 'champignons', 'mushroom', 'mushrooms'], ['sauce', 'veloute', 'soupe'], null, null],
  ['Lait de coco léger', ['lait coco', 'coconut milk', 'creme coco'], ['boisson', 'drink'], 100, 100],
  ["Huile d'olive", ['huile olive', 'olive oil', 'olive oils'], ['thon', 'tuna', 'sardine', 'sardines', 'maquereau', 'maquereaux', 'anchois', 'sechees', 'artichauts', 'chips'], null, null],
  ['Huile de sésame', ['huile sesame', 'sesame oil'], ['thon', 'tuna', 'sardine', 'sardines', 'chips'], null, null],
  ['Sauce soja salée', ['sauce soja', 'soy sauce', 'soy sauces', 'shoyu'], ['sucree', 'sweet', 'lait', 'boisson', 'yaourt', 'dessert'], null, null],
  ['Miel', ['miel', 'honey', 'honeys'], ['pain epices', 'bonbons'], null, null],
  ['Moutarde', ['moutarde', 'mustard', 'mustards'], [], null, null],
  ['Ketchup', ['ketchup'], [], null, null],
  ['Mayonnaise légère', ['mayonnaise', 'mayo', 'mayonnaises'], [], 330, 20],
  ['Concentré de tomate', ['concentre tomate', 'double concentre', 'tomato paste', 'triple concentre'], [], null, null],
  ['Vinaigre balsamique', ['balsamique', 'balsamic'], ['creme'], null, null],
  ['Vinaigre de riz', ['vinaigre riz', 'rice vinegar'], [], null, null],
  ['Câpres', ['capre', 'capres', 'caper', 'capers'], [], null, null],
  ['Cornichons', ['cornichon', 'cornichons', 'gherkin', 'gherkins', 'pickles'], [], null, null],
  ['Olives', ['olive', 'olives'], ['huile', 'oil', 'oils', 'tapenade'], null, null],
  ['Ail', ['ail', 'garlic'], ['fromage', 'cheese', 'fines herbes', 'saucisson', 'sauce', 'pain'], null, null],
  ['Paprika doux et fumé', ['paprika'], ['chips', 'sauce'], null, null],
  ['Cumin', ['cumin'], [], null, null],
  ['Curry et curcuma', ['curry', 'curcuma', 'turmeric'], ['sauce', 'plat', 'poulet', 'chicken', 'ketchup'], null, null],
  ['Piment en poudre', ['piment', 'chili', 'cayenne', 'espelette'], ['sauce', 'con carne', 'huile'], null, null],
  ['Origan et herbes de Provence', ['origan', 'herbes provence', 'oregano'], [], null, null],
  ['Ciboulette et persil surgelés', ['ciboulette', 'persil', 'chives', 'parsley'], ['fromage', 'cheese'], null, null],
  ['Sel et poivre', ['sel', 'poivre', 'salt', 'black pepper'], ['poivron', 'bell', 'chips', 'cacahuete', 'beurre'], null, null],
  ['Chapelure', ['chapelure', 'breadcrumbs', 'panure'], [], null, null],
  ['Graines de sésame', ['graines sesame', 'sesame seeds', 'sesame'], ['huile', 'oil', 'pain', 'bread'], null, null],
  ['Beurre', ['beurre', 'butter', 'butters'], ['cacahuete', 'peanut', 'biscuit', 'biscuits', 'petit beurre', 'sable', 'croissant'], null, null],
  ['Lait demi-écrémé', ['lait', 'milk', 'milks'], ['coco', 'coconut', 'chocolat', 'amande', 'soja', 'avoine', 'concentre', 'poudre', 'riz', 'fromage', 'yaourt', 'chocolate'], null, null],
  ["Flocons d'avoine", ['flocons avoine', 'avoine', 'oat flakes', 'rolled oats', 'oats', 'porridge'], ['lait', 'boisson', 'drink', 'biscuit', 'biscuits'], null, null],
  ['Beurre de cacahuète', ['beurre cacahuete', 'beurre cacahuetes', 'peanut butter', 'peanut butters', 'pate cacahuete'], [], null, null],
  ['Chocolat noir 70 %', ['chocolat noir', 'dark chocolate', 'dark chocolates', 'chocolat 70'], ['lait', 'blanc', 'pate tartiner', 'biscuit', 'biscuits'], null, null],
  ['Compotes sans sucre ajouté', ['compote', 'compotes', 'puree pomme', 'applesauce', 'apple compote'], [], null, null],
  ['Fruits rouges surgelés', ['fruits rouges', 'framboise', 'framboises', 'myrtille', 'myrtilles', 'mures', 'berries', 'red fruits'], ['confiture', 'yaourt', 'skyr', 'jus', 'sirop', 'biscuit'], null, null],
];
const REGLE = new Map(REGLES.map((r) => [r[0], r]));
const contient = (texte, expr) => norm(expr).trim().split(' ').every((m) => texte.includes(' ' + m + ' '));

/** Classe les articles de la liste pour ce produit. Renvoie [{art, score}] du meilleur au moins bon. */
function classer(prod, articles) {
  const nom = norm(`${prod.nom} ${prod.generique}`), tout = norm(`${prod.nom} ${prod.generique} ${prod.categories}`);
  const res = [];
  for (const art of articles) {
    const r = REGLE.get(art.nom);
    if (!r) continue;
    if (r[2].some((x) => contient(nom, x))) continue;
    let score = 0;
    for (const m of r[1]) {
      const mots = norm(m).trim().split(' ').length;
      if (contient(nom, m)) score += 2 + mots;
      else if (contient(tout, m)) score += 1 + mots / 2;
    }
    if (score > 0) res.push({ art, score });
  }
  return res.sort((a, b) => b.score - a.score);
}

/** Verdict calories par rapport au plan. */
function verdict(prod, nomArticle) {
  const r = REGLE.get(nomArticle);
  if (!r || !r[3] || prod.kcal100 == null) return null;
  const [, , , ref, portion] = r;
  if (prod.kcal100 > ref * 1.25 && prod.kcal100 - ref >= 15) {
    const plus = Math.round((prod.kcal100 - ref) * (portion || 100) / 100);
    return { ok: false, txt: portion ? `+${plus} kcal sur ta portion` : 'Plus calorique que prévu', detail: `${prod.kcal100} kcal pour 100 g au lieu d'environ ${ref}${portion ? ` (portion de ${portion} g)` : ''}. Cherche une version plus légère si tu peux.` };
  }
  return { ok: true, txt: 'Dans le plan', detail: `${prod.kcal100} kcal pour 100 g, prévu environ ${ref}.` };
}

/* ---------- Son et vibration ---------- */
let audio = null;
function bip(ok = true) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = ok ? 1320 : 440; o.type = 'sine';
    g.gain.setValueAtTime(0.0001, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, audio.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + (ok ? 0.12 : 0.25));
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.3);
  } catch { /* pas de son */ }
  try { navigator.vibrate?.(ok ? 60 : [40, 60, 40]); } catch { /* pas de vibration */ }
}

/* ---------- Lecture des codes (ZXing, chargé à la demande) ---------- */
let lecteur = null, occupe = false, dernierCode = '', dernierA = 0, reprise = 0;
function chargerZXing() {
  if (window.ZXing) return Promise.resolve();
  return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = '/vendor/zxing.min.js'; s.onload = ok; s.onerror = ko; document.head.append(s); });
}
async function demarrerCamera() {
  const msg = $('scanMsg');
  if (!navigator.mediaDevices?.getUserMedia) { msg.textContent = "L'appareil photo n'est pas disponible ici : tape le code en dessous."; return; }
  try {
    await chargerZXing();
    // Pas d'indices de format : avec eux, cette version de ZXing ne lit plus rien. Les codes non alimentaires sont écartés dans traiter().
    lecteur = new window.ZXing.BrowserMultiFormatReader(null, 250);
    await lecteur.decodeFromConstraints({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }, $('scanVideo'), (res) => {
      if (!res || occupe) return;
      const code = res.getText();
      if (code === dernierCode && Date.now() - dernierA < 4000) return;
      dernierCode = code; dernierA = Date.now();
      void traiter(code);
    });
    msg.textContent = "Vise le code-barres d'un article";
  } catch (e) {
    msg.textContent = e?.name === 'NotAllowedError'
      ? "Accès à l'appareil photo refusé. Autorise-le dans Réglages → Safari → Appareil photo, ou tape le code en dessous."
      : "Impossible d'ouvrir l'appareil photo : tape le code en dessous.";
  }
}
function arreterCamera() { try { lecteur?.reset(); } catch { /* déjà arrêté */ } lecteur = null; }

/* ---------- Progression (le côté « jeu ») ---------- */
function progression() {
  const e = PC.etat(), arts = PC.articlesCourses().filter((a) => !a.placard), faits = arts.filter((a) => e.coches[a.id]).length;
  $('scanProgres').innerHTML = `<b>${faits} sur ${arts.length}</b> articles dans le panier`;
  $('scanJauge').style.width = (arts.length ? faits / arts.length * 100 : 0) + '%';
  return { faits, total: arts.length };
}

/* ---------- Traitement d'un code ---------- */
async function traiter(code) {
  if (!/^\d{8,14}$/.test(code)) return;
  occupe = true; clearTimeout(reprise);
  $('scanViseur').classList.add('lu'); setTimeout(() => $('scanViseur').classList.remove('lu'), 500);
  const res = $('scanRes');
  res.innerHTML = `<div class="scarte"><p class="petit">Code ${esc(code)}</p><p>Recherche du produit…</p></div>`;
  let prod;
  try {
    const r = await fetch('/api/produit/' + code, { cache: 'no-store' });
    prod = await r.json();
    if (!r.ok) throw new Error(prod.erreur || 'http');
  } catch {
    bip(false);
    res.innerHTML = `<div class="scarte"><p><b>Pas de réseau ou service indisponible.</b></p><p class="petit">Coche l'article à la main pour l'instant.</p>${boutonSuivant()}</div>`;
    return;
  }
  const e = PC.etat(), arts = PC.articlesCourses(), appris = e.produits?.[code];
  let art = appris ? arts.find((a) => a.nom === appris.item) : null, auto = !!art, choix = [];
  if (!art && prod.trouve) {
    choix = classer(prod, arts);
    if (choix.length && (choix.length === 1 || choix[0].score >= choix[1].score + 1.5)) { art = choix[0].art; auto = true; }
  }
  bip(!!art || prod.trouve);
  afficher(code, prod, art, auto, choix.map((c) => c.art));
}

function boutonSuivant() { return `<button type="button" class="gros" data-scan="suivant" style="margin-top:14px">Continuer</button>`; }
const badge = (n) => n ? `<span class="ns-ligne">Nutri-Score <span class="ns ns-${n}">${n.toUpperCase()}</span></span>` : '';
const POIS = '<svg class="pois" viewBox="0 0 48 48" aria-hidden="true"><path d="M27.5 6.5c-2 0-3.6 1-4.6 2.6C13.6 9.6 6.5 16.6 6.5 25.5 6.5 35 14.4 42 24 42s17.5-7 17.5-16.5c0-8.3-5.6-15.1-13.1-16.6.2-.8.2-1.6-.9-2.4z"/><path d="M22.9 9.1c3.6 3.6 5.2 9.6 3.6 15.8M29.2 12c3 4 4.1 9.6 2.6 14.8"/></svg>';
const ALERTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.8 2.8 19.8h18.4z"/><path d="M12 10v4.4M12 17.2v.1"/></svg>';
const OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/></svg>';
const vignette = (prod) => `<span class="vignette">${/^https:\/\/images\.openfoodfacts\.org\//.test(prod.image || '') ? `<img src="${esc(prod.image)}" alt="" onerror="this.remove()">` : ''}${POIS}</span>`;

function afficher(code, prod, art, auto, suggestions) {
  const e = PC.etat(), res = $('scanRes');
  const titre = prod.trouve ? `<div class="produit">${vignette(prod)}<div><p class="pnom">${esc(prod.nom || 'Produit sans nom')}</p>${badge(prod.nutriscore)}</div></div><p class="petit">${esc([prod.marque, prod.quantite].filter(Boolean).join(' · '))}${prod.kcal100 != null ? ` · ${prod.kcal100} kcal / 100 g` : ''}${prod.prot100 != null ? ` · ${String(prod.prot100).replace('.', ',')} g de protéines` : ''}</p>`
    : `<div class="produit">${vignette({})}<div><p class="pnom">Produit inconnu d'Open Food Facts</p><p class="petit">Code ${esc(code)}. Dis-moi quel article c'est, l'appli s'en souviendra.</p></div></div>`;
  let h = `<div class="scarte" data-neuf>${titre}`;
  if (art) {
    const deja = !!e.coches[art.id];
    if (!deja) PC.agir({ t: 'coche', id: art.id, on: true });
    if (!e.produits?.[code] || e.produits[code].item !== art.nom) PC.agir({ t: 'produit', ean: code, item: art.nom, nom: prod.nom || '', kcal100: prod.kcal100 ?? null });
    const v = prod.trouve ? verdict(prod, art.nom) : null;
    h += `<p class="coche${deja ? ' deja' : ''}">${deja ? 'Déjà dans le panier' : 'Coché'} : <b>${esc(art.nom)}</b>${art.placard ? ' (placard)' : ''}</p>`;
    if (v) h += `<p class="verdict ${v.ok ? 'ok' : 'ko'}">${v.ok ? OK : ALERTE}<span><b>${esc(v.txt)}</b><small>${esc(v.detail)}</small></span></p>`;
    h += `${boutonSuivant()}<div class="ligne-btn" style="justify-content:center"><button type="button" class="btn lien" data-scan="corriger" data-code="${esc(code)}" data-id="${esc(art.id)}" data-deja="${deja ? 1 : 0}">Ce n'est pas ça</button></div>`;
  } else {
    h += choixArticles(code, suggestions);
  }
  h += '</div>';
  res.innerHTML = h;
  res.dataset.prod = JSON.stringify(prod);
  const { faits, total } = progression();
  if (art && faits === total && total) {
    const couleurs = ['#FF694D', '#F7F7F7', '#FFD24D', '#7cd497'];
    const confettis = Array.from({ length: 18 }, (_, i) => `<i style="left:${4 + i * 5.3}%;background:${couleurs[i % 4]};animation-delay:${(i % 6) * 0.08}s"></i>`).join('');
    $('scanRes').insertAdjacentHTML('afterbegin', `<div class="bravo">${confettis}<img class="mascotte" src="/mascotte/mascotte-bravo.webp" alt="" width="96" height="96">Liste complète ! Bravo, vous êtes au top.</div>`);
    bip(true); setTimeout(() => bip(true), 160);
  }
  else if (art && !e.coches[art.id] && (!prod.trouve || verdict(prod, art.nom)?.ok !== false)) reprise = setTimeout(() => reprendre(), 2600);
}

function choixArticles(code, suggestions) {
  const e = PC.etat(), arts = PC.articlesCourses(), restant = arts.filter((a) => !e.coches[a.id]);
  const sugg = suggestions.slice(0, 3);
  let h = sugg.length ? `<p><b>C'est lequel de ta liste ?</b></p><div class="sugg">${sugg.map((a) => `<button type="button" class="btn" data-scan="choisir" data-code="${esc(code)}" data-nom="${esc(a.nom)}">${esc(a.nom)}</button>`).join('')}</div>` : `<p><b>Je ne le trouve pas dans ta liste.</b></p>`;
  h += `<label class="petit">Autre article<select data-scan-select data-code="${esc(code)}"><option value="">Choisir…</option>${restant.map((a) => `<option value="${esc(a.nom)}">${esc(a.nom)}${a.placard ? ' (placard)' : ''}</option>`).join('')}</select></label>`;
  h += `${boutonSuivant()}<div class="ligne-btn" style="justify-content:center"><button type="button" class="btn lien" data-scan="hors" data-code="${esc(code)}">Pas dans la liste</button></div>`;
  return h;
}

function reprendre() {
  clearTimeout(reprise);
  occupe = false; dernierCode = '';
  $('scanRes').innerHTML = '';
  $('scanCode').value = '';
  progression();
}

function choisir(code, nom) {
  const prod = JSON.parse($('scanRes').dataset.prod || '{}'), art = PC.articlesCourses().find((a) => a.nom === nom);
  if (!art) return;
  PC.agir({ t: 'produit', ean: code, item: art.nom, nom: prod.nom || '', kcal100: prod.kcal100 ?? null });
  afficher(code, prod, art, false, []);
}

/* ---------- Événements ---------- */
const dlg = $('dScan');
function ouvrir() {
  occupe = false; dernierCode = ''; $('scanRes').innerHTML = ''; $('scanCode').value = '';
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); void audio.resume(); } catch { /* pas de son */ }
  progression();
  dlg.showModal();
  void demarrerCamera();
}
function fermer() { clearTimeout(reprise); arreterCamera(); if (dlg.open) dlg.close(); PC.rendre(); }

document.addEventListener('click', (ev) => {
  if (ev.target.closest('#btnScan')) return ouvrir();
  const b = ev.target.closest('[data-scan]');
  if (!b) return;
  const d = b.dataset;
  if (d.scan === 'suivant') reprendre();
  else if (d.scan === 'choisir') choisir(d.code, d.nom);
  else if (d.scan === 'hors') { PC.agir({ t: 'produit', ean: d.code, item: '', nom: '', kcal100: null }); PC.toast('Noté : pas dans la liste'); reprendre(); }
  else if (d.scan === 'corriger') {
    clearTimeout(reprise);
    if (d.deja !== '1') PC.agir({ t: 'coche', id: d.id, on: false });
    const prod = JSON.parse($('scanRes').dataset.prod || '{}');
    const sugg = prod.trouve ? classer(prod, PC.articlesCourses()).map((c) => c.art).filter((a) => a.id !== d.id) : [];
    $('scanRes').querySelector('.scarte').innerHTML = `<div class="produit">${vignette(prod)}<div><p class="pnom">${esc(prod.nom || 'Produit')}</p></div></div>` + choixArticles(d.code, sugg);
  }
});
document.addEventListener('change', (ev) => { const s = ev.target.closest('[data-scan-select]'); if (s?.value) choisir(s.dataset.code, s.value); });
$('fScanCode').addEventListener('submit', (ev) => { ev.preventDefault(); const c = $('scanCode').value.replace(/\D/g, ''); if (c.length >= 8) { dernierCode = c; dernierA = Date.now(); void traiter(c); } });
$('scanFermer').addEventListener('click', fermer);
dlg.addEventListener('close', () => { clearTimeout(reprise); arreterCamera(); PC.rendre(); });
dlg.addEventListener('cancel', () => arreterCamera());
document.addEventListener('visibilitychange', () => { if (document.hidden && dlg.open) fermer(); });

/* Pour les tests */
window.PoidsChicheScan = { classer, verdict, REGLES };
}
