// Probni gledaoci: ulaze, navijaju komentarom, tapkaju, šalju poklone i pozdrave – sve može da se isproba bez TikTok-a.
const IMENA = [
  'Sara', 'marko_bg', 'jelena_bh', 'Dragan', 'ana.zg', 'nikola_07', 'milica', 'stefan.nis',
  'Teodora', 'luka_pg', 'Ivana', 'ema.lj', 'mina.su', 'Vuk', 'kaća_99', 'Đorđe', 'petar_sk', 'Amra',
];
const NAVIJANJE = ['Srbija', 'Hrvatska', 'BiH', 'Crna Gora', 'Makedonija', 'Slovenija', '🇷🇸', 'bosna', 'cg'];
const KOMENTARI = ['ćao svima', 'zdravo deda mraze', 'bravo', '❤️❤️', 'kako se navija?', 'super trka', 'pozdrav za mamu i tatu', 'pozdrav iz Beča'];
const POKLONI = [
  { ime: 'Ruža', id: 'rose', cena: 1 }, { ime: 'Srce prstima', id: 'finger heart', cena: 5 }, { ime: 'Krofna', id: 'doughnut', cena: 30 },
  { ime: 'Šešir', id: 'hat', cena: 99 }, { ime: 'Parfem', id: 'perfume', cena: 20 },
];

export class TestBot {
  constructor(trka, { komentar, ulazak, poklon, tapkanje }) {
    this.trka = trka;
    this.komentar = komentar;
    this.ulazak = ulazak;
    this.poklon = poklon;
    this.tapkanje = tapkanje;
    this.tajmeri = new Set();
    this.radi = false;
  }

  nasumicanIgrac(ime) {
    const i = ime && String(ime).trim() ? String(ime).trim().slice(0, 24) : IMENA[Math.floor(Math.random() * IMENA.length)];
    return { kljuc: `test:${i}`, ime: i, avatar: null };
  }

  nasumicanPoklon() {
    const p = POKLONI[Math.floor(Math.random() * POKLONI.length)];
    return { ...p, kolicina: 1, coins: p.cena };
  }

  pokreni() {
    if (this.radi) return;
    this.radi = true;
    this._ponavljaj(() => this.tapkanje(this.nasumicanIgrac(), 5 + Math.floor(Math.random() * 25)), 700);
    this._ponavljaj(() => { if (Math.random() < 0.6) this.poklon(this.nasumicanIgrac(), this.nasumicanPoklon()); }, 2500);
    // navijanje komentarom (ulazak u tim)
    this._ponavljaj(() => this.komentar(this.nasumicanIgrac(), NAVIJANJE[Math.floor(Math.random() * NAVIJANJE.length)]), 1500);
    this._ponavljaj(() => {
      if (Math.random() < 0.5) this.ulazak(this.nasumicanIgrac());
      if (Math.random() < 0.4) this.komentar(this.nasumicanIgrac(), KOMENTARI[Math.floor(Math.random() * KOMENTARI.length)]);
    }, 4000);
  }

  zaustavi() {
    this.radi = false;
    for (const t of this.tajmeri) clearInterval(t);
    this.tajmeri.clear();
  }

  _ponavljaj(fn, ms) {
    const t = setInterval(fn, ms);
    this.tajmeri.add(t);
  }
}
