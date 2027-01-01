// BALKANSKI KUP – trka zastava. Prioritet su POKLONI:
//  - komentar sa imenom zemlje = uđeš u tim te zemlje (i mali korak, jednom na RAZMAK_KOMENTARA s)
//  - poklon gura zastavu TVOJE zemlje: coins × KORAKA_PO_COINU
//      TURBO (poklon ≥ TURBO_COINA) ×1.5 · RAKETA (≥ RAKETA_COINA) ×2 i vođa (druga zemlja) nazad
//  - poklon pre izbora zemlje čeka i krene čim napišeš zemlju
//  - tapkanje: svakih TAPKANJA_ZA_KORAK tapova = 1 korak
//  - zajednički cilj u coinima → ZLATNI MINUT: svi pokloni ×2
//  - trka traje TRAJANJE_TRKE sekundi ili dok neko ne stigne do cilja; pobednik = najdalje
import { EventEmitter } from 'node:events';
import { ZEMLJE, ZEMLJA } from './zemlje.js';
import * as R from './recenice.js';

const PRAVI_SAT = { now: () => Date.now(), setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (t) => clearTimeout(t) };
const PROSLAVA_MS = 9000; // koliko se slavi pobednik pre pauze (vatromet)

export class Trka extends EventEmitter {
  constructor({ config, sat = PRAVI_SAT }) {
    super();
    this.config = config;
    this.sat = sat;
    this.cekajGlas = false; // server postavi na true kad glas radi
    this.igraci = new Map();
    this.pobede = Object.fromEntries(ZEMLJE.map((z) => [z.id, 0]));
    this.istorija = [];
    this.trkaBr = 0;
    this.dzak = { coins: 0, cilj: config.ciljDzaka, puta: 0 };
    this.ukupnoCoina = 0;
    this._novaStaza();
    this.faza = 'cekanje';
    this.pauzirano = false;
    this.krajFaze = 0;
    this.trajanjeFaze = 0;
    this.tajmer = null;
    this.cekaGlas = false;
    this.preostaloPrePauze = 0;
    this.vodja = null;
    this._najave = new Set();
  }

  // ---------------------------------------------------------------- staza
  _novaStaza() {
    this.koraci = Object.fromEntries(ZEMLJE.map((z) => [z.id, 0]));
    this.doprinos = Object.fromEntries(ZEMLJE.map((z) => [z.id, new Map()]));
    this.vodja = null;
    const sacuvano = this.zaSledecu || [];
    this.zaSledecu = [];
    const faza = this.faza;
    this.faza = 'pauza';
    for (const g of sacuvano) this._guraj(g.zemlja, g.koraci, g.x);
    this.faza = faza;
  }

  procenat(id) {
    return Math.min(100, (this.koraci[id] / Math.max(1, this.config.duzinaStaze)) * 100);
  }

  /** Zemlje poređane od prve do poslednje (samo one koje su krenule). */
  poredak() {
    return ZEMLJE.map((z) => z.id).filter((id) => this.koraci[id] > 0).sort((a, b) => this.koraci[b] - this.koraci[a]);
  }

  igrac(k) {
    let x = this.igraci.get(k.kljuc);
    if (!x) {
      x = { kljuc: k.kljuc, ime: k.ime, avatar: k.avatar || null, zemlja: null, naCekanju: 0, tapBanka: 0, tapkanja: 0, coins: 0, pokloni: 0, koraci: 0, komentara: 0, poslednjeGuranje: null, pocetak: this.sat.now() };
      this.igraci.set(k.kljuc, x);
    }
    if (k.ime) x.ime = k.ime;
    if (k.avatar) x.avatar = k.avatar;
    return x;
  }

  /** Gura zemlju. Vraća stvarno dodate korake. */
  _guraj(zemlja, koraci, x) {
    if (!ZEMLJA[zemlja] || !(koraci > 0)) return 0;
    if (this.faza === 'cilj') {
      // dok se slavi pobednik, guranje se čuva za sledeću trku
      this.zaSledecu.push({ zemlja, koraci, x });
      return koraci;
    }
    const duzina = Math.max(1, this.config.duzinaStaze);
    // van trke (pauza/čekanje) se gura za sledeću trku, ali niko ne može da pobedi pre starta
    // van trke (proslava, pauza) guranje se čuva za sledeću trku, ali najviše do 30% staze – fer start
    const max = this.faza === 'trka' && !this.pauzirano ? duzina : Math.floor(duzina * 0.3);
    const pre = this.koraci[zemlja];
    const posle = Math.min(max, pre + koraci);
    const dodato = posle - pre;
    if (dodato <= 0) return 0;
    this.koraci[zemlja] = posle;
    if (x) {
      x.koraci += dodato;
      const d = this.doprinos[zemlja].get(x.kljuc) || { kljuc: x.kljuc, ime: x.ime, koraci: 0, coins: 0 };
      d.ime = x.ime;
      d.koraci += dodato;
      this.doprinos[zemlja].set(x.kljuc, d);
    }
    this._proveriVodju();
    if (this.faza === 'trka' && !this.pauzirano && posle >= duzina) this._zavrsiTrku();
    return dodato;
  }

  _proveriVodju() {
    const [prvi, drugi] = this.poredak();
    if (!prvi || prvi === this.vodja) return;
    if (drugi && this.koraci[prvi] === this.koraci[drugi]) return; // izjednačeno – vođa ostaje isti
    const stari = this.vodja;
    this.vodja = prvi;
    if (this.faza === 'trka' && stari) this.emit('vodjstvo', { zemlja: prvi, stari, sekundi: Math.round(this.preostaloMs() / 1000) });
  }

  // ---------------------------------------------------------------- gledaoci
  /**
   * Komentar sa imenom zemlje: osoba navija za tu zemlju i gura je napred
   * (ista osoba najviše jednom na razmakKomentara sekundi).
   * Vraća { nova: da li je promenila zemlju, koraci: koliko je gurnula }.
   */
  navijaj(k, zemlja) {
    if (!ZEMLJA[zemlja]) return { nova: false, koraci: 0 };
    const x = this.igrac(k);
    const nova = x.zemlja !== zemlja;
    x.zemlja = zemlja;
    if (x.naCekanju > 0) { // poklon poslat pre izbora zemlje – sad kreće
      const c = x.naCekanju;
      x.naCekanju = 0;
      this._poklonGura(x, c, { ime: 'poklon', kolicina: 1 }, true);
    }
    const sad = this.sat.now();
    let koraci = 0;
    const razmak = Math.max(0, this.config.razmakKomentara) * 1000;
    if (x.poslednjeGuranje == null || sad - x.poslednjeGuranje >= razmak) {
      koraci = this.config.korakaPoKomentaru > 0 ? this._guraj(zemlja, Math.round(this.config.korakaPoKomentaru), x) : 0;
      if (koraci) {
        x.poslednjeGuranje = sad;
        x.komentara += 1;
        this.emit('guranje', { ime: x.ime, avatar: x.avatar, zemlja, koraci, sta: 'komentar' });
      }
    }
    this._javi();
    return { nova, koraci };
  }

  /** Tapkanje: svakih TAPKANJA_ZA_KORAK tapova gura zemlju za 1 korak. */
  tapkanje(k, n) {
    if (!(n > 0)) return;
    const x = this.igrac(k);
    const pre = x.tapkanja;
    x.tapkanja += n;
    const zaKorak = Math.max(1, Math.round(this.config.tapkanjaZaKorak || 0));
    if (x.zemlja && this.config.tapkanjaZaKorak > 0) {
      x.tapBanka += n;
      const koraci = Math.floor(x.tapBanka / zaKorak);
      if (koraci > 0) {
        x.tapBanka -= koraci * zaKorak;
        const d = this._guraj(x.zemlja, koraci, x);
        if (d) this.emit('guranje', { ime: x.ime, avatar: x.avatar, zemlja: x.zemlja, koraci: d, sta: 'tap' });
        this._javi();
      }
    }
    this.emit('tapkanje', { x, n, pre });
  }

  zlatniMinutMs() { return Math.max(0, (this.zlatnoDo || 0) - this.sat.now()); }

  /** Nivo poklona po coinima jednog slanja. */
  nivo(coins) {
    if (coins >= (this.config.megaCoina || 500)) return 'mega';
    if (coins >= (this.config.raketaCoina || 99)) return 'raketa';
    if (coins >= (this.config.turboCoina || 10)) return 'turbo';
    return 'mali';
  }

  /** poklon = { ime, id, coins, kolicina }. Gura zastavu zemlje tog gledaoca. */
  poklon(k, poklon) {
    const x = this.igrac(k);
    const coins = Math.max(0, Number(poklon?.coins) || 0);
    if (!coins) return;
    x.coins += coins;
    x.pokloni += 1;
    this.ukupnoCoina += coins;
    const nivo = this.nivo(coins);
    let koraci = 0;
    if (x.zemlja) koraci = this._poklonGura(x, coins, poklon);
    else {
      x.naCekanju += coins;
      this.emit('bezZemlje', { ime: x.ime, coins });
    }
    this.emit('poklon', {
      kljuc: x.kljuc, ime: x.ime, avatar: x.avatar, poklon: poklon.ime, broj: Math.max(1, Number(poklon.kolicina) || 1),
      coins, pokloni: x.pokloni, coinsUkupno: x.coins, zemlja: x.zemlja, nivo, koraci, zlatno: this.zlatniMinutMs() > 0,
    });
    this._dzak(coins);
    this._javi();
  }

  _poklonGura(x, coins, poklon, saCekanja = false) {
    const nivo = this.nivo(coins);
    const mult = (nivo === 'raketa' || nivo === 'mega' ? 2 : nivo === 'turbo' ? 1.5 : 1) * (this.zlatniMinutMs() > 0 ? 2 : 1);
    const zemlja = x.zemlja;
    let nazad = null;
    if ((nivo === 'raketa' || nivo === 'mega') && this.faza === 'trka') {
      // raketa gađa vođu (ako to nije tvoja zemlja): vraća ga RAKETA_NAZAD % staze
      const meta = this.poredak().find((id) => id !== zemlja);
      if (meta && this.koraci[meta] > this.koraci[zemlja] * 0.5) {
        const n = Math.min(this.koraci[meta], Math.round(this.config.duzinaStaze * (this.config.raketaNazad || 0) / 100));
        if (n > 0) { this.koraci[meta] -= n; nazad = { zemlja: meta, koraci: n }; this._proveriVodju(); }
      }
    }
    const koraci = this._guraj(zemlja, Math.max(1, Math.round(coins * (this.config.korakaPoCoinu || 1) * mult)), x);
    const d = this.doprinos[zemlja].get(x.kljuc) || { kljuc: x.kljuc, ime: x.ime, koraci: 0, coins: 0 };
    d.coins = (d.coins || 0) + coins;
    d.ime = x.ime;
    this.doprinos[zemlja].set(x.kljuc, d);
    this.emit('guranje', { ime: x.ime, avatar: x.avatar, zemlja, koraci, sta: saCekanja ? 'cekanje' : 'poklon', nivo, coins, poklon: poklon?.ime, nazad });
    return koraci;
  }

  _dzak(coins) {
    if (!(this.config.ciljDzaka > 0)) return;
    if (!(this.dzak.cilj > 0)) this.dzak.cilj = this.config.ciljDzaka;
    this.dzak.coins += coins;
    // jedan veliki poklon može da pređe više ciljeva odjednom – slavi se jednom (najveći dostignuti cilj)
    let dostignut = null;
    while (this.dzak.coins >= this.dzak.cilj) {
      dostignut = this.dzak.cilj;
      this.dzak.puta += 1;
      this.dzak.cilj += this.config.ciljDzaka;
    }
    if (dostignut != null) {
      const s = Math.max(10, Math.round(this.config.zlatniMinut || 60));
      this.zlatnoDo = Math.max(this.zlatnoDo || 0, this.sat.now()) + s * 1000;
      this.emit('dzak', { cilj: dostignut, sledeci: this.dzak.cilj, sekundi: s });
      this.emit('govor', { tekst: R.dzakPun(dostignut, s), prioritet: 'zahvalnica' });
    }
  }

  // ---------------------------------------------------------------- tok trke
  preostaloMs() {
    if (this.pauzirano) return this.preostaloPrePauze;
    if (this.cekaGlas) return this.trajanjeFaze;
    return Math.max(0, this.krajFaze - this.sat.now());
  }

  start() {
    if (this.pauzirano) return this.nastavi();
    if (this.faza !== 'cekanje') return undefined;
    this._pocniTrku();
  }

  _pocniTrku() {
    this._stopTajmer();
    if (this.faza !== 'pauza' && this.faza !== 'cekanje') this._novaStaza();
    this.trkaBr += 1;
    this._najave.clear();
    const sekundi = Math.round(this.config.trajanjeTrke);
    this._faza('trka', sekundi, R.pocetakTrke(this.trkaBr, sekundi));
    // ako je neko već na cilju (gurano za vreme pauze) – nema, max je 90%
  }

  _faza(faza, sekundi, tekst) {
    this._stopTajmer();
    this.faza = faza;
    this.trajanjeFaze = sekundi * 1000;
    const token = (this._token = (this._token || 0) + 1);
    const kreni = () => {
      if (token !== this._token || this.pauzirano) return; // u međuvremenu je počela druga faza ili je pauza
      this.cekaGlas = false;
      this.krajFaze = this.sat.now() + sekundi * 1000;
      this._zakazi(sekundi * 1000);
      this._javi();
    };
    if (tekst && this.cekajGlas) {
      this.cekaGlas = true;
      this.krajFaze = this.sat.now() + sekundi * 1000;
      this.emit('govor', { tekst, prioritet: 'visok', prekini: true, kreni });
      this._javi();
    } else {
      if (tekst) this.emit('govor', { tekst, prioritet: 'visok', prekini: true });
      kreni();
    }
  }

  _zakazi(ms) {
    this._stopTajmer();
    this.tajmer = this.sat.setTimeout(() => { this.tajmer = null; this._krajFaze(); }, ms);
    if (this.faza === 'trka') {
      // najava "još 30 sekundi"
      const t30 = ms - 30_000;
      if (t30 > 5000 && !this._najave.has(30)) {
        this.tajmer30 = this.sat.setTimeout(() => {
          this.tajmer30 = null;
          this._najave.add(30);
          this.emit('govor', { tekst: R.josMalo(30, this.poredak()[0]), prioritet: 'visok' });
        }, t30);
      }
    }
  }

  _stopTajmer() {
    if (this.tajmer) { this.sat.clearTimeout(this.tajmer); this.tajmer = null; }
    if (this.tajmer30) { this.sat.clearTimeout(this.tajmer30); this.tajmer30 = null; }
  }

  _krajFaze() {
    if (this.faza === 'trka') return this._zavrsiTrku();
    if (this.faza === 'cilj') {
      this._novaStaza();
      const s = Math.max(3, Math.round(this.config.pauzaPosleTrke - PROSLAVA_MS / 1000));
      this._faza('pauza', s, null);
      if (s >= 6) this.emit('govor', { tekst: R.novaTrkaUskoro(s), prioritet: 'nizak' });
      return undefined;
    }
    if (this.faza === 'pauza') return this._pocniTrku();
    return undefined;
  }

  _zavrsiTrku() {
    if (this.faza !== 'trka') return;
    this._stopTajmer();
    const [prvi, drugi] = this.poredak();
    // izjednačeno: pobeđuje ona koja je ranije stigla na to mesto (trenutni vođa)
    const pobednik = prvi && drugi && this.koraci[prvi] === this.koraci[drugi] && this.vodja ? this.vodja : prvi;
    if (!pobednik) {
      this.istorija.push({ trka: this.trkaBr, pobednik: null });
      this.emit('pobeda', { trka: this.trkaBr, zemlja: null, top: [] });
      this._faza('cilj', PROSLAVA_MS / 1000, R.bezPobednika());
      return;
    }
    this.pobede[pobednik] += 1;
    const top = [...this.doprinos[pobednik].values()].sort((a, b) => (b.coins || 0) - (a.coins || 0) || b.koraci - a.koraci).slice(0, 3);
    const zapis = { trka: this.trkaBr, pobednik, top: top.map((t) => ({ ime: t.ime, koraci: t.koraci, coins: t.coins || 0 })), koraci: { ...this.koraci }, vreme: this.sat.now() };
    this.istorija.push(zapis);
    this.poslednjaPobeda = zapis;
    this.emit('pobeda', { trka: this.trkaBr, zemlja: pobednik, top, pobede: this.pobede[pobednik] });
    this._faza('cilj', PROSLAVA_MS / 1000, R.pobeda(pobednik, top, this.trkaBr, this.pobede[pobednik]));
  }

  pauziraj() {
    if (this.pauzirano || this.faza === 'cekanje') return;
    this.preostaloPrePauze = this.preostaloMs();
    this.pauzirano = true;
    this.cekaGlas = false;
    this._stopTajmer();
    this._javi();
  }

  nastavi() {
    if (!this.pauzirano) return;
    this.pauzirano = false;
    const ms = Math.max(1000, this.preostaloPrePauze);
    this.krajFaze = this.sat.now() + ms;
    this._zakazi(ms);
    this._javi();
  }

  /** Odmah završi trenutnu trku (ili preskoči pauzu). */
  dalje() {
    if (this.pauzirano) { this.pauzirano = false; }
    if (this.faza === 'trka') return this._zavrsiTrku();
    if (this.faza === 'cilj') { this._stopTajmer(); this._novaStaza(); this.faza = 'pauza'; }
    if (this.faza === 'pauza') return this._pocniTrku();
    return this.start();
  }

  zaustavi() {
    this._stopTajmer();
    this.zaSledecu = [];
    this.faza = 'cekanje';
    this.pauzirano = false;
    this.cekaGlas = false;
    this._novaStaza();
    this._javi();
  }

  resetujVece() {
    this.zaustavi();
    this.igraci.clear();
    this.pobede = Object.fromEntries(ZEMLJE.map((z) => [z.id, 0]));
    this.istorija = [];
    this.trkaBr = 0;
    this.dzak = { coins: 0, cilj: this.config.ciljDzaka, puta: 0 };
    this.ukupnoCoina = 0;
    this._javi();
  }

  _javi() { this.emit('stanje'); }

  /** Kralj zemlje: ko je u ovoj trci poslao najviše coina za tu zemlju. */
  kralj(id) {
    let naj = null;
    for (const d of this.doprinos[id]?.values() || []) if ((d.coins || 0) > 0 && (!naj || d.coins > naj.coins)) naj = d;
    return naj ? { ime: naj.ime, coins: naj.coins } : null;
  }

  // ---------------------------------------------------------------- za ekran
  stanje() {
    const poredak = this.poredak();
    return {
      faza: this.faza,
      pauzirano: this.pauzirano,
      cekaGlas: this.cekaGlas,
      trka: this.trkaBr,
      preostaloMs: this.preostaloMs(),
      trajanjeMs: this.trajanjeFaze,
      zemlje: ZEMLJE.map((z) => ({
        id: z.id, ime: z.ime, kratko: z.kratko,
        kralj: this.kralj(z.id),
        koraci: this.koraci[z.id], procenat: Math.round(this.procenat(z.id) * 10) / 10,
        mesto: poredak.indexOf(z.id) + 1 || null, pobede: this.pobede[z.id],
        navijaca: [...this.igraci.values()].filter((x) => x.zemlja === z.id).length,
      })),
      vodja: this.vodja && this.koraci[this.vodja] > 0 ? this.vodja : null,
      poslednjaPobeda: this.poslednjaPobeda || null,
      zlatniMinutMs: this.zlatniMinutMs(),
      pravila: { korakaPoCoinu: this.config.korakaPoCoinu, turboCoina: this.config.turboCoina, raketaCoina: this.config.raketaCoina, megaCoina: this.config.megaCoina, tapkanjaZaKorak: this.config.tapkanjaZaKorak },
      dzak: { ...this.dzak, od: Math.max(0, this.dzak.cilj - this.config.ciljDzaka), ukljucen: this.config.ciljDzaka > 0 },
      podesavanja: {
        duzinaStaze: this.config.duzinaStaze, korakaPoKomentaru: this.config.korakaPoKomentaru, razmakKomentara: this.config.razmakKomentara,
      },
    };
  }

  // ---------------------------------------------------------------- zaštita od pada
  zaCuvanje() {
    return {
      vreme: this.sat.now(),
      trkaBr: this.trkaBr,
      pobede: this.pobede,
      istorija: this.istorija.slice(-50),
      dzak: this.dzak,
      ukupnoCoina: this.ukupnoCoina,
      koraci: this.koraci,
      doprinos: Object.fromEntries(Object.entries(this.doprinos).map(([z, m]) => [z, [...m.values()]])),
      igraci: [...this.igraci.values()],
      poslednjaPobeda: this.poslednjaPobeda || null,
    };
  }

  vrati(d) {
    if (!d || typeof d !== 'object') return false;
    this.trkaBr = Number(d.trkaBr) || 0;
    for (const z of ZEMLJE) {
      this.pobede[z.id] = Number(d.pobede?.[z.id]) || 0;
      this.koraci[z.id] = Math.min(Math.floor(this.config.duzinaStaze * 0.9), Number(d.koraci?.[z.id]) || 0);
      this.doprinos[z.id] = new Map((d.doprinos?.[z.id] || []).map((x) => [x.kljuc, x]));
    }
    this.istorija = Array.isArray(d.istorija) ? d.istorija : [];
    if (d.dzak) this.dzak = { coins: Number(d.dzak.coins) || 0, cilj: Number(d.dzak.cilj) || this.config.ciljDzaka, puta: Number(d.dzak.puta) || 0 };
    this.ukupnoCoina = Number(d.ukupnoCoina) || 0;
    this.poslednjaPobeda = d.poslednjaPobeda || null;
    for (const x of d.igraci || []) if (x?.kljuc) this.igraci.set(x.kljuc, { ...x });
    this._proveriVodju();
    return true;
  }
}
