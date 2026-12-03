// tests/regulation-e2e.mjs — réglementation dans la maturité de l'offre (es + Colombie, fr + coaching). Prérequis : serveur statique sur :8765 + Playwright.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { CONFIG } from '../web/config.js';
const shots = process.env.SHOTS || 'test-results';
fs.mkdirSync(shots, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

async function open(lang, country) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(([version, country]) => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.setItem('simac.consent', JSON.stringify({ accepted: true, version }));
    localStorage.setItem('simac.llm.settings', JSON.stringify({ provider: 'mock' }));
    localStorage.setItem('simac.country', country);
  }, [CONFIG.termsVersion, country]);
  await page.route('**/*', route => route.request().url().startsWith('http://localhost:8765/') ? route.continue() : route.fulfill({ status: 200, body: '' }));
  await page.goto(`http://localhost:8765/?lang=${lang}`);
  await page.waitForSelector('#offer-maturity');
  return { page, errors };
}

const status = (page) => page.getAttribute('#regulation-card', 'data-status');
const gapLabels = (page) => page.$$eval('#offer-maturity-out .grid > div:nth-child(2) li b', (bs) => bs.map((b) => b.textContent));

// Espagnol, Colombie : clinique dentaire → activité réglementée, deux questions, plafond tant que les documents manquent
{
  const { page, errors } = await open('es', 'CO');
  await page.fill('[data-bind="product.name"]', 'Clínica dental móvil');
  await page.fill('[data-bind="product.oneLiner"]', 'Limpiezas dentales en la empresa, sin desplazarse');
  // les questions sont là avant même la maturité
  await page.click('[data-step=client]'); await page.click('[data-step=offer]');
  await page.waitForSelector('#regulation-card');
  assert.equal(await status(page), 'suspected', 'a hint only: no cap');
  const card = await page.textContent('#regulation-card');
  assert.match(card, /sin ningún texto ni enlace que lo respalde \(indicio: palabras de la ficha: « clinica »/);
  assert.match(card, /Regulación \(Colombia\)/);
  assert.match(card, /¿Sabes si tu producto o servicio pertenece a un sector o mercado regulado\?/);
  assert.ok(await page.$('#regulation-card a[href="https://www.suin-juriscol.gov.co/"]'));
  assert.match(await page.getAttribute('#regulation-card a[href^="https://www.google.com/search"]', 'href'), /regulaci%C3%B3n.*Colombia/);
  // maturité : pas de plafond ni de manque Regulación sur une simple supposition ; proposition lancée seule
  await page.click('#offer-maturity'); await page.waitForSelector('.gauge');
  await page.waitForSelector('#regulation-card .reg-proposal');
  assert.match(await page.textContent('#regulation-card .reg-proposal'), /Propuesta de la IA, sin búsqueda web/);
  assert.match(await page.textContent('#regulation-card .reg-proposal'), /sin fuente: suposición por verificar/, 'a requirement without a found URL says so');
  assert.equal(await status(page), 'suspected', 'a proposal without sources does not cap');
  assert.ok(!(await gapLabels(page)).includes('Regulación'));
  // avertissement « tal cual » sous la maturité et dans la carte Regulación
  assert.equal((await page.$$('[data-role="maturity-disclaimer"]')).length, 2);
  assert.match(await page.textContent('#offer-maturity-out [data-role="maturity-disclaimer"]'), /«tal cual».*sector o mercado regulado.*Ningún compromiso ni responsabilidad/);
  // la proposition remplit le champ, sans lever le plafond : ce sont les réponses qui comptent
  await page.click('#regulation-use');
  assert.match(await page.inputValue('[data-bind="product.regulation"]'), /^\[DEMO\] Habilitación/);
  assert.equal(await status(page), 'suspected');
  // « Sí » → question des documents ; « No » → plafond et nouvelle proposition ; « Sí, los tengo » → plus de plafond
  await page.check('input[name="reg-sector"][value="yes"]'); await page.waitForSelector('input[name="reg-docs"]');
  assert.equal(await status(page), 'not_ready');
  assert.match(await page.textContent('#regulation-card'), /Según tu respuesta/);
  await page.check('input[name="reg-docs"][value="no"]'); await page.waitForSelector('#regulation-card[data-status="not_ready"] .reg-proposal');
  assert.equal((await gapLabels(page))[0], 'Regulación');
  await page.check('input[name="reg-docs"][value="yes"]'); await page.waitForSelector('#regulation-card[data-status="ready"]');
  assert.match(await page.textContent('#regulation-search'), /Confirmar con una búsqueda/);
  assert.ok(!(await gapLabels(page)).includes('Regulación'));
  await page.screenshot({ path: shots + '/regulation-es.png' });
  // recharger : les réponses sont conservées
  await page.reload(); await page.waitForSelector('#regulation-card[data-status="ready"]');
  assert.ok(await page.isChecked('input[name="reg-docs"][value="yes"]'));
  // autre pays : on redemande (réponses par pays) ; retour en Colombie : réponses retrouvées
  await page.selectOption('.country-switch select >> nth=0', 'ES');
  await page.waitForSelector('#regulation-card');
  assert.match(await page.textContent('#regulation-card'), /Regulación \(España\)/);
  assert.equal(await page.isChecked('input[name="reg-sector"][value="yes"]'), false);
  assert.equal(await page.$('input[name="reg-docs"]'), null);
  assert.equal(await status(page), 'suspected', 'Spain: no answer yet, back to a mere hint');
  assert.ok(!(await gapLabels(page)).includes('Regulación'));
  await page.selectOption('.country-switch select >> nth=0', 'CO');
  await page.waitForSelector('#regulation-card[data-status="ready"]');
  assert.ok(!(await gapLabels(page)).includes('Regulación'));
  assert.deepEqual(errors, []);
  await page.close();
}

// Français, France : coaching de prospection → rien de réglementé ; « Je ne sais pas » lance quand même la recherche
{
  const { page, errors } = await open('fr', 'FR');
  await page.fill('[data-bind="product.name"]', 'Coaching prospection 3 mois');
  await page.fill('[data-bind="product.oneLiner"]', 'Un accompagnement de 3 mois pour structurer la prospection d’une petite entreprise.');
  await page.click('#offer-maturity'); await page.waitForSelector('.gauge');
  assert.equal(await status(page), 'none');
  assert.match(await page.textContent('#regulation-card'), /Rien n’indique une activité réglementée/);
  assert.equal(await page.$('#regulation-search'), null, 'no search without a reason');
  assert.ok(await page.$('#regulation-card a[href="https://www.legifrance.gouv.fr/"]'));
  await page.check('input[name="reg-sector"][value="unknown"]'); await page.waitForSelector('#regulation-card .reg-proposal');
  await page.check('input[name="reg-sector"][value="no"]'); await page.waitForSelector('#regulation-card[data-status="declared_no"]');
  assert.deepEqual(errors, []);
  await page.close();
}

// Français : logiciel en ligne (indice « comptabilité ») → pas de plafond ; la réponse libre « pas de déclaration » coche « Non »
{
  const { page, errors } = await open('fr', 'FR');
  const fill = { name: 'Facturo', oneLiner: 'Logiciel en ligne de facturation et de comptabilité pour indépendants', targets: 'Indépendants', problem: 'Facturer prend trop de temps', nextStep: 'Un essai gratuit', price: '12 € par mois', proofs: '300 clients', objections: 'Trop cher\nJ’ai déjà Excel' };
  for (const [k, v] of Object.entries(fill)) await page.fill(`[data-bind="product.${k}"]`, v);
  await page.click('#offer-maturity'); await page.waitForSelector('.gauge');
  await page.waitForSelector('#regulation-card .reg-proposal');
  assert.equal(await status(page), 'suspected');
  assert.match(await page.textContent('#regulation-card'), /sans aucun texte ni lien pour l’appuyer \(indice : mots de la fiche : « comptabilite »/);
  assert.ok(!(await gapLabels(page)).includes('Réglementation'), 'no regulation blocker on a mere assumption');
  await page.click('#offer-chat .chat-start'); await page.waitForSelector('#offer-chat .chat-answer');
  assert.match(await page.textContent('#offer-chat .chat-log'), /réglementée dans le pays de vente/);
  await page.fill('#offer-chat .chat-answer', 'pas de déclaration'); await page.click('#offer-chat .chat-send');
  await page.waitForSelector('#regulation-card[data-status="declared_no"]');
  assert.ok(await page.isChecked('input[name="reg-sector"][value="no"]'));
  assert.match(await page.textContent('[data-role="reg-from"]'), /Coché d’après votre réponse : « pas de déclaration »/);
  await page.screenshot({ path: shots + '/regulation-chat-fr.png' });
  // un clic sur une case reprend la main
  await page.check('input[name="reg-sector"][value="unknown"]'); await page.waitForSelector('#regulation-card[data-status="suspected"]');
  assert.equal(await page.$('[data-role="reg-from"]'), null);
  assert.deepEqual(errors, []);
  await page.close();
}

await browser.close();
console.log('regulation e2e ok');
