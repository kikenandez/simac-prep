// lib/guards.js — contrôles dans le code de ce que rend l'IA, là où une consigne seule ne suffit pas :
//  - le connu et le supposé sur le client (un « problème » sans source citée reste une hypothèse à vérifier en rendez-vous) ;
//  - le jargon de l'offre, interdit dans l'ouverture et le message principal ;
//  - l'objection prioritaire, traitée en quatre temps avec ses mots exacts.
// Logique pure, sans DOM.

export const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, ' ');
const lines = (s) => String(s || '').split('\n').map((x) => x.replace(/^\s*[-•*\d.)]+\s*/, '').trim()).filter(Boolean);
const STOP = new Set(('le la les un une des de du d l et ou en au aux a à pour par sur dans avec sans ce ces cette son sa ses leur leurs nos notre vos votre qui que quoi dont est sont plus moins pas ne se il elle ils elles on nous vous je tu y '
  + 'the a an of to for in on with without and or is are be by at as from this that these their our your its it they we you more less not no '
  + 'el la los las un una unos unas de del y o en con sin para por que es son al lo su sus nuestro nuestra más menos no se').split(' '));
const words = (s) => fold(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));

// ----------------------------------------------------------------------------- connu / supposé
/** Part des mots significatifs de a présents dans b (0 à 1). */
function overlap(a, b) {
  const A = [...new Set(words(a))]; if (A.length < 3) return 0; // deux mots en commun ne suffisent pas à dire « c'est l'offre »
  const B = new Set(words(b));
  return A.filter((w) => B.has(w)).length / A.length;
}
/** Le « problème » reprend-il un argument ou une promesse de l'offre (avantages, problème générique de la cible, mécanisme) ? */
export function echoesOffer(text, product = {}) {
  const pool = ['advantages', 'problem', 'mechanism', 'oneLiner'].flatMap((k) => lines(product[k]));
  return pool.some((p) => overlap(text, p) >= 0.6 || overlap(p, text) >= 0.6);
}

/**
 * Problèmes du client → [{ problem, basis: 'known' | 'assumed', source_ids, check, fromOffer }].
 * « known » exige au moins une source citée valide (contrôlée dans le code) et ne reprend pas l'offre ;
 * tout le reste est « assumed » : à vérifier en rendez-vous. Les anciennes fiches (liste de chaînes) passent en « assumed ».
 */
export function splitProblems(list, { validIds = null, product = {} } = {}) {
  return (Array.isArray(list) ? list : []).slice(0, 12).map((x) => {
    const o = typeof x === 'string' ? { problem: x } : (x && typeof x === 'object' ? x : {});
    const problem = String(o.problem || o.fact || o.text || '').trim();
    const ids = (Array.isArray(o.source_ids) ? o.source_ids : []).map(String).filter((id) => !validIds || validIds.has(id));
    const fromOffer = o.fromOffer === true || echoesOffer(problem, product);
    const known = o.basis === 'known' && ids.length > 0 && !fromOffer;
    return { problem, basis: known ? 'known' : 'assumed', source_ids: known ? ids : [], check: String(o.check || '').trim(), fromOffer };
  }).filter((p) => p.problem);
}

// ----------------------------------------------------------------------------- jargon de l'offre
// Sigles courants que le client emploie lui-même : jamais signalés.
const COMMON = new Set(['HT', 'TTC', 'TVA', 'IVA', 'PDF', 'OK', 'RDV', 'CEO', 'PDG', 'DG', 'DAF', 'CFO', 'RH', 'HR', 'PME', 'TPE', 'ETI', 'PYME', 'SME', 'SMB', 'SAS', 'SARL', 'SA', 'EURL', 'SL', 'LLC', 'LTD', 'INC',
  'EUR', 'USD', 'COP', 'MXN', 'FAQ', 'TV', 'UE', 'EU', 'USA', 'UK', 'FR', 'ES', 'CO', 'MX', 'PA', 'IA', 'AI', 'JE', 'NB', 'AM', 'PM', 'ID', 'CV', 'GPS', 'SMS', 'WEB', 'APP']);

/** Termes de l'offre qu'un client ne dirait pas : sigles, mots à majuscule interne ou chiffre (SaaS, B2B, eNPS), plus la liste de l'IA. */
export function offerJargon(product = {}, extra = []) {
  const text = ['name', 'oneLiner', 'who', 'mechanism', 'advantages', 'proofs', 'price', 'delays', 'constraints'].map((k) => product[k] || '').join('\n');
  const found = new Map();
  const add = (term) => { const v = String(term || '').trim().replace(/^[«"“]|[»"”]$/g, '').trim(); if (v.length < 2 || v.length > 60) return; const k = fold(v); if (!found.has(k)) found.set(k, v); };
  for (const m of text.matchAll(/(?<![\p{L}\d])[A-Z][A-Z0-9&]{1,}(?:-[A-Z0-9]+)*(?![\p{L}\d])/gu)) if (!COMMON.has(m[0]) && !/^\d+$/.test(m[0])) add(m[0]);
  for (const m of text.matchAll(/(?<![\p{L}\d])(?:[A-Za-z]*[a-z][A-Z][\p{L}\d]*|[A-Za-z]+\d[A-Za-z\d]*|\d+[A-Za-z]+[A-Za-z\d]*)(?![\p{L}\d])/gu)) {
    if (/^\d+(h|min|mn|j|k|m|ème|er|e|eme|x|st|nd|rd|th|ans?|mois|sem|km|kg|g|l|€|%|eur)$/i.test(m[0])) continue; // durées, quantités
    add(m[0]);
  }
  for (const x of Array.isArray(extra) ? extra : lines(extra)) add(x);
  return [...found.values()].slice(0, 30);
}

/** Termes employés par le client lui-même (ses notes, ses sources) : ce sont ses mots, pas du jargon. */
export function withoutClientWords(terms, clientText = '') {
  const c = fold(clientText);
  return terms.filter((term) => !hasTerm(c, fold(term)));
}
function hasTerm(foldedText, foldedTerm) {
  if (!foldedTerm) return false;
  const rx = new RegExp(`(?<![a-z0-9])${foldedTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`);
  return rx.test(foldedText);
}
/** Termes interdits présents dans un texte (comparaison sans accents ni casse, mot entier). */
export function findJargon(text, terms = []) {
  const f = fold(text);
  return terms.filter((term) => hasTerm(f, fold(term)));
}

// ----------------------------------------------------------------------------- objection prioritaire
const STEPS = ['welcome', 'dig', 'answer', 'relaunch'];
/** L'objection prioritaire est-elle reprise avec ses mots (≥ 60 % des mots significatifs, ou citation exacte) ? */
export function quotesObjection(text, objection) {
  const t = fold(text), o = fold(objection).replace(/[«»"“”?!.]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!o) return true;
  if (t.includes(o)) return true;
  return overlap(objection, text) >= 0.6;
}

/**
 * Remet l'objection prioritaire en tête, marquée priority, avec ses quatre temps.
 * Contrôles : les mots exacts de l'objection (pas une reformulation) et les quatre temps non vides ; l'accueil reprend ses mots.
 * → { objections, priority: { ok, missing: [étapes vides], quoted } | null }
 */
export function checkPriority(objections, priorityText) {
  const list = (Array.isArray(objections) ? objections : []).filter((o) => o && typeof o === 'object').map((o) => ({ ...o, priority: false }));
  const p = String(priorityText || '').trim();
  if (!p) return { objections: list, priority: null };
  let i = list.findIndex((o) => o.priority === true || fold(o.objection).trim() === fold(p).trim());
  if (i < 0) i = list.findIndex((o) => overlap(p, o.objection) >= 0.6);
  const item = i >= 0 ? list.splice(i, 1)[0] : { who: '', objection: p, response: '' };
  item.objection = p; // ses mots exacts, jamais une reformulation
  item.priority = true;
  const steps = item.steps && typeof item.steps === 'object' ? item.steps : {};
  item.steps = Object.fromEntries(STEPS.map((k) => [k, String(steps[k] || '').trim()]));
  if (!item.response) item.response = STEPS.map((k) => item.steps[k]).filter(Boolean).join(' → ');
  const missing = STEPS.filter((k) => !item.steps[k]);
  const quoted = quotesObjection(`${item.steps.welcome} ${item.steps.dig}`, p);
  return { objections: [item, ...list], priority: { ok: !missing.length && quoted, missing, quoted } };
}
