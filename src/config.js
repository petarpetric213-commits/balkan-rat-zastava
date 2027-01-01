// Čitanje podešavanja iz "podesavanja.env" (ili primera ako fajl još ne postoji).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

export const KOREN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const glavni = path.join(KOREN, 'podesavanja.env');
const primer = path.join(KOREN, 'podesavanja.primer.env');
const izvor = fs.existsSync(glavni) ? glavni : primer;
const ucitano = dotenv.parse(fs.readFileSync(izvor, 'utf8').replace(/^﻿/, ''));

/**
 * Podešavanja koja se mogu menjati i uživo, sa kontrolne table.
 * env = ime u podesavanja.env, podr = podrazumevano, min/max = dozvoljeno.
 */
export const PODESIVO = {
  trajanjeTrke:     { env: 'TRAJANJE_TRKE', podr: 180, min: 30, max: 1800, grupa: 'Trka', opis: 'Trajanje trke (sekundi)' },
  duzinaStaze:      { env: 'DUZINA_STAZE', podr: 1000, min: 50, max: 1000000, grupa: 'Trka', opis: 'Dužina staze (koraka do cilja)' },
  pauzaPosleTrke:   { env: 'PAUZA_POSLE_TRKE', podr: 25, min: 5, max: 600, grupa: 'Trka', opis: 'Proslava i pauza posle trke (sekundi)' },
  korakaPoCoinu:    { env: 'KORAKA_PO_COINU', podr: 10, min: 1, max: 100000, grupa: 'Pokloni', opis: 'Koraka za 1 coin (poklon gura zastavu zemlje tog gledaoca)' },
  turboCoina:       { env: 'TURBO_COINA', podr: 10, min: 1, max: 100000, grupa: 'Pokloni', opis: 'Poklon od ovoliko coina i više = TURBO (×1.5)' },
  raketaCoina:      { env: 'RAKETA_COINA', podr: 99, min: 1, max: 100000, grupa: 'Pokloni', opis: 'Poklon od ovoliko coina i više = RAKETA (×2 i vođa nazad)' },
  raketaNazad:      { env: 'RAKETA_NAZAD', podr: 5, min: 0, max: 50, grupa: 'Pokloni', opis: 'Raketa vraća vođu nazad za ovoliko % staze (0 = ne vraća)' },
  megaCoina:        { env: 'MEGA_COINA', podr: 500, min: 1, max: 1000000, grupa: 'Pokloni', opis: 'Poklon od ovoliko coina i više = zlatni ekran sa imenom' },
  ciljDzaka:        { env: 'ZAJEDNICKI_CILJ', podr: 300, min: 0, max: 10000000, grupa: 'Pokloni', opis: 'Zajednički cilj u coinima → ZLATNI MINUT (0 = isključeno)' },
  zlatniMinut:      { env: 'ZLATNI_MINUT', podr: 60, min: 10, max: 600, grupa: 'Pokloni', opis: 'Koliko sekundi traje zlatni minut (svi pokloni ×2)' },
  tapkanjaZaKorak:  { env: 'TAPKANJA_ZA_KORAK', podr: 10, min: 0, max: 100000, grupa: 'Tapkanje i komentari', opis: 'Tapkanja za 1 korak (0 = tapkanje ne gura)' },
  korakaPoKomentaru: { env: 'KORAKA_PO_KOMENTARU', podr: 3, min: 0, max: 100000, grupa: 'Tapkanje i komentari', opis: 'Koraka za komentar sa imenom zemlje' },
  razmakKomentara:  { env: 'RAZMAK_KOMENTARA', podr: 15, min: 0, max: 600, grupa: 'Tapkanje i komentari', opis: 'Ista osoba gura komentarom najviše jednom na … sekundi' },
};

function tekst(ime, podrazumevano) {
  const v = process.env[ime] ?? ucitano[ime];
  return v === undefined || v === '' ? podrazumevano : String(v).trim();
}

function broj(ime, podrazumevano, { min = -Infinity, max = Infinity } = {}) {
  const v = Number(tekst(ime, ''));
  if (!Number.isFinite(v)) return podrazumevano;
  return Math.min(max, Math.max(min, v));
}

function daNe(ime, podrazumevano) {
  const v = tekst(ime, '').toLowerCase();
  if (['da', 'yes', 'true', '1'].includes(v)) return true;
  if (['ne', 'no', 'false', '0'].includes(v)) return false;
  return podrazumevano;
}

export const config = {
  izvorPodesavanja: path.basename(izvor),
  putanjaPodesavanja: izvor,
  tiktokKorisnik: tekst('TIKTOK_KORISNIK', '').replace(/^@/, ''),

  naslov: tekst('NASLOV', 'BALKANSKI KUP'),
  podnaslov: tekst('PODNASLOV', 'TRKA ZASTAVA'),

  ...Object.fromEntries(Object.entries(PODESIVO).map(([k, d]) => [k, broj(d.env, d.podr, d)])),

  glas: tekst('GLAS', 'edge').toLowerCase(),
  glasIme: tekst('GLAS_IME', 'sr-RS-NicholasNeural'),
  glasBrzina: tekst('GLAS_BRZINA', '+6%'),
  glasVisina: tekst('GLAS_VISINA', '+0%'),
  azureKljuc: tekst('AZURE_KLJUC', ''),
  azureRegion: tekst('AZURE_REGION', 'westeurope'),

  port: broj('PORT', 3003, { min: 1, max: 65535 }),
  zahvaljujNaPoklonima: daNe('ZAHVALJUJ_NA_POKLONIMA', true),
  pozdravljajNove: daNe('POZDRAVLJAJ_NOVE', true),
  reagujNaKomentare: daNe('REAGUJ_NA_KOMENTARE', true),
  citajPozdrave: daNe('CITAJ_POZDRAVE', true),
  samKreni: daNe('SAM_KRENI', true),
};

/** Menja podešavanja uživo (sa kontrolne table). Vraća spisak promenjenih ključeva. */
export function promeniPodesavanja(izmene) {
  const promenjeno = [];
  for (const [k, v] of Object.entries(izmene || {})) {
    const d = PODESIVO[k];
    if (!d) continue;
    let n = Number(String(v).replace(',', '.'));
    if (!Number.isFinite(n)) continue;
    n = Math.min(d.max, Math.max(d.min, d.decimalno ? Math.round(n * 100) / 100 : Math.round(n)));
    if (config[k] !== n) { config[k] = n; promenjeno.push(k); }
  }
  if (promenjeno.length) upisiRedove(Object.fromEntries(promenjeno.map((k) => [PODESIVO[k].env, config[k]])));
  return promenjeno;
}

// prekidači koji se menjaju uživo sa kontrolne table (da/ne)
export const PREKIDACI = {
  zahvaljujNaPoklonima: { env: 'ZAHVALJUJ_NA_POKLONIMA', opis: 'Zahvaljuj na poklonima', pomoc: 'spiker zahvaljuje svakom po imenu' },
  pozdravljajNove: { env: 'POZDRAVLJAJ_NOVE', opis: 'Pozdravljaj nove', pomoc: 'kartica "Dobro došao!" i pozdrav glasom' },
  reagujNaKomentare: { env: 'REAGUJ_NA_KOMENTARE', opis: 'Reaguj na komentare', pomoc: 'ćao, bravo, kako se igra…' },
  citajPozdrave: { env: 'CITAJ_POZDRAVE', opis: 'Čitaj pozdrave', pomoc: '"pozdrav za…" – ista osoba najviše jednom u 3 minuta' },
  samKreni: { env: 'SAM_KRENI', opis: 'Sam kreni kad upališ live', pomoc: 'trka kreće ~20 s posle početka live-a, a staje kad se live završi' },
};

export function promeniPrekidac(kljuc, vrednost) {
  const d = PREKIDACI[kljuc];
  if (!d) return false;
  config[kljuc] = Boolean(vrednost);
  upisiRedove({ [d.env]: config[kljuc] ? 'da' : 'ne' });
  return true;
}

/** Upisuje TikTok ime (sa kontrolne table) i čuva ga u podesavanja.env. */
export function promeniTikTokIme(ime) {
  const novo = String(ime || '').trim().replace(/^@+/, '').replace(/[^A-Za-z0-9._]/g, '').slice(0, 40);
  config.tiktokKorisnik = novo;
  upisiRedove({ TIKTOK_KORISNIK: novo });
  return novo;
}

function upisiRedove(redovi) {
  if (process.env.BEZ_UPISA === '1') return; // testovi ne diraju fajl
  try {
    let tekstFajla = fs.existsSync(glavni) ? fs.readFileSync(glavni, 'utf8') : fs.readFileSync(primer, 'utf8');
    tekstFajla = tekstFajla.replace(/^﻿/, '');
    for (const [env, vrednost] of Object.entries(redovi)) {
      const red = `${env}=${vrednost}`;
      const re = new RegExp(`^${env}=.*$`, 'm');
      tekstFajla = re.test(tekstFajla) ? tekstFajla.replace(re, red) : `${tekstFajla.replace(/\s*$/, '')}\n${red}\n`;
    }
    fs.writeFileSync(glavni, tekstFajla);
    config.izvorPodesavanja = path.basename(glavni);
    config.putanjaPodesavanja = glavni;
  } catch (e) {
    console.error('[PODEŠAVANJA] Ne mogu da sačuvam podesavanja.env:', e.message);
  }
}
