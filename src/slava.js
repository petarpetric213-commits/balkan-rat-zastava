// Zid slavnih: najveći gifteri – ovog meseca i svih vremena. Čuva se u podaci/slava.json
// (ostaje i kad se program ugasi). Samo zahvalnost i čast na ekranu.
import fs from 'node:fs';
import path from 'node:path';

export function oznakaMeseca(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export class ZidSlavnih {
  constructor({ fajl, sat = { now: () => Date.now() } } = {}) {
    this.fajl = fajl;
    this.sat = sat;
    this.mesec = oznakaMeseca(new Date(sat.now()));
    this.mesecni = {}; // kljuc -> { ime, avatar, coins }
    this.sve = {};
    this.prosliMesec = null; // { ime, coins } – kralj prošlog meseca
    try {
      if (fajl && fs.existsSync(fajl)) {
        const d = JSON.parse(fs.readFileSync(fajl, 'utf8'));
        this.sve = d.sve || {};
        if (d.mesec === this.mesec) { this.mesecni = d.mesecni || {}; this.prosliMesec = d.prosliMesec || null; } else {
          this.prosliMesec = this._prvi(d.mesecni || {}) || d.prosliMesec || null;
        }
      }
    } catch { /* oštećen fajl: počni ispočetka */ }
    this._tajmer = null;
  }

  _prvi(m) {
    const [x] = Object.values(m).sort((a, b) => b.coins - a.coins);
    return x && x.coins > 0 ? { ime: x.ime, coins: x.coins } : null;
  }

  _proveriMesec() {
    const m = oznakaMeseca(new Date(this.sat.now()));
    if (m === this.mesec) return;
    this.prosliMesec = this._prvi(this.mesecni);
    this.mesec = m;
    this.mesecni = {};
  }

  poklon(k, coins) {
    if (!k?.kljuc || !(coins > 0) || String(k.kljuc).startsWith('test:')) return;
    this._proveriMesec();
    for (const tabela of [this.mesecni, this.sve]) {
      const z = tabela[k.kljuc] || { ime: k.ime, avatar: null, coins: 0 };
      z.ime = k.ime;
      if (k.avatar) z.avatar = k.avatar;
      z.coins += coins;
      tabela[k.kljuc] = z;
    }
    this._sacuvajKasnije();
  }

  top(n = 5, koji = 'mesec') {
    this._proveriMesec();
    const t = koji === 'sve' ? this.sve : this.mesecni;
    return Object.values(t).sort((a, b) => b.coins - a.coins).slice(0, n)
      .map(({ ime, avatar, coins }) => ({ ime, avatar, coins }));
  }

  _sacuvajKasnije() {
    if (!this.fajl || this._tajmer) return;
    this._tajmer = setTimeout(() => { this._tajmer = null; this.sacuvaj(); }, 3000);
    this._tajmer.unref?.();
  }

  sacuvaj() {
    if (!this.fajl) return;
    try {
      fs.mkdirSync(path.dirname(this.fajl), { recursive: true });
      const privremeni = `${this.fajl}.tmp`;
      fs.writeFileSync(privremeni, JSON.stringify({ mesec: this.mesec, mesecni: this.mesecni, sve: this.sve, prosliMesec: this.prosliMesec }));
      fs.renameSync(privremeni, this.fajl);
    } catch (e) { console.log(`[SLAVA] Ne mogu da sačuvam: ${e.message}`); }
  }
}
