// Spiker priča: zahvalnice, pozdravi, čitanje pozdrava, reakcije na komentare i komentar trke.
// Uvrede (i nacionalističke) se potpuno ignorišu – na takve komentare nema nikakve reakcije.
import { EventEmitter } from 'node:events';
import { normalizuj } from './tekst.js';
import { zemljaIzKomentara } from './zemlje.js';
import * as R from './recenice.js';

const PRAVI_SAT = { now: () => Date.now(), setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (t) => clearTimeout(t) };

// delovi reči (bez kvačica, mala slova) zbog kojih se komentar ignoriše
const ZABRANJENO = [
  'ustas', 'ustaš', 'cetni', 'četni', 'cetnik', 'balij', 'siptar', 'šiptar', 'cigan', 'peder', 'kurv', 'jeb', 'pick', 'pičk',
  'kurac', 'kurc', 'govn', 'debil', 'kreten', 'idiot', 'majmun', 'stoka', 'smrt ', 'ubij', 'mrzim', 'fasis', 'fašis', 'nacis',
  'genocid', 'koljac', 'koljač', 'zaklat', 'klati', 'za dom spremni', 'nož žica', 'noz zica', 'sieg', 'heil', 'zig hajl',
  'hitler', 'pavelic', 'pavelić', 'drzava ne postoji', 'nije drzava', 'lazna drzava', 'lažna država', 'aggressor', 'agresor',
  'okupator', 'srbe na vrbe', 'vrbe', 'vlasi', 'vlaj', 'turci', 'tursk', 'poturic', 'poturic', 'smece', 'smeće', 'jadn',
];
export function jeUvreda(tekst) {
  const t = ` ${normalizuj(tekst)} `;
  const sirovo = String(tekst || '').toLowerCase();
  return ZABRANJENO.some((r) => t.includes(normalizuj(r)) || sirovo.includes(r));
}

/** Prepoznaje "pozdrav za …" i vraća tekst pozdrava (bez linkova i emodžija) ili null. */
export function tekstPozdrava(komentar) {
  const sirovo = String(komentar || '').trim();
  const m = sirovo.match(/^(?:pozdrav(?:i|ljam|ite)?|pozz+|poz|pozdrafff|shout ?out|veliki pozdrav)\b[\s,:!-]*(.*)$/i);
  if (!m) return null;
  let t = m[1]
    .replace(/https?:\/\/\S+|www\.\S+/gi, '')
    .replace(/@\S+/g, '')
    .replace(/[^\p{L}\p{N}\s.,!?'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length < 3) return null;
  if (t.length > 70) t = `${t.slice(0, 70).replace(/\s+\S*$/, '')}`;
  return t;
}

const PRAG_TAPKANJA = [100, 500, 1000, 2500, 5000, 10000];

export class Komentator extends EventEmitter {
  constructor({ config, trka, sat = PRAVI_SAT }) {
    super();
    this.config = config;
    this.trka = trka;
    this.sat = sat;
    this.pozdravi = []; // { od, tekst }
    this.noviNaLivu = [];
    this.tapkaci = [];
    this.reakcije = [];
    this.navijaci = [];
    this.pozdravljeni = new Map(); // kljuc -> kada je poslednji put pozdravljen glasom
    this.poslednjiPozdrav = new Map(); // kljuc -> kad mu je pročitan pozdrav
    this.poslednjeReakcije = new Map();
    this.poslednjiKomentarTrke = 0;
    this.poslednjeUputstvo = sat.now();
    this.poslednjiPozdravNovih = 0;
    this.zaZahvalnicu = [];
    this.zahvalnicaTajmer = null;

    trka.on('poklon', (p) => this._poklon(p));
    trka.on('tapkanje', (t) => this._tapkanje(t));
    trka.on('vodjstvo', ({ zemlja, sekundi }) => {
      if (sekundi < 4) return;
      this.emit('govor', { tekst: R.vodjstvo(zemlja, sekundi), prioritet: 'nizak' });
    });
  }

  // ---------------------------------------------------------------- ulaz
  komentar(k, tekst) {
    const t = String(tekst || '').trim();
    if (!t) return 'prazno';
    if (jeUvreda(t)) return 'ignorisano';
    const x = this.trka.igrac(k);

    const pozdrav = tekstPozdrava(t);
    if (pozdrav) {
      // pozdrav čitamo svakome (isto za sve), ali istoj osobi najviše jednom u 3 minuta
      const skoro = this.sat.now() - (this.poslednjiPozdrav.get(k.kljuc) || -1e12) < 180_000;
      if (this.config.citajPozdrave && !skoro && this.pozdravi.length < 4) {
        this.poslednjiPozdrav.set(k.kljuc, this.sat.now());
        this.pozdravi.push({ od: x.ime, tekst: pozdrav });
        return 'pozdrav';
      }
    }

    // ime zemlje u komentaru gura tu zemlju (i ulazak u tim te zemlje)
    const z = zemljaIzKomentara(t);
    if (z) {
      const { nova } = this.trka.navijaj(k, z);
      if (nova) {
        this.emit('obavestenje', { tip: 'navija', ime: x.ime, avatar: x.avatar, zemlja: z });
        if (this.navijaci.length < 3) this.navijaci.push({ ime: x.ime, zemlja: z });
      }
      return 'navijanje';
    }

    if (!this.config.reagujNaKomentare) return 'nista';
    const n = ` ${normalizuj(t)} `;
    const skoro = this.sat.now() - (this.poslednjeReakcije.get(k.kljuc) || -1e12) < 120_000;
    if (skoro || this.reakcije.length >= 2) return 'nista';
    let reakcija = null;
    if (/ (cao|zdravo|pozdrav|hej|hello|hi|dobro vece|dobar dan|selam|pozz) /.test(n)) reakcija = R.odgovorNaPozdrav(x.ime);
    else if (/ (bravo|super|odlicno|top|svaka cast|najbolji|lepo|ljubim|volim) /.test(n) || /❤|😍|🥰|👏/.test(t)) reakcija = R.hvalaNaPohvali(x.ime);
    else if (/kako se (igra|navija)|sta treba|kako ide|kako da/.test(n)) reakcija = R.kakoSeIgra();
    if (reakcija) {
      this.poslednjeReakcije.set(k.kljuc, this.sat.now());
      this.reakcije.push(reakcija);
      return 'reakcija';
    }
    return 'nista';
  }

  ulazak(k) {
    if (!this.config.pozdravljajNove) return;
    const x = this.trka.igrac(k);
    this.emit('obavestenje', { tip: 'dobrodosao', ime: x.ime, avatar: x.avatar, zemlja: x.zemlja });
    const bio = this.pozdravljeni.get(k.kljuc);
    if (bio && this.sat.now() - bio < 30 * 60_000) return; // isti čovek se ne pozdravlja glasom stalno
    this.pozdravljeni.set(k.kljuc, this.sat.now());
    if (this.noviNaLivu.length < 8) this.noviNaLivu.push(x.ime);
  }

  // ---------------------------------------------------------------- pokloni (zahvalnica se nikad ne preskače)
  _poklon(p) {
    this.emit('obavestenje', { tip: 'poklon', ime: p.ime, avatar: p.avatar, poklon: p.poklon, broj: p.broj, coins: p.coins, zemlja: p.zemlja, nivo: p.nivo, koraci: p.koraci, zlatno: p.zlatno });
    if (!this.config.zahvaljujNaPoklonima) return;
    if (!this.zaZahvalnicu.length) this.prviPoklon = this.sat.now();
    this.zaZahvalnicu.push(p);
    if (this.zahvalnicaTajmer) return;
    this.zahvalnicaTajmer = this.sat.setTimeout(() => this._izgovoriZahvalnicu(), 2500);
  }

  _izgovoriZahvalnicu() {
    this.zahvalnicaTajmer = null;
    // dok spiker još nije izgovorio prethodnu zahvalnicu, novi pokloni se skupljaju (najduže 12 s),
    // pa se zahvali svima zajedno – niko se ne preskače, a spiker ne kasni za ekranom
    if (this.zauzetZahvalnicom?.() && this.sat.now() - this.prviPoklon < 12_000) {
      this.zahvalnicaTajmer = this.sat.setTimeout(() => this._izgovoriZahvalnicu(), 1500);
      return;
    }
    const lista = this.zaZahvalnicu;
    this.zaZahvalnicu = [];
    if (!lista.length) return;
    const poOsobi = new Map();
    for (const p of lista) {
      const x = poOsobi.get(p.kljuc) || { ...p, broj: 0, coinsSad: 0 };
      x.broj += p.broj;
      x.coinsSad += p.coins;
      x.poklon = p.poklon;
      x.pokloni = p.pokloni;
      x.coinsUkupno = p.coinsUkupno;
      poOsobi.set(p.kljuc, x);
    }
    const osobe = [...poOsobi.values()].sort((a, b) => b.coinsSad - a.coinsSad);
    const tekst = osobe.length === 1
      ? (osobe[0].zemlja ? R.hvala({ ime: osobe[0].ime, poklon: osobe[0].poklon, broj: osobe[0].broj, poklonaVeceras: osobe[0].pokloni, coinsVeceras: osobe[0].coinsUkupno, zemlja: osobe[0].zemlja, nivo: this.trka.nivo(osobe[0].coinsSad) }) : R.bezZemlje(osobe[0].ime))
      : R.hvalaVise(osobe);
    this.emit('govor', { tekst, prioritet: 'zahvalnica' });
  }

  // ---------------------------------------------------------------- tapkanje
  _tapkanje({ x, pre }) {
    this.emit('obavestenje', { tip: 'sneg', ime: x.ime });
    const prag = PRAG_TAPKANJA.find((p) => pre < p && x.tapkanja >= p);
    if (!prag) return;
    this.emit('obavestenje', { tip: 'tapkac', ime: x.ime, avatar: x.avatar, zemlja: x.zemlja, tapkanja: prag });
    if (this.tapkaci.length < 4 && !this.tapkaci.includes(x.ime)) this.tapkaci.push(x.ime);
  }

  // ---------------------------------------------------------------- šta spiker kaže kad je slobodan
  sledece() {
    const sad = this.sat.now();
    if (this.pozdravi.length) {
      const p = this.pozdravi.shift();
      return R.pozdrav(p.od, p.tekst);
    }
    if (this.noviNaLivu.length && sad - this.poslednjiPozdravNovih > 15_000) {
      this.poslednjiPozdravNovih = sad;
      const imena = this.noviNaLivu.splice(0);
      return R.dobroDosli(imena);
    }
    if (this.navijaci.length) {
      const n = this.navijaci.shift();
      this.navijaci = [];
      return R.navijaZa(n.ime, n.zemlja);
    }
    if (this.tapkaci.length) return R.hvalaTapkanje(this.tapkaci.splice(0));
    if (this.reakcije.length) return this.reakcije.shift();
    const st = this.trka;
    if (st.faza === 'trka' && !st.pauzirano && sad - this.poslednjiKomentarTrke > 35_000) {
      const sekundi = Math.round(st.preostaloMs() / 1000);
      if (sekundi < 8) return null;
      this.poslednjiKomentarTrke = sad;
      if (sad - this.poslednjeUputstvo > 150_000) {
        this.poslednjeUputstvo = sad;
        return R.kakoSeIgra();
      }
      const [vodja, drugi] = st.poredak();
      return R.komentarTrke({
        vodja, drugi, sekundi,
        vodjaPct: vodja ? st.procenat(vodja) : 0,
        razlikaPct: vodja && drugi ? st.procenat(vodja) - st.procenat(drugi) : 100,
      });
    }
    return null;
  }
}
