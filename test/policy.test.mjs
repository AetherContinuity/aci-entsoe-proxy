// Käyttökäytäntö v0.3.0: Origin, metodi, ikkunakatot, /health, IP-raja, ei pinoa virheissä.
import worker, { ikkunaVirhe } from '../src/index.js';
let kutsuja = 0;
globalThis.fetch = async () => { kutsuja++; return new Response('<?xml version="1.0"?><Publication_MarketDocument></Publication_MarketDocument>', { status: 200 }); };
const env = { ENTSOE_SECURITY_TOKEN: 'x' };
const req = (p, h = {}, m = 'GET') => worker.fetch(new Request('https://p' + p, { method: m, headers: h }), env);
const ok = (c, v) => { if (!c) throw new Error(v); };
const ks = '/day-ahead-price?bzn=FI&periodStart=2026-01-01T00:00Z&periodEnd=2026-02-01T00:00Z';
// 1. ei Originia (työtila, Actions): sallittu
let r = await req(ks); ok(r.status !== 403, 'ilman Originia pitää sallia');
// 2. vieras Origin: 403 ennen ylävirtaa
const ennen = kutsuja; r = await req(ks, { Origin: 'https://evil.example' });
ok(r.status === 403 && kutsuja === ennen, 'vieras Origin 403 ilman ylävirtakutsua');
// 3. sallittu Origin: CORS kaikuu takaisin, ei tähteä
r = await req(ks, { Origin: 'https://aethercontinuity.org' });
ok(r.headers.get('Access-Control-Allow-Origin') === 'https://aethercontinuity.org', 'CORS-kaiku');
// 4. POST: 405
r = await req('/load', {}, 'POST'); ok(r.status === 405, 'POST 405');
// 5. ikkunakatot: kuukausi ok, 40 vrk ei; katkot 92 vrk ok; vesivarannot vuosi ok
ok(ikkunaVirhe('/load', new URL('https://p/?periodStart=2026-01-01T00:00Z&periodEnd=2026-02-01T00:00Z')) === null, '31 vrk ok');
ok(ikkunaVirhe('/load', new URL('https://p/?periodStart=2026-01-01T00:00Z&periodEnd=2026-02-10T00:00Z')) !== null, '40 vrk hylätään');
ok(ikkunaVirhe('/generation-unavailability', new URL('https://p/?periodStart=2026-01-01T00:00:00Z&periodEnd=2026-04-01T00:00:00Z')) === null, 'katkot 3 kk ok');
ok(ikkunaVirhe('/reservoir-filling', new URL('https://p/?periodStart=2025-01-01T00:00Z&periodEnd=2026-01-01T00:00Z')) === null, 'vesivarannot vuosi ok');
r = await req('/cross-border-flow?from=EE&to=FI&periodStart=2026-01-01T00:00Z&periodEnd=2026-03-01T00:00Z');
ok(r.status === 400, 'yli kuukauden virtahaku 400');
// 6. /health
const h = await (await req('/health')).json(); ok(h.version === '0.3.0' && h.rajoitin === false, '/health');
// 7. IP-raja
const envR = { ...env, READ_LIMIT: { limit: async () => ({ success: false }) } };
r = await worker.fetch(new Request('https://p' + ks), envR);
ok(r.status === 429 && r.headers.get('Retry-After') === '60', 'IP-raja 429');
// 8. virherungossa ei pinoa
r = await req('/load?bzn=XX&periodStart=2026-01-01T00:00Z&periodEnd=2026-01-02T00:00Z');
const b = await r.text(); ok(!b.includes('"stack"'), 'ei pinoa');
console.log('policy.test ok');
