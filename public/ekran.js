// Ekran Balkanskog kupa (TikTok LIVE Studio „link“ izvor ili OBS Browser, 1080 x 1920).
(() => {
  const params = new URLSearchParams(location.search);
  const ZVUK = params.get('zvuk') !== '0';
  if (params.get('providno') === '1') document.body.classList.add('providno');
  const $ = (id) => document.getElementById(id);
  const scena = $('scena');
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const zastava = (id, klasa = '') => `<svg class="${klasa}" viewBox="0 0 90 60"><use href="#${id}"/></svg>`;

  function skaliraj() {
    const s = Math.min(window.innerWidth / 1080, window.innerHeight / 1920);
    scena.style.transform = `scale(${s})`;
    scena.style.left = `${(window.innerWidth - 1080 * s) / 2}px`;
    scena.style.top = `${(window.innerHeight - 1920 * s) / 2}px`;
  }
  window.addEventListener('resize', skaliraj);
  skaliraj();

  // ---------------------------------------------------------------- stanje
  let stanje = null;
  let primljeno = 0;
  const trake = {};
  const LEVO = 250; // početak staze (posle imena)
  const DESNO = 860; // zastava dodiruje cilj
  const ZEM = {};

  function pripremiTrake(zemlje) {
    if (Object.keys(trake).length) return;
    const box = $('trake');
    const h = 768 / zemlje.length;
    zemlje.forEach((z, i) => {
      ZEM[z.id] = z;
      const el = document.createElement('div');
      el.className = 'traka';
      el.style.top = `${i * h}px`;
      el.style.height = `${h}px`;
      el.innerHTML = `<div class="tIme">${esc(z.kratko)}<i></i></div><div class="tKralj"></div><div class="tPct"></div><div class="tZastava">${zastava(z.id)}<div class="mesto"></div></div>`;
      box.appendChild(el);
      el.querySelector('.tZastava').style.left = `${LEVO}px`;
      trake[z.id] = { el, zast: el.querySelector('.tZastava'), ime: el.querySelector('.tIme i'), kralj: el.querySelector('.tKralj'), pct: el.querySelector('.tPct'), mesto: el.querySelector('.mesto'), x: LEVO };
    });
  }

  function format(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  function preostalo() {
    if (!stanje) return 0;
    if (stanje.pauzirano || stanje.cekaGlas) return stanje.preostaloMs;
    return Math.max(0, stanje.preostaloMs - (performance.now() - primljeno));
  }
  function crtajSat() {
    requestAnimationFrame(crtajSat);
    if (!stanje) return;
    const ms = preostalo();
    const el = $('sat');
    const b = el.querySelector('b');
    const t = stanje.faza === 'cekanje' ? '–' : stanje.pauzirano ? '⏸' : format(ms);
    if (b.textContent !== t) b.textContent = t;
    const lab = stanje.faza === 'trka' ? 'do kraja' : stanje.faza === 'cekanje' ? 'čekamo' : 'nova trka';
    if (el.querySelector('small').textContent !== lab) el.querySelector('small').textContent = lab;
    el.classList.toggle('hitno', stanje.faza === 'trka' && ms < 15000 && !stanje.pauzirano);
    const zm = Math.max(0, (stanje.zlatniMinutMs || 0) - (performance.now() - primljeno));
    $('zlatno').classList.toggle('skriven', zm <= 0);
    scena.classList.toggle('zlatni', zm > 0);
    $('zlatnoSek').textContent = Math.ceil(zm / 1000);
  }
  requestAnimationFrame(crtajSat);

  function meni() {
    if (!stanje) return;
    const p = stanje.pravila || {};
    const d = stanje.dzak || {};
    const lista = [
      '✍️ Napiši <b>svoju zemlju</b> u komentar – uđi u tim!',
      `🌹 Svaki poklon gura <b>tvoju zastavu</b> · 1 coin = ${p.korakaPoCoinu} koraka`,
      `⚡ Poklon ${p.turboCoina}+ coina = <b>TURBO ×1.5</b>`,
      `🚀 Poklon ${p.raketaCoina}+ coina = <b>RAKETA ×2</b> i vođa nazad!`,
      `🌟 ${p.megaCoina}+ coina = <b>tvoje ime u zlatu</b> preko ekrana`,
      d.ukljucen ? `⭐ Zajednički cilj ${d.cilj} coina = <b>ZLATNI MINUT</b> (×2)` : '',
      p.tapkanjaZaKorak ? `👆 Tapkaj! ${p.tapkanjaZaKorak} tapova = <b>1 korak</b>` : '',
      '👑 Najveći gifter zemlje = <b>KRALJ</b> na stazi',
    ].filter(Boolean);
    const t = lista[Math.floor(Date.now() / 4500) % lista.length];
    const el = $('meniTekst');
    if (el.dataset.t !== t) { el.dataset.t = t; el.innerHTML = t; }
  }
  setInterval(meni, 500);

  function crtaj() {
    const s = stanje;
    if (!s) return;
    pripremiTrake(s.zemlje);
    $('runda').querySelector('b').textContent = `#${s.trka || 0}`;
    if (s.naslov) $('naslovTekst').textContent = `🏆 ${s.naslov}`;
    if (s.podnaslov) $('podnaslov').textContent = s.podnaslov;
    for (const z of s.zemlje) {
      const t = trakeOd(z.id);
      if (!t) continue;
      const x = LEVO + (DESNO - LEVO) * (z.procenat / 100);
      if (Math.abs(x - t.x) > 0.5) {
        if (x > t.x + 8) { t.zast.classList.remove('skok'); void t.zast.offsetWidth; t.zast.classList.add('skok'); }
        t.x = x;
        t.zast.style.left = `${x}px`;
      }
      t.ime.textContent = z.navijaca ? `👥 ${z.navijaca}` : '';
      t.kralj.textContent = z.kralj ? `👑 ${z.kralj.ime} · ${z.kralj.coins} 🪙` : '';
      t.pct.textContent = z.procenat > 0 ? `${Math.round(z.procenat)}%` : '';
      t.mesto.textContent = z.mesto || '';
      t.mesto.style.display = z.mesto ? 'flex' : 'none';
      t.el.classList.toggle('vodi', s.vodja === z.id);
    }
    const d = s.dzak || {};
    $('cilj').classList.toggle('skriven', !d.ukljucen);
    if (d.ukljucen) {
      const od = d.od || 0;
      const pct = Math.min(100, ((d.coins - od) / Math.max(1, d.cilj - od)) * 100);
      $('cilj').querySelector('i').style.width = `${pct}%`;
      $('cilj').querySelector('span').textContent = `${d.coins - od} / ${d.cilj - od} coina`;
    }
    const pob = s.zemlje.filter((z) => z.pobede > 0).sort((a, b) => b.pobede - a.pobede);
    $('pehari').innerHTML = `<div>🏆 Pehari večeras</div>${pob.length ? pob.slice(0, 5).map((z) => `<div class="ph">${zastava(z.id)}${esc(z.kratko)}<b>${z.pobede}</b></div>`).join('') : '<div class="ph" style="opacity:.7">još niko – budi prvi!</div>'}`;
    // pauza između trka: zid slavnih
    const pauza = s.faza === 'pauza' && !s.pauzirano;
    $('pauza').classList.toggle('skriven', !pauza || !$('pobednik').classList.contains('skriven'));
    if (pauza) {
      const sl = s.slava || [];
      $('pzLista').innerHTML = sl.length ? sl.map((x, i) => `<div class="r">${['🥇', '🥈', '🥉', '4.', '5.'][i]} ${esc(x.ime)}<b>${x.coins} 🪙</b></div>`).join('') : '<div class="r" style="opacity:.7">Prvi poklon ovog meseca – i tvoje ime je ovde!</div>';
    }
  }
  function trakeOd(id) { return trake[id]; }

  // ---------------------------------------------------------------- obaveštenja
  function feed(html, klasa = '') {
    const box = $('feed');
    const el = document.createElement('div');
    el.className = `f ${klasa}`;
    el.innerHTML = html;
    box.prepend(el);
    while (box.children.length > 4) box.lastElementChild.remove();
    setTimeout(() => el.remove(), 9000);
  }
  function plus(zemlja, tekst, klasa) {
    const t = trake[zemlja];
    if (!t) return;
    const el = document.createElement('div');
    el.className = `tPlus ${klasa || ''}`;
    el.textContent = tekst;
    el.style.left = `${Math.min(760, t.x + 110)}px`;
    t.el.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  }
  function raketa(zemlja) {
    const t = trake[zemlja];
    const r = $('raketa');
    r.style.top = `${340 + (t ? t.el.offsetTop : 300)}px`;
    r.classList.remove('skriven', 'leti'); void r.offsetWidth; r.classList.add('leti');
    setTimeout(() => r.classList.add('skriven'), 1200);
    scena.classList.remove('tres'); void scena.offsetWidth; scena.classList.add('tres');
    zvuk('bum');
    vatromet(1500);
  }
  const megaRed = [];
  let megaRadi = false;
  function mega(o) {
    megaRed.push(o);
    if (megaRadi) return;
    const sledeci = () => {
      const m = megaRed.shift();
      if (!m) { megaRadi = false; $('mega').classList.add('skriven'); return; }
      megaRadi = true;
      $('mega').querySelector('.mIme').textContent = m.ime;
      $('mega').querySelector('.mPoklon').textContent = `${m.poklon || 'poklon'} · ${m.coins} coina${m.zemlja && ZEM[m.zemlja] ? ` za ${ZEM[m.zemlja].ime}` : ''}!`;
      $('mega').classList.remove('skriven');
      zvuk('fanfare'); vatromet(5000);
      setTimeout(() => { $('mega').classList.add('skriven'); setTimeout(sledeci, 400); }, 6000);
    };
    sledeci();
  }

  function obavestenje(o) {
    if (o.tip === 'guranje') {
      if (o.sta === 'poklon' || o.sta === 'cekanje') {
        const nivo = o.nivo || 'mali';
        const rec = nivo === 'turbo' ? ' TURBO' : nivo === 'raketa' ? ' RAKETA' : nivo === 'mega' ? ' MEGA' : '';
        plus(o.zemlja, `+${o.koraci}${rec}`, nivo);
        feed(`${zastava(o.zemlja)}<span><b>${esc(o.ime)}</b> · ${esc(o.poklon || 'poklon')}${rec ? ` <b>${rec.trim()}</b>` : ''}</span><span class="sp">+${o.koraci}</span>`, nivo);
        if (o.nazad) { plus(o.nazad.zemlja, `−${o.nazad.koraci}`, 'nazad'); }
        if (nivo === 'raketa' || nivo === 'mega') raketa(o.nazad?.zemlja || o.zemlja);
        else zvuk('ding');
      } else if (o.sta === 'tap') plus(o.zemlja, `+${o.koraci}`, '');
    } else if (o.tip === 'navija') {
      feed(`${zastava(o.zemlja)}<span><b>${esc(o.ime)}</b> ulazi u tim ${esc(ZEM[o.zemlja]?.kratko || '')}</span>`);
    } else if (o.tip === 'mega') mega(o);
    else if (o.tip === 'dzak') { zvuk('fanfare'); vatromet(4000); }
    else if (o.tip === 'pobeda') pobeda(o);
  }

  function pobeda(o) {
    if (!o.zemlja) return;
    const p = $('pobednik');
    p.querySelector('use').setAttribute('href', `#${o.zemlja}`);
    p.querySelector('.pIme').textContent = ZEM[o.zemlja]?.ime || '';
    const k = (o.top || [])[0];
    p.querySelector('.pKralj').textContent = k ? `👑 Kralj trke: ${k.ime}${k.coins ? ` (${k.coins} coina)` : ''}` : '';
    p.classList.remove('skriven');
    $('pauza').classList.add('skriven');
    zvuk('fanfare'); vatromet(8000);
    setTimeout(() => { p.classList.add('skriven'); crtaj(); }, 9000);
  }

  // ---------------------------------------------------------------- vatromet (canvas)
  const cx = $('nebo').getContext('2d');
  const iskre = [];
  let vatrometDo = 0;
  let sledeciRafal = 0;
  function vatromet(ms) { vatrometDo = Math.max(vatrometDo, performance.now() + ms); }
  function rafal() {
    const x = 150 + Math.random() * 780; const y = 300 + Math.random() * 700;
    const boja = ['#ffd54a', '#ff5252', '#69f0ae', '#40c4ff', '#fff', '#e040fb'][Math.floor(Math.random() * 6)];
    for (let i = 0; i < 60; i++) {
      const u = Math.random() * Math.PI * 2; const b = 2 + Math.random() * 6;
      iskre.push({ x, y, vx: Math.cos(u) * b, vy: Math.sin(u) * b, z: 1, boja });
    }
  }
  function nebo(t) {
    requestAnimationFrame(nebo);
    if (!iskre.length && t > vatrometDo) return;
    cx.clearRect(0, 0, 1080, 1920);
    if (t < vatrometDo && t > sledeciRafal) { rafal(); sledeciRafal = t + 300 + Math.random() * 300; }
    for (let i = iskre.length - 1; i >= 0; i--) {
      const s = iskre[i];
      s.x += s.vx; s.y += s.vy; s.vy += 0.07; s.vx *= 0.985; s.z -= 0.013;
      if (s.z <= 0) { iskre.splice(i, 1); continue; }
      cx.globalAlpha = s.z; cx.fillStyle = s.boja;
      cx.beginPath(); cx.arc(s.x, s.y, 3.2, 0, 7); cx.fill();
    }
    cx.globalAlpha = 1;
  }
  requestAnimationFrame(nebo);

  // ---------------------------------------------------------------- zvučni efekti (WebAudio, bez fajlova)
  let audioCtx = null;
  let analizator = null;
  function pripremiAudio() {
    if (audioCtx) return;
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      analizator = audioCtx.createAnalyser();
      analizator.fftSize = 512;
      analizator.connect(audioCtx.destination);
    } catch { audioCtx = null; }
  }
  function ton(f, pocetak, trajanje, jacina = 0.12, tip = 'sine') {
    const t0 = audioCtx.currentTime + pocetak;
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
    o.type = tip; o.frequency.value = f;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(jacina, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t0 + trajanje);
    o.connect(g); g.connect(audioCtx.destination); o.start(t0); o.stop(t0 + trajanje + 0.05);
  }
  function zvuk(vrsta) {
    if (!ZVUK) return;
    pripremiAudio();
    if (!audioCtx || audioCtx.state !== 'running') return;
    if (vrsta === 'ding') { ton(1568, 0, 0.5, 0.08); ton(2093, 0.08, 0.6, 0.06); }
    if (vrsta === 'zvono') [0, 0.15, 0.3, 0.6, 0.75, 0.9].forEach((t, i) => ton(i % 3 === 2 ? 1760 : 1318, t, 0.35, 0.08, 'triangle'));
    if (vrsta === 'bum') { ton(90, 0, 0.6, 0.25, 'sawtooth'); ton(60, 0.05, 0.8, 0.2, 'square'); ton(1200, 0, 0.3, 0.05, 'triangle'); }
    if (vrsta === 'start') [659, 659, 659, 659, 659, 659, 659, 784, 523, 587, 659].forEach((f, i) => ton(f, [0, .2, .4, .7, .9, 1.1, 1.4, 1.6, 1.8, 2.0, 2.2][i], 0.25, 0.08, 'triangle'));
    if (vrsta === 'fanfare') [523, 659, 784, 1046].forEach((f, i) => ton(f, i * 0.14, i === 3 ? 0.9 : 0.25, 0.1, 'square'));
  }
  window.__zvuk = zvuk;

  // ---------------------------------------------------------------- govor spikera
  const red = [];
  let trenutniGovor = null;
  let trenutniPrekid = null;
  let govoriDo = 0;
  let nivo = 0;
  let sakrijBalon = null;
  const debug = { primljeno: 0, odsvirano: 0 };
  window.__spikerDebug = () => ({ ...debug, uRedu: red.length });

  function prikaziBalon(tekst) {
    clearTimeout(sakrijBalon);
    const el = $('balonTekst');
    el.textContent = tekst;
    let v = 30;
    el.style.fontSize = `${v}px`;
    while (v > 20 && el.scrollHeight > 150) { v -= 2; el.style.fontSize = `${v}px`; }
  }

  function utisaj() {
    red.length = 0;
    if (trenutniGovor && trenutniPrekid) trenutniPrekid();
  }

  function dodajGovor(g) {
    debug.primljeno++;
    if (g.prekini) {
      const zahvalnice = red.filter((x) => x.prioritet === 'zahvalnica');
      const prekinuta = trenutniGovor?.prioritet === 'zahvalnica' ? trenutniGovor : null;
      red.length = 0;
      if (trenutniGovor && trenutniPrekid) trenutniPrekid();
      red.push(g);
      if (prekinuta) red.push(prekinuta);
      red.push(...zahvalnice);
      if (!trenutniGovor) sledeciGovor();
      return;
    }
    if (g.prioritet !== 'nizak') for (let i = red.length - 1; i >= 0; i--) if (red[i].prioritet === 'nizak') red.splice(i, 1);
    red.push(g);
    if (!trenutniGovor) sledeciGovor();
  }

  function zavrsiGovor() {
    trenutniGovor = null;
    $('spiker').classList.remove('prica');
    setTimeout(sledeciGovor, 350);
  }

  function sledeciGovor() {
    if (trenutniGovor || !red.length) return;
    const g = red.shift();
    trenutniGovor = g;
    prikaziBalon(g.tekst);
    $('spiker').classList.add('prica');
    if (/počinje|kreće/i.test(g.tekst) && g.prekini) zvuk('start');
    if (!g.audio || !ZVUK) {
      govoriDo = performance.now() + g.trajanje * 1000;
      let gotovoBez = false;
      const krajBez = () => { if (!gotovoBez) { gotovoBez = true; clearTimeout(tBez); trenutniPrekid = null; govoriDo = 0; zavrsiGovor(); } };
      const tBez = setTimeout(krajBez, g.trajanje * 1000);
      trenutniPrekid = krajBez;
      return;
    }
    pripremiAudio();
    const audio = new Audio(`data:audio/mpeg;base64,${g.audio}`);
    let gotovo = false;
    let osigurac = null;
    const kraj = () => {
      if (gotovo) return;
      gotovo = true; clearTimeout(osigurac); trenutniPrekid = null;
      try { audio.pause(); } catch { /* već stao */ }
      govoriDo = 0; zavrsiGovor();
    };
    trenutniPrekid = kraj;
    audio.addEventListener('playing', () => { debug.odsvirano++; });
    audio.addEventListener('ended', kraj);
    audio.addEventListener('error', kraj);
    osigurac = setTimeout(kraj, (g.trajanje + 4) * 1000);
    if (audioCtx && analizator) {
      try { audioCtx.createMediaElementSource(audio).connect(analizator); } catch { /* bez analize */ }
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    }
    govoriDo = performance.now() + g.trajanje * 1000;
    audio.play().catch(() => { $('zvukDugme').style.display = 'block'; kraj(); });
  }

  $('zvukDugme').addEventListener('click', () => { pripremiAudio(); audioCtx?.resume(); $('zvukDugme').style.display = 'none'; });

  const buf = new Uint8Array(512);
  const bars = [...document.querySelectorAll('#spiker .eq i')];
  function eqCrtaj() {
    requestAnimationFrame(eqCrtaj);
    let cilj = 0;
    if (trenutniGovor) {
      if (analizator && trenutniGovor.audio && ZVUK) {
        analizator.getByteTimeDomainData(buf);
        let suma = 0;
        for (let i = 0; i < buf.length; i++) { const x = (buf[i] - 128) / 128; suma += x * x; }
        cilj = Math.min(1, Math.sqrt(suma / buf.length) * 6);
      } else if (performance.now() < govoriDo) cilj = 0.5 + 0.4 * Math.abs(Math.sin(performance.now() / 90));
    }
    nivo += (cilj - nivo) * 0.35;
    bars.forEach((b, i) => { b.style.height = `${8 + nivo * 42 * (0.5 + 0.5 * Math.abs(Math.sin(performance.now() / (120 + i * 37))))}px`; });
  }
  requestAnimationFrame(eqCrtaj);

  // ---------------------------------------------------------------- veza sa programom
  let vezaTajmer = null;
  function povezi() {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => { clearTimeout(vezaTajmer); $('veza').style.display = 'none'; };
    ws.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.tip === 'stanje') { stanje = m.stanje; primljeno = performance.now(); crtaj(); }
      else if (m.tip === 'govor') dodajGovor(m);
      else if (m.tip === 'tisina') utisaj();
      else if (m.tip === 'obavestenje') obavestenje(m.obavestenje || {});
    };
    ws.onclose = () => {
      clearTimeout(vezaTajmer);
      vezaTajmer = setTimeout(() => { $('veza').style.display = 'block'; }, 3000);
      setTimeout(povezi, 1500);
    };
  }
  povezi();
})();
