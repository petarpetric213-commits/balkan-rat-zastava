# 🏆 BALKANSKI KUP – uputstvo

## Kako se igra (to piše i na ekranu)
1. Gledalac napiše **svoju zemlju** u komentar (Srbija, Hrvatska, BiH, Crna Gora, Makedonija, Slovenija ili zastavu 🇷🇸) i uđe u tim. To gura i mali korak (jednom na 15 s).
2. **Svaki poklon gura zastavu njegove zemlje:** 1 coin = 10 koraka (cilj je 1000 koraka).
   - 🌹 mali poklon: obično guranje
   - ⚡ **TURBO**: poklon od 10+ coina gura ×1.5
   - 🚀 **RAKETA**: poklon od 99+ coina gura ×2 **i vraća vođu nazad** za 5% staze (ekran se trese, raketa leti)
   - 🌟 **MEGA**: 500+ coina, ime preko celog ekrana u zlatu
   - Ako neko pošalje poklon pre nego što izabere zemlju, poklon **čeka**. Spiker ga podseti, a poklon krene čim napiše zemlju.
3. 👆 **Tapkanje** gura: 10 tapova = 1 korak.
4. ⭐ **Zajednički cilj** (300 coina, pa 600, 900…): kad se skupi, kreće **ZLATNI MINUT**, svi pokloni guraju DUPLO 60 sekundi.
5. 👑 **Kralj zemlje**: ko je u toj trci poslao najviše coina za svoju zemlju, njegovo ime stoji na stazi.
6. Trka traje 3 minuta ili dok neko ne stigne do cilja. Pobednik dobija pehar 🏆. Između trka se vidi **Zid slavnih**, najveći gifteri meseca.

Pokloni poslati tokom proslave ili pauze važe za sledeću trku, ali najviše do 30% staze, da start bude fer.

## Pokretanje
1. Prvi put: **INSTALIRAJ.bat**, pa u **PODESAVANJA.bat** upiši svoje TikTok ime (bez @).
2. Pre live-a: **POKRENI.bat**. Ne zatvaraj crni prozor dok traje live.
3. U **TikTok LIVE Studio** dodaj izvor **Link** i upiši `http://localhost:3003/ekran.html` (1080 × 1920).
4. Kontrolna tabla: `http://localhost:3003`. Tu su Start, Pauza, „Ja pričam“, probni pokloni i sva podešavanja.
5. Trka sama kreće oko 20 s pošto upališ live (`SAM_KRENI=da`).

Kviz (port 3000), Deda Mraz (3002) i Balkanski kup (3003) mogu da rade na istom računaru, ali pali samo onaj koji koristiš na live-u.

## Proba bez TikTok-a
Na kontrolnoj tabli, u delu **🧪 Proba**:
- upiši ime i klikni zemlju (ulazak u tim);
- dugmad 🌹 Ruža · 🍩 Turbo · 🚀 Raketa · 🦁 MEGA · 👆 Tapkanje;
- ili uključi **🤖 Probni gledaoci**, pa sve ide samo.

Probni pokloni se ne upisuju na Zid slavnih.

## Podešavanja (podesavanja.env ili kontrolna tabla)
| Podešavanje | Podrazumevano | Šta radi |
|---|---|---|
| `TRAJANJE_TRKE` | 180 | sekundi po trci |
| `DUZINA_STAZE` | 1000 | koraka do cilja |
| `KORAKA_PO_COINU` | 10 | koraka za 1 coin |
| `TURBO_COINA` | 10 | od koliko coina je TURBO ×1.5 |
| `RAKETA_COINA` / `RAKETA_NAZAD` | 99 / 5 | raketa ×2, vođa nazad 5% |
| `MEGA_COINA` | 500 | zlatni ekran sa imenom |
| `ZAJEDNICKI_CILJ` / `ZLATNI_MINUT` | 300 / 60 | cilj u coinima → 60 s duplo |
| `TAPKANJA_ZA_KORAK` | 10 | 0 = tapkanje ne gura |
| `KORAKA_PO_KOMENTARU` / `RAZMAK_KOMENTARA` | 3 / 15 | mali korak za komentar sa zemljom |

Ako je živo mnogo poklona i trka se završava za minut, povećaj `DUZINA_STAZE` (na primer 3000). Ako je malo poklona, smanji je (na primer 500).

## ⚠️ Pravila TikTok-a – pročitaj
- **Budi prisutan:** kamera sa tvojim licem (makar mali prozor), pričaj povremeno na mikrofon i klikni **🎙️ Ja pričam** da spiker ućuti dok ti pričaš. Live koji ide sam bez čoveka TikTok kažnjava kao „reproduced content“.
- **AI oznaka** („🤖 AI spiker · live vodi čovek iza kamere“) mora da ostane na ekranu.
- **Muzika:** ne puštaj tuđe pesme (autorska prava).
- **Drugarski, ne „rat“:** igra je sportski kup. Uvrede i nacionalističke poruke se automatski ignorišu (spiker ih nikad ne čita). Ako neko u komentarima krene sa mržnjom, blokiraj ga odmah, jer to TikTok kažnjava celom live-u.
- U opisu live-a nemoj pisati „pošalji poklon da pobedi tvoja zemlja“ kao moljakanje. Dovoljno je: „Navijaj za svoju zemlju u Balkanskom kupu! Pravila su na ekranu.“
