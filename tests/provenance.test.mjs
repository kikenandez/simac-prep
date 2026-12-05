// Objections entendues chez d'autres prospects : possibles ici, jamais « dites par ce client » (test du 4 déc. 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { tagObjections, splitNotes, similarity } from '../web/lib/provenance.js';
import { simacMessages } from '../web/lib/prompts.js';

const elsewhere = 'Pourquoi travailler avec vous, qui appartenez à un groupe concurrent ?\nVotre prix est trop élevé pour notre budget annuel';
const clientNotes = 'La directrice des risques veut une réponse écrite sur le calendrier du comité.\nObjections entendues chez d’autres prospects :\n- conflit d’intérêts avec notre groupe\n- délai de référencement trop long';

test('notes are split between this client and other prospects', () => {
  const n = splitNotes(clientNotes);
  assert.equal(n.client.length, 1);
  assert.deepEqual(n.elsewhere, ['conflit d’intérêts avec notre groupe', 'délai de référencement trop long']);
});

test('an objection the model says this client raised, found only among other prospects, is tagged elsewhere', () => {
  const n = splitNotes(clientNotes);
  const out = tagObjections([
    { objection: 'Vous appartenez à un groupe concurrent : pourquoi travailler avec vous ?', source: 'client' },
    { objection: 'Le délai de référencement est trop long', source: 'client' },
    { objection: 'Nous voulons une réponse écrite sur le calendrier du comité', source: 'guess' },
    { objection: 'Nous avons déjà un prestataire', source: 'client' },
    { objection: 'Votre équipe est trop jeune pour nos comités', source: 'client' },
    { objection: 'Trop cher', source: 'offer' },
  ], { clientTexts: n.client, elsewhereTexts: [elsewhere, ...n.elsewhere], offerTexts: ['Trop cher ; Déjà un prestataire'] });
  assert.deepEqual(out.map((o) => o.source), ['elsewhere', 'elsewhere', 'client', 'offer', 'guess', 'offer']);
});

test('similarity needs shared meaningful words', () => {
  assert.equal(similarity('Votre prix est trop élevé', 'Le planning est serré'), 0);
  assert.ok(similarity('prix trop élevé pour le budget', 'Votre prix est trop élevé pour notre budget annuel') >= 0.5);
});

test('the SIMAC prompt asks for the provenance and the system rule keeps other prospects apart', () => {
  const [sys, user] = simacMessages({ lang: 'fr', product: { objectionsElsewhere: 'x' }, client: {}, brief: {}, persona: {}, objective: {}, market: null });
  assert.match(sys.content, /AUTRES PROSPECTS[^\n]*jamais dites par lui/);
  assert.match(user.content, /"source":"client \(dite par CE client/);
});
