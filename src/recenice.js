// Rečenice spikera Balkanskog kupa. Sportski i drugarski: nikad protiv neke zemlje ili naroda,
// bez vređanja. Pokloni guraju zastave, pa spiker uzbudljivo prati ko gura koga.
import { ZEMLJA } from './zemlje.js';
import { imeZaGovor, nasumicno } from './tekst.js';

const ime = (x) => imeZaGovor(x);
const zem = (id) => ZEMLJA[id]?.ime || id;

export function pocetakTrke(broj, sekundi) {
  const min = Math.round(sekundi / 60);
  const trajanje = sekundi % 60 === 0 ? `${min} ${min === 1 ? 'minut' : 'minuta'}` : `${sekundi} sekundi`;
  return nasumicno([
    `Dame i gospodo, počinje trka broj ${broj} Balkanskog kupa! Imamo ${trajanje}. Napišite svoju zemlju u komentar, a svaki poklon gura vašu zastavu napred!`,
    `Start! Trka broj ${broj} kreće! ${trajanje} do kraja. Ruža je korak, lav je raketa! Za koga navijate?`,
    `Zastave su na startu! Trka broj ${broj}, ${trajanje}. Ko prvi stigne do cilja, ili ko vodi na kraju, nosi pehar!`,
  ]);
}

export function pobeda(zemlja, top, broj, pobedaUkupno) {
  const kralj = top[0];
  const vece = pobedaUkupno > 1 ? ` To je ${pobedaUkupno}. pehar večeras!` : '';
  const k = kralj ? ` Kralj trke je ${ime(kralj.ime)}${kralj.coins ? ` sa ${kralj.coins} coina` : ''}! Hvala ti!` : '';
  return `Kraj! Pobednik trke broj ${broj} je ${zem(zemlja)}!${vece}${k} Bravo svima, nova trka kreće uskoro!`;
}

export function bezPobednika() {
  return 'Ovog puta se niko nije pomerio sa starta! Napišite svoju zemlju u komentar, idemo odmah u novu trku!';
}

export function novaTrkaUskoro(sekundi) {
  return nasumicno([
    `Zastave se vraćaju na start. Nova trka za ${sekundi} sekundi!`,
    `Kratak predah. Nova trka za ${sekundi} sekundi, spremite se!`,
    `Za ${sekundi} sekundi nova trka! Napišite svoju zemlju da budete u timu!`,
  ]);
}

export function vodjstvo(zemlja, sekundi) {
  return nasumicno([
    `${zem(zemlja)} preuzima vođstvo!`,
    `Pazi sad! ${zem(zemlja)} je izbila na prvo mesto!`,
    `Novi vođa: ${zem(zemlja)}!${sekundi > 20 ? ' Ali još ništa nije gotovo!' : ''}`,
    `${zem(zemlja)} leti napred! Ko će da odgovori?`,
  ]);
}

export function komentarTrke({ vodja, drugi, razlikaPct, sekundi, vodjaPct }) {
  const ostalo = sekundi >= 60 ? `${Math.floor(sekundi / 60)} ${Math.floor(sekundi / 60) === 1 ? 'minut' : 'minuta'}` : `${sekundi} sekundi`;
  if (!vodja) return nasumicno(['Zastave još stoje na startu! Napišite svoju zemlju u komentar, pa jedna ruža i krećemo!', 'Ko će prvi da pokrene svoju zastavu? Jedan poklon i ideš napred!']);
  if (drugi && razlikaPct <= 3) return nasumicno([
    `Neverovatno! ${zem(vodja)} i ${zem(drugi)} su glava uz glavu! Jedan poklon odlučuje! Još ${ostalo}!`,
    `Mrtva trka između ${zem(vodja)} i ${zem(drugi)}! Ko će da gurne poslednji?`,
  ]);
  if (vodjaPct >= 80) return nasumicno([`${zem(vodja)} je blizu cilja! Samo raketa može da je zaustavi!`, `${zem(vodja)} vidi cilj! Ima li ko da je stigne?`]);
  return nasumicno([
    `${zem(vodja)} vodi${drugi ? `, a ${zem(drugi)} je druga` : ''}. Još ${ostalo} do kraja!`,
    `Prva je ${zem(vodja)}. Do kraja ima još ${ostalo}. Svaki poklon se računa!`,
    `${drugi ? `${zem(drugi)}, gde ste? ` : ''}${zem(vodja)} je na čelu, ostalo je ${ostalo}.`,
  ]);
}

export function josMalo(sekundi, vodja) {
  return vodja ? `Još ${sekundi} sekundi! ${zem(vodja)} je prva, ali jedna raketa menja sve!` : `Još ${sekundi} sekundi do kraja trke!`;
}

export function kakoSeIgra() {
  return nasumicno([
    'Kako se igra? Napiši svoju zemlju u komentar, na primer Srbija, Hrvatska ili BiH. Onda svaki tvoj poklon gura tvoju zastavu napred!',
    'Pravila su laka: napiši zemlju, pa pokloni guraju. Poklon od deset coina je turbo, od devedeset devet coina raketa koja vraća vođu nazad!',
    'I tapkanje gura! Tapkajte po ekranu i vaša zastava ide korak po korak napred.',
  ]);
}

const NIVO_REC = { turbo: 'TURBO', raketa: 'RAKETA', mega: 'MEGA RAKETA' };

/** Zahvalnica jednoj osobi, sa zemljom koju je poklon gurnuo. */
export function hvala({ ime: i, poklon, broj = 1, poklonaVeceras = 1, coinsVeceras = 0, zemlja = null, nivo = 'mali' }) {
  const im = ime(i);
  const komad = broj > 1 ? `${broj} puta ${poklon}` : poklon;
  const za = zemlja ? ` ${zem(zemlja)} ide napred!` : '';
  if (nivo === 'raketa' || nivo === 'mega') return nasumicno([
    `${NIVO_REC[nivo]}! ${im} šalje ${komad}!${zemlja ? ` ${zem(zemlja)} leti napred, a vođa ide nazad!` : ''} Hvala ti!`,
    `Bum! ${im} ispaljuje raketu!${za} Veliko hvala!`,
  ]);
  if (poklonaVeceras >= 5 || coinsVeceras >= 300) return nasumicno([
    `${im} opet! Pravi kapiten tima! Hvala na ${komad}!${za}`,
    `${im} ne staje! Hvala ti opet!${za}`,
  ]);
  if (poklonaVeceras >= 2) return nasumicno([`Hvala opet, ${im}!${za}`, `${im} se vratio sa novim poklonom!${za} Hvala!`]);
  if (nivo === 'turbo') return nasumicno([`Turbo! Hvala, ${im}, na ${komad}!${za}`, `${im} pali turbo!${za} Hvala!`]);
  return nasumicno([
    `Hvala, ${im}, na ${komad}!${za}`,
    `${im} gura!${za} Hvala!`,
    `Veliko hvala, ${im}!${za}`,
  ]);
}

export function hvalaVise(osobe) {
  const imena = osobe.slice(0, 6).map((o) => ime(o.ime));
  const posle = osobe.length > 6 ? ' i svima ostalima' : '';
  const spisak = imena.length > 1 ? `${imena.slice(0, -1).join(', ')} i ${imena[imena.length - 1]}` : imena[0];
  return `Hvala ${spisak}${posle} na poklonima! Zastave lete!`;
}

export function hvalaTapkanje(imena) {
  const im = imena.map(ime);
  const spisak = im.length > 1 ? `${im.slice(0, -1).join(', ')} i ${im[im.length - 1]}` : im[0];
  return nasumicno([`Hvala ${spisak} na tapkanju! I to gura zastavu!`, `${spisak} tapka bez prestanka! Bravo!`]);
}

export function dobroDosli(imena) {
  const im = imena.slice(0, 3).map(ime);
  const posle = imena.length > 3 ? ' i svi ostali' : '';
  const spisak = im.length > 1 ? `${im.slice(0, -1).join(', ')} i ${im[im.length - 1]}` : im[0];
  return nasumicno([
    `Dobro došli, ${spisak}${posle}! Napišite svoju zemlju i uđite u trku!`,
    `Zdravo, ${spisak}${posle}! Za koga navijate?`,
    `Dobro došao, ${spisak}${posle}! Trka je u toku!`,
  ]);
}

export function navijaZa(i, zemlja) {
  return nasumicno([
    `${ime(i)} je u timu ${zem(zemlja)}!`,
    `Super, ${ime(i)}! Navijaš za ${zem(zemlja)}, samo napred!`,
  ]);
}

export function bezZemlje(i) {
  return nasumicno([
    `${ime(i)}, hvala na poklonu! Napiši svoju zemlju u komentar i tvoj poklon odmah gura tvoju zastavu!`,
    `${ime(i)}, za koga navijaš? Napiši zemlju i poklon kreće!`,
  ]);
}

export function pozdrav(od, tekst) {
  return nasumicno([`${ime(od)} šalje pozdrav: ${tekst}`, `Pozdrav od ${ime(od)}: ${tekst}`]);
}

export function odgovorNaPozdrav(i) {
  return nasumicno([`Ćao, ${ime(i)}!`, `Zdravo, ${ime(i)}! Lepo te je videti.`, `Pozdrav, ${ime(i)}!`]);
}

export function hvalaNaPohvali(i) {
  return nasumicno([`Hvala, ${ime(i)}!`, `Hvala ti, ${ime(i)}, i ti si top!`]);
}

export function dzakPun(cilj, sekundi = 60) {
  return `Zajednički cilj od ${cilj} coina je pao! ZLATNI MINUT! Sledećih ${sekundi} sekundi svaki poklon gura duplo!`;
}
