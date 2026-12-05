// tests/guards.test.mjs — contrôles dans le code (retour testeur B2B, déc. 2026) : connu / supposé, jargon, objection prioritaire,
// secteur déduit corrigeable, recherche par sigle dans l'Annuaire.
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitProblems, echoesOffer, offerJargon, findJargon, withoutClientWords, checkPriority } from '../web/lib/guards.js';
import { detectDomains, regulationStatus } from '../web/lib/regulation.js';
import { rankCompanies, groundBrief, makeSource, sourceId } from '../web/lib/research.js';
import { simacMessages, clientBriefMessages } from '../web/lib/prompts.js';

const product = {
  name: 'Mandat de gestion ISR', oneLiner: 'Un mandat de gestion ISR pour caisses de retraite, labellisé SFDR article 9.',
  advantages: 'Réduire le risque de non-conformité réglementaire du portefeuille\nReporting ESG trimestriel automatisé',
  mechanism: 'Audit du portefeuille\nAllocation sur 12 mois\nReporting ESG trimestriel', problem: 'Les caisses manquent de temps pour suivre la réglementation',
  proofs: '3 caisses clientes, 1,2 Md€ sous mandat', price: '0,35 % HT par an',
};

test('a problem is known only with a valid cited source, never when it restates the offer', () => {
  const ids = new Set(['client', 'web:https://ex.org']);
  const out = splitProblems([
    { problem: 'Le conseil a demandé un audit de son portefeuille en 2026', basis: 'known', source_ids: ['web:https://ex.org'] },
    { problem: 'Risque de non-conformité réglementaire du portefeuille', basis: 'known', source_ids: ['client'] },
    { problem: 'Peu de temps pour la veille', basis: 'known', source_ids: ['fake'] },
    'Chaîne héritée d’une ancienne fiche',
  ], { validIds: ids, product });
  assert.deepEqual(out.map((p) => p.basis), ['known', 'assumed', 'assumed', 'assumed']);
  assert.equal(out[1].fromOffer, true);
  assert.deepEqual(out[2].source_ids, []);
  assert.ok(echoesOffer('Reporting ESG trimestriel', product));
  assert.ok(!echoesOffer('Le directeur part à la retraite en mars', product));
});

test('groundBrief keeps known/assumed problems and checks their sources', () => {
  const src = makeSource('https://ex.org', 'web', 'Texte');
  const b = groundBrief({ likely_problems: [{ problem: 'Audit demandé par le conseil', basis: 'known', source_ids: [sourceId(src)] }, { problem: 'Budget serré', basis: 'known', source_ids: [] }] }, [src], false, product);
  assert.deepEqual(b.likely_problems.map((p) => p.basis), ['known', 'assumed']);
});

test('offer jargon: acronyms and technical tokens from the sheet, not common ones, not the client’s own words', () => {
  const terms = offerJargon(product, ['allocation stratégique']);
  for (const x of ['ISR', 'SFDR', 'ESG', 'allocation stratégique']) assert.ok(terms.includes(x), x);
  for (const x of ['HT', '12', 'Md']) assert.ok(!terms.includes(x), x);
  assert.deepEqual(findJargon('Bonjour, notre mandat ISR et son reporting esg…', terms), ['ISR', 'ESG']);
  assert.deepEqual(findJargon('Une crise sur vos placements', terms), []);
  // le client parle lui-même d'ESG : permis
  assert.ok(!withoutClientWords(terms, 'Notre politique ESG date de 2024').includes('ESG'));
  assert.deepEqual(offerJargon({ mechanism: 'Séance de 2h, 30min de debrief, 3 mois' }), []);
});

test('priority objection goes first, keeps its exact words and needs four steps that quote it', () => {
  const p = 'Pourquoi travailler avec vous, qui appartenez à un groupe concurrent ?';
  const bad = checkPriority([{ objection: 'C’est trop cher', response: 'x' }, { objection: 'Pourquoi vous, qui appartenez à un groupe concurrent ?', response: 'Nous avons les agréments AMF.' }], p);
  assert.equal(bad.objections[0].priority, true);
  assert.equal(bad.objections[0].objection, p);
  assert.equal(bad.objections.length, 2);
  assert.equal(bad.priority.ok, false);
  assert.deepEqual(bad.priority.missing, ['welcome', 'dig', 'answer', 'relaunch']);
  const good = checkPriority([{ objection: p, priority: true, steps: { welcome: `« ${p} » : bonne question.`, dig: 'Qu’est-ce qui vous inquiète ?', answer: 'Nos équipes et décisions sont séparées.', relaunch: 'On regarde la suite ?' } }], p);
  assert.equal(good.priority.ok, true);
  assert.equal(checkPriority([{ objection: 'a' }], '').priority, null);
  // absente de la liste : ajoutée en tête, à travailler
  assert.equal(checkPriority([{ objection: 'C’est trop cher' }], p).objections[0].objection, p);
});

test('prompts carry the jargon list, the priority objection and the known/assumed rule', () => {
  const m = simacMessages({ lang: 'fr', product, client: {}, brief: {}, persona: {}, objective: {}, market: null, jargon: ['ISR'], priority: 'Pourquoi vous ?' })[1].content;
  assert.match(m, /JARGON INTERDIT.*« ISR »/);
  assert.match(m, /OBJECTION PRIORITAIRE \(ses mots exacts\) : « Pourquoi vous \? »/);
  const b = clientBriefMessages({ lang: 'en', product, client: {}, sources: '', history: '', market: null })[1].content;
  assert.match(b, /"basis":"known\|assumed"/);
  assert.match(b, /NE PROJETTE PAS L'OFFRE/);
});

test('sector: « restauration écologique » is not a restaurant, and the user can correct the deduced sector', () => {
  assert.deepEqual(detectDomains({ oneLiner: 'Restauration écologique de zones humides pour les collectivités' }), []);
  assert.deepEqual(detectDomains({ oneLiner: 'Restauración ecológica de ecosistemas' }), []);
  assert.deepEqual(detectDomains({ oneLiner: 'Traiteur et restauration collective' }), ['food']);
  const p = { oneLiner: 'Un restaurant bio en centre-ville' };
  assert.equal(regulationStatus(p).status, 'suspected');
  assert.equal(regulationStatus(p, { domain: 'none' }).status, 'none');
  assert.deepEqual(regulationStatus({ oneLiner: 'Conseil' }, { domain: 'finance' }).domains, ['finance']);
});

test('Annuaire: the company known by its acronym comes before small namesakes', () => {
  const results = [
    { siren: '1', nom_complet: 'MGEN TAXI', categorie_entreprise: 'PME', tranche_effectif_salarie: '01', etat_administratif: 'A' },
    { siren: '2', nom_complet: 'MUTUELLE GENERALE DE L EDUCATION NATIONALE (MGEN)', sigle: 'MGEN', categorie_entreprise: 'GE', tranche_effectif_salarie: '53', etat_administratif: 'A' },
    { siren: '3', nom_complet: 'ASSOCIATION MGEN SPORT', categorie_entreprise: 'PME', tranche_effectif_salarie: '00', etat_administratif: 'A' },
  ];
  assert.equal(rankCompanies(results, 'mgen')[0].siren, '2');
});
