// Zemlje u Balkanskom kupu. Gledalac uđe u tim pišući ime zemlje u komentar;
// posle toga njegovi pokloni i tapkanje guraju zastavu te zemlje.
import { normalizuj } from './tekst.js';

export const ZEMLJE = [
  { id: 'srb', ime: 'Srbija', kratko: 'Srbija' },
  { id: 'hrv', ime: 'Hrvatska', kratko: 'Hrvatska' },
  { id: 'bih', ime: 'Bosna i Hercegovina', kratko: 'BiH' },
  { id: 'mne', ime: 'Crna Gora', kratko: 'C. Gora' },
  { id: 'mkd', ime: 'Severna Makedonija', kratko: 'Makedonija' },
  { id: 'slo', ime: 'Slovenija', kratko: 'Slovenija' },
];
export const ZEMLJA = Object.fromEntries(ZEMLJE.map((z) => [z.id, z]));

/** Prepoznaje zemlju iz komentara ("srbija", "bih", 🇷🇸…). Vraća id ili null. */
const RECI = {
  srb: ['srbija', 'srbije', 'srbiju', 'srb', 'serbia', 'srbijo', '🇷🇸'],
  hrv: ['hrvatska', 'hrvatske', 'hrvatsku', 'hrv', 'croatia', 'hrvatsko', '🇭🇷'],
  bih: ['bih', 'bosna', 'bosne', 'bosnu', 'bosna i hercegovina', 'bosnia', 'hercegovina', '🇧🇦'],
  mne: ['crna gora', 'crne gore', 'crnu goru', 'cg', 'montenegro', 'mne', '🇲🇪'],
  mkd: ['makedonija', 'makedonije', 'makedoniju', 'severna makedonija', 'mkd', 'macedonia', '🇲🇰'],
  slo: ['slovenija', 'slovenije', 'sloveniju', 'slo', 'slovenia', '🇸🇮'],
};
export function zemljaIzKomentara(tekst) {
  const sirovo = String(tekst || '');
  for (const [id, reci] of Object.entries(RECI)) {
    for (const r of reci) if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(r) && sirovo.includes(r)) return id;
  }
  const n = ` ${normalizuj(sirovo)} `;
  let nadjeno = null;
  for (const [id, reci] of Object.entries(RECI)) {
    for (const r of reci) {
      if (/\p{Regional_Indicator}/u.test(r)) continue;
      if (n.includes(` ${normalizuj(r)} `)) {
        if (nadjeno && nadjeno !== id) return null; // pominje više zemalja – ne znamo za koga navija
        nadjeno = id;
      }
    }
  }
  return nadjeno;
}
