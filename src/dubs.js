// Dubs II, the Alaskan Malamute mascot, with his own utility model, plus the Drumheller ducks and a throwable ball.
// Dubs' drives: loyalty (wants to be near you), curiosity (sniff things), energy (nap when low), playfulness (fetch),
// prey drive (ducks at Drumheller), sociability (greet students). He picks the highest-scoring behaviour.
import * as THREE from 'three';
import { Crowd, dogGeometry, duckGeometry } from './character.js';
import { ground } from './data.js';
import { rng } from './shared.js';
import { blobShadow } from './textures.js';
import { turn } from './npc.js';

export class Dubs {
  constructor(scene, spatial, home, fountain) {
    this.spatial = spatial;
    this.crowd = new Crowd(dogGeometry(), 1, 1); this.crowd.mesh.name = 'dubs'; scene.add(this.crowd.mesh);
    this.crowd.setColors(0, [0xf2efe8, 0x6f747c, 0x2a2a2e, 0x141414, 0, 0x4b2e83]);
    this.x = home[0]; this.z = home[1]; this.y = ground(this.x, this.z); this.yaw = 0;
    this.phase = 0; this.stride = 0; this.pose = 0; this.wag = 0;
    this.drive = { loyalty: 0.3, curiosity: 0.6, energy: 0.9, play: 0.5, prey: 0.4, social: 0.5 };
    this.affection = 0;
    try { this.affection = +localStorage.getItem('dd.dubs') || 0; } catch { /* */ }
    this.state = 'wander'; this.target = null; this.timer = 2; this.why = '';
    this.r = rng(42);
    this.fountain = fountain;
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobShadow(), transparent: true, depthWrite: false })); scene.add(this.shadow);
    // ball
    this.ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), new THREE.MeshBasicMaterial({ color: 0xd7e64a })); this.ball.visible = false; scene.add(this.ball);
    this.bv = new THREE.Vector3(); this.ballState = 'none';
    this.called = 0;
  }
  scores(player, npcs, hour) {
    const d = this.drive, dp = Math.hypot(player.pos.x - this.x, player.pos.z - this.z);
    const s = [];
    s.push({ k: 'follow', v: (d.loyalty + this.affection * 0.08) * (dp > 6 ? 1 : 0.3) * (this.called > 0 ? 3 : 1) * (dp < 120 ? 1 : 0.1), why: this.called > 0 ? 'you whistled' : `loyalty ${Math.round((d.loyalty + this.affection * 0.08) * 100)}%` });
    s.push({ k: 'fetch', v: this.ballState === 'flying' || this.ballState === 'ground' ? 2.5 * (0.5 + d.play) : 0, why: 'BALL!' });
    s.push({ k: 'sniff', v: d.curiosity * 0.6, why: 'something smells interesting' });
    s.push({ k: 'nap', v: (1 - d.energy) * 1.2 + (hour > 13 && hour < 16 ? 0.2 : 0), why: `tired (energy ${Math.round(d.energy * 100)}%)` });
    const fd = this.fountain ? Math.hypot(this.fountain[0] - this.x, this.fountain[1] - this.z) : 1e9;
    s.push({ k: 'ducks', v: d.prey * (fd < 150 ? 1.1 : 0.2), why: 'DUCKS.' });
    const n = npcs.nearestTo(this.x, this.z, 25);
    s.push({ k: 'greet', v: n ? d.social * 0.7 : 0, why: n ? `wants to say hi to ${n.p.name.split(' ')[0]}` : '', who: n });
    s.sort((a, b) => b.v - a.v);
    return s;
  }
  whistle() { this.called = 12; this.drive.loyalty = Math.min(1, this.drive.loyalty + 0.1); }
  pet() { this.affection = Math.min(10, this.affection + 1); this.drive.loyalty = Math.min(1, this.drive.loyalty + 0.15); this.wag = 3; this.state = 'sit'; this.timer = 2.5; try { localStorage.setItem('dd.dubs', String(this.affection)); } catch { /* */ } }
  throwBall(player) {
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    this.ball.position.set(player.pos.x + fx * 0.5, player.pos.y + 1.5, player.pos.z + fz * 0.5);
    this.bv.set(fx * 11, 5.5, fz * 11); this.ball.visible = true; this.ballState = 'flying';
  }
  update(dt, player, npcs, hour, game) {
    const d = this.drive;
    this.called = Math.max(0, this.called - dt);
    d.energy = Math.max(0, Math.min(1, d.energy + (this.state === 'nap' ? 0.05 : -0.004 * (this.stride + 0.2)) * dt));
    d.curiosity = Math.min(1, d.curiosity + dt * 0.01); d.play = Math.min(1, d.play + dt * 0.005);
    this.wag = Math.max(0, this.wag - dt);
    // ball physics
    if (this.ballState === 'flying') {
      this.bv.y -= 14 * dt; this.ball.position.addScaledVector(this.bv, dt);
      const gy = ground(this.ball.position.x, this.ball.position.z) + 0.11;
      if (this.ball.position.y < gy) { this.ball.position.y = gy; this.bv.y *= -0.4; this.bv.x *= 0.6; this.bv.z *= 0.6; if (Math.abs(this.bv.y) < 1) this.ballState = 'ground'; }
    }
    this.timer -= dt;
    if (this.timer <= 0 || (this.ballState === 'flying' && this.state !== 'fetch' && this.state !== 'return')) {
      if (this.state !== 'return') {
        const s = this.scores(player, npcs, hour);
        this.choices = s; const top = s[0]; this.why = top.why;
        this.state = top.k; this.timer = 3 + this.r() * 5;
        if (top.k === 'sniff') { const a = this.r() * 6.28; this.target = [this.x + Math.cos(a) * 12, this.z + Math.sin(a) * 12]; }
        if (top.k === 'ducks' && this.fountain) { const a = this.r() * 6.28; this.target = [this.fountain[0] + Math.cos(a) * 17, this.fountain[1] + Math.sin(a) * 17]; d.prey *= 0.6; }
        if (top.k === 'greet' && top.who) { this.greetWho = top.who; d.social *= 0.7; }
        if (top.k === 'nap') this.timer = 25;
        if (top.k === 'wander') this.target = null;
      }
    }
    let tx = null, tz = null, speed = 0;
    const dp = Math.hypot(player.pos.x - this.x, player.pos.z - this.z);
    switch (this.state) {
      case 'follow': if (dp > 3) { tx = player.pos.x; tz = player.pos.z; speed = dp > 12 ? 8 : 3.8; } else { this.pose = 1; } if (dp > 150) { this.x = player.pos.x - 3; this.z = player.pos.z - 3; } break;
      case 'fetch': if (this.ballState === 'none') { this.state = 'follow'; break; } tx = this.ball.position.x; tz = this.ball.position.z; speed = 9;
        if (Math.hypot(tx - this.x, tz - this.z) < 0.9 && this.ballState === 'ground') { this.ballState = 'carried'; this.state = 'return'; this.timer = 30; d.play *= 0.6; } break;
      case 'return': tx = player.pos.x; tz = player.pos.z; speed = 7; if (dp < 2) { this.ballState = 'none'; this.ball.visible = false; this.state = 'sit'; this.timer = 2; this.wag = 3; this.affection = Math.min(10, this.affection + 0.5); } break;
      case 'sniff': case 'ducks': if (this.target) { tx = this.target[0]; tz = this.target[1]; speed = this.state === 'ducks' ? 6 : 2; if (Math.hypot(tx - this.x, tz - this.z) < 1) { this.target = null; this.pose = this.state === 'ducks' ? 3 : 0; d.curiosity *= 0.7; } } break;
      case 'greet': { const w = this.greetWho; if (w && !w.hidden) { tx = w.x; tz = w.z; speed = 4; if (Math.hypot(tx - this.x, tz - this.z) < 1.6) { speed = 0; this.wag = 1; } } break; }
      case 'nap': this.pose = 2; break;
      case 'sit': this.pose = 1; this.wag = Math.max(this.wag, 0.5); break;
      default: break;
    }
    if (tx !== null && speed > 0) {
      const dx = tx - this.x, dz = tz - this.z, dist = Math.hypot(dx, dz);
      if (dist > 0.3) {
        this.yaw = turn(this.yaw, Math.atan2(dx, dz), dt * 7);
        const m = Math.min(dist, speed * dt);
        const ox = this.x, oz = this.z;
        this.x += Math.sin(this.yaw) * m; this.z += Math.cos(this.yaw) * m;
        const p = { x: this.x, z: this.z }; this.spatial.collide(p, 0.45, this.y + 0.3); this.x = p.x; this.z = p.z;
        if (game.isWater(this.x, this.z)) { this.x = ox; this.z = oz; }
        const moved = Math.hypot(this.x - ox, this.z - oz);
        this.phase += moved / (speed > 5 ? 1.6 : 0.9) * Math.PI;
        this.stride += (Math.min(1, speed / 3) - this.stride) * Math.min(1, dt * 6); this.pose = 0;
      }
    } else this.stride *= 0.85;
    if (this.state === 'follow' && dp < 3) { this.yaw = turn(this.yaw, Math.atan2(player.pos.x - this.x, player.pos.z - this.z), dt * 4); }
    this.y += (ground(this.x, this.z) - this.y) * Math.min(1, dt * 10);
    const wagT = (this.wag > 0 || this.state === 'follow' || this.state === 'return') ? performance.now() / 1000 : 0;
    this.crowd.set(0, this.x, this.y, this.z, this.yaw, 1.15, this.phase, this.stride, this.pose, wagT);
    this.crowd.commit(1);
    this.shadow.position.set(this.x, this.y + 0.04, this.z);
    if (this.ballState === 'carried') { this.ball.position.set(this.x + Math.sin(this.yaw) * 1.0, this.y + 0.85, this.z + Math.cos(this.yaw) * 1.0); }
  }
}

export class Ducks {
  constructor(scene, center, radius, n = 9) {
    this.c = center; this.R = radius; this.n = n;
    this.crowd = new Crowd(duckGeometry(), n, 2); this.crowd.mesh.name = 'ducks'; scene.add(this.crowd.mesh);
    this.d = []; const r = rng(9);
    for (let i = 0; i < n; i++) {
      const male = i % 2 === 0;
      this.crowd.setColors(i, [male ? 0x8c8a86 : 0x8a6a48, male ? 0x1f6a3a : 0x7a5a3c, 0xe0a020, male ? 0xf2f2f2 : 0x7a5a3c, 0, 0]);
      this.d.push({ a: r() * 6.28, rr: (0.3 + r() * 0.6) * radius, sp: (0.08 + r() * 0.12) * (r() < 0.5 ? -1 : 1), ph: r() * 6, dip: 0 });
    }
    this.waterY = center[2];
  }
  update(dt, scare) {
    for (let i = 0; i < this.n; i++) {
      const q = this.d[i]; q.a += q.sp * dt * (scare ? 4 : 1); q.ph += dt * 3; q.dip = Math.max(0, q.dip - dt);
      if (Math.random() < dt * 0.05) q.dip = 1.5;
      const x = this.c[0] + Math.cos(q.a) * q.rr, z = this.c[1] + Math.sin(q.a) * q.rr;
      const s = Math.sign(q.sp), yaw = Math.atan2(-Math.sin(q.a) * s, Math.cos(q.a) * s);
      this.crowd.set(i, x, this.waterY - 0.05, z, yaw, 1.4, q.ph, 1, q.dip > 0 ? 1 : 0, q.ph);
    }
    this.crowd.commit(this.n);
  }
}
