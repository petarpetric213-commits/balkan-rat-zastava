import test from 'node:test';
import assert from 'node:assert/strict';
import { Trka } from '../src/trka.js';
import { Komentator, jeUvreda, tekstPozdrava } from '../src/komentator.js';
import { zemljaIzKomentara } from '../src/zemlje.js';
import { uCirilicu } from '../src/glas.js';

function lazniSat() {
  let sada = 1_000_000; let sledeciId = 1; const tajmeri = new Map();
  return {
    now: () => sada,
    setTimeout: (fn, ms) => { const id = sledeciId++; tajmeri.set(id, { fn, kada: sada + ms }); return id; },
    clearTimeout: (id) => tajmeri.delete(id),
    pomeri(ms) {
      const cilj = sada + ms;
      for (;;) {
        const [id, t] = [...tajmeri.entries()].sort((a, b) => a[1].kada - b[1].kada)[0] || [];
        if (!t || t.kada > cilj) break;
        tajmeri.delete(id); sada = t.kada; t.fn();
      }
      sada = cilj;
    },
  };
}

const CFG = {
  trajanjeTrke: 180, duzinaStaze: 1000, pauzaPosleTrke: 25, korakaPoKomentaru: 10, razmakKomentara: 3, ciljDzaka: 500,
  korakaPoCoinu: 10, turboCoina: 10, raketaCoina: 99, raketaNazad: 5, megaCoina: 500, zlatniMinut: 60, tapkanjaZaKorak: 10,
  zahvaljujNaPoklonima: true, pozdravljajNove: true, reagujNaKomentare: true, citajPozdrave: true,
};

function nova(cfg = CFG) {
  const sat = lazniSat();
  const trka = new Trka({ config: { ...cfg }, sat });
  const kom = new Komentator({ config: trka.config, trka, sat });
  const govor = []; trka.on('govor', (g) => govor.push(g)); kom.on('govor', (g) => govor.push(g));
  const obav = []; kom.on('obavestenje', (o) => obav.push(o));
  return { trka, kom, sat, govor, obav };
}
const k = (ime) => ({ kljuc: ime, ime });
const P = (id, cena, kolicina = 1) => ({ ime: id, id, cena, kolicina, coins: cena * kolicina });
const ukupno = (trka) => Object.values(trka.koraci).reduce((a, b) => a + b, 0);
// n komentara iste osobe, sa razmakom koji se računa
function komentarisi(kom, sat, ime, tekst, n = 1) {
  for (let i = 0; i < n; i++) { kom.komentar(k(ime), tekst); sat.pomeri(3000); }
}

test('komentar sa imenom zemlje gura tu zemlju 10 koraka; ista osoba najviše jednom u 3 s', () => {
  const { trka, kom, sat, obav } = nova();
  trka.start();
  assert.equal(kom.komentar(k('marko'), 'Srbija napred!'), 'navijanje');
  assert.equal(trka.koraci.srb, 10);
  assert.ok(obav.some((o) => o.tip === 'navija' && o.zemlja === 'srb'));
  kom.komentar(k('marko'), 'Srbija'); kom.komentar(k('marko'), 'Srbija'); // spam se ne računa
  assert.equal(trka.koraci.srb, 10);
  kom.komentar(k('ana'), '🇷🇸'); // druga osoba može odmah
  assert.equal(trka.koraci.srb, 20);
  sat.pomeri(3000);
  kom.komentar(k('marko'), 'Srbija');
  assert.equal(trka.koraci.srb, 30);
  // promena zemlje
  sat.pomeri(3000);
  kom.komentar(k('marko'), 'BiH');
  assert.equal(trka.koraci.bih, 10);
  assert.equal(trka.igraci.get('marko').zemlja, 'bih');
});

test('pokloni guraju zastavu svoje zemlje: mali, TURBO, RAKETA (vođa nazad); tapkanje korak po korak', () => {
  const { trka, kom, sat, govor, obav } = nova();
  trka.start();
  kom.komentar(k('ana'), 'Hrvatska');
  kom.komentar(k('vuk'), 'Srbija');
  assert.equal(trka.koraci.hrv, 10);
  trka.poklon(k('ana'), P('rose', 1)); // 1 coin × 10
  assert.equal(trka.koraci.hrv, 20);
  trka.poklon(k('ana'), P('donut', 30)); // turbo ×1.5 = 450
  assert.equal(trka.koraci.hrv, 470);
  trka.tapkanje(k('vuk'), 25); // 2 koraka, 5 ostaje u banci
  assert.equal(trka.koraci.srb, 12);
  trka.tapkanje(k('vuk'), 5);
  assert.equal(trka.koraci.srb, 13);
  trka.poklon(k('vuk'), P('lion', 20)); // ispod rakete: 20 coina turbo = 300
  assert.equal(trka.koraci.srb, 313);
  trka.poklon(k('vuk'), P('rocket', 99)); // raketa ×2 = 1980 → cilj, ali prvo vrati vođu HRV za 5% (50)
  assert.equal(trka.koraci.hrv, 420, 'raketa vraća vođu nazad');
  assert.ok(obav.some((o) => o.tip === 'poklon' && o.nivo === 'raketa' && o.zemlja === 'srb'));
  assert.equal(trka.faza, 'cilj', 'Srbija je stigla do cilja');
  sat.pomeri(3000);
  const z = govor.filter((g) => g.prioritet === 'zahvalnica').map((g) => g.tekst).join(' ');
  assert.match(z, /ana|vuk/);
});

test('poklon pre izbora zemlje čeka i krene kad napišeš zemlju; kralj zemlje; zlatni minut ×2', () => {
  const { trka, kom, sat, govor } = nova({ ...CFG, ciljDzaka: 50 });
  trka.start();
  trka.poklon(k('mia'), P('rose', 5));
  assert.equal(ukupno(trka), 0);
  sat.pomeri(3000);
  assert.ok(govor.some((g) => /mia.*(napiši|zemlj)/i.test(g.tekst)), 'podseti da napiše zemlju');
  kom.komentar(k('mia'), 'BiH'); // 10 za komentar + 50 za poklon koji je čekao
  assert.equal(trka.koraci.bih, 60);
  trka.poklon(k('mia'), P('x', 45)); // turbo 675, pa cilj 50 pređen → zlatni minut
  assert.equal(trka.koraci.bih, 735);
  assert.ok(trka.zlatniMinutMs() > 0);
  assert.deepEqual(trka.stanje().zemlje.find((z) => z.id === 'bih').kralj, { ime: 'mia', coins: 50 });
  kom.komentar(k('leo'), 'Slovenija');
  trka.poklon(k('leo'), P('rose', 1)); // ×2 zlatni = 20
  assert.equal(trka.koraci.slo, 30);
  sat.pomeri(61_000);
  assert.equal(trka.zlatniMinutMs(), 0);
});

test('prepoznavanje zemlje iz komentara', () => {
  assert.equal(zemljaIzKomentara('Srbija napred'), 'srb');
  assert.equal(zemljaIzKomentara('BIH'), 'bih');
  assert.equal(zemljaIzKomentara('idemo bosno'), null);
  assert.equal(zemljaIzKomentara('🇭🇷🇭🇷'), 'hrv');
  assert.equal(zemljaIzKomentara('crna gora'), 'mne');
  assert.equal(zemljaIzKomentara('makedonija'), 'mkd');
  assert.equal(zemljaIzKomentara('slovenija'), 'slo');
  assert.equal(zemljaIzKomentara('srbija i hrvatska'), null);
  assert.equal(zemljaIzKomentara('dobro vece'), null);
});

test('trka traje 3 minuta; pobednik je ko je najdalje, imenuju se 3 najveća pomagača', () => {
  const { trka, kom, sat, govor } = nova();
  const pobede = []; trka.on('pobeda', (p) => pobede.push(p));
  trka.start();
  komentarisi(kom, sat, 'a', 'Hrvatska', 5); // HRV 50
  komentarisi(kom, sat, 'b', 'Hrvatska', 3); // HRV 30
  komentarisi(kom, sat, 'c', 'Hrvatska', 1); // HRV 10
  komentarisi(kom, sat, 'd', 'Hrvatska', 1); // HRV 10
  komentarisi(kom, sat, 'e', 'Srbija', 6); // SRB 60
  sat.pomeri(179_000 - 16 * 3000);
  assert.equal(pobede.length, 0);
  assert.ok(govor.some((g) => /Još 30 sekundi/.test(g.tekst)));
  sat.pomeri(2000);
  assert.equal(pobede.length, 1);
  assert.equal(pobede[0].zemlja, 'hrv');
  assert.deepEqual(pobede[0].top.map((t) => t.ime), ['a', 'b', 'c']);
  assert.equal(trka.pobede.hrv, 1);
  assert.equal(trka.faza, 'cilj');
  const tekst = govor.filter((g) => g.prekini).at(-1).tekst;
  assert.match(tekst, /Hrvatska/);
  assert.match(tekst, /Kralj trke je a/);
});

test('ko prvi stigne do cilja pobeđuje odmah; posle pauze nova trka sa praznom stazom', () => {
  const { trka, kom, sat } = nova({ ...CFG, duzinaStaze: 100 });
  const pobede = []; trka.on('pobeda', (p) => pobede.push(p));
  trka.start();
  for (let i = 0; i < 10; i++) kom.komentar(k(`m${i}`), 'Makedonija'); // 10 ljudi × 10 = 100
  assert.equal(pobede.length, 1);
  assert.equal(pobede[0].zemlja, 'mkd');
  // dok se slavi, guranje se čuva za sledeću trku
  kom.komentar(k('y'), 'Srbija');
  sat.pomeri(9000);
  assert.equal(trka.faza, 'pauza');
  assert.equal(trka.koraci.mkd, 0);
  assert.equal(trka.koraci.srb, 10);
  sat.pomeri(25_000);
  assert.equal(trka.faza, 'trka');
  assert.equal(trka.trkaBr, 2);
  assert.equal(trka.koraci.srb, 10);
});

test('van trke niko ne može da pobedi (najviše 30% staze – fer start)', () => {
  const { trka, kom } = nova({ ...CFG, duzinaStaze: 100 });
  for (let i = 0; i < 20; i++) kom.komentar(k(`s${i}`), 'Srbija');
  assert.equal(trka.koraci.srb, 30);
  assert.equal(trka.faza, 'cekanje');
});

test('trka bez ijednog koraka nema pobednika', () => {
  const { trka, sat } = nova();
  const pobede = []; trka.on('pobeda', (p) => pobede.push(p));
  trka.start();
  sat.pomeri(181_000);
  assert.equal(pobede[0].zemlja, null);
  assert.equal(Object.values(trka.pobede).reduce((a, b) => a + b, 0), 0);
});

test('džak Deda Mraza: 500, pa 1000, pa 1500', () => {
  const { trka } = nova();
  const dz = []; trka.on('dzak', (d) => dz.push(d.cilj));
  trka.poklon(k('a'), { ime: 'Lav', id: 'lion', cena: 499, kolicina: 1, coins: 499 });
  assert.deepEqual(dz, []);
  trka.poklon(k('a'), P('rose', 1));
  assert.deepEqual(dz, [500]);
  trka.poklon(k('a'), { ime: 'Lav', id: 'lion', cena: 1000, kolicina: 1, coins: 1000 });
  assert.deepEqual(dz, [500, 1500], 'veliki poklon = jedno slavlje');
  assert.equal(trka.dzak.cilj, 2000);
});

test('zahvalnica je lična i pamti ko je već slao', () => {
  const { trka, kom, sat, govor } = nova();
  kom.komentar(k('Jelena'), 'Srbija');
  trka.poklon(k('Jelena'), P('rose', 1));
  sat.pomeri(3000);
  const prva = govor.filter((g) => g.prioritet === 'zahvalnica').at(-1).tekst;
  assert.match(prva, /Jelena/);
  trka.poklon(k('Jelena'), P('rose', 1));
  sat.pomeri(3000);
  const druga = govor.filter((g) => g.prioritet === 'zahvalnica').at(-1).tekst;
  assert.match(druga, /Jelena/);
  assert.match(druga, /opet|vratio|ponovo/i);
  assert.ok(kom);
});

test('više poklona za redom = jedna zahvalnica sa svima', () => {
  const { trka, sat, govor } = nova();
  trka.poklon(k('Ana'), P('rose', 1));
  trka.poklon(k('Vuk'), P('gg', 1));
  sat.pomeri(3000);
  const z = govor.filter((g) => g.prioritet === 'zahvalnica');
  assert.equal(z.length, 1);
  assert.match(z[0].tekst, /Ana/);
  assert.match(z[0].tekst, /Vuk/);
});

test('uvrede i nacionalističke poruke se ignorišu', () => {
  const { trka, kom } = nova();
  assert.ok(jeUvreda('ustaše napred'));
  assert.ok(jeUvreda('cetnici'));
  assert.ok(jeUvreda('balije'));
  assert.ok(!jeUvreda('Srbija napred'));
  assert.ok(!jeUvreda('pozdrav za Hrvatsku'));
  assert.equal(kom.komentar(k('zli'), 'Srbija, smrt ustašama'), 'ignorisano');
  assert.equal(trka.igraci.get('zli'), undefined);
});

test('pozdravi se čitaju svima isto, istoj osobi najviše jednom u 3 minuta', () => {
  const { kom } = nova();
  assert.equal(tekstPozdrava('pozdrav za mamu i tatu'), 'za mamu i tatu');
  assert.equal(tekstPozdrava('Pozdravi Beč! https://x.com'), 'Beč!');
  assert.equal(tekstPozdrava('dobro vece'), null);
  assert.equal(kom.komentar(k('nov'), 'pozdrav za Beč'), 'pozdrav', 'ne treba poklon ni tapkanje');
  assert.match(kom.sledece(), /nov.*Beč/);
  // isti čovek ne može odmah ponovo
  assert.notEqual(kom.komentar(k('nov'), 'pozdrav za Pariz'), 'pozdrav');
});

test('dobro došao: kartica uvek, glasom zajedno i ne stalno istom čoveku', () => {
  const { kom, sat, obav } = nova();
  kom.ulazak(k('Mira'));
  kom.ulazak(k('Zoki'));
  assert.equal(obav.filter((o) => o.tip === 'dobrodosao').length, 2);
  sat.pomeri(20_000);
  const t = kom.sledece();
  assert.match(t, /Mira/);
  assert.match(t, /Zoki/);
  kom.ulazak(k('Mira'));
  sat.pomeri(20_000);
  assert.ok(!/Mira/.test(kom.sledece() || ''));
});

test('tapkanje: zahvalnica kad se pređe 100 (bez guranja)', () => {
  const { trka, kom, obav } = nova();
  trka.tapkanje(k('Lela'), 60);
  trka.tapkanje(k('Lela'), 60);
  assert.ok(obav.some((o) => o.tip === 'tapkac' && o.ime === 'Lela'));
  assert.match(kom.sledece(), /Lela/);
});

test('pauza zaustavlja sat trke, nastavak vraća preostalo vreme', () => {
  const { trka, sat } = nova();
  trka.start();
  sat.pomeri(60_000);
  trka.pauziraj();
  sat.pomeri(600_000);
  assert.equal(trka.faza, 'trka');
  assert.equal(Math.round(trka.preostaloMs() / 1000), 120);
  trka.nastavi();
  sat.pomeri(121_000);
  assert.equal(trka.faza, 'cilj');
});

test('zaštita od pada: pobede, džak i gledaoci se vraćaju', () => {
  const { trka, kom, sat } = nova();
  trka.start();
  kom.komentar(k('a'), 'Srbija');
  trka.poklon(k('a'), P('rose', 1, 30));
  sat.pomeri(181_000);
  const d = JSON.parse(JSON.stringify(trka.zaCuvanje()));
  const { trka: t2 } = nova();
  assert.ok(t2.vrati(d));
  assert.equal(t2.pobede.srb, 1);
  assert.equal(t2.trkaBr, 1);
  assert.equal(t2.dzak.coins, 30);
  assert.equal(t2.igraci.get('a').zemlja, 'srb');
});

test('srpski glas čita ćirilicu', () => {
  assert.equal(uCirilicu('Ho-ho-ho! Džak je pun'), 'Хо-хо-хо! Џак је пун');
});

test('dok Deda Mraz još zahvaljuje, novi pokloni se skupe u jednu zahvalnicu (niko se ne preskače)', () => {
  const { trka, kom, sat, govor } = nova();
  let zauzet = true;
  kom.zauzetZahvalnicom = () => zauzet;
  for (const ime of ['A1', 'B2', 'C3', 'D4', 'E5', 'F6', 'G7']) { trka.poklon(k(ime), P('rose', 1)); sat.pomeri(1000); }
  assert.equal(govor.filter((g) => g.prioritet === 'zahvalnica').length, 0);
  zauzet = false;
  sat.pomeri(2000);
  const z = govor.filter((g) => g.prioritet === 'zahvalnica');
  assert.equal(z.length, 1);
  assert.match(z[0].tekst, /A1.*B2.*C3.*D4.*E5.*F6.*svima ostalima/);
});
