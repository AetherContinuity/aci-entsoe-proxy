# aci-entsoe-proxy

Cloudflare Worker joka valittaa WEM:lle (Winter Endurance Monitor)
ENTSO-E Transparency Platform Restful API:n dataa. Sama arkkitehtuurimalli
kuin `aci-corine-proxy` ja `aci-fingrid-proxy`.

## Tila (2026-07-24) — /wind-generation LIVE JA TOIMII

Deployattu Cloudflaren natiivin Git-integraation kautta. Security Token
asetettu (Cloudflare Dashboard → Workers & Pages → Settings → Variables
and Secrets, EI GitHub Actions secrets).

`/wind-generation` LIVE-TESTATTU 2026-07-24: SE1 tuulivoima, 24h/96 pistetta
(PT15M), MktPSRType.psrType ("B19") tunnistui oikein ENSIMMAISELLA
yrityksella. Kaksi ydinjasennysrakennetta (GL_MarketDocument, Publication_
MarketDocument) validoitu paikallisesti ENTSO-E:n omaa esimerkki-XML:aa
vastaan ennen live-testia - molemmat lapaisivat.

`/cross-border-flow` ja `/installed-capacity` EI VIELA live-testattu.

## Kayttoonotto (jo tehty tallle deploylle, ohjeeksi jatkoa varten)

Cloudflare Dashboard → Workers & Pages → aci-entsoe-proxy → Settings →
Variables and Secrets → lisaa `ENTSOE_SECURITY_TOKEN` (tyyppi: Secret).
Cloudflare deployaa automaattisesti kun secret lisataan tai kun repoon
pushataan (natiivi Git-integraatio, ei GitHub Actions -workflowta).

## Reitit

- `GET /status` — proxyn tila ja tuetut tarjousalueet
- `GET /wind-generation?bzn=SE1&periodStart=2026-07-23T00:00:00Z&periodEnd=2026-07-24T00:00:00Z`
  — tuulivoiman toteutunut tuotanto per tarjousalue (documentType=A75, processType=A16) · **VAHVISTETTU TOIMIVAKSI**
- `GET /cross-border-flow?from=FI&to=SE1&periodStart=...&periodEnd=...`
  — fyysinen rajavirtaus MOLEMPIIN suuntiin (documentType=A11, 2 API-kutsua) · ei viela testattu
- `GET /installed-capacity?bzn=SE1&year=2026&psrType=B19`
  — asennettu kapasiteetti tuotantotyypeittain, vuositaso (documentType=A68) · ei viela testattu

- `GET /transmission-unavailability?from=FI&to=SE3&periodStart=...&periodEnd=...`
  — siirtoverkon keskeytykset rajalla (documentType=A78, artikla 10.1.A&B).
  Vastaus ZIP → purku `src/outages.js`. Valinnaiset: `businessType=A53|A54`
  (suunniteltu/suunnittelematon), `docStatus`, `offset` (200:n sivut,
  `next_offset` kertoo jatkon), `revisions=all` (oletus: vain uusin revisio).
  `available_mw` = jäljelle jäävä kapasiteetti. TTL 30 min. Testattu vain
  synteettisellä aineistolla (`node test/outages.test.mjs`) · live-testattu 2026-11-30 (EE–LV 12/2025–2/2026: 16 keskeytystä)

- `GET /generation-by-type?bzn=FI&periodStart=...&periodEnd=...[&psrType=B01,B04]`
  — toteutunut tuotanto kaikilla tuotantotyypeillä (A75/A16), ilman
  /wind-generationin tuulisuodatusta. Kulutussarjat (outBiddingZone) merkitään
  `direction: consumption`. Lisätty 2026-12-01.

- `GET /generation-unavailability?bzn=FI&periodStart=2025-10-01T00:00:00Z&periodEnd=2026-04-01T00:00:00Z`
  — tuotantoyksiköiden keskeytykset (documentType=A80, artikla 15.1.A&B,
  yksiköt >= 100 MW). Sama ZIP-purku, sivutus (`offset`, `next_offset`) ja
  revisiokäsittely kuin A78:ssa. Kentät: `production_unit` (nimi, `unit_name`,
  `psr_type`, `nominal_mw`), `available[].available_mw` = jäljelle jäävä teho.
  Live-testattu 2026-11-30 (FI, EE, LV, LT, SE1, PL). `offset` lähetetään aina:
  ilman sitä ENTSO-E hylkää yli 200 dokumentin kyselyn (HTTP 400)

- `GET /balance` — vesivarantotase NO/SE/FI (A72). Viimeisin viikko,
  perusjakson 2015–(edellinen vuosi) saman kalenteriviikon mediaani ja
  poikkeama TWh:na, `years_lower`, `missing_years`, `age_days`. Lisäksi
  `import_source` = NO+SE (mediaani vuosisummista, ei mediaanien summa).
  Ei kapasiteettia eikä täyttöastetta. 36 ENTSO-E-kutsua, TTL 6 h.
  HEM:n ja WEM:n yhteinen lähde (lisätty 2026-09-30).

## Tuetut tarjousalueet

FI, SE1, SE2, SE3, SE4, NO1, NO2, NO3, NO4, NO5, DK1, DK2
(EIC-koodit varmistettu ENTSO-E:n omasta Area List -dokumentaatiosta)

## Tunnetut rajoitukset

- Rate limit: 400 pyyntoa/min per IP+token (ENTSO-E:n oma raja)
- Cross-Border Physical Flows: yksi pyynto = yksi suunta, /cross-border-flow
  tekee automaattisesti 2 kutsua (molemmat suunnat)
- "Production and Generation Units" -master data (yksittaiset laitokset,
  tila existing/planned) EI VIELA integroitu - ks.
  aethercontinuity.org/tools/entsoe-integration-plan.md Askel 2b

## Valimuisti

Workers Cache (`wrangler.toml`: `[cache]` `enabled = true`), EI Cache
API:a (`caches.default`) — se ei toimi workers.dev-osoitteissa
(vyohyketasoinen, jaettu kaikkien workers.dev-kayttajien kesken). Worker
asettaa vain `Cache-Control`-otsikon; Cloudflare hoitaa haun ja
tallennuksen itse ennen workerin ajoa. Vaatii Wrangler >=4.107.0 (paivitetty
package.json:ssa, oli aiemmin ^3.90.0). TTL reitin mukaan (`ttlForPath`
index.js:ssa): wind-generation/cross-border-flow/day-ahead-price 1h,
reservoir-filling 6h (viikoittainen tahti, sama kuin NVE), installed-capacity
24h (vuositason koontisumma). Vain onnistuneet (200) GET-vastaukset.

## Viite

Taydellinen suunnitelma ja varmistetut API-parametrit:
https://aethercontinuity.org/tools/entsoe-integration-plan.md
