/** Codes de salon et petits textes français. */
export const estCode = (c: string) => /^\d{4}$/.test(c);
/** Chaque salon a 4 chiffres, zéros initiaux compris. */
export const nettoieCode = (c: string) => c.replace(/\D/g, '').slice(0, 4);

export const pluriel = (n: number, mot: string, pl = `${mot}s`) => `${n} ${Math.abs(n) < 2 ? mot : pl}`;
/** « voix » est invariable. */
export const nVoix = (n: number) => `${n} voix`;
export const pourcent = (n: number, total: number) => (total ? `${(Math.round((n / total) * 1000) / 10).toLocaleString('fr-FR')} %` : '0 %');
/** « Ylona », « Ylona et Hugo », « Ylona, Hugo et Manon ». */
export const liste = (noms: string[]) => (noms.length < 2 ? noms[0] ?? '' : `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`);
/** « de Théo », « d’Ylona », « d’Hugo ». */
export const de = (nom: string) => (/^[aeiouyhàâäéèêëîïôöùûüœæ]/i.test(nom) ? `d’${nom}` : `de ${nom}`);

/** Espaces insécables à l'affichage : ni « ? » seul en début de ligne, ni « 5 000 € » coupé en deux. Le texte d'origine n'est pas modifié. */
export const typo = (s: string) => s.replace(/ (?=[?!:;»€]|\d{3}(?!\d))/g, '\u00a0').replace(/« /g, '«\u00a0');

/** Texte brut : une seule ligne, sans caractère de contrôle ni invisible. */
export const brut = (s: unknown, max: number) =>
  typeof s !== 'string' ? '' : [...s.normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, (c) => (c === '\u200d' ? c : ' ')).replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();
