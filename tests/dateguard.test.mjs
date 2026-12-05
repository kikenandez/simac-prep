import test from 'node:test';
import assert from 'node:assert/strict';
const { findDates, knownDates, guardText, guardDates, dateContext, meetingTextFrom, DATE_MARK } = await import('../web/lib/dateguard.js');

// Cas du test du 4 déc. 2026 : rendez-vous saisi « en janvier » ou « le 14 janvier », sans année.
const TODAY = '2026-12-05';
const DATA = '{"meetingFormat":"visio le 14 janvier, 45 min"} {"actions":[{"due":"2027-01-20"}]} rapport annuel de mars 2025';
const known = knownDates(DATA, TODAY);

test('a date without a year resolves to its next occurrence after today', () => {
  assert.ok(known.some((k) => k.m === 1 && k.d === 14 && k.y === 2027));
  assert.ok(known.some((k) => k.m === 12 && k.d === 5 && k.y === 2026 && k.kind === 'today'));
});

test('invented day dates are replaced by a visible marker, in FR / EN / ES', () => {
  assert.equal(guardText('Je vous propose le 15 février à 10h.', known, 'fr').text, `Je vous propose ${DATE_MARK.fr}.`);
  assert.equal(guardText('Shall we meet on February 15 at 10am?', known, 'en').text, `Shall we meet ${DATE_MARK.en}?`);
  assert.equal(guardText('¿Nos vemos el jueves 15 de febrero a las 10:00?', known, 'es').text, `¿Nos vemos ${DATE_MARK.es}?`);
  assert.equal(guardText('signature on 15/02/2027', known, 'en').text, `signature ${DATE_MARK.en}`);
});

test('dates present in the data stay; a wrong year is corrected; an invented time is dropped', () => {
  assert.equal(guardText('Visio le 14 janvier.', known, 'fr').text, 'Visio le 14 janvier.');
  assert.equal(guardText('le 20 janvier', known, 'fr').text, 'le 20 janvier');
  assert.equal(guardText('Rendez-vous du 14 janvier 2026.', known, 'fr').text, 'Rendez-vous du 14 janvier 2027.');
  assert.equal(guardText('Decision in January 2026.', knownDates('first call in January', TODAY), 'en').text, 'Decision in January 2027.');
  assert.equal(guardText('le 20 janvier à 10h', known, 'fr').text, 'le 20 janvier');
  const withTime = knownDates('rdv le 20 janvier à 10h30', TODAY);
  assert.equal(guardText('le 20 janvier à 10h30', withTime, 'fr').text, 'le 20 janvier à 10h30');
  assert.equal(guardText('rapport de mars 2025', known, 'fr').text, 'rapport de mars 2025');
});

test('scores, counts and lone month words are not dates', () => {
  const s = 'Maturité 3/5, service 24/7, les 7 erreurs, il y a 2 ans, avant la Toussaint, sept personnes, hace 3 años';
  assert.equal(guardText(s, known, 'fr').text, s);
  assert.deepEqual(findDates('mai, juin, juillet').length, 0);
});

test('guardDates walks the JSON: invented "due" emptied unless the task computes it', () => {
  const out = guardDates({ email_body: 'Rendez-vous le 15 février.', next_action: { due: '2027-02-15' }, a: [{ due: '2027-01-20' }], facts: [{ date: '2019' }] }, known, 'fr');
  assert.equal(out.email_body, `Rendez-vous ${DATE_MARK.fr}.`);
  assert.equal(out.next_action.due, '');
  assert.equal(out.a[0].due, '2027-01-20');
  assert.equal(guardDates({ due: '2026-12-07' }, known, 'fr', { allowDue: true }).due, '2026-12-07');
});

test('dateContext gives today and the meeting date with the resolved year', () => {
  const ctx = dateContext({ today: TODAY, meetingText: meetingTextFrom(DATA), known, lang: 'fr' });
  assert.match(ctx, /DATE DU JOUR : 2026-12-05/);
  assert.match(ctx, /RENDEZ-VOUS : 2027-01-14/);
  assert.match(dateContext({ today: TODAY, meetingText: 'premier appel en enero', known: [], lang: 'es' }), /REUNIÓN : 2027-01/);
  assert.match(dateContext({ today: TODAY, meetingText: '', known: [], lang: 'en' }), /MEETING : no date entered/);
});
