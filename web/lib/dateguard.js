// lib/dateguard.js — les dates du texte rendu viennent des données saisies, jamais du modèle.
// Constat (test du 4 déc. 2026, Gemma 12B) : « le 15 février », « le 20 janvier à 10h » sans source,
// et 2026 au lieu de 2027 pour un rendez-vous de janvier. Une consigne ne suffit pas :
//  1. dateContext() : la date du jour et celle du rendez-vous (année résolue) entrent dans chaque appel ;
//  2. guardDates() : toute date jour + mois du JSON reçu absente des données est remplacée par
//     « [date à convenir] » ; une date connue avec une mauvaise année reprend la bonne année.
// FR / EN / ES, quelle que soit la langue de l'interface (une source peut être dans une autre langue).

const MONTHS = [
  ['janvier', 'january', 'enero', 'janv', 'jan', 'ene'],
  ['février', 'fevrier', 'february', 'febrero', 'févr', 'fevr', 'fév', 'fev', 'feb'],
  ['mars', 'march', 'marzo', 'mar'],
  ['avril', 'april', 'abril', 'avr', 'apr', 'abr'],
  ['mai', 'may', 'mayo'],
  ['juin', 'june', 'junio', 'jun'],
  ['juillet', 'july', 'julio', 'juil', 'jul'],
  ['août', 'aout', 'august', 'agosto', 'aug', 'ago'],
  ['septembre', 'september', 'septiembre', 'setiembre', 'sept', 'sep'],
  ['octobre', 'october', 'octubre', 'oct'],
  ['novembre', 'november', 'noviembre', 'nov'],
  ['décembre', 'decembre', 'december', 'diciembre', 'déc', 'dec', 'dic'],
];
const MONTH_OF = new Map(MONTHS.flatMap((names, i) => names.map((n) => [n, i + 1])));
const alt = (words) => [...words].sort((a, b) => b.length - a.length).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
const MON = `(${alt(MONTH_OF.keys())})(?:\\.(?=\\s*\\d))?`; // point d'abréviation (« févr. 2027 »), pas le point final
const WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'lunes', 'martes', 'miércoles', 'miercoles', 'jueves', 'viernes', 'sábado', 'sabado', 'domingo'];
const WD = `(?:(?:${alt(WEEKDAYS)}),?\\s+)?`;
const L = 'A-Za-zÀ-ÖØ-öø-ÿ0-9'; // bornes de mot explicites (\b ignore les lettres accentuées)
const B = `(?<![${L}])`;
const E = `(?![${L}])`;
const DAY = '(\\d{1,2})(?:er|ère|º|°|st|nd|rd|th)?';
const YEAR = '(?:,?\\s+(?:de\\s+|del\\s+)?(\\d{4}))?';
const TIME = `(?<time>,?\\s*(?:à|a\\s+las|a\\s+la|at|vers|hacia|around)?\\s*\\d{1,2}\\s*(?:h|:)\\s*\\d{0,2}${E}|,?\\s*(?:at|à|a\\s+las)?\\s*\\d{1,2}(?::\\d{2})?\\s*(?:am|pm|a\\.m\\.|p\\.m\\.)${E})?`;
const ART = `(?:(?:le|el|the|on(?:\\s+the)?)\\s+)?`;

// Ordre : du plus précis au moins précis ; chaque passe masque ce qu'elle a lu.
const PATTERNS = [
  { kind: 'iso', re: new RegExp(`${B}(\\d{4})-(\\d{2})-(\\d{2})${E}`, 'g'), get: (m) => ({ y: +m[1], m: +m[2], d: +m[3] }) },
  { kind: 'num', re: new RegExp(`${B}${ART}${WD}(\\d{1,2})[/.](\\d{1,2})[/.](\\d{4})${E}${TIME}`, 'gi'), get: (m) => ({ y: +m[3], m: +m[2], d: +m[1], alt: { y: +m[3], m: +m[1], d: +m[2] } }) },
  { kind: 'dm', re: new RegExp(`${B}${ART}${WD}${DAY}\\s+(?:de\\s+)?${MON}${E}${YEAR}${TIME}`, 'gi'), get: (m) => ({ d: +m[1], m: MONTH_OF.get(m[2].toLowerCase()), y: m[3] ? +m[3] : null }) },
  { kind: 'md', re: new RegExp(`${B}${ART}${WD}${MON}\\s+${DAY}${E}${YEAR}${TIME}`, 'gi'), get: (m) => ({ m: MONTH_OF.get(m[1].toLowerCase()), d: +m[2], y: m[3] ? +m[3] : null }) },
  { kind: 'my', re: new RegExp(`${B}${MON}\\s+(?:de\\s+|del\\s+)?(\\d{4})${E}`, 'gi'), get: (m) => ({ m: MONTH_OF.get(m[1].toLowerCase()), d: null, y: +m[2] }) },
  { kind: 'm', re: new RegExp(`${B}${MON}${E}`, 'gi'), get: (m) => ({ m: MONTH_OF.get(m[1].toLowerCase()), d: null, y: null }) },
];
// Abréviations trop ambiguës seules (« mar », « sept » chiffre, « ago » = il y a) : jamais lues sans jour ni année.
const SHORT = new Set(MONTHS.flatMap((n) => n.slice(1)).filter((w) => w.length <= 4 && !['mai', 'may', 'juin', 'june', 'july', 'mars', 'mayo'].includes(w)));
// « 10h », « 10 h 30 », « 10:00 », « 3pm » → « 10:00 », « 10:30 », « 15:00 »
const hourOf = (t) => {
  const m = /(\d{1,2})\s*(?:h|:)?\s*(\d{2})?\s*(am|pm|a\.m\.|p\.m\.)?/i.exec(t);
  if (!m) return null;
  let h = +m[1];
  if (/^p/i.test(m[3] || '') && h < 12) h += 12;
  if (/^a/i.test(m[3] || '') && h === 12) h = 0;
  return `${pad(h)}:${m[2] || '00'}`;
};
const valid = ({ m, d }) => m >= 1 && m <= 12 && (d == null || (d >= 1 && d <= 31));

/** Toutes les dates d'un texte : [{ index, length, text, kind, y, m, d }]. Sans 'm' (mois seul) si monthOnly=false. */
export function findDates(text, { monthOnly = false } = {}) {
  let s = String(text ?? '');
  const out = [];
  for (const p of PATTERNS) {
    if (p.kind === 'm' && !monthOnly) continue;
    for (const m of s.matchAll(p.re)) {
      if (p.kind === 'm' && SHORT.has(m[1].toLowerCase())) continue;
      const v = p.get(m);
      if (!valid(v)) { if (!v.alt || !valid(v.alt)) continue; Object.assign(v, v.alt); delete v.alt; }
      const time = m.groups?.time?.trim() ? hourOf(m.groups.time) : null;
      out.push({ index: m.index, length: m[0].length, text: m[0], kind: p.kind, ...v, time, timeText: m.groups?.time || '' });
    }
    // masque ce qui vient d'être lu (mêmes positions) pour que « 15 janvier 2027 » ne soit pas relu en « janvier 2027 »
    for (const o of out) s = s.slice(0, o.index) + ' '.repeat(o.length) + s.slice(o.index + o.length);
  }
  return out.sort((a, b) => a.index - b.index);
}

const pad = (n) => String(n).padStart(2, '0');
const parseDay = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; };

/** Année de la prochaine occurrence (aujourd'hui compris) d'un jour/mois sans année. */
export function resolveYear({ m, d }, today) {
  const t = parseDay(today);
  if (!t) return null;
  const before = m < t.m || (m === t.m && d != null && d < t.d);
  return before ? t.y + 1 : t.y;
}

/** Dates connues des données : explicites, ou sans année → année résolue (prochaine occurrence). */
export function knownDates(texts, today) {
  const all = [];
  for (const tx of [].concat(texts)) for (const f of findDates(tx, { monthOnly: true })) {
    all.push({ ...f, explicit: f.y != null, y: f.y ?? resolveYear(f, today) });
    if (f.alt) all.push({ ...f.alt, explicit: true });
  }
  const t = parseDay(today);
  if (t) all.push({ ...t, explicit: true, kind: 'today' });
  return all;
}

const fmt = ({ y, m, d }, lang) => {
  const names = {
    fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  }[lang] || [];
  const mon = names[m - 1];
  if (d == null) return `${mon} ${y}`;
  return lang === 'en' ? `${mon} ${d}, ${y}` : lang === 'es' ? `${d} de ${mon} de ${y}` : `${d} ${mon} ${y}`;
};

/** Le rendez-vous : dates lues dans « Format du rendez-vous » (année résolue). */
export function meetingDates(meetingText, today) {
  return findDates(meetingText, { monthOnly: true }).map((f) => ({ ...f, y: f.y ?? resolveYear(f, today) }));
}

/** Bloc à ajouter au message système de chaque appel. */
export function dateContext({ today, meetingText = '', known = [], lang = 'fr' }) {
  const t = parseDay(today);
  if (!t) return '';
  const meet = meetingDates(meetingText, today);
  const resolved = known.filter((k) => !k.explicit && k.kind !== 'today' && k.d != null);
  const TXT = {
    fr: { today: 'DATE DU JOUR', meet: 'RENDEZ-VOUS', none: 'date non saisie', res: 'Dates des données, année résolue', rule: `RÈGLE DATES : n'écris AUCUNE date (jour, mois, heure) absente des données ci-dessus. Une date sans année se situe après la date du jour (prochaine occurrence). Pour une étape suivante, propose de FIXER la date avec le client (« quelle date vous convient ? ») au lieu d'en inventer une.` },
    en: { today: 'TODAY', meet: 'MEETING', none: 'no date entered', res: 'Dates in the data, year resolved', rule: `DATE RULE: write NO date (day, month, time) absent from the data above. A date without a year falls after today (next occurrence). For a next step, ask the client to SET the date ("which date suits you?") instead of inventing one.` },
    es: { today: 'FECHA DE HOY', meet: 'REUNIÓN', none: 'fecha no indicada', res: 'Fechas de los datos, año resuelto', rule: `REGLA DE FECHAS: NO escribas ninguna fecha (día, mes, hora) ausente de los datos anteriores. Una fecha sin año cae después de hoy (próxima ocurrencia). Para el siguiente paso, pide al cliente FIJAR la fecha («¿qué fecha le conviene?») en lugar de inventarla.` },
  }[lang] || null;
  const l = TXT || { today: 'DATE DU JOUR', meet: 'RENDEZ-VOUS', none: 'date non saisie', res: 'Dates des données, année résolue', rule: '' };
  const lines = [`${l.today} : ${today} (${fmt(t, lang in { fr: 1, en: 1, es: 1 } ? lang : 'fr')})`];
  lines.push(`${l.meet} : ${meet.length ? meet.map((f) => `${f.y}-${pad(f.m)}${f.d ? '-' + pad(f.d) : ''} (« ${f.text.trim()} »)`).join(' ; ') : l.none}`);
  if (resolved.length) lines.push(`${l.res} : ${[...new Set(resolved.map((f) => `« ${f.text.trim()} » = ${f.y}-${pad(f.m)}-${pad(f.d)}`))].slice(0, 12).join(' ; ')}`);
  return [...lines, l.rule].filter(Boolean).join('\n');
}

export const DATE_MARK = { fr: '[date à convenir]', en: '[date to be agreed]', es: '[fecha por acordar]' };

/**
 * Une chaîne rendue → dates inventées remplacées, mauvaises années corrigées.
 * Jour + mois absents des données → marque ; jour + mois connus avec une autre année → année des données ;
 * mois + année : l'année est corrigée si ce mois n'apparaît dans les données qu'avec une autre année.
 */
export function guardText(text, known, lang = 'fr') {
  if (typeof text !== 'string' || !text) return { text, fixes: [] };
  const fixes = [];
  let out = '';
  let pos = 0;
  for (const f of findDates(text)) {
    let rep = null;
    if (f.d != null) {
      const same = known.filter((k) => k.m === f.m && k.d === f.d);
      if (!same.length) rep = DATE_MARK[lang] || DATE_MARK.fr;
      else {
        let t = f.text;
        if (f.y != null && !same.some((k) => k.y === f.y)) t = t.replace(String(f.y), String((same.find((k) => k.explicit) || same[0]).y));
        // jour connu, heure inventée (« le 20 janvier à 10h » quand les données ne donnent pas d'heure) → l'heure tombe
        if (f.time && !same.some((k) => k.time === f.time)) t = t.slice(0, t.length - f.timeText.length);
        if (t !== f.text) rep = t;
      }
    } else if (f.y != null) {
      // seulement l'année d'un mois à venir écrite au passé (« janvier 2026 » pour le rendez-vous de janvier 2027)
      const sameMonth = known.filter((k) => k.m === f.m && k.kind !== 'today');
      if (sameMonth.length && !sameMonth.some((k) => k.y === f.y) && sameMonth.every((k) => k.y > f.y)) rep = f.text.replace(String(f.y), String(sameMonth[0].y));
    }
    if (rep == null) continue;
    // la marque ne reprend ni l'article ni l'espace de tête (« le 15 février » → « [date à convenir] »)
    out += text.slice(pos, f.index) + rep;
    pos = f.index + f.length;
    fixes.push({ from: f.text.trim(), to: rep.trim() });
  }
  return { text: out + text.slice(pos), fixes };
}

// Clés dont la valeur est un code ou une date calculée par l'application, pas du texte rendu.
const SKIP = new Set(['id', 'source_ids', 'url', 'website', 'retrievedAt', 'date']);

/**
 * Parcourt le JSON du modèle : texte libre contrôlé ; « due » (AAAA-MM-JJ) vidé s'il n'est pas dans les données,
 * sauf quand le calcul de l'échéance est le travail demandé (allowDue : extraction du débrief, « lundi » → date).
 */
export function guardDates(value, known, lang = 'fr', { allowDue = false } = {}, key = '', fixes = []) {
  if (SKIP.has(key)) return value;
  if (key === 'due' && typeof value === 'string') {
    if (allowDue || !value) return value;
    const d = parseDay(value);
    if (d && known.some((k) => k.y === d.y && k.m === d.m && k.d === d.d)) return value;
    fixes.push({ from: value, to: '' });
    return '';
  }
  if (typeof value === 'string') { const r = guardText(value, known, lang); fixes.push(...r.fixes); return r.text; }
  if (Array.isArray(value)) return value.map((v) => guardDates(v, known, lang, { allowDue }, key, fixes));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, guardDates(v, known, lang, { allowDue }, k, fixes)]));
  return value;
}

/** Le champ « Format du rendez-vous » tel qu'il figure dans les messages (JSON de la fiche client). */
export function meetingTextFrom(content) {
  return [...String(content).matchAll(/"meetingFormat":"((?:[^"\\]|\\.)*)"/g)].map((m) => { try { return JSON.parse(`"${m[1]}"`); } catch { return m[1]; } }).join(' ; ');
}
