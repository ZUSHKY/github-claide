// Gardiens des dimensions : un grand esprit veille au loin sur chaque monde et salue Kõra quand il passe.
// 0 grand renard blanc · 1 tengu des nuées · 2 tortue-île · 3 cerf d'automne · 4 lanterne aux mille ans
// 5 chouette des neiges · 6 lièvre de la lune · 7 la Grande Tempête (monde secret).
// Chaque gardien : un corps fusionné (couleurs peintes), quelques pièces animées et des yeux lumineux.
import * as THREE from 'three';
import { mix, M, along, part, merge, taper, flat, mirrorX, BALL, BALL_LO } from './fauna.js';

const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, emissive: 0x18100c });
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const rand = (a, b) => a + Math.random() * (b - a);

// Petit outil : un groupe animé (pivot) avec ses pièces fusionnées.
function piece(parts, glow = []) {
  const g = new THREE.Group();
  if (parts.length) g.add(new THREE.Mesh(merge(parts), mat));
  if (glow.length) g.add(new THREE.Mesh(merge(glow), glowMat));
  return g;
}
const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n).translate(0, h / 2, 0);
const fluff = (L, x, y, z, r, c) => part(L, BALL, c, M(x, y, z, 0, 0, 0, r, r * 0.85, r));

// ---------- 0 · Grand renard blanc d'Inari ----------
function fox() {
  const WHITE = 0xf6f2ea, RED = 0xd8302a;
  const body = [], head = [], hg = [], tails = [];
  part(body, BALL, (x, y) => mix(WHITE, 0xd8d0c8, -y / 10), M(0, 9, -2, 0, 0, 0, 6, 9, 6));            // torse assis
  part(body, BALL, WHITE, M(0, 4, -4, 0, 0, 0, 7.5, 5, 7));                                             // hanches
  for (const k of [-1, 1]) {
    part(body, taper([[k * 2.2, 8, 2], [k * 2.4, 3, 3], [k * 2.4, 0.5, 3.5]], 1.4, 1.1, 8, 6), WHITE);  // pattes avant
    part(body, BALL, WHITE, M(k * 2.4, 0.6, 4.2, 0, 0, 0, 1.5, 0.8, 2));
    part(body, BALL, WHITE, M(k * 5, 2, -3, 0, 0, 0, 3, 3, 4));                                         // cuisses
  }
  part(body, new THREE.TorusGeometry(4.2, 0.9, 8, 24), RED, M(0, 14.5, 0, Math.PI / 2 - 0.25, 0, 0));    // bavoir rouge
  part(body, cone(4.5, 4, 16), (x, y) => (y < 3.4 ? RED : 0xe8b040), M(0, 10.5, 1.2, Math.PI + 0.25, 0, 0));
  // Tête (pivot au cou)
  part(head, BALL, WHITE, M(0, 2.5, 0.5, 0, 0, 0, 3.6, 3.2, 3.6));
  part(head, BALL, (x, y) => (y < 1.6 ? 0xfaf6f0 : WHITE), M(0, 1.8, 3.8, 0, 0, 0, 1.6, 1.4, 3));       // museau
  part(head, BALL_LO, 0x1a1414, M(0, 2.2, 6.6, 0, 0, 0, 0.5, 0.4, 0.4));                                 // truffe
  for (const k of [-1, 1]) {
    part(head, cone(1.5, 4.5, 8), (x, y) => (y > 1.5 && Math.abs(x) < 0.7 ? 0xd85a4a : WHITE), M(k * 2, 5, -0.5, -0.15, 0, k * -0.3));   // oreilles
    part(head, taper([[k * 1.2, 3.4, 2.2], [k * 2.4, 4.2, 0.5], [k * 2.9, 4.8, -1]], 0.35, 0.1, 6, 6), RED);   // marques rouges
    part(hg, BALL, (x, y) => mix(0xfff0a0, 0xffb020, 1 - y * 0.2), M(k * 1.5, 3.4, 2.9, 0, 0, 0, 0.55, 0.32, 0.4));   // yeux en amande
  }
  // Trois grandes queues touffues (pivot à la base)
  for (let i = 0; i < 3; i++) {
    const L = [], a = (i - 1) * 0.7;
    const pts = [[0, 0, 0], [Math.sin(a) * 4, 5, -3], [Math.sin(a) * 7, 12, -4], [Math.sin(a) * 8, 18, -2]];
    part(L, taper(pts, 2.4, 1.6, 10, 16), (x, y) => (y > 15 ? 0xfff8f0 : WHITE));
    part(L, BALL, (x, y) => mix(WHITE, 0xffe0c0, 0.3), M(Math.sin(a) * 8, 18.5, -2, 0, 0, 0, 2, 2.6, 2));
    const t = piece(L); t.position.set(0, 3, -9); tails.push(t);
  }
  const root = new THREE.Group();
  const neck = piece(head, hg); neck.position.set(0, 16, 1);
  root.add(piece(body), neck, ...tails);
  return {
    root, height: 26, yOff: -6,
    update(t, r) {
      tails.forEach((q, i) => { q.rotation.z = Math.sin(t * 0.9 + i * 1.3) * (0.18 + r * 0.25); q.rotation.x = Math.sin(t * 0.7 + i) * 0.08; });
      neck.rotation.z = r * 0.25 * Math.sin(Math.min(1, r) * Math.PI);
      neck.rotation.x = -0.1 + r * 0.2;
      neck.children[1].scale.setScalar(1 + r * 0.5);
    },
  };
}

// ---------- 1 · Tengu des nuées ----------
function tengu() {
  const RED = 0xc8302a, BLACK = 0x1a1414;
  const face = [], fg = [], wingsL = [], clouds = [];
  part(face, BALL, (x, y) => mix(RED, 0x9a1a18, -y / 8), M(0, 0, 0, 0, 0, 0, 6, 7, 5.5));
  part(face, taper([[0, 0.5, 4.5], [0, 0.8, 8], [0, 1.4, 11.5]], 1.6, 0.6, 10, 8), RED);               // long nez
  for (const k of [-1, 1]) {
    part(face, taper([[k * 1, 3, 4.6], [k * 3, 4.2, 4.2], [k * 4.6, 3.6, 3.2]], 0.8, 0.3, 6, 6), 0xf0ece4);   // sourcils blancs
    part(fg, BALL, 0xffe070, M(k * 2.2, 2, 4.6, 0, 0, 0, 0.9, 0.6, 0.4));
    part(fg, BALL_LO, 0x1a0a06, M(k * 2.2, 2, 4.95, 0, 0, 0, 0.35, 0.35, 0.2));
  }
  part(face, taper([[-3, -3.6, 4], [0, -4.8, 4.8], [3, -3.6, 4]], 0.5, 0.5, 6, 8), 0x5a1010);            // bouche
  for (let i = 0; i < 9; i++) {                                                                          // barbe blanche
    const a = (i / 8 - 0.5) * 2.4;
    part(face, cone(1.1, 6, 6), 0xf4f0ea, along(Math.sin(a) * 4, -4.5, Math.cos(a) * 3.5, Math.sin(a) * 0.4, -1, 0.3));
  }
  part(face, cone(2, 3, 6), BLACK, M(0, 6.6, 0.8, -0.2));                                                // tokin (petit chapeau)
  for (let i = 0; i < 7; i++) fluff(face, rand(-5, 5), 4 + rand(0, 2), rand(-4, -1), 2.6, BLACK);       // cheveux
  // Ailes noires en éventail (une plume = une lame)
  for (let i = 0; i < 7; i++) {
    const a = 0.2 + i * 0.22;
    part(wingsL, flat([[0, 1.2], [11, 1], [14, -0.4], [11, -1.2], [0, -1]], 0.3).rotateX(Math.PI / 2),
      (x) => mix(0x2a2420, 0x0e0a0a, x / 14), M(0, 0, 0, 0, 0, a));
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    part(clouds, BALL, (x, y) => mix(0xffffff, 0xd8e0f0, -y / 6), M(Math.cos(a) * 9, -9 + rand(-1, 1), Math.sin(a) * 6, 0, 0, 0, rand(4, 6), rand(2.5, 3.5), rand(4, 6)));
  }
  const root = new THREE.Group(), head = piece(face, fg);
  const wl = piece(wingsL), wr = piece(wingsL.map(mirrorX));
  wl.position.set(-4, 2, -3); wr.position.set(4, 2, -3);
  wl.rotation.y = 0.4; wr.rotation.y = -0.4;
  head.position.y = 2;
  root.add(head, wl, wr, piece(clouds));
  return {
    root, height: 20, yOff: 6,
    update(t, r) {
      head.rotation.x = Math.sin(t * 0.6) * 0.05 + r * 0.3 * Math.sin(Math.min(1, r) * Math.PI);
      head.position.y = 2 + Math.sin(t * 0.8) * 0.8;
      const f = Math.sin(t * 1.2) * 0.12 + r * 0.25;
      wl.rotation.z = -f; wr.rotation.z = f;
      head.children[1].scale.setScalar(1 + r * 0.6);
    },
  };
}

// ---------- 2 · Tortue-île ----------
function turtle() {
  const SHELL = 0x3a5a3a, SKIN = 0x6a8a6a;
  const body = [], headL = [], hg = [], flips = [];
  part(body, BALL, (x, y, z) => (y > 0 ? (Math.sin(x * 0.6) * Math.sin(z * 0.6) > 0.35 ? 0x2a4a30 : SHELL) : 0xc8b884), M(0, 0, 0, 0, 0, 0, 14, 5, 17));
  part(body, new THREE.TorusGeometry(14.2, 1, 6, 40), 0x8a7a4a, M(0, -0.5, 0, Math.PI / 2, 0, 0, 1, 1.2, 1));
  // Petite île sur la carapace : rochers, pin et torii
  part(body, BALL, 0x6a6a5a, M(2, 5, -2, 0, 0.5, 0, 5, 2.5, 4));
  part(body, BALL, 0x4a7a3a, M(-3, 4.6, 3, 0, 0, 0, 5, 1.8, 5));
  part(body, taper([[-3, 5, 3], [-3.4, 10, 3], [-2.6, 14, 3.4]], 0.5, 0.3, 6, 6), 0x5a3a24);
  for (let i = 0; i < 3; i++) part(body, BALL, 0x2e5a2e, M(-3 + rand(-1, 1), 12 + i * 1.6, 3 + rand(-1, 1), 0, 0, 0, 3 - i * 0.6, 1, 3 - i * 0.6));
  for (const k of [-1, 1]) part(body, new THREE.CylinderGeometry(0.25, 0.3, 4, 8), 0xd8302a, M(4 + k * 1.4, 7.5, -4));
  part(body, new THREE.BoxGeometry(4.4, 0.4, 0.6), 0xd8302a, M(4, 9.2, -4));
  part(body, new THREE.BoxGeometry(5, 0.4, 0.7), 0x1a1414, M(4, 9.7, -4));
  part(headL, BALL, SKIN, M(0, 0, 3, 0, 0, 0, 3.4, 2.8, 4.4));
  part(headL, BALL, SKIN, M(0, -0.6, -1, 0, 0, 0, 2.6, 2.2, 3));
  for (const k of [-1, 1]) part(hg, BALL, 0xfff0a0, M(k * 2.2, 0.8, 5, 0, 0, 0, 0.5, 0.5, 0.4));
  for (const [x, z, s] of [[-1, 1, 1], [1, 1, 1], [-1, -1, 0.7], [1, -1, 0.7]]) {
    const L = [];
    part(L, BALL, SKIN, M(x * 4, 0, 0, 0, 0, 0, 7 * s, 1, 3 * s));
    const f = piece(L); f.position.set(x * 11, -2, z * 10); flips.push(f);
  }
  const root = new THREE.Group(), head = piece(headL, hg);
  head.position.set(0, 0, 17);
  root.add(piece(body), head, ...flips);
  return {
    root, height: 18, yOff: -4,
    update(t, r) {
      flips.forEach((f, i) => { f.rotation.z = Math.sin(t * 1.1 + (i % 2) * Math.PI) * 0.35; f.rotation.y = Math.sin(t * 1.1 + i) * 0.2; });
      head.rotation.x = -r * 0.4 + Math.sin(t * 0.5) * 0.05;
      head.position.z = 17 + r * 2;
      root.rotation.z = Math.sin(t * 0.4) * 0.03;
      head.children[1].scale.setScalar(1 + r * 0.6);
    },
  };
}

// ---------- 3 · Cerf d'automne ----------
function deer() {
  const FUR = 0xb8743a, BELLY = 0xf0dcc0;
  const body = [], headL = [], hg = [];
  part(body, BALL, (x, y, z) => (y < -1.5 ? BELLY : Math.sin(x * 2) * Math.sin(z * 1.4) > 0.7 && y > 0.5 ? 0xf6ead8 : FUR), M(0, 14, 0, 0, 0, 0, 4, 4, 8.5));
  for (const [x, z] of [[-2, 5.5], [2, 5.5], [-2, -5.5], [2, -5.5]]) {
    part(body, taper([[x, 13, z], [x, 7, z + 0.6], [x, 0.5, z]], 1.1, 0.5, 7, 6), FUR);
    part(body, BALL_LO, 0x2a1a14, M(x, 0.4, z, 0, 0, 0, 0.6, 0.5, 0.7));
  }
  part(body, taper([[0, 16, 6.5], [0, 20, 8.5], [0, 23, 9.5]], 2.2, 1.5, 8, 6), FUR);                  // cou
  part(body, BALL, 0xfff8f0, M(0, 15.5, -8.6, 0, 0, 0, 1.2, 1.6, 0.8));                                  // queue blanche
  part(headL, BALL, FUR, M(0, 0, 1, 0, 0, 0, 1.8, 1.8, 2.6));
  part(headL, BALL, (x, y) => (y < -0.4 ? BELLY : FUR), M(0, -0.6, 3.6, 0, 0, 0, 1.1, 1.1, 1.8));
  part(headL, BALL_LO, 0x1a1414, M(0, -0.4, 5.3, 0, 0, 0, 0.4, 0.35, 0.3));
  for (const k of [-1, 1]) {
    part(headL, BALL, FUR, M(k * 2.2, 1.2, 0.2, 0, 0, k * 0.6, 1.4, 0.5, 0.8));                        // oreilles
    part(hg, BALL, 0x2a1a10, M(k * 1.3, 0.5, 2.6, 0, 0, 0, 0.42, 0.45, 0.35));
    part(hg, BALL_LO, 0xffffff, M(k * 1.4, 0.7, 2.9, 0, 0, 0, 0.12));
    // Bois ramifiés
    const pts = [[k * 0.8, 1.6, 0.4], [k * 2.6, 4.5, -0.6], [k * 4, 7.5, -0.2], [k * 4.4, 10, 0.8]];
    part(headL, taper(pts, 0.38, 0.12, 6, 12), 0xe8d8b8);
    for (const [i, dx, dy, dz] of [[1, 1.2, 2, 1.4], [2, -1, 2.2, 1.2], [2, 1.6, 1.4, -1]]) {
      const b = pts[i];
      part(headL, taper([b, [b[0] + k * dx, b[1] + dy, b[2] + dz]], 0.22, 0.08, 5, 4), 0xe8d8b8);
    }
  }
  const root = new THREE.Group(), head = piece(headL, hg);
  head.position.set(0, 24, 10);
  root.add(piece(body), head);
  return {
    root, height: 34, yOff: -8,
    update(t, r) {
      head.rotation.x = 0.2 - r * 0.5 + Math.sin(t * 0.5) * 0.05;
      head.rotation.y = Math.sin(t * 0.3) * 0.15 + r * 0.3;
      head.children[1].scale.setScalar(1 + r * 0.4);
    },
  };
}

// ---------- 4 · Lanterne aux mille ans (chōchin-obake) ----------
function lantern() {
  const PAPER = 0xf6d8a8;
  const body = [], eyeL = [], tongueL = [];
  const prof = [];
  for (let i = 0; i <= 16; i++) { const y = -9 + i * 18 / 16; prof.push(new THREE.Vector2(Math.cos((y / 9) * Math.PI / 2) * 7.5 + 0.8, y)); }
  const lathe = new THREE.LatheGeometry(prof, 28);
  part(body, lathe, (x, y, z) => {
    if (Math.abs(((y + 9) % 1.6) - 0.8) < 0.12) return 0x8a5a2a;            // baleines de bambou
    if (z > 0 && Math.abs(x) < 3.4 && y > -1 && y < 6) return PAPER;         // zone du visage (claire)
    return mix(PAPER, 0xf09a4a, Math.abs(y) / 10 + 0.15);
  });
  part(body, new THREE.CylinderGeometry(3, 3.4, 1.4, 20), 0x1a1414, M(0, 9.4, 0));
  part(body, new THREE.CylinderGeometry(3.2, 3, 1.4, 20), 0x1a1414, M(0, -9.4, 0));
  part(body, taper([[0, 10, 0], [0, 13, 0], [1, 16, 0]], 0.3, 0.3, 5, 6), 0x2a1a10);
  // Bouche déchirée
  part(body, BALL, 0x5a0a14, M(0, -2.5, 6.9, 0, 0, 0, 3.2, 1.6, 1.2));
  for (let i = 0; i < 4; i++) part(body, cone(0.35, 0.9, 5), 0xfffbef, M(-1.8 + i * 1.2, -1.3, 7.5, Math.PI));
  part(eyeL, BALL, 0xfff4d0, M(0, 0, 0, 0, 0, 0, 2.2, 2, 1));
  part(eyeL, BALL_LO, 0x1a0a06, M(0, 0, 0.9, 0, 0, 0, 0.9, 1.1, 0.4));
  part(tongueL, taper([[0, 0, 0], [0.4, -2, 1.5], [0, -5, 1.6], [-0.6, -7, 0.8]], 1.1, 0.5, 8, 10), 0xd84a5a);
  const root = new THREE.Group(), eye = new THREE.Group(), tongue = piece(tongueL);
  eye.add(new THREE.Mesh(merge(eyeL), glowMat));
  eye.position.set(0, 3.2, 7.4);
  tongue.position.set(0, -3, 7.6);
  root.add(piece(body), eye, tongue);
  return {
    root, height: 26, yOff: 8,
    update(t, r) {
      root.rotation.z = Math.sin(t * 0.7) * 0.06;
      root.position.y += Math.sin(t * 0.9) * 1.2;
      const blink = (Math.sin(t * 0.8) > 0.97 || (r > 0.2 && r < 0.4)) ? 0.1 : 1;
      eye.scale.set(1 + r * 0.3, blink * (1 + r * 0.3), 1);
      tongue.rotation.z = Math.sin(t * (2 + r * 8)) * (0.15 + r * 0.4);
      tongue.rotation.x = r * 0.5;
    },
  };
}

// ---------- 5 · Chouette des neiges ----------
function owl() {
  const W = 0xf8f8fa;
  const body = [], headL = [], hg = [], wingL = [];
  part(body, BALL, (x, y, z) => (Math.sin(x * 1.3 + y * 2) > 0.85 && z > 0 ? 0x8a8a9a : W), M(0, 9, 0, 0, 0, 0, 7, 9.5, 6.5));
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) part(body, cone(0.35, 1.8, 5), 0x3a3030, M(k * (1 + i * 0.8), 0.3, 3.2, Math.PI / 2 + 0.3, 0, 0));
  part(body, BALL, 0x6a5a4a, M(0, -0.5, 0, 0, 0, 0, 8, 1.5, 4));                                         // branche
  part(headL, BALL, W, M(0, 0, 0, 0, 0, 0, 5.4, 4.6, 5));
  for (const k of [-1, 1]) {
    part(headL, BALL, 0xe8e8ee, M(k * 2.2, -0.2, 3.6, 0, 0, 0, 2.2, 2.2, 1.2));                         // disque facial
    part(hg, BALL, 0xffd23a, M(k * 2.2, 0, 4.6, 0, 0, 0, 1.3, 1.3, 0.6));
    part(hg, BALL_LO, 0x120806, M(k * 2.2, 0, 5.1, 0, 0, 0, 0.6, 0.6, 0.3));
    part(headL, cone(1, 2.6, 6), W, M(k * 3.4, 3.6, 0, 0, 0, k * -0.4));                                // aigrettes
  }
  part(headL, cone(0.5, 1.4, 6), 0x2a2420, M(0, -1.6, 5, Math.PI / 2 + 0.4, 0, 0));                     // bec
  part(wingL, BALL, (x, y) => (Math.sin(y * 2.4) > 0.75 ? 0x9a9aa8 : W), M(-2.4, -4, 0, 0, 0, 0, 2.6, 8, 4.4));
  const root = new THREE.Group(), head = piece(headL, hg), wl = piece(wingL), wr = piece(wingL.map(mirrorX));
  head.position.set(0, 19, 0.5);
  wl.position.set(-6, 13, -0.5); wr.position.set(6, 13, -0.5);
  root.add(piece(body), head, wl, wr);
  return {
    root, height: 26, yOff: -4,
    update(t, r) {
      head.rotation.y = Math.sin(t * 0.25) * 0.5 * (1 - r) + r * 0.0;
      head.rotation.z = Math.sin(t * 0.6) * 0.06 + r * 0.25;
      const spread = r * 1.1;
      wl.rotation.z = -spread; wr.rotation.z = spread;
      head.children[1].scale.set(1, Math.sin(t * 0.9) > 0.96 ? 0.1 : 1, 1);
    },
  };
}

// ---------- 6 · Lièvre de la lune (il pile le mochi) ----------
function hare() {
  const W = 0xf4f2ee;
  const body = [], headL = [], hg = [], armL = [];
  part(body, BALL, W, M(0, 8, 0, 0, 0, 0, 5.4, 7, 5));
  part(body, BALL, W, M(0, 2.5, 1, 0, 0, 0, 6, 3.4, 6));
  part(body, BALL, W, M(0, 2.6, -5.2, 0, 0, 0, 1.8, 1.8, 1.8));                                          // queue
  for (const k of [-1, 1]) part(body, BALL, W, M(k * 3.4, 0.8, 4.2, 0, 0, 0, 1.6, 1, 3));
  part(body, new THREE.CylinderGeometry(5, 4, 5, 20), 0x6a4a34, M(0, 1, 11));                            // mortier
  part(body, BALL, 0xfffaf2, M(0, 3.8, 11, 0, 0, 0, 3.6, 1.2, 3.6));                                       // mochi
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    part(body, BALL, mix(0xd8d8f0, 0xffffff, 0.4), M(Math.cos(a) * 9, -3, Math.sin(a) * 9 + 4, 0, 0, 0, 5, 2.4, 5));   // nuage-socle
  }
  part(headL, BALL, W, M(0, 0, 0, 0, 0, 0, 4, 3.6, 3.8));
  for (const k of [-1, 1]) {
    part(headL, BALL, (x, y) => (Math.abs(x - k * 1.6) < 0.7 && y > 2 ? 0xf2b8c0 : W), M(k * 1.6, 6.5, -0.5, -0.15, 0, k * -0.12, 1.2, 5, 0.8));   // oreilles
    part(hg, BALL, 0xd8303a, M(k * 1.7, 0.6, 3.1, 0, 0, 0, 0.55, 0.6, 0.4));                          // yeux rouges
    part(headL, BALL_LO, 0xf6c8c8, M(k * 2.2, -0.9, 2.9, 0, 0, 0, 0.6, 0.4, 0.3));
  }
  part(headL, BALL_LO, 0xf08a9a, M(0, -0.3, 3.8, 0, 0, 0, 0.4, 0.3, 0.3));
  // Bras et maillet (pivot à l'épaule)
  part(armL, taper([[0, 0, 0], [0, 2, 3], [0, 4, 5]], 1.2, 1, 6, 6), W);
  part(armL, taper([[0, 4, 5], [0, 4.5, 8]], 0.5, 0.5, 6, 2), 0x8a5a34);
  part(armL, new THREE.CylinderGeometry(1.4, 1.4, 4, 12), 0x8a5a34, M(0, 4.6, 9, 0, 0, Math.PI / 2));
  const root = new THREE.Group(), head = piece(headL, hg), arm = piece(armL);
  head.position.set(0, 16, 1);
  arm.position.set(0, 11, 2);
  root.add(piece(body), head, arm);
  return {
    root, height: 24, yOff: 4,
    update(t, r) {
      const sp = 2.2 + r * 3, ph = (t * sp) % (Math.PI * 2);
      arm.rotation.x = ph < Math.PI ? -1.4 + Math.sin(ph / 2) * 1.6 : 0.2 - Math.sin(ph - Math.PI) * 0.2;
      head.rotation.x = Math.sin(t * sp) * 0.05;
      root.position.y += Math.max(0, Math.sin(t * 6)) * r * 3;
      head.children[1].scale.setScalar(1 + r * 0.5);
    },
  };
}

// ---------- 7 · La Grande Tempête ----------
function tempest() {
  const clouds = [], eyesL = [], mouthL = [];
  for (let i = 0; i < 26; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, 14);
    part(clouds, BALL, (x, y) => mix(0x6a5898, 0xc8b8f0, (y + 10) / 30), M(Math.cos(a) * r, rand(-6, 10), Math.sin(a) * r * 0.5 - 2, 0, 0, 0, rand(5, 8), rand(4, 6), rand(4, 7)));
  }
  for (const k of [-1, 1]) part(eyesL, BALL, (x, y) => mix(0xffffff, 0xa080ff, Math.abs(y) / 1.4), M(k * 5, 4, 6, 0, 0, k * -0.25, 2.6, 1.1, 1));
  part(mouthL, BALL, 0xb8a0ff, M(0, -4, 6, 0, 0, 0, 5, 1, 1));
  const root = new THREE.Group(), eyes = piece([], eyesL), mouth = piece([], mouthL);
  root.add(piece(clouds), eyes, mouth);
  return {
    root, height: 30, yOff: 10,
    update(t, r) {
      const flash = Math.sin(t * 13) > 0.92 ? 1.5 : 1;
      eyes.scale.set(1 + r * 0.4, (1 + r * 0.6) * flash, 1);
      mouth.scale.set(1 - r * 0.3, 1 + r * 2.5, 1);
      root.rotation.y = Math.sin(t * 0.2) * 0.1;
    },
  };
}

const BUILD = [fox, tengu, turtle, deer, lantern, owl, hare, tempest];
// Distance et angle (par rapport au sens de course) où chaque gardien se tient.
const PLACE = [
  { d: 105, a: 0.24 }, { d: 110, a: 0.22 }, { d: 85, a: 0.26 }, { d: 100, a: 0.23 },
  { d: 95, a: 0.24 }, { d: 95, a: 0.24 }, { d: 105, a: 0.22 }, { d: 115, a: 0.18 },
];

export class Guardians {
  constructor(scene) {
    this.scene = scene;
    this.list = [];       // construits à la demande
    this.cur = -1;
    this.show = new Float32Array(8);
    this.react = 0; this.reactT = 99;
    this.side = 1;
  }
  _get(i) {
    if (!this.list[i]) {
      const g = BUILD[i]();
      g.root.visible = false;
      g.root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
      this.scene.add(g.root);
      this.list[i] = g;
    }
    return this.list[i];
  }
  // Le gardien salue (tête, yeux, ailes…) pendant quelques secondes.
  greet() { this.reactT = 0; }
  // dim : dimension actuelle (ou -1 : aucun gardien, écrans de menu) ; yaw : sens de la course.
  update(dt, time, dim, camPos, yaw, baseY) {
    if (dim !== this.cur) { this.cur = dim; this.side = -this.side; }
    this.reactT += dt;
    this.react = this.reactT < 3.2 ? Math.sin(Math.min(1, this.reactT / 3.2) * Math.PI) : 0;
    for (let i = 0; i < 8; i++) {
      const target = i === dim ? 1 : 0;
      this.show[i] += (target - this.show[i]) * (1 - Math.exp(-dt * (target ? 0.7 : 2)));
      if (this.show[i] < 0.01 && !this.list[i]) continue;
      const g = this._get(i);
      g.root.visible = this.show[i] > 0.01;
      if (!g.root.visible) continue;
      const P = PLACE[i], a = yaw + this.side * P.a;
      const x = camPos.x - Math.sin(a) * P.d, z = camPos.z - Math.cos(a) * P.d;
      // Il s'élève des nuages en apparaissant et redescend en partant.
      g.root.position.set(x, baseY + g.yOff - (1 - this.show[i]) * (g.height + 30), z);
      g.root.lookAt(camPos.x, g.root.position.y, camPos.z);
      g.update(time, i === dim ? this.react : 0);
    }
  }
}
