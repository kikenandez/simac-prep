// lib/regulation.js — activité réglementée ? Détection, sources par pays et effet sur la maturité — logique pure, sans DOM.
// Une offre dans une activité réglementée (santé, finance, alimentation, enseignement, bâtiment…) ne peut pas être
// « prête à vendre » tant que la règle applicable n'est ni écrite dans la fiche, ni au moins cherchée.

// Domaines → racines de mots (fr / en / es, sans accents, début de mot). Repérer large : la personne confirme ensuite.
export const DOMAINS = {
  health: ['professionnel de sante', 'soins de sante', 'sante mentale', 'healthcare', 'health care', 'health service', 'mental health', 'servicios de salud', 'centro de salud', 'salud mental', 'medic', 'soin', 'therap', 'terap', 'kine', 'pharma', 'farmac', 'dentist', 'dental', 'dentaire', 'infirm', 'nurs', 'psycholog', 'nutrition', 'dietet', 'paramedic', 'optic', 'clinic', 'clinique', 'hopital', 'hospital', 'paciente'],
  finance: ['banque', 'bank', 'banco', 'credit', 'pret', 'loan', 'prestamo', 'assurance', 'insurance', 'seguro', 'invest', 'inversion', 'crypto', 'moyen de paiement', 'payment service', 'pasarela de pago', 'comptab', 'contab', 'accountan', 'accounting', 'patrimoine', 'gestion de fortune', 'wealth', 'financ', 'courtier', 'broker', 'corredor'],
  food: ['aliment', 'food', 'comida', 'restaura', 'traiteur', 'catering', 'boisson', 'bebida', 'beverage', 'alcool', 'alcohol', 'vins', 'wine', 'biere', 'beer', 'cerveza', 'boulang', 'panader', 'bakery', 'cosmeti', 'complement alimentaire', 'supplement', 'suplemento'],
  // « formation / capacitación » seule ne compte pas : une mise en service avec deux formations n'est pas un organisme de formation.
  education: ['enseign', 'teach', 'ensenanza', 'organisme de formation', 'formation professionnelle', 'formation certifiante', 'vocational training', 'training provider', 'formacion para el trabajo', 'educacion para el trabajo', 'formacion profesional', 'instituto de formacion', 'cours particulier', 'soutien scolaire', 'tutor', 'creche', 'nursery', 'guarderia', 'jardin infantil', 'childcare', 'garde d enfant', 'babysit', 'nounou', 'ninera', 'cuidado de ninos', 'accueil de mineur', 'colonie de vacance', 'summer camp', 'campamento'],
  sport: ['sport', 'deport', 'fitness', 'gym', 'coach sportif', 'entrenador personal', 'personal trainer', 'yoga', 'pilates', 'capoeira', 'natation', 'swim', 'natacion', 'escalade', 'climbing', 'escalada', 'plongee', 'diving', 'buceo'],
  construction: ['batiment', 'construction', 'construccion', 'travaux', 'renovat', 'remodel', 'electric', 'electric', 'plomb', 'plumb', 'fontaner', 'toiture', 'roof', 'tejado', 'architect', 'arquitect', 'chauffage', 'heating', 'calefaccion', 'gaz'],
  transport: ['transport', 'taxi', 'vtc', 'chauffeur', 'livraison', 'delivery', 'domicilio', 'demenag', 'mudanza', 'moving', 'logisti', 'flete', 'freight', 'fret'],
  legal: ['avocat', 'lawyer', 'abogad', 'juridi', 'legal', 'notaire', 'notar', 'immobili', 'real estate', 'inmobiliari', 'recouvrement', 'debt collection', 'cobranza', 'detective'],
  data: ['donnees personnelles', 'personal data', 'datos personales', 'rgpd', 'gdpr', 'videosurveillance', 'surveillance', 'vigilancia', 'securite privee', 'security guard', 'seguridad privada', 'biometri'],
  other: ['tourism', 'tourisme', 'turismo', 'voyage', 'travel agency', 'agencia de viaje', 'hebergement', 'alojamiento', 'hotel', 'jeux d argent', 'gambling', 'apuesta', 'casino', 'tabac', 'tobacco', 'tabaco', 'weapon', 'firearm', 'fournisseur d energie', 'energy supplier', 'photovolta', 'fotovolta', 'solaire', 'solar panel', 'panel solar', 'dechet', 'waste', 'residuo', 'pesticid', 'veterin', 'animal', 'cannabis', 'cbd', 'drone', 'pharmacie'],
};

const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, ' ');
// Faux positifs connus : « restauration écologique » n'est pas un restaurant. Ces tournures sont retirées avant la détection.
const NOT_A_DOMAIN = ['restauration ecologique', 'restauration des milieux', 'restauration des ecosystemes', 'restauration de la biodiversite', 'restauration des sols', 'restauration de sites', 'restauration de zones humides', 'restauration du patrimoine', 'restauration de meubles', 'restauration d oeuvres', 'restauration de tableaux', 'restauration de monuments', 'restauration de vehicules', 'restauration de donnees',
  'ecological restoration', 'habitat restoration', 'restauracion ecologica', 'restauracion de ecosistemas', 'restauracion del patrimonio', 'restauracion de muebles', 'restauracion de obras'];
const NOT_RX = new RegExp(NOT_A_DOMAIN.map((x) => x.replace(/ /g, '\\s+')).join('|'), 'g');
const productText = (product) => fold(TEXT_KEYS.map((k) => product[k] || '').join('\n')).replace(NOT_RX, ' ');
const RX = Object.fromEntries(Object.entries(DOMAINS).map(([d, stems]) => [d, new RegExp(`(?<![a-z0-9])(${[...new Set(stems)].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`)]));
// Ce que fait l'offre, pas à qui elle se vend : un éditeur qui vend aux écoles n'enseigne pas (cibles, preuves, prix,
// conditions, réglementation et contraintes déjà écrites ne comptent pas comme indice).
const TEXT_KEYS = ['name', 'oneLiner', 'who', 'mechanism'];

/** Domaines réglementés repérés dans la fiche (indices à confirmer, jamais une conclusion). */
export function detectDomains(product = {}) {
  const text = productText(product);
  return Object.keys(RX).filter((d) => RX[d].test(text));
}

/** Mots de la fiche qui ont déclenché l'indice (pour montrer à la personne sur quoi l'outil s'appuie). */
export function detectHints(product = {}) {
  const text = productText(product);
  const hints = [];
  for (const d of Object.keys(RX)) {
    const m = RX[d].exec(text); if (!m) continue;
    // le mot entier (« financ » → « financement »)
    hints.push({ domain: d, word: m[1] + (text.slice(m.index + m[1].length).match(/^[a-z0-9]*/)?.[0] || '') });
  }
  return hints;
}

// Réponse libre à la question « Réglementation » (dialogue guidé) → case à cocher. FR / EN / ES, sans accents.
// « pas de déclaration », « non réglementé », « no regulation », « no está regulado »… = Non ; « je ne sais pas » = Je ne sais pas ;
// « oui, il faut une licence » = Oui ; « pas encore », « en cours » = documents pas encore en main.
const NEG_OBJ = '(declaration|reglementation|autorisation|licence|agrement|diplome|permis|certification|norme|obligation|contrainte|exigence|demarche)s?';
const REQ = '( (requise?s?|necessaires?|obligatoires?|exigee?s?|particuliere?s?|speciale?s?))?';
const ANSWER_RX = {
  unknown: /(je ne sais pas|je sais pas|sais pas|aucune idee|pas sure?( que| de|$)|je dois verifier|i don t know|dont know|do not know|not sure|no idea|unsure|(^| )no (lo )?se( si| bien|$)|ni idea|no estoy segur|hay que verificar)/,
  pending: /(pas encore|en cours|bientot|not yet|in progress|pending|applied for|todavia no|aun no|en tramite|en proceso)/,
  // l'ordre compte : les tournures longues d'abord, pour qu'elles soient retirées entières avant de chercher le positif
  no: new RegExp([
    `(pas|aucune?|sans|ni) (de |d )?${NEG_OBJ}${REQ}`, 'rien n est (exige|requis|obligatoire|necessaire|demande)', 'rien a declarer', 'rien de (special|particulier)',
    '(non|pas|n est pas|ne sont pas|ne suis pas|ne releve pas d une activite) (reglementee?|soumise?|encadree?|concernee?)', 'activite (libre|non reglementee)',
    'pas (besoin|necessaire|obligatoire|requise?|exige)',
    'not regulated', 'unregulated', 'non.?regulated', 'no (regulations?|licen[cs]es?|permits?|declarations?|certifications?|authori[sz]ations?|requirements?|registrations?)( (needed|required))?', 'not (required|needed|subject to)', 'no need', 'nothing (required|needed|to declare|special)',
    'no (esta|es|son|estan|estamos) regulad[oa]s?', 'no regulad[oa]', 'sin (regulacion|licencias?|permisos?|registros?|declaracion|requisitos?)', 'ningun (permiso|registro|requisito|tramite)', 'ninguna (licencia|declaracion|autorizacion|regulacion|norma)',
    'no (se )?(requiere|necesita|exige|pide|aplica)', 'no hace falta', 'no hay (regulacion|requisitos?|normas?|nada)',
    '^\\s*(non|no|nope|aucune?|rien|nada|ningun[oa]?|none|nothing|n\\/?a)\\b',
  ].join('|')),
  yes: /(^\s*(oui|yes|si|yep)\b|il faut|obligatoire|exigee?|requise?|soumise? a|reglementee? par|agrement|habilitation|licence (de|d)|carte professionnelle|declaration (en|a|aupres|obligatoire)|required|requires|must have|subject to|regulated by|licen[cs]e (to|from)|requiere|obligatori|se necesita|hace falta|sujeto a|regulad[oa] por|registro (sanitario|ante|en)|licencia de|habilitacion)/,
};

/**
 * Lit une réponse libre sur la réglementation et dit quelle case cocher.
 * → { sector: 'no' | 'yes' | 'unknown', docs?: 'no' } ou null si la réponse ne permet pas de trancher.
 * Le négatif est lu avant le positif : « pas obligatoire » ou « no requiere licencia » ne cochent pas « Oui ».
 */
export function readRegulationAnswer(text, { sector: current = '' } = {}) {
  const s = fold(text).replace(/[«»"“”.!?;:()]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  if (ANSWER_RX.unknown.test(s)) return { sector: 'unknown' };
  if (ANSWER_RX.pending.test(s)) return current === 'yes' || ANSWER_RX.yes.test(s) ? { sector: 'yes', docs: 'no' } : null;
  const no = ANSWER_RX.no.test(s);
  // le positif se lit sur le texte sans ses tournures négatives (« pas obligatoire », « not required »…)
  const yes = ANSWER_RX.yes.test(s.replace(new RegExp(ANSWER_RX.no.source, 'g'), ' '));
  if (no && !yes) return { sector: 'no' };
  if (yes && !no) return { sector: 'yes' };
  return null;
}

// Mots de recherche dans la langue du pays.
const WORDS = {
  fr: 'réglementation activité autorisation obligatoire',
  en: 'regulation licence permit requirements',
  es: 'regulación normativa licencia permiso requisitos',
};
const COUNTRY_LANG = { FR: 'fr', BE: 'fr', US: 'en', CA: 'en', GB: 'en' };
const countryLang = (code, uiLang = 'fr') => (code === 'INT' ? uiLang : COUNTRY_LANG[code] || 'es');

// Portails officiels du droit applicable (pages d'accueil, ouvertes par l'utilisateur).
export const LAW_PORTALS = {
  FR: [{ label: 'Légifrance', url: 'https://www.legifrance.gouv.fr/' }, { label: 'Entreprendre.Service-Public.fr', url: 'https://entreprendre.service-public.fr/' }],
  BE: [{ label: 'Justel (Moniteur belge)', url: 'https://www.ejustice.just.fgov.be/' }],
  ES: [{ label: 'BOE', url: 'https://www.boe.es/' }],
  CO: [{ label: 'SUIN-Juriscol', url: 'https://www.suin-juriscol.gov.co/' }, { label: 'Gestor Normativo (Función Pública)', url: 'https://www.funcionpublica.gov.co/eva/gestornormativo/' }],
  MX: [{ label: 'Diario Oficial de la Federación', url: 'https://www.dof.gob.mx/' }, { label: 'gob.mx — Trámites', url: 'https://www.gob.mx/tramites' }],
  PA: [{ label: 'Gaceta Oficial', url: 'https://www.gacetaoficial.gob.pa/' }, { label: 'Panamá Emprende', url: 'https://www.panamaemprende.gob.pa/' }],
  AR: [{ label: 'SAIJ', url: 'https://www.saij.gob.ar/' }, { label: 'Boletín Oficial', url: 'https://www.boletinoficial.gob.ar/' }],
  CL: [{ label: 'LeyChile (BCN)', url: 'https://www.bcn.cl/leychile/' }],
  UY: [{ label: 'IMPO', url: 'https://www.impo.com.uy/' }],
  PE: [{ label: 'El Peruano — Normas legales', url: 'https://diariooficial.elperuano.pe/' }],
  EC: [{ label: 'Registro Oficial', url: 'https://www.registroficial.gob.ec/' }],
  US: [{ label: 'SBA — Licenses and permits', url: 'https://www.sba.gov/business-guide/launch-your-business/apply-licenses-permits' }, { label: 'eCFR', url: 'https://www.ecfr.gov/' }],
  CA: [{ label: 'BizPaL', url: 'https://www.bizpal-perle.ca/' }, { label: 'Justice Laws', url: 'https://laws-lois.justice.gc.ca/' }],
  GB: [{ label: 'GOV.UK — Licence finder', url: 'https://www.gov.uk/licence-finder' }, { label: 'legislation.gov.uk', url: 'https://www.legislation.gov.uk/' }],
};

/** Requête web : ce que vend l'offre + mots « réglementation » dans la langue du pays + pays. */
export function regulationQuery(product = {}, { code = 'FR', geography = '', uiLang = 'fr' } = {}) {
  const what = String(product.name || product.oneLiner || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  return [what, WORDS[countryLang(code, uiLang)], geography].filter(Boolean).join(' ');
}

/** Liens à ouvrir : portails officiels du pays + une recherche web prête. */
export function regulationLinks(product, opts = {}) {
  const web = { label: 'Google', url: `https://www.google.com/search?q=${encodeURIComponent(regulationQuery(product, opts))}` };
  return [...(LAW_PORTALS[opts.code] || []), web];
}

/** Exigences appuyées par une source réellement trouvée (proposition après recherche, pays affiché). */
export function sourcedRequirements(proposal) {
  if (!proposal || proposal.regulated !== 'yes') return [];
  return (proposal.requirements || []).filter((r) => r?.item && /^https?:\/\//.test(String(r.source || '')));
}

/**
 * État de la réglementation pour la maturité, à partir de deux questions posées à la personne :
 *  sector : « Savez-vous si votre activité est réglementée ? » → 'yes' | 'no' | 'unknown' | '' (pas répondu)
 *  docs   : « Avez-vous déjà les documents / certifications exigés ? » (si sector = 'yes') → 'yes' | 'no' | 'unsure' | ''
 * detected = indice dans la fiche (mots) OU avis de l'IA : une SUPPOSITION, jamais un motif de plafond à elle seule.
 * proposal = proposition après recherche ; seules ses exigences avec une URL trouvée comptent comme preuve.
 *  - sector 'no' → la personne l'a vérifié : pas de plafond ;
 *  - sector 'yes' + docs 'yes' → prête : pas de plafond (une recherche peut confirmer) ;
 *  - sector 'yes' + docs 'no' / 'unsure' / '' → plafond 3 (c'est la réponse de la personne qui fonde le plafond) ;
 *  - 'unknown' ou pas répondu :
 *      · la recherche cite au moins un texte (URL) qui exige quelque chose → 'sourced', plafond 4, sources affichées ;
 *      · simple indice (mots, avis de l'IA) sans source → 'suspected' : pas de plafond, on montre l'indice et on cherche ;
 *      · rien → 'none'.
 * search : 'propose' (chercher et proposer) | 'confirm' (documents déclarés) | ''.
 */
export function regulationStatus(product = {}, { aiRegulated = false, searched = false, answers = {}, proposal = null, domain = '' } = {}) {
  let domains = detectDomains(product);
  let hints = detectHints(product);
  // secteur corrigé par la personne : « none » = mauvaise déduction ; un domaine = celui-là seulement
  if (domain === 'none') { domains = []; hints = []; }
  else if (DOMAINS[domain]) { domains = [domain]; hints = hints.filter((h) => h.domain === domain); }
  const detected = Boolean(aiRegulated) || domains.length > 0;
  const sector = ['yes', 'no', 'unknown'].includes(answers.sector) ? answers.sector : '';
  const docs = sector === 'yes' && ['yes', 'no', 'unsure'].includes(answers.docs) ? answers.docs : '';
  const sources = sourcedRequirements(proposal);
  let status, cap = null;
  if (sector === 'no') status = 'declared_no';
  else if (sector === 'yes') { status = docs === 'yes' ? 'ready' : 'not_ready'; cap = docs === 'yes' ? null : 3; }
  else if (sources.length) { status = 'sourced'; cap = 4; }
  else if (detected) status = 'suspected';
  else status = 'none';
  const search = status === 'ready' ? 'confirm' : (sector === 'unknown' || (sector === '' && detected) || (sector === 'yes' && docs !== 'yes')) ? 'propose' : '';
  return { detected, aiRegulated: Boolean(aiRegulated), regulated: sources.length > 0 || sector === 'yes', domains, hints, sources, sector, docs, searched: Boolean(searched), status, cap, search, domain: DOMAINS[domain] || domain === 'none' ? domain : '' };
}

const VERDICT_BY_SCORE = { 1: 'travailler l’offre', 2: 'travailler l’offre', 3: 'prêt pour des réunions à blanc', 4: 'prêt pour la vente', 5: 'prêt pour la vente' };

/**
 * Applique le critère « réglementation » à une maturité renvoyée par l'IA (plafond selon regulationStatus).
 * Tant qu'un plafond s'applique, un manque « regulation » figure dans les manques (il devient bloquant à 3 ou moins).
 * Sans source ni réponse, pas de plafond : un simple indice ne retire rien et le manque « regulation » de l'IA est retiré.
 * gaps : { sourced, not_ready } → { why, fix } dans la langue de l'interface (fournis par l'appelant).
 */
export function applyRegulation(maturity, product, { aiRegulated, searched = false, answers = {}, proposal = null, domain = '', gaps: texts = {} } = {}) {
  if (!maturity) return maturity;
  const ai = maturity.regulation || {};
  const st = regulationStatus(product, { aiRegulated: aiRegulated ?? ai.regulated === true, searched, answers, proposal, domain });
  const raw = Math.min(5, Math.max(1, Number(maturity.score) || 1));
  const score = st.cap ? Math.min(raw, st.cap) : raw;
  let gaps = (maturity.gaps || []).filter((g) => g?.field !== 'regulation' || st.cap);
  if (st.cap) {
    const own = { field: 'regulation', why: texts[st.status]?.why || '', fix: texts[st.status]?.fix || '' };
    gaps = [own, ...gaps.filter((g) => g?.field !== 'regulation')];
  }
  const verdict = score < raw ? VERDICT_BY_SCORE[score] : maturity.verdict;
  return { ...maturity, score, rawScore: raw, verdict, gaps, regulation: { ...ai, ...st } };
}

/** Proposition de l'IA après recherche : sources limitées aux résultats réellement trouvés. */
export function sanitizeProposal(result, results = []) {
  const urls = new Set(results.map((r) => r.source));
  const str = (v) => String(v ?? '').trim();
  const requirements = (Array.isArray(result?.requirements) ? result.requirements : []).slice(0, 6)
    .map((r) => ({ item: str(r?.item), authority: str(r?.authority), source: urls.has(str(r?.source)) ? str(r?.source) : '' }))
    .filter((r) => r.item);
  return { regulated: ['yes', 'no', 'unknown'].includes(result?.regulated) ? result.regulated : 'unknown', summary: str(result?.summary), requirements, field_value: str(result?.field_value) };
}
