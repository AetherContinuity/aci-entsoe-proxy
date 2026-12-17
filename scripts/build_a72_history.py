#!/usr/bin/env python3
"""Rakentaa data/a72-history.json: ENTSO-E A72 (Realised) NO/SE/FI, TWh, 2015 -> edellinen vuosi.

/balance lukee perusjakson tästä tiedostosta eikä hae 33 vuotta live (ks. src/index.js historyPoints).
Aja vuodenvaihteen jälkeen, jotta päättynyt vuosi tulee mukaan: python3 scripts/build_a72_history.py
Hakee aci-entsoe-proxyn /reservoir-filling-reitin kautta (ei tokenia). Vain standardikirjasto.
"""
import datetime
import json
import pathlib
import time
import urllib.request

PROXY = 'https://aci-entsoe-proxy.ruotsalainen-marko.workers.dev/reservoir-filling'
ZONES = ['NO', 'SE', 'FI']
START = 2015
OUT = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'a72-history.json'


def fetch(bzn, start, end):
    url = f'{PROXY}?bzn={bzn}&periodStart={start}T00:00Z&periodEnd={end}T00:00Z'
    with urllib.request.urlopen(url, timeout=180) as r:
        d = json.load(r)
    return [(p['timestamp'], round(p['quantity'] / 1e6, 6))
            for s in d['series'] for p in s['points'] if p.get('quantity') is not None]


def main():
    last = datetime.date.today().year - 1
    zones = {}
    for z in ZONES:
        pts = {}
        windows = [(f'{y}-01-01', f'{y + 1}-01-01') for y in range(START, last + 1)]
        windows.append((f'{last + 1}-01-01', f'{last + 1}-01-20'))  # vuodenvaihteen ±8 vrk -ikkuna
        for a, b in windows:
            pts.update(fetch(z, a, b))
            time.sleep(2.5)  # proxyn IP-raja 30 / 60 s
        zones[z] = [[t, v] for t, v in sorted(pts.items())]
        print(z, len(zones[z]), 'pistettä')
    OUT.write_text(json.dumps({
        'source': 'ENTSO-E A72 A16 via aci-entsoe-proxy /reservoir-filling',
        'fetched': datetime.date.today().isoformat(),
        'unit': 'TWh',
        'zones': zones,
    }, separators=(',', ':')))


if __name__ == '__main__':
    main()
