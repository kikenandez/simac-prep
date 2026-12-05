// Manques du modèle → clés exactes (test du 4 déc. 2026 : « preuves », « prix » au lieu de proofs, price ; une question au lieu de trois).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setLang, dictionary } from '../web/lib/i18n.js';
import { fieldKeys, fieldKey, toFieldKeys, normalizeGaps } from '../web/lib/fieldkeys.js';
import { OFFER_KEY_ORDER, blockersFrom, questionTodo } from '../web/lib/offer.js';
import { offerLabels, clientLabels, debriefLabels, labelFields } from '../web/lib/fields.js';
import { offerMaturityMessages, offerExtractMessages, clientExtractMessages, debriefExtractMessages } from '../web/lib/prompts.js';

test('labels and synonyms in FR / EN / ES map to the exact key', () => {
  assert.deepEqual(toFieldKeys(['preuves', 'prix', 'objections'], OFFER_KEY_ORDER), ['proofs', 'price', 'objections']);
  assert.deepEqual(toFieldKeys(['Proof', 'pricing', 'Precio mínimo', 'pruebas'], OFFER_KEY_ORDER), ['proofs', 'price', 'floor']);
  assert.equal(fieldKey('Preuves : aucun chiffre de résultat', OFFER_KEY_ORDER), 'proofs');
  assert.equal(fieldKey('Prix ramené à l’unité du client', OFFER_KEY_ORDER), 'price');
  assert.deepEqual(fieldKeys('preuves / prix', OFFER_KEY_ORDER), ['proofs', 'price']);
  assert.equal(fieldKey('nextStep', OFFER_KEY_ORDER), 'nextStep');
  assert.equal(fieldKey('next step', OFFER_KEY_ORDER), 'nextStep');
  assert.equal(fieldKey('Réglementation', OFFER_KEY_ORDER), 'regulation');
  assert.equal(fieldKey('un mot sans rapport', OFFER_KEY_ORDER), '');
});

test('every interface label, in every language, maps back to its key', () => {
  const D = dictionary();
  for (const labels of [offerLabels(), clientLabels(), debriefLabels()]) {
    const keys = Object.keys(labels);
    for (const [k, fr] of Object.entries(labels)) {
      if (k === 'dates') continue;
      for (const l of [fr, D[fr]?.en, D[fr]?.es].filter(Boolean)) assert.equal(fieldKey(l, keys), k, `${l} → ${k}`);
    }
  }
});

test('the maturity blockers keep every gap the model wrote as a label: three questions, not one', () => {
  const maturity = { score: 3, gaps: [{ field: 'preuves' }, { field: 'prix' }, { field: 'objections' }] };
  assert.deepEqual(blockersFrom(maturity), ['proofs', 'price', 'objections']);
  const full = Object.fromEntries(OFFER_KEY_ORDER.map((k) => [k, 'x']));
  assert.deepEqual(questionTodo({ current: full, blockers: blockersFrom(maturity) }), ['proofs', 'price', 'objections']);
  assert.deepEqual(normalizeGaps([{ field: 'proofs / price', why: 'w' }, { field: '???' }], OFFER_KEY_ORDER).map((g) => g.field), ['proofs', 'price', '???']);
});

test('missing lists show labels even when the model wrote French words in an ES session', () => {
  setLang('es', { reload: false });
  assert.equal(labelFields(['preuves', 'prix'], offerLabels()), 'Pruebas, Precio');
  setLang('fr', { reload: false });
});

test('prompts list the exact keys the code expects', () => {
  const m = offerMaturityMessages({ lang: 'fr', current: {} })[1].content;
  assert.match(m, /UNE clé EXACTE parmi oneLiner\|targets\|problem/);
  assert.match(offerExtractMessages({ lang: 'fr', description: 'x', sources: '', current: {} })[1].content, /clés EXACTES/);
  assert.match(clientExtractMessages({ lang: 'fr', description: 'x', current: {} })[1].content, /clés EXACTES vides \(parmi company\|/);
  assert.match(debriefExtractMessages({ lang: 'fr', description: 'x', current: {}, today: '2026-12-05' })[1].content, /parmi outcome\|objectionsHeard/);
});
