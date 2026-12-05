// lib/fieldkeys.js — une entrée de manque renvoyée par le modèle → clé de champ exacte.
// Constat (test du 4 déc. 2026, Gemma 12B) : la maturité rendait « preuves », « prix » au lieu de « proofs »,
// « price » ; le code ne reconnaissait que les clés, donc le coach n'a posé qu'une question sur trois.
// La consigne donne la liste des clés, et ce module rattrape le reste : clé exacte, libellé ou synonyme
// FR / EN / ES, au singulier ou au pluriel, en tête d'une phrase (« Preuves : aucun chiffre »).

const SYN = {
  // Fiche offre
  name: ['nom', 'nom du produit', 'produit / service', 'produit', 'name', 'product name', 'product', 'nombre', 'producto', 'producto / servicio'],
  oneLiner: ['en une phrase', 'en une phrase, sans jargon', 'une phrase', 'phrase', 'accroche', 'pitch', 'proposition de valeur', 'one-liner', 'one liner', 'one sentence', 'in one sentence', 'tagline', 'value proposition', 'en una frase', 'frase', 'gancho', 'propuesta de valor'],
  targets: ['cible', 'cibles', 'public cible', 'clients cibles', 'segment', 'segments', 'target', 'targets', 'target audience', 'audience', 'publico objetivo', 'cliente objetivo', 'clientes objetivo', 'segmento', 'segmentos'],
  problem: ['probleme', 'problemes', 'probleme de chaque cible', 'besoin', 'besoins', 'douleur', 'problem', 'problems', 'problem of each target', 'pain', 'pain point', 'pain points', 'need', 'needs', 'problema', 'problemas', 'problema de cada publico objetivo', 'necesidad', 'necesidades', 'dolor'],
  who: ['who is speaking', 'who is talking', 'qui parle', 'qui presente', 'porteur', 'who speaks', 'speaker', 'who', 'quien habla'],
  nextStep: ['etape suivante', 'etape suivante voulue', 'prochaine etape', 'petit oui', 'appel a l action', 'next step', 'next steps', 'desired next step', 'call to action', 'cta', 'small yes', 'siguiente paso', 'siguiente paso deseado', 'proximo paso', 'llamada a la accion'],
  mechanism: ['mecanisme', 'deroulement', 'fonctionnement', 'comment ca marche', 'mechanism', 'how it works', 'mecanismo', 'como funciona', 'funcionamiento'],
  advantages: ['avantage', 'avantages', 'benefice', 'benefices', 'advantage', 'advantages', 'benefit', 'benefits', 'ventaja', 'ventajas', 'beneficio', 'beneficios'],
  proofs: ['preuve', 'preuves', 'temoignage', 'temoignages', 'reference', 'references', 'cas client', 'cas clients', 'proof', 'proofs', 'evidence', 'testimonial', 'testimonials', 'case study', 'case studies', 'prueba', 'pruebas', 'testimonio', 'testimonios', 'referencia', 'referencias', 'caso de exito', 'casos de exito'],
  price: ['prix', 'tarif', 'tarifs', 'tarification', 'cout', 'prix a l unite', 'price', 'prices', 'pricing', 'cost', 'precio', 'precios', 'tarifa', 'tarifas', 'costo', 'coste'],
  floor: ['floor price', 'plancher', 'prix plancher', 'prix minimum', 'floor', 'price floor', 'minimum price', 'precio minimo', 'piso'],
  delays: ['delai', 'delais', 'delais et conditions', 'conditions', 'conditions de paiement', 'delay', 'delays', 'lead time', 'lead times', 'terms', 'delays and terms', 'lead times and terms', 'plazo', 'plazos', 'plazos y condiciones', 'condiciones'],
  objections: ['objection', 'objections', 'objections attendues', 'expected objections', 'objecion', 'objeciones', 'objeciones esperadas', 'objeciones previstas'],
  objectionsElsewhere: ['objections entendues ailleurs', 'objections entendues chez d autres prospects', 'objections heard elsewhere', 'objections heard from other prospects', 'objeciones escuchadas en otros prospectos', 'objeciones escuchadas a otros prospectos'],
  regulation: ['reglementation', 'agrement', 'conformite', 'licence', 'regulation', 'regulations', 'compliance', 'license', 'regulacion', 'normativa', 'reglamentacion', 'licencia'],
  constraints: ['contrainte', 'contraintes', 'constraint', 'constraints', 'restriccion', 'restricciones'],
  // Fiche client
  company: ['entreprise', 'etablissement', 'entreprise / etablissement', 'societe', 'organisation', 'company', 'organization', 'organisation', 'establishment', 'empresa', 'establecimiento', 'empresa / establecimiento', 'organizacion'],
  sector: ['secteur', 'activite', 'sector', 'industry', 'activity', 'actividad', 'rubro'],
  website: ['site', 'site web', 'site internet', 'website', 'web site', 'sitio web', 'pagina web'],
  location: ['commune', 'commune / pays', 'ville', 'pays', 'lieu', 'location', 'city', 'country', 'town / country', 'ubicacion', 'ciudad', 'pais', 'municipio / pais'],
  contacts: ['interlocuteur', 'interlocuteurs', 'contact', 'contacts', 'participants', 'people', 'contacto', 'contactos', 'interlocutor', 'interlocutores', 'participantes'],
  meetingFormat: ['format du rendez-vous', 'format', 'rendez-vous', 'date du rendez-vous', 'meeting format', 'meeting', 'meeting date', 'formato de la reunion', 'formato', 'reunion', 'fecha de la reunion'],
  decisionProcess: ['processus de decision', 'processus decisionnel', 'decision', 'decision process', 'decision-making process', 'proceso de decision'],
  // Débrief
  outcome: ['resultat', 'issue', 'outcome', 'result', 'resultado'],
  objectionsHeard: ['objections entendues', 'objections heard', 'objeciones escuchadas'],
  decisionMaker: ['decideur', 'decideur (nom)', 'nom du decideur', 'decision maker', 'decision-maker', 'decision maker (name)', 'decisor', 'quien decide', 'responsable de la decision'],
  actions: ['action', 'actions', 'actions convenues', 'suite', 'suites', 'agreed actions', 'next actions', 'accion', 'acciones', 'acciones acordadas'],
  dates: ['date', 'dates', 'echeance', 'echeances', 'deadline', 'deadlines', 'fecha', 'fechas'],
  notes: ['notes', 'notes collees', 'notes / faits nouveaux', 'contexte', 'note', 'pasted notes', 'context', 'notas', 'notas pegadas', 'contexto'],
};

// minuscules, sans accents ni apostrophes, espaces simples
export const normKey = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, ' ').replace(/[«»"“”]/g, '').replace(/\s+/g, ' ').trim();

/**
 * Entrée du modèle (clé, libellé, synonyme, « Preuves : … », « price / floor ») → clés connues parmi `keys`.
 * Ordre : clé exacte ; tête avant « : — – ( » ; plusieurs têtes séparées par « / , et and y + » ;
 * enfin un synonyme contenu dans la phrase, s'il ne désigne qu'un seul champ.
 */
export function fieldKeys(item, keys, { loose = true } = {}) {
  const raw = String(item ?? '').trim();
  if (!raw) return [];
  const allowed = new Set(keys);
  if (allowed.has(raw)) return [raw];
  const lower = Object.fromEntries(keys.map((k) => [k.toLowerCase(), k]));
  const one = (s) => {
    const n = normKey(s).replace(/[.;!?]+$/, '');
    if (!n) return '';
    if (lower[n.replace(/\s/g, '')]) return lower[n.replace(/\s/g, '')];
    for (const k of keys) if ((SYN[k] || []).includes(n)) return k;
    return '';
  };
  const whole = one(raw);
  if (whole) return [whole];
  const head = raw.split(/\s*(?::|—|–|\(|\s-\s|=)\s*/)[0];
  const h = one(head);
  if (h) return [h];
  const parts = head.split(/\s*(?:\/|,|&|\+|;)\s*|\s+(?:and|et|y)\s+/).map(one);
  if (parts.length > 1 && parts.every(Boolean)) return [...new Set(parts)];
  if (!loose) return [];
  // dernier recours : un seul champ cité dans la phrase (« il manque des preuves chiffrées » → proofs)
  const n = ` ${normKey(raw)} `;
  const hits = new Set();
  for (const k of keys) {
    if (/[a-z][A-Z]/.test(k) && n.includes(` ${k.toLowerCase()} `)) hits.add(k);
    for (const s of SYN[k] || []) if (s.length >= 4 && n.includes(` ${s} `)) hits.add(k);
  }
  return hits.size === 1 ? [...hits] : [];
}

/** Une seule clé (la première reconnue) ou ''. */
export const fieldKey = (item, keys) => fieldKeys(item, keys)[0] || '';

/** Liste « missing » / « gaps » du modèle → clés exactes, sans doublon, dans l'ordre reçu. */
export const toFieldKeys = (items, keys) => [...new Set((Array.isArray(items) ? items : [items]).flatMap((x) => fieldKeys(typeof x === 'object' && x ? x.field : x, keys)))];

/**
 * Manques de la maturité [{field, why, fix}] → un manque par clé reconnue (« proofs / price » en donne deux) ;
 * une entrée non reconnue est gardée telle quelle pour l'affichage, mais ne pèse pas sur les questions.
 */
export function normalizeGaps(gaps, keys) {
  return (Array.isArray(gaps) ? gaps : []).flatMap((g) => {
    const ks = fieldKeys(g?.field, keys);
    return ks.length ? ks.map((field) => ({ ...g, field })) : [g];
  });
}
