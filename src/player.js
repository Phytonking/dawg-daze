// Third-person player: walk/sprint/jump, footprint collision, terrain following, over-the-shoulder camera that
// pulls in when a building blocks it. Step phase advances by distance so feet never slide.
import * as THREE from 'three';
import { ground } from './data.js';
import { input, take } from './input.js';
import { Crowd, humanGeometry } from './character.js';
import { blobShadow } from './textures.js';

export const LOOKS = {
  skin: [0xf1c9a5, 0xd9a47c, 0xb57a52, 0x8a5a3c, 0x5e3b26],
  hair: [0x1e1712, 0x2a1c14, 0x4a3022, 0x6a4428, 0x8a5a2b, 0xd2b06a, 0x9a3a22, 0x1a1a1c, 0x3a2a20, 0x4b2e83, 0xe8e4dc, 0x8a8a8e],
  // UW purple/gold, plus what Seattle actually wears: grey hoodies, navy/olive/black rain shells, flannel reds, teal
  shirt: [0x4b2e83, 0xb7a57a, 0xffffff, 0x2a2a2e, 0x3a6a4a, 0xb03a2e, 0x3a5a9a, 0x8a8c90, 0x1f2a44, 0x5a6234, 0x6e2a2a, 0x2a6a6a, 0xc9c3b6, 0x3c3f46, 0xd8a034, 0x9a5a8a],
  pants: [0x2a3a5a, 0x2a2a2e, 0x8a7a62, 0x5a5e64, 0x4b2e83, 0x3a4a6a, 0x1c1c1e, 0x6a6458, 0x44506a],
  shoes: [0xf2f2f2, 0x1c1c1e, 0x8a5a3a, 0xb7a57a],
  pack: [0x2a2a2e, 0x4b2e83, 0xb7a57a, 0xb03a2e, 0x3a6a4a],
};

export class Player {
  constructor(scene, spatial) {
    this.spatial = spatial;
    this.pos = new THREE.Vector3(0, 0, 0);
    this.vel = new THREE.Vector3();
    this.yaw = 0; // facing (radians, 0 = +z south)
    this.camYaw = Math.PI; this.camPitch = 0.18; this.camDist = 4.6;
    this.phase = 0; this.stride = 0; this.onGround = true; this.vy = 0;
    this.pose = 0; this.extra = 0;
    this.crowd = new Crowd(humanGeometry(), 1, 0);
    this.crowd.mesh.name = 'player';
    scene.add(this.crowd.mesh);
    this.loadLook();
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobShadow(), transparent: true, depthWrite: false }));
    scene.add(this.shadow);
    this.camera = null;
    this.speed = 0;
    this.frozen = false;
  }
  loadLook() {
    let look = null; try { look = JSON.parse(localStorage.getItem('dd.look')); } catch { /* */ }
    this.look = look || { skin: 1, hair: 0, shirt: 0, pants: 0, shoes: 0, pack: 2 };
    this.applyLook();
  }
  applyLook() {
    const L = this.look;
    this.crowd.setColors(0, [LOOKS.skin[L.skin], LOOKS.hair[L.hair], LOOKS.shirt[L.shirt], LOOKS.pants[L.pants], LOOKS.shoes[L.shoes], LOOKS.pack[L.pack]]);
    this.crowd.setStyle(0, !!L.longHair, !!L.beanie, L.noPack ? false : true);
    try { localStorage.setItem('dd.look', JSON.stringify(L)); } catch { /* */ }
  }
  // drizzle: hood up (drawn with the beanie slot), restored when it stops
  setWet(w) { if (this.wet === w) return; this.wet = w; const L = this.look; this.crowd.setStyle(0, !!L.longHair, !!L.beanie || w, L.noPack ? false : true); }
  place(x, z, yaw = this.yaw) { this.pos.set(x, ground(x, z), z); this.yaw = yaw; this.camYaw = yaw + Math.PI; this.vel.set(0, 0, 0); }

  update(dt, camera, opts = {}) {
    const touch = input.touch;
    // look
    const sens = touch ? 0.0042 : 0.0024;
    this.camYaw -= input.lookX * sens; this.camPitch = Math.max(-0.35, Math.min(1.1, this.camPitch + input.lookY * sens));
    input.lookX = input.lookY = 0;
    if (input.zoom) { this.camDist = Math.max(2.2, Math.min(9, this.camDist + input.zoom * 0.5)); input.zoom = 0; }
    // move relative to camera
    let mx = this.frozen ? 0 : input.mx, mz = this.frozen ? 0 : input.mz;
    const mag = Math.min(1, Math.hypot(mx, mz));
    const fwdYaw = this.camYaw + Math.PI; // camera looks toward this yaw
    const fx = Math.sin(fwdYaw), fz = Math.cos(fwdYaw);
    const rx = -fz, rz = fx;
    const dx = fx * mz + rx * mx, dz = fz * mz + rz * mx;
    const sprint = input.sprint && mag > 0.5;
    const target = mag * (sprint ? 7.2 : 3.4);
    this.speed += (target - this.speed) * Math.min(1, dt * (target > this.speed ? 6 : 10));
    if (mag > 0.05) {
      const want = Math.atan2(dx, dz);
      let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 12);
    }
    const vx = Math.sin(this.yaw) * this.speed, vz = Math.cos(this.yaw) * this.speed;
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += vx * dt; this.pos.z += vz * dt;
    this.spatial.collide(this.pos, 0.34, this.pos.y + 0.3);
    // water: do not walk into the lake / Montlake Cut
    if (opts.isWater && opts.isWater(this.pos.x, this.pos.z)) { this.pos.x = ox; this.pos.z = oz; }
    // world bounds
    if (opts.bounds) { const b = opts.bounds; this.pos.x = Math.max(b[0], Math.min(b[2], this.pos.x)); this.pos.z = Math.max(b[1], Math.min(b[3], this.pos.z)); }
    const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz);
    // jump / gravity
    const gy = opts.groundAt ? opts.groundAt(this.pos.x, this.pos.z, this.pos.y) : ground(this.pos.x, this.pos.z);
    if (take('jump') && this.onGround && !this.frozen) { this.vy = 5.2; this.onGround = false; }
    if (!this.onGround) { this.vy -= 16 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= gy) { this.pos.y = gy; this.onGround = true; this.vy = 0; } }
    else { this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 18); if (Math.abs(gy - this.pos.y) > 1.2) this.pos.y = gy; }
    // step phase by distance (stride ~1.4 m walking, longer sprinting)
    const strideLen = sprint ? 2.3 : 1.35;
    this.phase += moved / strideLen * Math.PI;
    this.stride += ((moved > 0.001 ? Math.min(1, this.speed / 3.4) : 0) - this.stride) * Math.min(1, dt * 8);
    if (!this.onGround) this.stride = 0.35;
    this.extra += dt;
    this.crowd.set(0, this.pos.x, this.pos.y, this.pos.z, this.yaw, 1, this.phase, this.stride, this.pose, this.extra);
    this.crowd.commit(1);
    this.shadow.position.set(this.pos.x, gy + 0.04, this.pos.z);
    this.updateCamera(camera, dt, sprint);
  }
  updateCamera(camera, dt, sprint) {
    const portrait = innerHeight > innerWidth;
    const baseFov = portrait ? 72 : 55;
    camera.fov += ((sprint ? baseFov + 6 : baseFov) - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
    const head = new THREE.Vector3(this.pos.x, this.pos.y + 1.55, this.pos.z);
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    const dir = new THREE.Vector3(Math.sin(this.camYaw) * cp, sp, Math.cos(this.camYaw) * cp);
    // over-the-shoulder offset to the right
    const right = new THREE.Vector3(-Math.cos(this.camYaw), 0, Math.sin(this.camYaw));
    const shoulder = head.clone().addScaledVector(right, -0.45);
    // pull in when blocked: march toward the camera position testing building walls
    let d = this.camDist;
    for (let t = 0.6; t <= this.camDist; t += 0.35) {
      const x = shoulder.x + dir.x * t, z = shoulder.z + dir.z * t, y = shoulder.y + dir.y * t;
      const bi = this.spatial.buildingAt(x, z);
      if (bi >= 0 && y < this.spatial.world.buildings[bi].y + this.spatial.world.buildings[bi].h) { d = Math.max(0.6, t - 0.4); break; }
      if (y < ground(x, z) + 0.3) { d = Math.max(0.6, t - 0.3); break; }
    }
    this.curDist = this.curDist === undefined ? d : this.curDist + (d - this.curDist) * Math.min(1, dt * (d < this.curDist ? 20 : 4));
    camera.position.copy(shoulder).addScaledVector(dir, this.curDist);
    const look = head.clone().addScaledVector(right, -0.45).addScaledVector(dir, -2);
    camera.lookAt(look);
  }
}
