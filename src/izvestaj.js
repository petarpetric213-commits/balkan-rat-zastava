// Izveštaj posle live-a: ko je slao poklone, ko je najviše tapkao, pobede po zemljama.
import fs from 'node:fs';
import path from 'node:path';
import { ZEMLJA, ZEMLJE } from './zemlje.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Izvestaj {
  constructor() { this.novi(); }

  novi() {
    this.pocetak = Date.now();
    this.ljudi = new Map();
    this.pokloni = new Map();
    this.komentara = 0;
    this.pracenja = 0;
    this.deljenja = 0;
    this.maxGledalaca = 0;
  }

  _osoba(k) {
    if (String(k.kljuc).startsWith('test:')) return null;
    const x = this.ljudi.get(k.kljuc) || { ime: k.ime, coins: 0, pokloni: 0, tapkanja: 0, komentari: 0 };
    x.ime = k.ime || x.ime;
    this.ljudi.set(k.kljuc, x);
    return x;
  }

  komentar(k) { const x = this._osoba(k); if (x) { x.komentari += 1; this.komentara += 1; } }
  tapkanje(k, n) { const x = this._osoba(k); if (x) x.tapkanja += n; }
  deljenje(k) { if (this._osoba(k)) this.deljenja += 1; }
  pracenje() { this.pracenja += 1; }
  gledaoci(n) { this.maxGledalaca = Math.max(this.maxGledalaca, n); }
  poklon(k, p) {
    const x = this._osoba(k);
    if (!x) return;
    x.coins += p.coins; x.pokloni += 1;
    const g = this.pokloni.get(p.ime) || { ime: p.ime, broj: 0, coins: 0 };
    g.broj += Math.max(1, Number(p.kolicina) || 1); g.coins += p.coins;
    this.pokloni.set(p.ime, g);
  }

  podaci(trka) {
    const ljudi = [...this.ljudi.values()];
    return {
      od: new Date(this.pocetak).toLocaleString('sr-RS'),
      trajanjeMin: Math.round((Date.now() - this.pocetak) / 60000),
      coins: ljudi.reduce((a, x) => a + x.coins, 0),
      tapkanja: ljudi.reduce((a, x) => a + x.tapkanja, 0),
      komentara: this.komentara, pracenja: this.pracenja, deljenja: this.deljenja, maxGledalaca: this.maxGledalaca,
      darivaoci: ljudi.filter((x) => x.coins).sort((a, b) => b.coins - a.coins).slice(0, 30),
      tapkaci: ljudi.filter((x) => x.tapkanja).sort((a, b) => b.tapkanja - a.tapkanja).slice(0, 15),
      pokloni: [...this.pokloni.values()].sort((a, b) => b.coins - a.coins),
      trke: trka.istorija.length,
      pobede: ZEMLJE.map((z) => ({ ime: z.ime, pobede: trka.pobede[z.id] })).sort((a, b) => b.pobede - a.pobede),
      istorija: trka.istorija.slice(-30),
    };
  }

  html(trka, naslov = 'Izveštaj – Balkanski kup') {
    const d = this.podaci(trka);
    const red = (cels) => `<tr>${cels.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`;
    return `<!DOCTYPE html><html lang="sr"><head><meta charset="utf-8"><title>${esc(naslov)}</title>
<style>body{font-family:system-ui,sans-serif;background:#1b0f2e;color:#fff;max-width:900px;margin:20px auto;padding:0 16px}
h1{color:#ffd54a}h2{color:#ffb3b3;margin-top:28px}table{width:100%;border-collapse:collapse;background:#ffffff10;border-radius:10px}
td,th{padding:6px 10px;border-bottom:1px solid #ffffff22;text-align:left}.k{display:flex;flex-wrap:wrap;gap:10px}
.k div{background:#c62828;border-radius:12px;padding:10px 16px;font-size:18px}.k b{display:block;font-size:28px;color:#ffd54a}</style></head><body>
<h1>🎅 ${esc(naslov)}</h1><p>Od: ${esc(d.od)} · trajanje oko ${d.trajanjeMin} min</p>
<div class="k"><div><b>${d.coins}</b>coina</div><div><b>${d.tapkanja}</b>tapkanja</div><div><b>${d.trke}</b>trka</div>
<div><b>${d.komentara}</b>komentara</div><div><b>${d.maxGledalaca}</b>najviše gledalaca</div><div><b>${d.pracenja}</b>novih pratilaca</div></div>
<h2>🏆 Pobede po zemljama</h2><table>${d.pobede.map((p) => red([p.ime, p.pobede])).join('')}</table>
<h2>🎁 Ko je slao poklone</h2><table><tr><th>Ime</th><th>Coina</th><th>Poklona</th></tr>${d.darivaoci.map((x) => red([x.ime, x.coins, x.pokloni])).join('') || '<tr><td>nema</td></tr>'}</table>
<h2>👆 Najviše tapkanja</h2><table>${d.tapkaci.map((x) => red([x.ime, x.tapkanja])).join('') || '<tr><td>nema</td></tr>'}</table>
<h2>🎀 Pokloni</h2><table><tr><th>Poklon</th><th>Komada</th><th>Coina</th></tr>${d.pokloni.map((p) => red([p.ime, p.broj, p.coins])).join('') || '<tr><td>nema</td></tr>'}</table>
<h2>🦌 Trke</h2><table>${d.istorija.map((t) => red([`Trka ${t.trka}`, t.pobednik ? ZEMLJA[t.pobednik]?.ime : 'bez pobednika', (t.top || []).map((x) => x.ime).join(', ')])).join('') || '<tr><td>nema</td></tr>'}</table>
</body></html>`;
  }

  sacuvaj(folder, trka) {
    if (!this.ljudi.size && !trka.istorija.length) return null;
    try {
      fs.mkdirSync(folder, { recursive: true });
      const d = new Date(this.pocetak);
      const p = (n) => String(n).padStart(2, '0');
      const fajl = path.join(folder, `izvestaj-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.html`);
      fs.writeFileSync(fajl, this.html(trka));
      return fajl;
    } catch (e) {
      console.error('[IZVEŠTAJ] Ne mogu da sačuvam:', e.message);
      return null;
    }
  }

  uJson() {
    return { pocetak: this.pocetak, ljudi: [...this.ljudi], pokloni: [...this.pokloni], komentara: this.komentara, pracenja: this.pracenja, deljenja: this.deljenja, maxGledalaca: this.maxGledalaca };
  }

  izJson(d) {
    if (!d) return;
    this.pocetak = d.pocetak || this.pocetak;
    this.ljudi = new Map(d.ljudi || []);
    this.pokloni = new Map(d.pokloni || []);
    this.komentara = d.komentara || 0; this.pracenja = d.pracenja || 0; this.deljenja = d.deljenja || 0; this.maxGledalaca = d.maxGledalaca || 0;
  }
}
