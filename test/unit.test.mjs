// Synteettinen testi A71/A73-reiteille: rakenne ENTSO-E:n esimerkkien mukainen.
import worker from '../src/index.js';
const xml71 = `<?xml version="1.0"?><GL_MarketDocument><TimeSeries>
<registeredResource.mRID codingScheme="A01">44W-TEST-A</registeredResource.mRID>
<registeredResource.name>Testivoima</registeredResource.name>
<MktPSRType><psrType>B14</psrType><PowerSystemResources><mRID codingScheme="A01">44W-TEST-A1</mRID><name>Testi 1</name><nominalP unit="MAW">880</nominalP></PowerSystemResources></MktPSRType>
<Period><timeInterval><start>2025-12-31T23:00Z</start><end>2026-12-31T23:00Z</end></timeInterval><resolution>P1Y</resolution><Point><position>1</position><quantity>880</quantity></Point></Period>
</TimeSeries></GL_MarketDocument>`;
const xml73 = `<?xml version="1.0"?><GL_MarketDocument><TimeSeries>
<registeredResource.mRID codingScheme="A01">44W-TEST-A</registeredResource.mRID>
<MktPSRType><psrType>B14</psrType><PowerSystemResources><mRID codingScheme="A01">44W-TEST-A1</mRID><name>Testi 1</name></PowerSystemResources></MktPSRType>
<Period><timeInterval><start>2026-12-01T00:00Z</start><end>2026-12-01T02:00Z</end></timeInterval><resolution>PT60M</resolution>
<Point><position>1</position><quantity>870</quantity></Point><Point><position>2</position><quantity>875</quantity></Point></Period>
</TimeSeries></GL_MarketDocument>`;
let seen;
globalThis.fetch = async (u) => { seen = String(u); return new Response(seen.includes('A71') ? xml71 : xml73, { status: 200 }); };
const env = { ENTSOE_SECURITY_TOKEN: 'x' };
const r1 = await (await worker.fetch(new Request('https://p/installed-capacity-per-unit?bzn=FI&year=2026&name=testi'), env)).json();
if (r1.n !== 1 || r1.units[0].unit_name !== 'Testi 1' || r1.units[0].nominal_mw !== 880 || r1.units[0].resource_mrid !== '44W-TEST-A') throw new Error('A71: ' + JSON.stringify(r1));
const r2 = await (await worker.fetch(new Request('https://p/generation-per-unit?bzn=FI&periodStart=2026-12-01T00:00:00Z&periodEnd=2026-12-01T02:00:00Z'), env)).json();
if (r2.n !== 1 || r2.series[0].points.length !== 2 || r2.series[0].points[1].quantity !== 875) throw new Error('A73: ' + JSON.stringify(r2));
const r3 = await worker.fetch(new Request('https://p/generation-per-unit?bzn=FI&periodStart=2026-12-01T00:00:00Z&periodEnd=2026-12-03T00:00:00Z'), env);
if (r3.status !== 400) throw new Error('yli 1 vrk pitää hylätä');
console.log('unit.test ok');
