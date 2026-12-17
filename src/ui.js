// HUD, minimap, full map, info cards, dialogue box, passport, settings, character editor, pause menu.
import { infoFor, catLabel, PASSPORT } from './places.js';
import { greeting, options, answer, mindView } from './dialog.js';
import { fmtHour } from './npc.js';
import { LOOKS } from './player.js';

const $ = (s) => document.querySelector(s);
// unnamed map buildings that have a write-up
const ID_INFO = { w98531519: 'University Book Store' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class UI {
  constructor(game) {
    this.g = game;
    this.toastT = 0; this.bannerT = 0; this.lastPlace = null; this.open = null;
    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => this.closeAll()));
    // minimap source: downscaled paint
    const src = game.terrain.paintCanvas, DET = game.terrain.DET;
    const S = 2048; const mm = document.createElement('canvas'); mm.width = mm.height = S;
    const c = mm.getContext('2d'); c.drawImage(src, 0, 0, S, S);
    // water in map blue (the 3D ground paint uses rip-rap grey under water outlines)
    c.fillStyle = '#3f6c80';
    for (const a of game.world.areas) { if (a.k !== 'water') continue; c.beginPath(); const ring = (q) => { for (let i = 0; i < q.length; i += 2) { const x = (q[i] / 10 - DET[0]) / (DET[2] - DET[0]) * S, y = (q[i + 1] / 10 - DET[1]) / (DET[3] - DET[1]) * S; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); }; ring(a.r); if (a.hl) a.hl.forEach(ring); c.fill('evenodd'); }
    // darker building footprints for legibility
    c.fillStyle = 'rgba(60,40,90,0.85)';
    for (const b of game.world.buildings) { c.beginPath(); for (let i = 0; i < b.r.length; i += 2) { const x = (b.r[i] / 10 - DET[0]) / (DET[2] - DET[0]) * S, y = (b.r[i + 1] / 10 - DET[1]) / (DET[3] - DET[1]) * S; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.fill(); }
    this.mapSrc = mm; this.mapS = S;
    this.mm = $('#minimap').getContext('2d');
    this.mapZoom = 1; this.mapCx = 0; this.mapCz = 0; this.mapTab = 'places';
    this.initMap();
  }
  w2m(x, z) { const DET = this.g.terrain.DET; return [(x - DET[0]) / (DET[2] - DET[0]) * this.mapS, (z - DET[1]) / (DET[3] - DET[1]) * this.mapS]; }

  toast(msg, t = 2.6) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); this.toastT = t; }
  banner(kicker, name) { $('#banner .b-kicker').textContent = kicker || ''; $('#banner .b-name').textContent = name; $('#banner').classList.add('on'); this.bannerT = 3.2; }
  prompt(text) { const el = $('#prompt'); if (!text) { el.classList.remove('on'); return; } el.innerHTML = `<span class="k">${this.g.touch ? 'E' : 'E'}</span>${esc(text)}`; el.classList.add('on'); }

  update(dt) {
    const g = this.g;
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('#toast').classList.remove('on');
    if (this.bannerT > 0 && (this.bannerT -= dt) <= 0) $('#banner').classList.remove('on');
    $('#clock').textContent = `${fmtHour(g.tod.hour)} · ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][g.weekday]}${g.tod.rain > 0.3 ? ' · drizzle' : ''}`;
    $('#stamps').textContent = `Passport ${g.stamps.size}/${PASSPORT.length} · Dubs ♥ ${Math.round(g.dubs.affection)}`;
    this.drawMinimap();
    // waypoint arrow
    const wp = g.waypoint, el = $('#waypoint');
    if (wp) {
      const dx = wp.x - g.player.pos.x, dz = wp.z - g.player.pos.z, d = Math.hypot(dx, dz);
      if (d < 12) { this.toast(`Arrived: ${wp.name}`); g.waypoint = null; el.classList.remove('on'); }
      else { const camFwd = g.player.camYaw + Math.PI; const ang = Math.atan2(dx, dz) - camFwd; el.classList.add('on'); el.querySelector('.wp-arrow').style.transform = `rotate(${-ang}rad)`; el.querySelector('.wp-d').textContent = `${esc(wp.name)} · ${Math.round(d)} m`; }
    } else el.classList.remove('on');
  }
  setPlace(name, sub) {
    const el = $('#place'); const key = name + '|' + sub; if (key === this.lastPlace) return; this.lastPlace = key;
    el.innerHTML = name ? `<small>${esc(sub || '')}</small>${esc(name)}` : '';
  }
  drawMinimap() {
    const g = this.g, c = this.mm, W = 200, view = 300; // metres across
    const [px, pz] = this.w2m(g.player.pos.x, g.player.pos.z);
    const scale = this.mapS / (g.terrain.DET[2] - g.terrain.DET[0]);
    const span = view * scale;
    c.save(); c.fillStyle = '#2a3440'; c.fillRect(0, 0, W, W);
    // rotate so the camera's forward direction points up
    c.translate(W / 2, W / 2); c.rotate(g.player.camYaw);
    c.drawImage(this.mapSrc, px - span / 2, pz - span / 2, span, span, -W / 2, -W / 2, W, W);
    const k = W / view;
    const dot = (x, z, col, r = 3) => { c.fillStyle = col; c.beginPath(); c.arc((x - g.player.pos.x) * k, (z - g.player.pos.z) * k, r, 0, 7); c.fill(); };
    for (const a of g.npcs.agents) if (!a.hidden) dot(a.x, a.z, a.following ? '#b7a57a' : 'rgba(255,255,255,0.75)', 2);
    g.transit?.mapDots(dot);
    dot(g.dubs.x, g.dubs.z, '#d7e64a', 4);
    if (g.waypoint) dot(g.waypoint.x, g.waypoint.z, '#ff5a7a', 5);
    // player arrow in world orientation
    c.rotate(-g.player.yaw);
    c.fillStyle = '#fff'; c.strokeStyle = '#4b2e83'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 8); c.lineTo(6, -6); c.lineTo(0, -3); c.lineTo(-6, -6); c.closePath(); c.fill(); c.stroke();
    c.restore();
    const nEl = document.querySelector('.mm-n');
    nEl.style.left = `${50 + Math.sin(g.player.camYaw) * 42}%`; nEl.style.top = `${50 - Math.cos(g.player.camYaw) * 42 - 4}%`;
  }

  // ---------- info card ----------
  showBuilding(bi) {
    this.boardOpen = false; this.g.transit?.closeBoard();
    const g = this.g, b = g.world.buildings[bi];
    const name = b.n || ID_INFO[b.id] || g.addressName(b) || catLabel(b.c);
    const inf = b.n ? infoFor(b.n) : (ID_INFO[b.id] ? infoFor(ID_INFO[b.id]) : null);
    const pois = (b.p || []).map((i) => g.world.pois[i]).filter(Boolean);
    const floors = b.l || Math.max(1, Math.round((b.h - 1.5) / 3.6));
    let html = `<button class="close" data-close>✕</button><div class="kick">${esc(inf?.kicker || catLabel(b.c))}</div><h2>${esc(name)}</h2>`;
    html += `<div class="facts"><b>Type</b><span>${esc(catLabel(b.c))}</span><b>Height</b><span>~${Math.round(b.h)} m · ${floors} floor${floors > 1 ? 's' : ''}</span>`;
    if (inf?.year || b.st) html += `<b>Built</b><span>${esc(inf?.year || b.st)}</span>`;
    if (b.ad) html += `<b>Address</b><span>${esc(b.ad)}</span>`;
    html += `</div>`;
    if (inf) html += `<p>${esc(inf.text)}</p>`;
    else if (b.c === 'greek') html += `<p>One of the chapter houses of Greek Row, north of NE 45th Street.</p>`;
    else if (b.c === 'dorm') html += `<p>A UW residence hall — home to first-years and their mini-fridges.</p>`;
    if (pois.length) html += `<div class="inside"><b>Inside:</b><br>${pois.map((p) => `<span>${esc(p.n)}${p.c ? ' · ' + esc(p.c.split(';')[0].replace(/_/g, ' ')) : ''}</span>`).join('')}</div>`;
    const el = $('#infocard'); el.innerHTML = html; el.classList.remove('hidden'); this.open = 'info';
    el.querySelector('[data-close]').onclick = () => this.closeAll();
  }
  showInfo(title, inf) {
    this.boardOpen = false; this.g.transit?.closeBoard();
    const el = $('#infocard');
    el.innerHTML = `<button class="close" data-close>✕</button><div class="kick">${esc(inf.kicker || '')}</div><h2>${esc(title)}</h2>${inf.year ? `<div class="facts"><b>Since</b><span>${esc(inf.year)}</span></div>` : ''}<p>${esc(inf.text)}</p>`;
    el.classList.remove('hidden'); this.open = 'info'; el.querySelector('[data-close]').onclick = () => this.closeAll();
  }

  // ---------- dialogue ----------
  talk(a) {
    const g = this.g; this.talking = a; a.talking = true; a.p.met++;
    this.renderDialog(greeting(a, g));
    this.open = 'dialog';
  }
  renderDialog(line) {
    const a = this.talking, g = this.g, p = a.p;
    const mv = mindView(a);
    const opts = options(a, g);
    const el = $('#dialog');
    el.innerHTML = `<div class="who"><h2>${esc(p.name)}</h2><span class="kick">${esc(p.role === 'student' ? `${p.major} · ${p.year}` : p.role)} · rapport ${'★'.repeat(Math.min(5, Math.floor(p.rapport)))}${'☆'.repeat(Math.max(0, 5 - Math.floor(p.rapport)))}</span></div>
      <div class="line">“${esc(line)}”</div>
      <div class="mind">${mv.bars.map(([k, v]) => `<div>${k}<div class="bar"><i style="width:${Math.round(v * 100)}%"></i></div></div>`).join('')}</div>
      <div class="why">${mv.top.map((t, i) => `<div><span>${i === 0 ? '▶ ' : ''}${esc(t.label)}</span><span>${t.score.toFixed(2)}</span></div>`).join('')}</div>
      <div class="opts">${opts.map((o, i) => `<button class="btn" data-o="${o.id}"><span class="k">${i + 1}</span>${esc(o.label)}</button>`).join('')}</div>`;
    el.classList.remove('hidden');
    el.querySelectorAll('[data-o]').forEach((b) => b.addEventListener('click', () => this.choose(b.dataset.o)));
    this.dialogOpts = opts;
  }
  choose(id) {
    const a = this.talking, g = this.g; if (!a) return;
    const { text, effect } = answer(id, a, g);
    if (effect?.waypoint) { g.waypoint = effect.waypoint; }
    if (effect?.follow) { a.following = true; a.followT = 240; this.toast(`${a.p.name.split(' ')[0]} is walking with you`); }
    if (effect?.unfollow) { a.following = false; a.followT = 0; }
    if (a.cheer) { a.pose = 3; }
    g.npcs.saveRapport();
    if (effect?.close) { this.renderDialog(text); setTimeout(() => this.closeAll(), 900); return; }
    this.renderDialog(text);
  }
  dialogKey(n) { if (this.open === 'dialog' && this.dialogOpts && this.dialogOpts[n - 1]) this.choose(this.dialogOpts[n - 1].id); }

  closeAll() {
    if (this.open === 'lecture') this.g.acts?.close();
    for (const id of ['#infocard', '#dialog', '#mapview', '#passport', '#settings', '#custom', '#pause', '#planner', '#lecture']) $(id).classList.add('hidden');
    if (this.talking) { this.talking.talking = false; this.talking.pose = 0; this.talking = null; }
    if (this.boardOpen) { this.boardOpen = false; this.g.transit?.closeBoard(); }
    const was = this.open; this.open = null; this.g.onUIClose?.(was);
  }
  get modal() { return this.open && this.open !== 'info'; }

  // ---------- passport ----------
  showPassport() {
    const g = this.g, el = $('#passport');
    el.innerHTML = `<button class="close" data-close>✕</button><div class="kick">Husky Passport</div><h2>${g.stamps.size} / ${PASSPORT.length} stamps</h2>
      <p>Visit landmarks around campus and the U District to collect stamps. Tap one to set a waypoint.</p>
      <div class="grid">${PASSPORT.map((p, i) => `<button class="st ${g.stamps.has(p.n) ? 'got' : ''}" data-i="${i}">${g.stamps.has(p.n) ? '✔ ' : ''}${esc(p.n)}</button>`).join('')}</div>`;
    el.classList.remove('hidden'); this.open = 'passport';
    el.querySelector('[data-close]').onclick = () => this.closeAll();
    el.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => { const p = PASSPORT[+b.dataset.i]; g.waypoint = { x: p.x, z: p.z, name: p.n }; this.closeAll(); this.toast(`Waypoint: ${p.n}`); });
  }

  // ---------- settings ----------
  showSettings(back) {
    const g = this.g, s = g.settings, el = $('#settings');
    const seg = (key, vals, labels) => `<span class="seg" data-key="${key}">${vals.map((v, i) => `<button data-v="${v}" class="${String(s[key]) === String(v) ? 'on' : ''}">${labels ? labels[i] : v}</button>`).join('')}</span>`;
    el.innerHTML = `<button class="close" data-close>✕</button><div class="kick">Options</div><h2>Settings</h2>
      <div class="set-row"><span>Console era</span>${seg('era', ['ps2', 'ps3'], ['PS2', 'PS3'])}</div>
      <div class="set-row"><span>Quality</span>${seg('quality', ['low', 'medium', 'high', 'auto'], ['Low', 'Med', 'High', 'Auto'])}</div>
      <div class="set-row"><span>Time of day <b id="todv">${fmtHour(g.tod.hour)}</b></span><input type="range" min="0" max="23.9" step="0.1" value="${g.tod.hour}" id="todr"></div>
      <div class="set-row"><span>Clock</span>${seg('clock', ['real', 'campus', 'fast', 'frozen'], ['Real time', 'Campus pace', '1 min/s', 'Frozen'])}</div>
      <div class="set-hint">${{ real: 'Seattle time, live.', campus: 'Campus pace: 1 second = 10 game seconds (an hour takes 6 minutes). Watch students head to class before :30 and pour out at :20.', fast: '1 second = 1 game minute: a full day in 24 minutes.', frozen: 'The clock stands still.' }[s.clock] || ''}</div>
      <div class="set-row"><span>Season</span>${seg('season', ['spring', 'summer', 'autumn', 'winter'], ['Cherry blossom', 'Summer', 'Autumn', 'Winter'])}</div>
      <div class="set-row"><span>Seattle drizzle</span>${seg('rain', ['0', '1'], ['Off', 'On'])}</div>
      <div class="set-row"><span>People</span>${seg('people', ['20', '50', '90'], ['Few', 'Some', 'Lots'])}</div>
      ${g.gtiles ? g.gtiles.settingsHTML(seg) : ''}
      ${g.transit ? g.transit.settingsHTML(seg) : ''}
      <div class="set-row"><span>Look sensitivity</span><input type="range" min="0.4" max="2" step="0.1" value="${s.sens}" id="sensr"></div>
      <p style="font-size:12px;opacity:.6">Season and people changes rebuild trees/crowds. Map data © OpenStreetMap contributors (ODbL). Elevation: AWS Terrain Tiles (USGS 3DEP). Building heights and roofs: USGS 3DEP lidar (WA King County 2021). Campus tree inventory: University of Washington Facilities, Business Innovation &amp; Technology (BIT), used for educational purposes. Transit data: King County Metro via OneBusAway. Unofficial fan project.</p>
      ${back ? '<button class="btn" id="setback">Back</button>' : ''}`;
    el.classList.remove('hidden'); this.open = 'settings';
    el.querySelector('[data-close]').onclick = () => (back ? back() : this.closeAll());
    if (back) el.querySelector('#setback').onclick = back;
    el.querySelectorAll('.seg').forEach((sg) => sg.querySelectorAll('button').forEach((b) => b.onclick = () => { g.setSetting(sg.dataset.key, b.dataset.v); this.showSettings(back); }));
    el.querySelector('#todr').oninput = (e) => { g.tod.hour = +e.target.value; el.querySelector('#todv').textContent = fmtHour(g.tod.hour); };
    el.querySelector('#sensr').oninput = (e) => g.setSetting('sens', +e.target.value);
    g.gtiles?.bindSettings(el, () => this.showSettings(back));
    g.transit?.bindSettings(el, () => this.showSettings(back));
  }

  // ---------- customize ----------
  showCustom(back) {
    const g = this.g, L = g.player.look, el = $('#custom');
    const row = (k, label) => `<div class="set-row"><span>${label}</span><span class="seg" data-k="${k}">${LOOKS[k].map((c, i) => `<button data-i="${i}" class="${L[k] === i ? 'on' : ''}" style="width:30px;height:26px;background:#${c.toString(16).padStart(6, '0')};${L[k] === i ? 'outline:3px solid #fff;outline-offset:-3px' : ''}"></button>`).join('')}</span></div>`;
    el.innerHTML = `<button class="close" data-close>✕</button><div class="kick">Your Husky</div><h2>Customize</h2>${row('skin', 'Skin')}${row('hair', 'Hair')}${row('shirt', 'Top')}${row('pants', 'Bottoms')}${row('shoes', 'Shoes')}${row('pack', 'Backpack')}
      <div class="set-row"><span>Style</span><span class="seg" id="ctog">${[['longHair', 'Long hair'], ['beanie', 'Beanie'], ['noPack', 'No backpack']].map(([k, l]) => `<button data-t="${k}" class="${L[k] ? 'on' : ''}">${l}</button>`).join('')}</span></div>
      <button class="btn" id="cdone">Done</button>`;
    el.classList.remove('hidden'); this.open = 'custom'; g.customizing = true;
    const done = () => { g.customizing = false; back ? back() : this.closeAll(); };
    el.querySelector('[data-close]').onclick = done; el.querySelector('#cdone').onclick = done;
    el.querySelectorAll('.seg[data-k]').forEach((sg) => sg.querySelectorAll('button').forEach((b) => b.onclick = () => { L[sg.dataset.k] = +b.dataset.i; g.player.applyLook(); this.showCustom(back); }));
    el.querySelectorAll('#ctog button').forEach((b) => b.onclick = () => { L[b.dataset.t] = !L[b.dataset.t]; g.player.applyLook(); this.showCustom(back); });
  }

  // ---------- pause ----------
  showPause() {
    const g = this.g, el = $('#pause');
    el.innerHTML = `<div class="kick">Paused</div><h2>DAWG DAZE</h2>
      <button class="btn" data-a="resume"><span class="k">Esc</span>Resume</button>
      <button class="btn" data-a="map"><span class="k">M</span>Map</button>
      <button class="btn" data-a="pass"><span class="k">P</span>Husky Passport</button><button class="btn" data-a="todo"><span class="k">J</span>To-do &amp; GPA</button>
      <button class="btn" data-a="custom">Customize</button>
      <button class="btn" data-a="settings">Settings</button>
      <button class="btn" data-a="title">Title screen</button>
      <p style="font-size:12px;opacity:.6">WASD/stick move · Shift sprint · Space jump · E talk / building info · Q whistle for Dubs · F throw ball · H hunt hint · 1–5 dialogue · T time +1h · R drizzle</p>`;
    el.classList.remove('hidden'); this.open = 'pause';
    const back = () => { this.closeAll(); this.showPause(); };
    el.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => {
      const a = b.dataset.a; this.closeAll();
      if (a === 'map') this.showMap(); else if (a === 'pass') this.showPassport(); else if (a === 'todo') g.acts.showPlanner(); else if (a === 'settings') this.showSettings(back); else if (a === 'custom') this.showCustom(back); else if (a === 'title') g.toTitle();
    });
  }

  // ---------- full map ----------
  initMap() {
    const cv = $('#bigmap'); let drag = null;
    cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, cx: this.mapCx, cz: this.mapCz, moved: 0 }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { if (!drag) return; const s = this.mapScale(); this.mapCx = drag.cx - (e.clientX - drag.x) / s; this.mapCz = drag.cz - (e.clientY - drag.y) / s; drag.moved += Math.abs(e.movementX) + Math.abs(e.movementY); this.drawMap(); });
    cv.addEventListener('pointerup', (e) => {
      if (drag && drag.moved < 6) { // click: set waypoint
        const r = cv.getBoundingClientRect(), s = this.mapScale();
        const x = this.mapCx + (e.clientX - r.left - r.width / 2) / s, z = this.mapCz + (e.clientY - r.top - r.height / 2) / s;
        const bi = this.g.spatial.buildingAt(x, z); const b = bi >= 0 ? this.g.world.buildings[bi] : null;
        this.g.waypoint = { x, z, name: b?.n || this.g.spatial.placeAt(x, z)?.n || 'Marker' }; this.drawMap();
      }
      drag = null;
    });
    cv.addEventListener('wheel', (e) => { this.mapZoom = Math.max(0.5, Math.min(8, this.mapZoom * (e.deltaY > 0 ? 0.85 : 1.18))); this.drawMap(); }, { passive: true });
  }
  mapScale() { const cv = $('#bigmap'); const DET = this.g.terrain.DET; return Math.min(cv.width, cv.height) / (DET[2] - DET[0]) * 1.6 * this.mapZoom; }
  showMap() {
    const g = this.g; $('#mapview').classList.remove('hidden'); this.open = 'map';
    const cv = $('#bigmap'); cv.width = innerWidth; cv.height = innerHeight;
    this.mapCx = g.player.pos.x; this.mapCz = g.player.pos.z; this.mapZoom = 1.6;
    this.renderMapSide(); this.drawMap();
  }
  renderMapSide(filter = '') {
    const g = this.g, el = $('#map-side');
    const tabs = [['places', 'Landmarks'], ['food', 'Food'], ['dining', 'UW Dining'], ['shop', 'Shops'], ['greek', 'Greek Row'], ['bldg', 'Buildings']];
    let rows = [];
    const f = filter.toLowerCase();
    if (this.mapTab === 'places') rows = PASSPORT.map((p) => ({ n: p.n, x: p.x, z: p.z, s: g.stamps.has(p.n) ? '✔' : '' }));
    else if (this.mapTab === 'food' || this.mapTab === 'shop') rows = g.world.pois.filter((p) => (this.mapTab === 'food' ? p.k === 'food' : p.k === 'shop' || p.k === 'grocery')).map((p) => ({ n: p.n, x: p.x / 10, z: p.z / 10, s: (p.c || p.s || '').split(';')[0].replace(/_/g, ' ') }));
    else if (this.mapTab === 'dining') rows = g.world.pois.filter((p) => p.k === 'food' && g.onCampus(p.x / 10, p.z / 10)).map((p) => ({ n: p.n, x: p.x / 10, z: p.z / 10, s: (p.s || '').replace(/_/g, ' ') }));
    else if (this.mapTab === 'greek') rows = g.world.buildings.filter((b) => b.c === 'greek').map((b) => ({ n: b.n, x: b.cx, z: b.cz, s: '' }));
    else rows = g.world.buildings.filter((b) => b.n && (b.c === 'uni' || b.c === 'dorm' || b.c === 'apartments' || b.c === 'apts_ave')).map((b) => ({ n: b.n, x: b.cx, z: b.cz, s: catLabel(b.c) }));
    if (f) rows = rows.filter((r) => r.n.toLowerCase().includes(f));
    rows.sort((a, b) => Math.hypot(a.x - g.player.pos.x, a.z - g.player.pos.z) - Math.hypot(b.x - g.player.pos.x, b.z - g.player.pos.z));
    el.innerHTML = `<div class="kick">Map</div><h2>U District</h2><div class="tabs">${tabs.map(([k, l]) => `<button data-t="${k}" class="${this.mapTab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <input id="mapq" placeholder="Search…" value="${esc(filter)}"><div>${rows.slice(0, 150).map((r, i) => `<button class="row" data-r="${i}">${esc(r.n)}<small>${esc(r.s || '')} · ${Math.round(Math.hypot(r.x - g.player.pos.x, r.z - g.player.pos.z))} m</small></button>`).join('')}</div>`;
    el.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => { this.mapTab = b.dataset.t; this.renderMapSide(); });
    const q = el.querySelector('#mapq'); q.oninput = () => { const v = q.value; this.renderMapSide(v); const n = $('#mapq'); n.focus(); n.setSelectionRange(v.length, v.length); };
    el.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => { const r = rows[+b.dataset.r]; g.waypoint = { x: r.x, z: r.z, name: r.n }; this.mapCx = r.x; this.mapCz = r.z; this.drawMap(); this.toast(`Waypoint: ${r.n}`); });
  }
  drawMap() {
    const g = this.g, cv = $('#bigmap'), c = cv.getContext('2d'), s = this.mapScale();
    c.fillStyle = '#1b2430'; c.fillRect(0, 0, cv.width, cv.height);
    const DET = g.terrain.DET; const mpx = this.mapS / (DET[2] - DET[0]);
    const x0 = this.mapCx - cv.width / 2 / s, z0 = this.mapCz - cv.height / 2 / s;
    c.imageSmoothingEnabled = this.mapZoom < 3;
    c.drawImage(this.mapSrc, (x0 - DET[0]) * mpx, (z0 - DET[1]) * mpx, cv.width / s * mpx, cv.height / s * mpx, 0, 0, cv.width, cv.height);
    const P = (x, z) => [(x - x0) * s, (z - z0) * s];
    // labels for landmarks
    c.font = 'italic 700 13px "Chakra Petch", sans-serif'; c.textAlign = 'center';
    // labels with simple collision: bigger landmarks first, skip any label that would overlap one already placed
    const placed = []; const fits = (x0, y0, x1, y1) => !placed.some((b) => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]);
    const order = PASSPORT.slice().sort((a, b) => b.r - a.r);
    for (const p of order) {
      const [x, y] = P(p.x, p.z); c.fillStyle = g.stamps.has(p.n) ? '#b7a57a' : '#fff'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill();
      const w = c.measureText(p.n).width; let ty = y - 8, bx = [x - w / 2 - 3, y - 22, x + w / 2 + 3, y - 4];
      if (!fits(...bx)) { ty = y + 18; bx = [x - w / 2 - 3, y + 4, x + w / 2 + 3, y + 22]; if (!fits(...bx)) continue; }
      placed.push(bx);
      c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3; c.strokeText(p.n, x, ty); c.fillText(p.n, x, ty);
    }
    if (this.mapZoom > 2.2) { c.font = '600 11px "Chakra Petch", sans-serif'; for (const p of g.world.pois) if (p.k === 'food') { const [x, y] = P(p.x / 10, p.z / 10); if (x < 0 || y < 0 || x > cv.width || y > cv.height) continue; c.fillStyle = '#ffb36b'; c.fillRect(x - 2, y - 2, 4, 4); if (this.mapZoom > 4) { c.strokeText(p.n, x, y - 5); c.fillStyle = '#fff'; c.fillText(p.n, x, y - 5); } } }
    if (g.waypoint) { const [x, y] = P(g.waypoint.x, g.waypoint.z); c.fillStyle = '#ff5a7a'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); }
    { const [x, y] = P(g.dubs.x, g.dubs.z); c.fillStyle = '#d7e64a'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); const bx = [x - 18, y - 22, x + 18, y - 4]; if (placed.every((b) => !(bx[0] < b[2] && bx[2] > b[0] && bx[1] < b[3] && bx[3] > b[1]))) { c.fillStyle = '#fff'; c.fillText('Dubs', x, y - 9); } }
    const [px, py] = P(g.player.pos.x, g.player.pos.z);
    c.save(); c.translate(px, py); c.rotate(-g.player.yaw); c.fillStyle = '#fff'; c.strokeStyle = '#4b2e83'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 10); c.lineTo(7, -7); c.lineTo(0, -3); c.lineTo(-7, -7); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
}
