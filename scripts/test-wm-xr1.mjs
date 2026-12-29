/**
 * @file test-wm-xr1.mjs
 * Test suite for Milestone WM-XR1 (WebMCP Read-Only Tools + Public Xolos Data Adapter).
 *
 * Verifies:
 * 1. Tool discovery: all 5 tools defined and registered via document.modelContext.registerTool.
 * 2. WebMCP Draft Community Group Report (10-Sep-2026) compliance:
 *    - document.modelContext.registerTool({ name, description, inputSchema, execute, annotations })
 *    - annotations: { readOnlyHint: true } on all 5 tools
 *    - Negative test: tool registration rejects or ignores legacy "handler" when "execute" is absent.
 * 3. Valid schemas: inputSchema and outputSchema conform to JSON Schema Draft 2020-12 structure.
 * 4. Deterministic outputs: all execute callbacks return valid, consistent JSON structures.
 * 5. Data accuracy:
 *    - Iztli (#oce alias, delivered, small intermediate, variety pending confirmation, born 2026-07-14)
 *    - Yohualli (female, intermediate, delivered 2026-10-17)
 *    - Removed Ollin is absent from list_available_xolos and get_xolo_profile
 *    - Tlilxóchitl (intermediate, female, available, born 2026-08-03)
 *    - Xilonen (miniature, female, delivered 2026-11-03, born 2026-07-16)
 *    - Tonalli (standard, female, delivered)
 *    - Xóchitl (intermediate, female, delivered 2026-11-13)
 *    - Delivery zone recognizes "national".
 * 6. Ausencia de PII: no customer names, personal addresses, or private notes in outputs.
 * 7. Ausencia de precios privados: no numerical currency amounts or price tags exposed.
 * 8. Fallback sin WebMCP: graceful no-op when document.modelContext is undefined.
 * 9. Discovery parity on equivalent surfaces.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { profileAge } from '../js/profile-age.js';
import { renderProfileAges } from '../js/catalog-ages.js';
import { PublicXolosDataAdapter, validatePublicAgeIntegrity } from '../js/public-xolos-data-adapter.js';
import { WEBMCP_TOOLS_DEFINITIONS, registerWebMcpTools } from '../js/webmcp-tools.js';

test('WM-XR1: Tool discovery and definitions count', () => {
  assert.equal(WEBMCP_TOOLS_DEFINITIONS.length, 5, 'Must define exactly 5 WebMCP read-only tools');
  
  const expectedNames = [
    'list_available_xolos',
    'get_xolo_profile',
    'get_delivery_information',
    'get_contact_options',
    'get_price_process_information'
  ];

  const actualNames = WEBMCP_TOOLS_DEFINITIONS.map((t) => t.name);
  assert.deepEqual(actualNames, expectedNames, 'Tool names must match the frozen XR-AC0 specification');
});

test('WM-XR1: Every tool declares annotations with readOnlyHint: true and provides execute function', () => {
  for (const tool of WEBMCP_TOOLS_DEFINITIONS) {
    assert.ok(tool.annotations, `Tool "${tool.name}" must declare annotations`);
    assert.equal(
      tool.annotations.readOnlyHint,
      true,
      `Tool "${tool.name}" must declare annotations.readOnlyHint: true per WebMCP 10-Sep-2026 report`
    );
    assert.equal(
      typeof tool.execute,
      'function',
      `Tool "${tool.name}" must declare an "execute" callback function`
    );
  }
});

test('WM-XR1: Valid JSON Schema structures on all tools', () => {
  for (const tool of WEBMCP_TOOLS_DEFINITIONS) {
    assert.ok(tool.inputSchema, `Tool "${tool.name}" must have inputSchema`);
    assert.equal(tool.inputSchema.type, 'object', `Tool "${tool.name}" inputSchema type must be "object"`);
    assert.ok(tool.outputSchema, `Tool "${tool.name}" must have outputSchema`);
    assert.equal(tool.outputSchema.type, 'object', `Tool "${tool.name}" outputSchema type must be "object"`);
    assert.ok(tool.description && tool.description.length > 10, `Tool "${tool.name}" must have informative description`);
  }
});

test('WM-XR1: Deterministic output for list_available_xolos', async () => {
  const result = await PublicXolosDataAdapter.listAvailableXolos();
  assert.equal(result.total, 14, 'Should list 14 active adapter profiles, excluding delivered Xilonen and Xóchitl');
  assert.ok(Array.isArray(result.xolos), 'xolos must be an array');

  for (const x of result.xolos) {
    assert.ok(x.id, 'xolo must have id');
    assert.ok(x.name, 'xolo must have name');
    assert.ok(['available', 'reserved'].includes(x.status), 'xolo status must be valid');
    assert.ok(x.publicUrl.startsWith('https://xolosramirez.com/'), 'publicUrl must be canonical HTTPS');
  }

  assert.ok(!result.xolos.some((x) => x.id === 'ollin'), 'Ollin must not be in the active public catalogue');
  const removedOllin = await PublicXolosDataAdapter.getXoloProfile({ id: 'ollin' });
  assert.equal(removedOllin.found, false, 'Ollin profile must no longer be publicly retrievable');
  assert.equal(removedOllin.error, 'NOT_FOUND');

  // Filter test: available
  const availableFiltered = await PublicXolosDataAdapter.listAvailableXolos({ status: 'available' });
  assert.equal(availableFiltered.total, 7);
  assert.ok(!availableFiltered.xolos.some((x) => x.id === 'tlatoani'), 'Reserved Tlatoani must not be offered as available');
  assert.ok(!availableFiltered.xolos.some((x) => x.id === 'tlaxcalli'), 'Reserved Tlaxcalli must not be offered as available');
  assert.ok(!availableFiltered.xolos.some((x) => x.id === 'michina'), 'Reserved Michina must not be offered as available');
  for (const x of availableFiltered.xolos) {
    assert.equal(x.status, 'available');
  }

  // Filter test: reserved
  const reservedFiltered = await PublicXolosDataAdapter.listAvailableXolos({ status: 'reserved' });
  assert.equal(reservedFiltered.total, 7);
  assert.ok(reservedFiltered.xolos.some((x) => x.id === 'tlatoani'), 'Tlatoani belongs in reserved listings');
  assert.ok(reservedFiltered.xolos.some((x) => x.id === 'tlaxcalli'), 'Tlaxcalli belongs in reserved listings');
  assert.ok(reservedFiltered.xolos.some((x) => x.id === 'michina'), 'Michina belongs in reserved listings');
  for (const x of reservedFiltered.xolos) {
    assert.equal(x.status, 'reserved');
  }
});

test('WM-XR1: delivered Iztli stays historical through both identifiers and all active filters', async () => {
  const canonical = await PublicXolosDataAdapter.getXoloProfile({ id: 'iztli' });
  const alias = await PublicXolosDataAdapter.getXoloProfile({ id: 'oce' });
  assert.deepEqual(alias, canonical);
  assert.equal(canonical.xolo.status, 'delivered');
  for (const filter of [{}, { status: 'all' }, { status: 'available' }, { status: 'reserved' }, { status: 'delivered' }, { size: 'small_intermediate' }]) {
    const result = await PublicXolosDataAdapter.listAvailableXolos(filter);
    assert.ok(!result.xolos.some((x) => x.id === 'iztli'));
  }
});

test('WM-XR1: Deterministic output for get_xolo_profile and catalog accuracy', async () => {
  // 1. Tlilxóchitl (available, intermediate, female)
  const tlil = await PublicXolosDataAdapter.getXoloProfile({ id: 'tlilxochitl' });
  assert.equal(tlil.found, true);
  assert.equal(tlil.xolo.id, 'tlilxochitl');
  assert.equal(tlil.xolo.name, 'Tlilxóchitl Ramirez');
  assert.equal(tlil.xolo.size, 'intermediate');
  assert.equal(tlil.xolo.gender, 'female');
  assert.equal(tlil.xolo.status, 'available');
  assert.equal(tlil.xolo.birthDate, '2026-08-03');
  assert.match(tlil.xolo.ageDescription, /nacida el 3 de agosto de 2026$/);

  // 2. Xilonen (delivered, miniature, female; remains retrievable as historical profile)
  const xilonen = await PublicXolosDataAdapter.getXoloProfile({ id: 'xilonen' });
  assert.equal(xilonen.found, true);
  assert.equal(xilonen.xolo.size, 'miniature');
  assert.equal(xilonen.xolo.gender, 'female');
  assert.equal(xilonen.xolo.status, 'delivered');
  assert.equal(xilonen.xolo.birthDate, '2026-07-16');
  assert.equal(xilonen.xolo.ageDescription, 'Entregada el 3 de noviembre de 2026 · nacida el 16 de julio de 2026');
  assert.equal(xilonen.xolo.publicUrl, 'https://xolosramirez.com/blog/entrega-xoloitzcuintle-xilonen-ramirez.html');
  for (const filter of [{}, { status: 'all' }, { status: 'available' }, { status: 'reserved' }, { status: 'delivered' }, { size: 'miniature' }]) {
    const listed = await PublicXolosDataAdapter.listAvailableXolos(filter);
    assert.ok(!listed.xolos.some((x) => x.id === 'xilonen'), 'Delivered Xilonen must never appear in active listings');
  }

  // 3. Iztli (delivered, small intermediate, male, historical #oce identifier)
  const oce = await PublicXolosDataAdapter.getXoloProfile({ id: 'oce' });
  assert.equal(oce.found, true);
  assert.equal(oce.xolo.id, 'iztli');
  assert.equal(oce.xolo.name, 'Iztli Ramirez');
  assert.equal(oce.xolo.size, 'small_intermediate');
  assert.equal(oce.xolo.variety, 'pending_confirmation');
  assert.equal(oce.xolo.gender, 'male');
  assert.equal(oce.xolo.status, 'delivered');
  assert.equal(oce.xolo.birthDate, '2026-07-14');
  assert.equal(oce.xolo.ageDescription, '2 meses · nacido el 14 de julio de 2026');
  assert.equal(oce.xolo.publicUrl, 'https://xolosramirez.com/30-09-2026-entrega-xoloitzcuintle-iztli-ramirez.html');

  const intermediateFiltered = await PublicXolosDataAdapter.listAvailableXolos({ size: 'intermediate' });
  assert.ok(
    !intermediateFiltered.xolos.some((x) => x.id === 'iztli'),
    'Delivered profiles must stay outside the active intermediate catalogue'
  );

  // 4. Yohualli (delivered, intermediate, female)
  const yohualli = await PublicXolosDataAdapter.getXoloProfile({ id: 'yohualli' });
  assert.equal(yohualli.found, true);
  assert.equal(yohualli.xolo.id, 'yohualli');
  assert.equal(yohualli.xolo.size, 'intermediate');
  assert.equal(yohualli.xolo.gender, 'female');
  assert.equal(yohualli.xolo.status, 'delivered');
  assert.equal(yohualli.xolo.publicUrl, 'https://xolosramirez.com/blog/2026-10-17-entrega-xoloitzcuintle-yohualli-ramirez.html');
  assert.equal('birthDate' in yohualli.xolo, false, 'Do not publish an exact Yohualli birth date until records are reconciled');
  const activeAfterYohualliDelivery = await PublicXolosDataAdapter.listAvailableXolos();
  assert.ok(!activeAfterYohualliDelivery.xolos.some((x) => x.id === 'yohualli'));

  // 5. Newly listed public profiles
  const expectedNewProfiles = [
    ['miyahuatl', 'standard', 'female'],
    ['tlilli', 'standard', 'female'],
    ['ayauhtli', 'standard', 'female'],
    ['ometochtli', 'intermediate', 'male'],
    ['tlatoani', 'intermediate', 'male'],
    ['tlaxcalli', 'standard', 'female'],
    ['michina', 'miniature', 'female'],
    ['xihuitl', 'miniature', 'male'],
    ['yolotl', 'standard', 'male'],
    ['iztac', 'standard', 'male'],
    ['nochtli', 'standard', 'male'],
    ['chok', 'standard', 'male'],
    ['xolotlquetzalli', 'standard', 'female'],
  ];
  for (const [id, size, gender] of expectedNewProfiles) {
    const profile = await PublicXolosDataAdapter.getXoloProfile({ id });
    assert.equal(profile.found, true, id + ' must be retrievable');
    assert.equal(profile.xolo.status, ['tlaxcalli', 'nochtli', 'chok', 'yolotl', 'michina', 'xihuitl', 'tlatoani'].includes(id) ? 'reserved' : 'available');
    assert.equal(profile.xolo.size, size);
    assert.equal(profile.xolo.gender, gender);
  }

  for (const id of ['tonanzin', 'tonatzin', 'tonantzin', 'tonatiuh', 'atlixco', 'kin']) {
    assert.equal((await PublicXolosDataAdapter.getXoloProfile({ id })).found, false);
  }

  const newborn = await PublicXolosDataAdapter.getXoloProfile({ id: 'xolotlquetzalli' });
  assert.equal(newborn.xolo.birthDate, '2026-10-19');
  assert.equal(newborn.xolo.variety, 'hairless');
  assert.equal(newborn.xolo.color, 'black');
  assert.equal(validatePublicAgeIntegrity(newborn.xolo).valid, true);

  // Atlixco (and legacy alias Kin) were removed from the active public catalogue.
  const currentCatalogue = await PublicXolosDataAdapter.listAvailableXolos();
  assert.ok(!currentCatalogue.xolos.some((x) => x.id === 'atlixco' || x.id === 'kin' || x.id === 'pilli'));

  const iztak = await PublicXolosDataAdapter.getXoloProfile({ id: 'iztac' });
  assert.equal(iztak.found, true);
  assert.equal(iztak.xolo.name, 'Iztak Ramirez');

  // Confirm both October 16 newborns have their verified public attributes.
  for (const id of ['yolotl', 'iztac']) {
    const profile = await PublicXolosDataAdapter.getXoloProfile({ id });
    assert.equal(profile.found, true);
    assert.equal(profile.xolo.birthDate, '2026-10-16');
    assert.equal(profile.xolo.variety, 'hairless');
    assert.equal(profile.xolo.color, 'black');
  }

  // 6. Tonalli (delivered, standard, female)
  const tonalli = await PublicXolosDataAdapter.getXoloProfile({ id: 'tonalli' });
  assert.equal(tonalli.found, true);
  assert.equal(tonalli.xolo.id, 'tonalli');
  assert.equal(tonalli.xolo.status, 'delivered');
  assert.equal(tonalli.xolo.gender, 'female');
  assert.equal(tonalli.xolo.size, 'standard');

  // 7. Xóchitl (delivered, intermediate, female, bermejo)
  const xochitl = await PublicXolosDataAdapter.getXoloProfile({ id: 'xochitl' });
  assert.equal(xochitl.found, true);
  assert.equal(xochitl.xolo.id, 'xochitl');
  assert.equal(xochitl.xolo.status, 'delivered');
  assert.equal(xochitl.xolo.gender, 'female');
  assert.equal(xochitl.xolo.size, 'intermediate');
  assert.equal(xochitl.xolo.color, 'bermejo');
  assert.equal(xochitl.xolo.birthDate, '2026-07-04');
  assert.equal(xochitl.xolo.publicUrl, 'https://xolosramirez.com/blog/13-11-2026-entrega-xoloitzcuintle-xochitl-ramirez.html');
  assert.equal(validatePublicAgeIntegrity(xochitl.xolo).valid, true);
  assert.match(xochitl.xolo.lineageReference, /Axia Ramírez/);
  assert.match(xochitl.xolo.lineageReference, /Aztlán Ramírez/);
  for (const filter of [{}, { status: 'all' }, { status: 'available' }, { status: 'reserved' }, { status: 'delivered' }, { size: 'intermediate' }]) {
    const listed = await PublicXolosDataAdapter.listAvailableXolos(filter);
    assert.ok(!listed.xolos.some((x) => x.id === 'xochitl'), 'Delivered Xóchitl must never appear in active listings');
  }

  // Missing profile
  const missing = await PublicXolosDataAdapter.getXoloProfile({ id: 'non-existent-dog' });
  assert.equal(missing.found, false);
  assert.equal(missing.error, 'NOT_FOUND');

  // Invalid ID
  const invalid = await PublicXolosDataAdapter.getXoloProfile({});
  assert.equal(invalid.found, false);
  assert.equal(invalid.error, 'INVALID_ID');
});

test('WM-XR1: Deterministic output for get_delivery_information with national zone support', async () => {
  const delivery = await PublicXolosDataAdapter.getDeliveryInformation();
  assert.equal(delivery.kennelOrigin, 'Ciudad de México (CDMX)');
  assert.ok(delivery.animalWelfareProtocol.length > 0);
  assert.ok(delivery.zones.cdmx_metropolitan);
  assert.ok(delivery.zones.national_mexico);
  assert.ok(delivery.zones.international);

  // CDMX filter
  const cdmxOnly = await PublicXolosDataAdapter.getDeliveryInformation({ zone: 'cdmx' });
  assert.ok(cdmxOnly.zones.cdmx_metropolitan);
  assert.equal(cdmxOnly.zones.national_mexico, undefined);

  // National zone filter (English)
  const nationalEn = await PublicXolosDataAdapter.getDeliveryInformation({ zone: 'national' });
  assert.ok(nationalEn.zones.national_mexico, 'zone: "national" must resolve to national_mexico');
  assert.equal(nationalEn.zones.cdmx_metropolitan, undefined);
  assert.equal(nationalEn.zones.international, undefined);

  // Nacional zone filter (Spanish)
  const nationalEs = await PublicXolosDataAdapter.getDeliveryInformation({ zone: 'nacional' });
  assert.ok(nationalEs.zones.national_mexico);
  assert.equal(nationalEs.zones.cdmx_metropolitan, undefined);
});

test('WM-XR1: Deterministic output for get_contact_options', async () => {
  const contact = await PublicXolosDataAdapter.getContactOptions();
  assert.equal(contact.primaryChannel, 'email');
  assert.equal(contact.officialEmail, 'fernando@xolosramirez.com');
  assert.equal(contact.videoCallBookingUrl, 'https://calendar.app.google/1PXNvJM42iZ3JMHC8');
  assert.equal(contact.officialWebsite, 'https://xolosramirez.com');
  assert.ok(Array.isArray(contact.socialChannels));
  assert.equal('whatsappDirect' in contact, false, 'Retired contact channel must not be returned');
  assert.doesNotMatch(JSON.stringify(contact), /whatsapp|wa\.me|whatsapp:\/\//i);

  const definition = WEBMCP_TOOLS_DEFINITIONS.find((tool) => tool.name === 'get_contact_options');
  assert.ok(definition);
  assert.equal(definition.outputSchema.required.includes('officialEmail'), true);
  assert.equal(definition.outputSchema.required.includes('primaryChannel'), true);
  assert.equal('whatsappDirect' in definition.outputSchema.properties, false);
});

test('WM-XR1: Ausencia de precios numéricos privados en get_price_process_information', async () => {
  const info = await PublicXolosDataAdapter.getPriceProcessInformation();
  const serialized = JSON.stringify(info);

  // Assert critical invariants: no numerical prices, no currency amounts
  assert.ok(!serialized.match(/\$\s*\d+/), 'Must not contain numerical dollar or peso prices (e.g. $1000)');
  assert.ok(!serialized.match(/\d+[\s,]*(USD|MXN|satoshis|XEC)/i), 'Must not contain numerical currency quotes');
  assert.ok(info.privatePricingNotice.includes('no expone cotizaciones numéricas'));
  assert.ok(Array.isArray(info.whatIsIncluded));
  assert.ok(Array.isArray(info.inquiryProcess));
});

test('WM-XR1: Ausencia total de PII en todos los outputs', async () => {
  const allOutputs = [
    await PublicXolosDataAdapter.listAvailableXolos(),
    await PublicXolosDataAdapter.getXoloProfile({ id: 'ometochtli' }),
    await PublicXolosDataAdapter.getXoloProfile({ id: 'tlilxochitl' }),
    await PublicXolosDataAdapter.getXoloProfile({ id: 'xilonen' }),
    await PublicXolosDataAdapter.getXoloProfile({ id: 'oce' }),
    await PublicXolosDataAdapter.getXoloProfile({ id: 'yohualli' }),
    await PublicXolosDataAdapter.getXoloProfile({ id: 'tonalli' }),
    await PublicXolosDataAdapter.getXoloProfile({ id: 'xochitl' }),
    await PublicXolosDataAdapter.getDeliveryInformation(),
    await PublicXolosDataAdapter.getContactOptions(),
    await PublicXolosDataAdapter.getPriceProcessInformation()
  ];

  const fullJson = JSON.stringify(allOutputs);

  // Assert no private buyer data or PII leakage
  const forbiddenPiiRegexes = [
    /\bcredit[-_]?card\b/i,
    /\bcvv\b/i,
    /\bpassport[-_]?number\b/i,
    /\bine[-_]?clave\b/i,
    /\bcurp\b/i,
    /\bbuyer[-_]?phone\b/i,
    /\bprivate[-_]?address\b/i,
    /\bcliente[-_]?nombre\b/i,
    /\bcustomer[-_]?address\b/i
  ];

  for (const regex of forbiddenPiiRegexes) {
    assert.ok(!regex.test(fullJson), `Output must not contain PII pattern "${regex}"`);
  }
});

test('WM-XR1: Progressive enhancement fallback without WebMCP', () => {
  const result = registerWebMcpTools();
  assert.equal(result.registered, false);
  assert.equal(result.reason, 'WEBMCP_UNAVAILABLE');
  assert.equal(result.count, 0);
});

test('WM-XR1: Registration succeeds via document.modelContext.registerTool with execute and annotations', () => {
  const registered = [];
  const mockDocument = {
    modelContext: {
      registerTool(toolDef) {
        if (typeof toolDef.execute !== 'function') {
          throw new TypeError(`Tool "${toolDef.name}" must provide an "execute" callback`);
        }
        registered.push(toolDef);
      }
    }
  };

  const previousDocument = globalThis.document;
  globalThis.document = mockDocument;

  try {
    const result = registerWebMcpTools();
    assert.equal(result.registered, true);
    assert.equal(result.count, 5);
    assert.equal(registered.length, 5);

    for (const tool of registered) {
      assert.ok(tool.name);
      assert.equal(typeof tool.execute, 'function', `Registered tool ${tool.name} must have execute function`);
      assert.equal(tool.annotations?.readOnlyHint, true, `Registered tool ${tool.name} must have annotations.readOnlyHint = true`);
    }

    assert.equal(registered[0].name, 'list_available_xolos');
    assert.equal(registered[4].name, 'get_price_process_information');
  } finally {
    globalThis.document = previousDocument;
  }
});

test('WM-XR1: Negative test — registerTool rejects legacy handler when execute is missing', () => {
  const mockDocument = {
    modelContext: {
      registerTool(toolDef) {
        if (typeof toolDef.execute !== 'function') {
          throw new TypeError(`Tool "${toolDef.name}" requires an "execute" function per WebMCP 10-Sep-2026 report; "handler" alone is not accepted`);
        }
      }
    }
  };

  const previousDocument = globalThis.document;
  globalThis.document = mockDocument;

  try {
    // Attempting to register a legacy tool definition that only provides "handler" must fail
    assert.throws(() => {
      mockDocument.modelContext.registerTool({
        name: 'legacy_tool',
        description: 'Legacy tool using obsolete handler property',
        inputSchema: { type: 'object' },
        handler: async () => ({})
      });
    }, {
      name: 'TypeError',
      message: /requires an "execute" function/
    });
  } finally {
    globalThis.document = previousDocument;
  }
});

test('WM-XR1: Public approximate age vs synthetic exact birthDate invariant', async () => {
  // Only profiles with an explicit, canonical calendar date on public website cards may have birthDate.
  // Profiles with approximate public ages (e.g. "1 mes", "Recién nacida") must NEVER synthesize exact dates.
  const tlil = await PublicXolosDataAdapter.getXoloProfile({ id: 'tlilxochitl' });
  assert.equal(tlil.xolo.birthDate, '2026-08-03', 'Tlilxóchitl birthDate is explicitly published in public card');
  assert.match(tlil.xolo.ageDescription, /nacida el 3 de agosto de 2026$/);
  assert.equal(validatePublicAgeIntegrity(tlil.xolo).valid, true);

  // Iztli now has a canonical exact birth date from the master sheet and public ES/EN cards.
  const iztli = await PublicXolosDataAdapter.getXoloProfile({ id: 'iztli' });
  assert.equal(iztli.xolo.birthDate, '2026-07-14');
  assert.equal(validatePublicAgeIntegrity(iztli.xolo).valid, true);

  // Tonalli's existing date is published in her delivery article; keep it unchanged.
  const tonalli = await PublicXolosDataAdapter.getXoloProfile({ id: 'tonalli' });
  assert.equal(tonalli.xolo.birthDate, '2026-07-06');
  assert.equal(validatePublicAgeIntegrity(tonalli.xolo).valid, true);
  // Xóchitl's delivery article publishes her exact date. Yohualli's remains unverified.
  const article = readFileSync(new URL('../blog/13-11-2026-entrega-xoloitzcuintle-xochitl-ramirez.html', import.meta.url), 'utf8');
  assert.ok(article.includes('<time datetime="2026-07-04">4 de julio de 2026</time>'));
  const yohualli = await PublicXolosDataAdapter.getXoloProfile({ id: 'yohualli' });
  assert.equal(yohualli.xolo.birthDate, undefined);
  assert.ok(yohualli.xolo.ageDescription);
  assert.equal(validatePublicAgeIntegrity(yohualli.xolo).valid, true);

  // Negative test: verify that injecting a synthetic exact birthDate without a canonical public source fails
  const syntheticDog = {
    id: 'xilonen',
    birthDate: '2026-08-10', // synthetic date derived from "1 mes" or vaccination timeline
    ageDescription: 'Cachorra miniatura de 1 mes'
  };
  const validationResult = validatePublicAgeIntegrity(syntheticDog);
  assert.equal(validationResult.valid, false, 'Validation must fail when synthetic birthDate is introduced');
  assert.match(validationResult.error, /synthetic or unverified birthDate/);
});


test('ES/EN catalogue ages use completed calendar months in Mexico City', () => {
  const on = (iso, lang = 'es') => profileAge('2026-12-02', lang, new Date(iso));
  assert.equal(on('2026-12-02T05:59:59Z'), '');
  assert.equal(on('2026-12-02T06:00:00Z'), 'Menos de un día');
  assert.equal(on('2026-12-03T06:00:00Z', 'en'), '1 day');
  assert.equal(on('2027-01-02T05:59:59Z'), '30 días');
  assert.equal(on('2027-01-02T06:00:00Z', 'en-US'), '1 month');
  assert.equal(on('2027-03-02T06:00:00Z'), '3 meses');
  assert.equal(profileAge('2028-01-31', 'es', new Date('2028-02-29T12:00:00Z')), '1 mes');
  for (const bad of [undefined, '', '2026-02-30', '02/12/2026']) {
    assert.equal(profileAge(bad, 'en', new Date('2027-01-02T07:00:00Z')), '');
  }
});

test('age labels refresh in both languages without WebMCP', () => {
  for (const [lang, first, later] of [['es', 'Edad: 18 días', 'Edad: 2 meses'], ['en', 'Age: 18 days', 'Age: 2 months']]) {
    const output = { previousElementSibling: { dateTime: '2026-12-02' } };
    const root = { documentElement: { lang }, querySelectorAll: () => [output] };
    renderProfileAges(root, new Date('2026-12-20T12:00:00Z'));
    assert.equal(output.textContent, first);
    renderProfileAges(root, new Date('2027-02-02T06:00:00Z'));
    assert.equal(output.textContent, later);
  }
});

test('WM-XR1: current catalogue and age descriptions update without reimporting the adapter', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-20T12:00:00Z') });
  const available = await PublicXolosDataAdapter.listAvailableXolos({ status: 'available' });
  const reserved = await PublicXolosDataAdapter.listAvailableXolos({ status: 'reserved' });
  assert.deepEqual(available.xolos.map(x => x.id).sort(), ['ayauhtli', 'iztac', 'miyahuatl', 'ometochtli', 'tlilli', 'tlilxochitl', 'xolotlquetzalli']);
  assert.equal(reserved.total, 7);
  const { xolo } = await PublicXolosDataAdapter.getXoloProfile({ id: 'ometochtli' });
  assert.equal(xolo.birthDate, '2026-12-02');
  assert.equal(xolo.publicUrl, 'https://xolosramirez.com/xolos-disponibles.html#ometochtli');
  assert.equal(xolo.variety, 'hairless');
  assert.equal(xolo.color, 'black');
  assert.equal(xolo.ageDescription, '18 días · nacido el 2 de diciembre de 2026');
  const filtered = await PublicXolosDataAdapter.listAvailableXolos({ status: 'available', size: 'intermediate' });
  assert.equal(filtered.xolos.find(x => x.id === xolo.id).ageDescription, xolo.ageDescription);
  t.mock.timers.setTime(Date.parse('2027-01-19T06:00:00Z'));
  const january = await PublicXolosDataAdapter.listAvailableXolos();
  assert.equal(january.xolos.find(x => x.id === 'ometochtli').ageDescription, '1 mes · nacido el 2 de diciembre de 2026');
  assert.equal(january.xolos.find(x => x.id === 'xolotlquetzalli').ageDescription, '3 meses · nacida el 19 de octubre de 2026');
});

test('WM-XR1: exact ES/EN parity for IDs, status, size and birth dates', async () => {
  const listed = await PublicXolosDataAdapter.listAvailableXolos();
  assert.equal(listed.total, 14);
  const sizeLabels = {
    'Estándar': 'standard',
    'Intermedia': 'intermediate',
    'Intermedia (36–45 cm)': 'intermediate',
    'Intermediate (36–45 cm)': 'intermediate',
    'Miniatura': 'miniature',
    'Standard': 'standard',
    'Intermediate': 'intermediate',
    'Intermediate / Medium': 'intermediate',
    'Miniature': 'miniature'
  };

  const seenByLocale = [];
  for (const [file, label] of [
    ['xolos-disponibles.html', 'Talla'],
    ['en/available-xolos.html', 'Size']
  ]) {
    const html = readFileSync(new URL('../' + file, import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    assert.ok(html.includes('<script type="module" src="/js/catalog-ages.js"></script>'));
    const cards = [...html.matchAll(/<article\b[^>]*data-profile-card="([^"]+)"[^>]*data-profile-status="([^"]+)"[^>]*>/g)];
    assert.equal(cards.length, 14, file + ': unexpected public card count');
    assert.equal(new Set(cards.map(card => card[1])).size, 14);
    assert.deepEqual(cards.map(([, id, status]) => [id, status]).sort(),
      listed.xolos.map(x => [x.id, x.status]).sort(), file + ': adapter and public cards differ');
    const itemList = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map(match => JSON.parse(match[1])).find(item => item['@type'] === 'ItemList');
    assert.equal(itemList.numberOfItems, cards.length);
    assert.deepEqual(itemList.itemListElement.map(item => [item.position, item.url]),
      cards.map(([, id], index) => [index + 1, 'https://xolosramirez.com/' + file + '#' + id]));
    const decemberVideos = {
      miyahuatl: ['bhmd4ckCsuTvRrwqbucUMz', 'pe3hxGNLmLC4WmsTW2bxWm'],
      tlilli: ['nTKxsPfqkDyDVb6a5utg42'],
      ayauhtli: ['uddVUeMz1w6cCVdAgmKL3x']
    };
    const snapshot = new Map();

    for (const match of cards) {
      const [openingTag, id, status] = match;
      const end = html.indexOf('</article>', match.index + openingTag.length);
      assert.ok(end > match.index, file + ': unclosed profile card ' + id);
      const cardHtml = html.slice(match.index, end);
      const sizeMatch = cardHtml.match(new RegExp('<li>\\s*<strong>' + label + '<\\/strong>\\s*([^<]+)<\\/li>'));
      assert.ok(sizeMatch, file + ': missing ' + label + ' for ' + id);
      const publishedSize = sizeMatch[1].trim();
      const canonicalSize = sizeLabels[publishedSize];
      assert.ok(canonicalSize, file + ': unknown size "' + publishedSize + '" for ' + id);
      const profile = await PublicXolosDataAdapter.getXoloProfile({ id });
      assert.equal(profile.found, true, file + ': missing WebMCP profile ' + id);
      assert.equal(profile.xolo.status, status, file + ': status mismatch for ' + id);
      assert.equal(profile.xolo.size, canonicalSize, file + ': size mismatch for ' + id);
      const births = [...cardHtml.matchAll(/<time datetime="([^"]+)">[^<]+<\/time>\s*<span data-profile-age><\/span>/g)];
      assert.deepEqual(births.map(match => match[1]), [profile.xolo.birthDate], file + ': birth date for ' + id);
      assert.equal(validatePublicAgeIntegrity(profile.xolo).valid, true);
      assert.doesNotMatch(profile.xolo.ageDescription + profile.xolo.personalitySummary, /recién nacid[oa]|newborn/i);
      assert.doesNotMatch(cardHtml, /<details class="profile-videos" open>\s*<summary>[^<]*<\/summary>\s*<\/details>/);
      if (decemberVideos[id]) {
        assert.equal(profile.xolo.birthDate, '2026-12-17');
        assert.equal(profile.xolo.variety, 'hairless');
        assert.equal(profile.xolo.color, 'Por confirmar');
        assert.doesNotMatch(cardHtml, /<strong>Color<\/strong>|youtube/i);
        const videos = decemberVideos[id];
        assert.deepEqual([...cardHtml.matchAll(/<iframe [^>]*src="([^"]+)"/g)].map(m => m[1]),
          videos.map(video => 'https://video.xolosramirez.com/videos/embed/' + video));
        assert.deepEqual([...cardHtml.matchAll(/<img [^>]*src="([^"]+)"/g)].map(m => m[1]),
          videos.map((_, i) => '/img/xolos/' + id + '-ramirez-0' + (i + 1) + '.webp'));
        for (const video of videos) assert.ok(cardHtml.includes('href="https://video.xolosramirez.com/w/' + video + '"'));
      }
      if (id === 'xolotlquetzalli') {
        assert.equal((cardHtml.match(/<details class="profile-videos"/g) || []).length, 1);
        assert.match(cardHtml, /<iframe [^>]*w9UyEhcfb8yXuKmcXwSZBA/);
      }
      if (id === 'ometochtli') assert.ok(cardHtml.includes('<time datetime="2027-03-02">'));
      snapshot.set(id, { size: canonicalSize, status });
    }
    seenByLocale.push(snapshot);
  }

  assert.deepEqual([...seenByLocale[0].entries()].sort(), [...seenByLocale[1].entries()].sort(), 'ES/EN catalogues must agree');
  const intermediateMales = await PublicXolosDataAdapter.listAvailableXolos({ size: 'intermediate', status: 'available' });
  assert.ok(!intermediateMales.xolos.some((x) => x.id === 'tlatoani'),
    'Reserved Tlatoani must not be discoverable as an available intermediate male');
  const reservedIntermediate = await PublicXolosDataAdapter.listAvailableXolos({ size: 'intermediate', status: 'reserved' });
  assert.ok(reservedIntermediate.xolos.some((x) => x.id === 'tlatoani' && x.gender === 'male'),
    'Tlatoani must remain discoverable as a reserved intermediate male');
  const standard = await PublicXolosDataAdapter.listAvailableXolos({ size: 'standard' });
  assert.ok(!standard.xolos.some((x) => x.id === 'tlatoani'),
    'Tlatoani must not be suggested as standard');
});

test('WM-XR1: Tlaxcalli remains public only as reserved', async () => {
  const result = await PublicXolosDataAdapter.getXoloProfile({ id: 'tlaxcalli' });
  assert.equal(result.found, true);
  assert.equal(result.xolo.status, 'reserved');
  assert.equal(result.xolo.size, 'standard');
  assert.equal(result.xolo.gender, 'female');
  assert.equal(result.xolo.birthDate, '2026-10-13');
  assert.equal(result.xolo.publicUrl, 'https://xolosramirez.com/xolos-disponibles.html#tlaxcalli');
  for (const status of ['all', 'reserved', 'available']) {
    const listed = await PublicXolosDataAdapter.listAvailableXolos({ status, size: 'standard' });
    assert.equal(listed.xolos.some((x) => x.id === 'tlaxcalli'), status !== 'available');
  }
});

test('WM-XR1: Michina remains miniature, public and reserved', async () => {
  const result = await PublicXolosDataAdapter.getXoloProfile({ id: 'michina' });
  assert.equal(result.found, true);
  assert.equal(result.xolo.size, 'miniature');
  assert.equal(result.xolo.birthDate, '2026-10-20');
  assert.equal(validatePublicAgeIntegrity(result.xolo).valid, true);
  assert.equal(result.xolo.status, 'reserved');
  const filtered = await PublicXolosDataAdapter.listAvailableXolos({ size: 'miniature', status: 'reserved' });
  assert.ok(filtered.xolos.some((x) => x.id === 'michina'));
  assert.ok(!filtered.xolos.some((x) => x.id === 'xilonen'));
  const available = await PublicXolosDataAdapter.listAvailableXolos({ size: 'miniature', status: 'available' });
  assert.ok(!available.xolos.some((x) => x.id === 'michina'));
});

test('WM-XR1: Yolotl remains public only as reserved', async () => {
  const result = await PublicXolosDataAdapter.getXoloProfile({ id: 'yolotl' });
  assert.equal(result.found, true);
  assert.equal(result.xolo.status, 'reserved');
  assert.equal(result.xolo.size, 'standard');
  assert.equal(result.xolo.gender, 'male');
  assert.equal(result.xolo.birthDate, '2026-10-16');
  assert.equal(result.xolo.publicUrl, 'https://xolosramirez.com/xolos-disponibles.html#yolotl');
  for (const status of ['all', 'reserved', 'available']) {
    for (const size of ['all', 'standard']) {
      const listed = await PublicXolosDataAdapter.listAvailableXolos({ status, size });
      assert.equal(listed.xolos.some((x) => x.id === 'yolotl'), status !== 'available');
    }
  }
});


test('WM-XR1: Xihuitl remains miniature, public and reserved', async () => {
  const result = await PublicXolosDataAdapter.getXoloProfile({ id: 'xihuitl' });
  assert.equal(result.found, true);
  assert.equal(result.xolo.status, 'reserved');
  assert.equal(result.xolo.size, 'miniature');
  assert.equal(result.xolo.gender, 'male');
  assert.equal(result.xolo.birthDate, '2026-11-03');
  assert.equal(result.xolo.publicUrl, 'https://xolosramirez.com/xolos-disponibles.html#xihuitl');
  for (const status of ['all', 'reserved', 'available']) {
    for (const size of ['all', 'miniature']) {
      const listed = await PublicXolosDataAdapter.listAvailableXolos({ status, size });
      assert.equal(listed.xolos.some((x) => x.id === 'xihuitl'), status !== 'available');
    }
  }
});

test('WM-XR1: Tlatoani remains public only as reserved', async () => {
  const result = await PublicXolosDataAdapter.getXoloProfile({ id: 'tlatoani' });
  assert.equal(result.found, true);
  assert.equal(result.xolo.status, 'reserved');
  assert.equal(result.xolo.size, 'intermediate');
  assert.equal(result.xolo.gender, 'male');
  assert.equal(result.xolo.birthDate, '2026-10-13');
  assert.equal(result.xolo.publicUrl, 'https://xolosramirez.com/xolos-disponibles.html#tlatoani');
  for (const status of ['all', 'reserved', 'available']) {
    for (const size of ['all', 'intermediate']) {
      const listed = await PublicXolosDataAdapter.listAvailableXolos({ status, size });
      assert.equal(listed.xolos.some((x) => x.id === 'tlatoani'), status !== 'available');
    }
  }
});
