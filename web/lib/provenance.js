// lib/provenance.js — d'où vient chaque objection préparée : ce client, d'autres prospects, la fiche offre, ou une hypothèse.
// Constat (test du 4 déc. 2026) : des objections entendues chez d'autres prospects revenaient comme
// « posées par ce client ». La consigne demande la provenance ; le code la vérifie contre les textes saisis :
// « dite par ce client » n'est gardé que si ses notes la contiennent, et une objection reprise d'ailleurs
// reste « entendue ailleurs — possible ici », quoi qu'en dise le modèle.
import { normKey } from './fieldkeys.js';

export const SOURCES = ['client', 'elsewhere', 'offer', 'guess'];

// Lignes de notes qui parlent d'autres prospects / clients (FR / EN / ES).
export const ELSEWHERE_RE = /(?:autres?\s+(?:prospects?|clients?|interlocuteurs?|entreprises?|rendez-vous)|chez\s+d[’']autres|ailleurs|other\s+(?:prospects?|clients?|customers?|companies|meetings?)|elsewhere|otros?\s+(?:prospectos?|clientes?|empresas?)|en\s+otras?\s+(?:empresas?|reuniones?))/i;

const STOP = new Set('avec dans pour plus mais tres sans sont nous vous leur leurs cette votre notre elle elles ils deja avoir etre fait faire comme quoi quel quelle trop tout tous toute with that this from have will they them your their about what which very there than como para pero muy esta este estos estas usted ustedes tiene tienen sobre entre porque cuando'.split(' '));
const words = (s) => new Set(normKey(s).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length >= 4 && !STOP.has(w)).map((w) => w.replace(/(?:es|s)$/, '')));

/** Ressemblance entre deux phrases : part des mots significatifs communs (0 à 1), au moins deux mots partagés. */
export function similarity(a, b) {
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return 0;
  let n = 0; for (const w of A) if (B.has(w)) n++;
  if (n < Math.min(2, A.size, B.size)) return 0;
  return n / Math.min(A.size, B.size);
}

const lines = (texts) => [].concat(texts).flatMap((t) => String(t || '').split(/\n|(?<=[.;!?])\s+|\s*[•·]\s*/)).map((s) => s.trim()).filter(Boolean);

/** Notes sur le client → ce qui vient de lui, et ce qui a été entendu chez d'autres (ligne qui le dit, et les suivantes en liste). */
export function splitNotes(texts) {
  const client = [], elsewhere = [];
  for (const block of [].concat(texts)) {
    let inList = false;
    for (const raw of String(block || '').split('\n')) {
      const s = raw.trim(); if (!s) { inList = false; continue; }
      const bullet = /^[-*•·–]\s*/.test(s);
      if (ELSEWHERE_RE.test(s)) { const after = s.includes(':') ? s.replace(/^[^:]*:\s*/, '') : s; if (after) elsewhere.push(after); inList = true; continue; }
      if (inList && bullet) { elsewhere.push(s.replace(/^[-*•·–]\s*/, '')); continue; }
      inList = false; client.push(s);
    }
  }
  return { client: lines(client), elsewhere: lines(elsewhere) };
}

const best = (text, pool) => pool.reduce((m, p) => Math.max(m, similarity(text, p)), 0);
const MATCH = 0.5;

/**
 * Objections du modèle → même liste avec `source` vérifiée :
 * client = retrouvée dans ce que l'on sait de CE client ; elsewhere = retrouvée dans les objections entendues ailleurs ;
 * offer = objection attendue de la fiche offre ; guess = hypothèse. Le modèle peut proposer, le texte saisi tranche.
 */
export function tagObjections(objections, { clientTexts = [], elsewhereTexts = [], offerTexts = [] } = {}) {
  const pools = { client: lines(clientTexts), elsewhere: lines(elsewhereTexts), offer: lines(offerTexts) };
  return (Array.isArray(objections) ? objections : []).map((o) => {
    if (!o || typeof o !== 'object') return o;
    const text = `${o.objection || ''}`;
    const score = { client: best(text, pools.client), elsewhere: best(text, pools.elsewhere), offer: best(text, pools.offer) };
    const claimed = normKey(o.source || '').replace(/[^a-z]/g, '');
    const said = ['client', 'ceclient', 'esteclient', 'thisclient', 'dite', 'said'].includes(claimed);
    let source;
    if (score.client >= MATCH && score.client >= score.elsewhere) source = 'client';
    else if (score.elsewhere >= MATCH) source = 'elsewhere';
    else if (score.offer >= MATCH) source = 'offer';
    else if (said) source = 'guess'; // « dite par ce client » sans trace dans ses notes : rétrogradée
    else source = SOURCES.includes(claimed) ? (claimed === 'client' ? 'guess' : claimed) : /ailleurs|elsewhere|otros|other/.test(claimed) ? 'elsewhere' : /offre|offer|oferta/.test(claimed) ? 'offer' : 'guess';
    return { ...o, source };
  });
}
