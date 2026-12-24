/**
 * Correction tolérante des réponses écrites.
 *
 * Étapes : minuscules → ponctuation retirée (¿ ¡ . , « » / …) → espaces normalisés
 * → (option) articles facultatifs → (option) pronom sujet facultatif → comparaison.
 * Si seuls des accents ou un tilde (ñ) diffèrent, le verdict est « casi » (presque).
 * Une seule lettre fausse dans un mot long donne aussi « casi », sauf si elle change le sens (voir `unaLetra`).
 */

export type Verdict = 'ok' | 'casi' | 'ko';
export type AccentPolicy = 'casi' | 'accept' | 'strict';

export interface CheckOptions {
  ignoreArticles: boolean;
  optionalSubject: boolean;
  /** casi : « ¡Casi! » sans pénalité · accept : compté juste · strict : compté faux */
  accents: AccentPolicy;
  /** Mots espagnols connus (sans accents) : en écrire un à la place d'un autre reste une erreur. Absent = aucune faute de lettre acceptée. */
  palabras?: Set<string>;
}

export const DEFAULT_CHECK: CheckOptions = { ignoreArticles: false, optionalSubject: true, accents: 'casi' };

const PUNCT = /[¿?¡!.,;:«»"“”‘()[\]{}/\\…–—-]/g;

export function normalize(s: string): string {
  return String(s ?? '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’`´]/g, "'")
    .replace(PUNCT, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Retire les accents et le tilde : á→a, ñ→n, ü→u. */
export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
}

const ARTICLES = /^(el|la|los|las|un|una|unos|unas|lo|l'|le|les|des|une|du)\s+/;
const SUBJECTS = /^(yo|tú|tu|él|ella|usted|nosotros|nosotras|vosotros|vosotras|ellos|ellas|ustedes)\s+/;
/** Sans accents, « el » peut être le pronom « él » mal accentué. */
const SUBJECTS_BARE = /^(yo|tu|el|ella|usted|nosotros|nosotras|vosotros|vosotras|ellos|ellas|ustedes)\s+/;

function variants(s: string, o: CheckOptions, bare = false): string[] {
  const out = new Set<string>([s]);
  if (o.optionalSubject) for (const v of [...out]) out.add(v.replace(bare ? SUBJECTS_BARE : SUBJECTS, ''));
  if (o.ignoreArticles) for (const v of [...out]) out.add(v.replace(ARTICLES, ''));
  return [...out].filter(Boolean);
}

/** Fin de mot qui porte le genre, le nombre ou la personne : hermano / hermana, tiene / tienen, leyendo. */
const TERMINACION = /([iy]?[aeiou]ndo|[aeiou](mos|is|[nrsd])?)$/;
/**
 * Vrais mots courants à une lettre d'une réponse, relevés avec un dictionnaire (« fuerte » pour « fuente »).
 * shortcut: liste arrêtée aux réponses actuelles, à compléter quand on ajoute des questions.
 */
const OTRAS_PALABRAS = new Set((
  'acerca adelante agrande ajustado atiene bache barca barda barra barza benita berro bienes blanco borra calce calzado '
  + 'cantado cantos casado causado censado cerda cerra cerro ciego ciento cierra cinto circo clama clamo cocos colegido coman '
  + 'comuna contenga contengo contenia contesta contesto contexto convento corona corra corro corso corvo coste costo cruda '
  + 'cuanto cuartos cuente cuentos curto dalle delegado delegados desecha divertia divertira dominio dominios duchas duchos '
  + 'elevamos elevan enciendo enmiendo erizado extiendo focos frente fuerte galas ganada ganaderia ganas garba gatas gorda '
  + 'grabada gravada grima halle hierro huerta jarron judio ladres latio letras llaga llagas llana llano llega llegamos '
  + 'llegan llego llena llenamos llenan lleno llueva lluevan llueven lluevo locos luchas machas machos madres madure manco '
  + 'marco mareo margo mechas metras miento morra morron muerta muestra muestro negreo niego octava palencia panadera pares '
  + 'pateo patrio pedro peluquera peones perno petirrojo picos podre podres polos poros porra posos pozos prisa prisma priva '
  + 'pudre puerca puerro puesta punico quedes quinta quinto rabio ratio recito repto restan resto rezado riego rizado rublo '
  + 'rucio ruedes salle segue semilla setenta sexto siegue sienes siente siento signe sirte situe subio talle tango tejemos '
  + 'tememos tendemos tenso tentemos tento terca tiende tienden tiente tiento tocan tocar topar torra torre trencas trenes '
  + 'trizado tuerta ubico unido valentia valle valor vende vendes vengo venida veres verme verse verte viaja viene vienen '
  + 'vienes viera vinco violenta zorra'
  + ' lleve'
).split(' '));

/** Une lettre en trop, en moins, remplacée, ou deux lettres voisines inversées. */
function aUnaLetra(a: string, b: string): boolean {
  let i = 0, j = 0;
  while (i < a.length && a[i] === b[i]) i++;
  while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
  return x.length + y.length > 0 && ((x.length <= 1 && y.length <= 1) || (x.length === 2 && x === y[1] + y[0]));
}

/** Simple faute de frappe ou d'orthographe : un seul mot, une seule lettre, et le sens reste le même. */
function unaLetra(mia: string, buena: string, palabras: Set<string>): boolean {
  const a = mia.split(' '), b = buena.split(' ');
  const mal = b.flatMap((w, i) => (w === a[i] ? [] : [i]));
  if (a.length !== b.length || mal.length !== 1) return false;
  const m = a[mal[0]], w = b[mal[0]];
  return m.length >= 5 && w.length >= 5 && !palabras.has(m) && !OTRAS_PALABRAS.has(m)
    && (m.match(TERMINACION)?.[0] ?? '') === (w.match(TERMINACION)?.[0] ?? '')
    && m.replace(/ie/g, 'e') !== w.replace(/ie/g, 'e') // tiene / tene : c'est la conjugaison qui est fausse
    && aUnaLetra(m, w);
}

/**
 * Compare la saisie de l'élève aux réponses acceptées.
 * Renvoie null si la saisie est vide (rien à corriger).
 */
export function checkAnswer(input: string, expected: string[], opts: Partial<CheckOptions> = {}): Verdict | null {
  const o = { ...DEFAULT_CHECK, ...opts };
  const n = normalize(input);
  if (!n) return null;
  const mine = variants(n, o);
  const goods = expected.flatMap(e => variants(normalize(e), o));
  if (mine.some(m => goods.includes(m))) return 'ok';
  const mineBare = variants(stripAccents(n), o, true);
  const goodsBare = expected.flatMap(e => variants(stripAccents(normalize(e)), o, true));
  if (mineBare.some(m => goodsBare.includes(m))) {
    return o.accents === 'accept' ? 'ok' : o.accents === 'strict' ? 'ko' : 'casi';
  }
  const { palabras } = o;
  if (palabras && mineBare.some(m => goodsBare.some(g => unaLetra(m, g, palabras)))) return 'casi';
  return 'ko';
}

/** Remplit les trous ___ d'un énoncé avec la réponse (« es / está » → deux trous). */
export function fillBlanks(prompt: string, answer: string): string {
  if (!prompt.includes('___')) return answer;
  const parts = answer.split(' / ');
  let i = 0;
  const out = prompt.replace(/___/g, () => parts[i++] ?? answer).replace(/\s*\([^)]*\)\s*$/, '');
  // majuscule en début de phrase (« ___ estoy… » → « Yo estoy… »), y compris après ¿ ou ¡
  return out.replace(/^([¿¡«\s]*)(\p{Ll})/u, (_, a: string, b: string) => a + b.toUpperCase());
}

/** Indice automatique : première lettre et nombre de lettres. */
export function autoHint(answer: string): string {
  const core = answer.replace(ARTICLES, '');
  const letters = core.replace(/[^\p{L}]/gu, '').length;
  return `La réponse commence par « ${(core.match(/\p{L}/u)?.[0] ?? '').toUpperCase()} » et compte ${letters} lettres.`;
}

/** Masque une lettre sur deux (pouvoir Tijeras à l'écrit). */
export function maskAnswer(answer: string): string {
  let i = 0;
  return [...answer].map(c => (/\p{L}/u.test(c) ? (i++ % 2 === 0 ? c : '_') : c)).join('');
}
