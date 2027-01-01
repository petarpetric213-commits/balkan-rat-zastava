// Glavni program: web server za ekran i kontrolnu tablu, veza sa TikTok-om, glas spikera i trka zastava.
import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { config, KOREN, PODESIVO, PREKIDACI, promeniPodesavanja, promeniTikTokIme, promeniPrekidac } from './config.js';
import { ZEMLJA } from './zemlje.js';
import { Trka } from './trka.js';
import { Komentator } from './komentator.js';
import { Izvestaj } from './izvestaj.js';
import { Glas, trajanjeMp3 } from './glas.js';
import { TikTok } from './tiktok.js';
import { TestBot } from './testbot.js';
import { ZidSlavnih } from './slava.js';

const JAVNO = path.join(KOREN, 'public');
const PODACI = path.join(KOREN, 'podaci');
const TIPOVI = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
};

// ------------------------------------------------------------------ delovi

const trka = new Trka({ config });
const komentator = new Komentator({ config, trka });
const glas = new Glas(config);
const tiktok = new TikTok(config.tiktokKorisnik);
const izvestaj = new Izvestaj();
const slava = new ZidSlavnih({ fajl: path.join(PODACI, 'slava.json') });
const FAJL_STANJA = path.join(PODACI, 'stanje.json');
const FOLDER_IZVESTAJA = path.join(PODACI, 'izvestaji');
let gledaoci = 0;

function komentar(k, tekst) {
  izvestaj.komentar(k);
  komentator.komentar(k, tekst);
}
function tapkanje(k, n) { izvestaj.tapkanje(k, n); trka.tapkanje(k, n); }
function poklon(k, p) { izvestaj.poklon(k, p); slava.poklon(k, p.coins); trka.poklon(k, p); }
function ulazak(k) { komentator.ulazak(k); }

const bot = new TestBot(trka, { komentar, ulazak, poklon, tapkanje });

// ---- zaštita od pada: stanje se čuva na 10 s; posle pada (ili ponovnog pokretanja u roku od 3 sata) sve se vraća
function sacuvajStanje() {
  try {
    fs.mkdirSync(PODACI, { recursive: true });
    fs.writeFileSync(FAJL_STANJA, JSON.stringify({ trka: trka.zaCuvanje(), izvestaj: izvestaj.uJson() }));
  } catch (e) { console.error('[ZAŠTITA] Ne mogu da sačuvam stanje:', e.message); }
}
try {
  if (fs.existsSync(FAJL_STANJA)) {
    const d = JSON.parse(fs.readFileSync(FAJL_STANJA, 'utf8'));
    if (d?.trka && Date.now() - d.trka.vreme < 3 * 3600_000 && trka.vrati(d.trka)) {
      izvestaj.izJson(d.izvestaj);
      console.log(`[ZAŠTITA] Vraćeno stanje od malopre: ${trka.trkaBr} trka, ${trka.igraci.size} gledalaca.`);
    }
  }
} catch (e) { console.error('[ZAŠTITA] Sačuvano stanje nije moglo da se učita:', e.message); }
let promenjeno = false;
trka.on('stanje', () => { promenjeno = true; });
setInterval(() => { if (promenjeno) { promenjeno = false; sacuvajStanje(); } }, 10_000).unref();

// ------------------------------------------------------------------ web server

const server = http.createServer((req, res) => {
  let putanja = decodeURIComponent((req.url || '/').split('?')[0]);
  if (putanja === '/') putanja = '/kontrola.html';
  if (putanja === '/izvestaj') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(izvestaj.html(trka, 'Izveštaj – ovaj live'));
  }
  const fajl = path.normalize(path.join(JAVNO, putanja));
  if (!fajl.startsWith(JAVNO)) { res.writeHead(403); return res.end(); }
  fs.readFile(fajl, (err, sadrzaj) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Nije pronađeno'); }
    res.writeHead(200, { 'Content-Type': TIPOVI[path.extname(fajl)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(sadrzaj);
  });
});

const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('error', () => {});

function posalji(ws, poruka) { if (ws.readyState === 1) ws.send(JSON.stringify(poruka)); }
function svima(poruka) {
  const tekst = JSON.stringify(poruka);
  for (const ws of wss.clients) if (ws.readyState === 1) ws.send(tekst);
}

function paketStanja() {
  return {
    tip: 'stanje',
    stanje: { ...trka.stanje(), naslov: config.naslov, podnaslov: config.podnaslov, jaPricam, slava: slava.top(5, 'mesec') },
    server: {
      tiktok: tiktok.status,
      tiktokKorisnik: config.tiktokKorisnik,
      glas: glas.nacin,
      glasGreska: glas.poslednjaGreska,
      gledaoci,
      testBot: bot.radi,
      prekidaci: Object.entries(PREKIDACI).map(([kljuc, d]) => ({ kljuc, opis: d.opis, pomoc: d.pomoc, vrednost: Boolean(config[kljuc]) })),
      podesavanja: config.izvorPodesavanja,
      navijaci: [...trka.igraci.values()].filter((x) => x.koraci > 0).sort((a, b) => b.koraci - a.koraci).slice(0, 12)
        .map((x) => ({ ime: x.ime, zemlja: x.zemlja, komentara: x.komentara || 0, koraci: x.koraci })),
    },
    podesivo: Object.fromEntries(Object.entries(PODESIVO).map(([k, d]) => [k, { ...d, vrednost: config[k] }])),
  };
}

// stanje se šalje najviše ~7 puta u sekundi; dok se pravi glas za početak/kraj trke ekran čeka (najviše 8 s)
let zakazanoStanje = null;
let zadrzanoDo = 0;
let cekaKreni = null;
let zadrzavanjeTajmer = null;
const MAKS_CEKANJE_GLASA = 8000;
function zadrziStanje(kreni) {
  zadrzanoDo = Date.now() + MAKS_CEKANJE_GLASA;
  cekaKreni = kreni || null;
  clearTimeout(zadrzavanjeTajmer);
  clearTimeout(zakazanoStanje);
  zakazanoStanje = null;
  zadrzavanjeTajmer = setTimeout(pustiStanje, MAKS_CEKANJE_GLASA);
}
function pustiStanje() {
  if (!zadrzanoDo) return;
  zadrzanoDo = 0;
  const kreni = cekaKreni;
  cekaKreni = null;
  if (kreni) kreni();
  clearTimeout(zadrzavanjeTajmer);
  clearTimeout(zakazanoStanje);
  zakazanoStanje = null;
  svima(paketStanja());
}
function javiStanje() {
  if (zadrzanoDo) return;
  if (zakazanoStanje) return;
  zakazanoStanje = setTimeout(() => { zakazanoStanje = null; svima(paketStanja()); }, 140);
}

wss.on('connection', (ws) => {
  posalji(ws, paketStanja());
  ws.on('message', (sirovo) => {
    let p;
    try { p = JSON.parse(String(sirovo)); } catch { return; }
    try { obradiKomandu(p); } catch (e) { console.error('[KOMANDA]', e?.message || e); }
  });
});

// ------------------------------------------------------------------ govor (red čekanja)

const red = [];
let radi = false;
let govoriDo = 0;
let brojacGovora = 0;
let generacija = 0;
let stigloNovo = null;

/** prioritet: 'visok', 'zahvalnica' (nikad se ne preskače), 'nizak' (preskače se kad je spiker zauzet) */
// "Ja pričam": voditelj priča uživo – spiker ćuti (trka i ekran rade dalje)
let jaPricam = false;
function postaviJaPricam(v) {
  jaPricam = Boolean(v);
  if (jaPricam) { red.length = 0; generacija += 1; svima({ tip: 'tisina' }); }
  javiStanje();
}

function dodajGovor(tekst, prioritet = 'visok', prekini = false, kreni = null) {
  if (!tekst) return;
  if (jaPricam) { if (kreni) kreni(); return; } // voditelj priča – spiker ćuti
  if (prekini) {
    for (let i = red.length - 1; i >= 0; i--) if (red[i].prioritet !== 'zahvalnica') red.splice(i, 1);
    generacija += 1;
    if (glas.ukljucen) zadrziStanje(kreni);
    else if (kreni) kreni();
    red.unshift({ tekst, prioritet, prekini, generacija });
    if (stigloNovo) stigloNovo();
    return obradiRed();
  }
  if (prioritet === 'nizak') {
    const zauzeto = govoriDo - Date.now() > 3000 || red.some((g) => g.prioritet !== 'nizak');
    if (zauzeto) return;
  } else {
    for (let i = red.length - 1; i >= 0; i--) if (red[i].prioritet === 'nizak') red.splice(i, 1);
  }
  red.push({ tekst, prioritet, prekini, generacija });
  obradiRed();
}

async function obradiRed() {
  if (radi) return;
  radi = true;
  try {
    while (red.length) {
      const g = red.shift();
      const gen = generacija;
      const audio = g.prioritet === 'zahvalnica'
        ? await Promise.race([glas.izgovori(g.tekst), new Promise((r) => { stigloNovo = () => r('novo'); })])
        : await glas.izgovori(g.tekst);
      stigloNovo = null;
      if (audio === 'novo' || (g.prioritet === 'zahvalnica' && gen !== generacija && red[0]?.prekini)) {
        red.splice(red[0]?.prekini ? 1 : 0, 0, g);
        continue;
      }
      if (g.generacija !== generacija && g.prioritet !== 'zahvalnica') continue;
      const trajanje = audio ? trajanjeMp3(audio) : Math.min(14, 1.2 + g.tekst.length * 0.065);
      govoriDo = (g.prekini ? Date.now() : Math.max(govoriDo, Date.now())) + trajanje * 1000;
      if (g.prioritet === 'zahvalnica') govoriZahvalnicuDo = govoriDo;
      svima({
        tip: 'govor', id: ++brojacGovora, tekst: g.tekst, prioritet: g.prioritet, prekini: Boolean(g.prekini),
        audio: audio ? audio.toString('base64') : null, trajanje,
      });
      if (g.prekini) pustiStanje();
    }
  } finally {
    radi = false;
  }
}

// spiker ćaska (pozdravi, komentar trke) samo kad je slobodan
function slobodan() {
  if (radi || red.length || zadrzanoDo || govoriDo > Date.now() - 900) return false;
  if (trka.faza === 'cilj') return false;
  return true;
}
setInterval(() => {
  if (!slobodan()) return;
  const tekst = komentator.sledece();
  if (tekst) dodajGovor(tekst, 'nizak');
}, 1500).unref();

// ------------------------------------------------------------------ povezivanje delova

trka.cekajGlas = glas.ukljucen;
trka.on('stanje', javiStanje);
trka.on('govor', ({ tekst, prioritet, prekini, kreni }) => dodajGovor(tekst, prioritet, prekini, kreni));
komentator.on('govor', ({ tekst, prioritet }) => dodajGovor(tekst, prioritet));
let govoriZahvalnicuDo = 0;
komentator.zauzetZahvalnicom = () => red.some((g) => g.prioritet === 'zahvalnica') || govoriZahvalnicuDo > Date.now();
komentator.on('obavestenje', (o) => svima({ tip: 'obavestenje', obavestenje: o }));
trka.on('guranje', (g) => svima({ tip: 'obavestenje', obavestenje: { tip: 'guranje', ...g } }));
trka.on('poklon', (p) => { if (p.coins >= config.megaCoina) svima({ tip: 'obavestenje', obavestenje: { tip: 'mega', ime: p.ime, avatar: p.avatar, poklon: p.poklon, coins: p.coins, zemlja: p.zemlja } }); });
trka.on('dzak', (d) => svima({ tip: 'obavestenje', obavestenje: { tip: 'dzak', ...d } }));
trka.on('pobeda', ({ trka: br, zemlja, top }) => {
  svima({ tip: 'obavestenje', obavestenje: { tip: 'pobeda', trka: br, zemlja, top: top.map((t) => ({ ime: t.ime, koraci: t.koraci })) } });
  if (zemlja) console.log(`[TRKA] Trka ${br}: pobednik ${ZEMLJA[zemlja].ime}${top.length ? ` (najviše pomogli: ${top.map((t) => t.ime).join(', ')})` : ''}`);
  sacuvajStanje();
});

tiktok.on('status', (s) => { console.log(`[TIKTOK] ${s}`); javiStanje(); });
tiktok.on('komentar', komentar);
tiktok.on('ulazak', ulazak);
tiktok.on('tapkanje', tapkanje);
tiktok.on('poklon', poklon);
tiktok.on('deljenje', (k) => izvestaj.deljenje(k));
tiktok.on('pracenje', () => izvestaj.pracenje());
tiktok.on('gledaoci', (n) => { gledaoci = n; izvestaj.gledaoci(n); javiStanje(); });

// ---- sam kreni kad se upali live, pauziraj kad se live završi
let autoStartTajmer = null;
let pauziranoZbogLiva = false;
let liveTraje = false;
tiktok.on('povezano', () => {
  liveTraje = true;
  if (!config.samKreni) return;
  if (trka.pauzirano && pauziranoZbogLiva) {
    pauziranoZbogLiva = false;
    console.log('[LIVE] Live je ponovo uživo – nastavljam trku.');
    return trka.nastavi();
  }
  if (trka.faza === 'cekanje' && !autoStartTajmer) {
    console.log('[LIVE] Live je počeo – trka kreće za 20 sekundi.');
    autoStartTajmer = setTimeout(() => {
      autoStartTajmer = null;
      if (config.samKreni && trka.faza === 'cekanje') trka.start();
    }, 20_000);
  }
  return undefined;
});
function liveJeGotov() {
  clearTimeout(autoStartTajmer);
  autoStartTajmer = null;
  if (!liveTraje) return;
  liveTraje = false;
  if (config.samKreni && trka.faza !== 'cekanje' && !trka.pauzirano) {
    trka.pauziraj();
    pauziranoZbogLiva = true;
    console.log('[LIVE] Live je završen – trka je pauzirana (nastaviće se kad opet upališ live).');
  }
  const fajl = izvestaj.sacuvaj(FOLDER_IZVESTAJA, trka);
  if (fajl) {
    console.log(`[IZVEŠTAJ] Izveštaj sa live-a je sačuvan: ${fajl}`);
    izvestaj.novi();
  }
  sacuvajStanje();
}
tiktok.on('krajLiva', liveJeGotov);
tiktok.on('nijeUzivo', liveJeGotov);

function obradiKomandu(p) {
  switch (p.komanda) {
    case 'start': clearTimeout(autoStartTajmer); autoStartTajmer = null; pauziranoZbogLiva = false; return trka.start();
    case 'pauza': pauziranoZbogLiva = false; return trka.pauziraj();
    case 'nastavi': pauziranoZbogLiva = false; return trka.nastavi();
    case 'dalje': return trka.dalje();
    case 'jaPricam': return postaviJaPricam(p.v);
    case 'zaustavi': return trka.zaustavi();
    case 'resetVece': bot.zaustavi(); trka.resetujVece(); izvestaj.novi(); return sacuvajStanje();
    case 'sacuvajIzvestaj': {
      const fajl = izvestaj.sacuvaj(FOLDER_IZVESTAJA, trka);
      if (fajl) console.log(`[IZVEŠTAJ] Sačuvan: ${fajl}`);
      return undefined;
    }
    case 'reci': return dodajGovor(String(p.tekst || '').slice(0, 400), 'visok');
    case 'testBotStart': bot.pokreni(); return javiStanje();
    case 'testBotStop': bot.zaustavi(); return javiStanje();
    case 'testKomentar': return komentar(bot.nasumicanIgrac(p.ime), String(p.tekst || ''));
    case 'testUlazak': return ulazak(bot.nasumicanIgrac(p.ime));
    case 'testTapkanje': return tapkanje(bot.nasumicanIgrac(p.ime), Math.max(1, Number(p.broj) || 50));
    case 'testPoklon': {
      // p.ime poklona i p.coins = cena jednog
      const cena = Math.max(1, Number(p.coins) || 1);
      const kolicina = Math.max(1, Math.min(99, Number(p.kolicina) || 1));
      const ime = String(p.poklon || 'Ruža').slice(0, 30);
      return poklon(bot.nasumicanIgrac(p.ime), { ime, id: ime.toLowerCase(), cena, kolicina, coins: cena * kolicina });
    }
    case 'testLiveStart': return tiktok.emit('povezano');
    case 'testLiveKraj': return tiktok.emit('krajLiva');
    case 'prekidac':
      if (promeniPrekidac(p.kljuc, p.vrednost)) console.log(`[PODEŠAVANJA] ${PREKIDACI[p.kljuc].opis}: ${config[p.kljuc] ? 'uključeno' : 'isključeno'}`);
      return javiStanje();
    case 'podesavanja': {
      const pr = promeniPodesavanja(p.izmene);
      if (pr.length) console.log(`[PODEŠAVANJA] Promenjeno: ${pr.map((k) => `${PODESIVO[k].env}=${config[k]}`).join(', ')}`);
      if (pr.includes('ciljDzaka') && config.ciljDzaka > 0 && trka.dzak.cilj <= trka.dzak.coins) trka.dzak.cilj = trka.dzak.coins + config.ciljDzaka;
      if (pr.includes('ciljDzaka') && trka.dzak.puta === 0) trka.dzak.cilj = config.ciljDzaka;
      return javiStanje();
    }
    case 'tiktokIme': {
      const ime = promeniTikTokIme(p.ime);
      console.log(`[TIKTOK] Ime promenjeno na: ${ime ? '@' + ime : '(prazno)'} – sačuvano u podesavanja.env`);
      tiktok.promeniIme(ime).catch(() => {});
      return javiStanje();
    }
    default: return undefined;
  }
}

// ------------------------------------------------------------------ start

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`\n[GREŠKA] Port ${config.port} je zauzet. Program je verovatno već pokrenut u drugom prozoru.`);
    console.error('Zatvori drugi crni prozor programa (ili promeni PORT u podesavanja.env) pa pokušaj ponovo.\n');
    process.exit(2);
  }
  console.error('[GREŠKA] Server:', e.message);
  process.exit(1);
});

server.listen(config.port, '127.0.0.1', () => {
  const adresa = `http://localhost:${config.port}`;
  console.log('');
  console.log('==============================================================');
  console.log('  BALKANSKI KUP – trka zastava – program radi!');
  console.log('==============================================================');
  console.log(`  Kontrolna tabla:  ${adresa}/kontrola.html`);
  console.log(`  Ekran za OBS:     ${adresa}/ekran.html`);
  console.log(`  Glas:             ${glas.nacin}${glas.nacin === 'edge' ? ' (besplatan Edge glas)' : ''}`);
  console.log(`  TikTok:           ${config.tiktokKorisnik ? '@' + config.tiktokKorisnik : 'nije upisan – radi samo probni režim'}`);
  console.log(`  Podešavanja:      ${config.putanjaPodesavanja}`);
  console.log('  Za gašenje programa zatvori ovaj prozor (ili Ctrl+C).');
  console.log('==============================================================');
  console.log('');
  tiktok.pokreni();
  if (process.env.OTVORI_KONTROLU === 'da') otvoriUBrowseru(`${adresa}/kontrola.html`);
});

function otvoriUBrowseru(url) {
  try {
    const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
      : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
    spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true }).on('error', () => {}).unref();
  } catch { /* adresa je ispisana gore */ }
}

function ugasi() {
  try { slava.sacuvaj(); } catch { /* ništa */ }
  console.log('\nGasim program…');
  sacuvajStanje();
  const fajl = izvestaj.sacuvaj(FOLDER_IZVESTAJA, trka);
  if (fajl) console.log(`Izveštaj sa live-a: ${fajl}`);
  bot.zaustavi();
  tiktok.zaustavi().finally(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGINT', ugasi);
process.on('SIGTERM', ugasi);
process.on('unhandledRejection', (e) => console.error('[GREŠKA]', e?.message || e));
process.on('uncaughtException', (e) => {
  console.error('[GREŠKA] Program je naleteo na grešku:', e?.stack || e);
  try { sacuvajStanje(); } catch { /* ignore */ }
  process.exit(1);
});
