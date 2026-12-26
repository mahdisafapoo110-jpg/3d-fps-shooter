import * as THREE from 'three';
import { createWorld } from './World.js';
import { DIFFICULTIES, WEAPONS } from '../config/weapons.js';
import { Minimap } from '../systems/Minimap.js';
import { UI } from '../ui/UI.js';

const ARENA_LIMIT = 51;
const PLAYER_RADIUS = 0.48;

export class Game {
  constructor() {
    this.container = document.getElementById('game-viewport');
    this.ui = new UI();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x080c16);
    this.scene.fog = new THREE.FogExp2(0x0b1220, 0.009);
    this.camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.1, 180);
    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(0, 1.68, 43);
    this.scene.add(this.camera);
    this.clock = new THREE.Clock();
    this.renderer = null;
    this.running = false;
    this.paused = false;
    this.started = false;
    this.keys = new Set();
    this.pitch = 0;
    this.yaw = 0;
    this.sensitivity = 0.002;
    this.score = 0;
    this.playerHealth = 100;
    this.lastShot = 0;
    this.damageCooldown = 0;
    this.audioContext = null;
    this.hitRay = new THREE.Raycaster();
    this.aiRay = new THREE.Raycaster();
    this.effects = [];
    this.match = null;
    this.enemyState = 'Idle';

    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      this.container.appendChild(this.renderer.domElement);
    } catch (error) {
      const box = document.getElementById('webgl-error');
      box.textContent = `مرورگر نتوانست WebGL را راه‌اندازی کند: ${error.message}`;
      box.classList.remove('hidden');
      throw error;
    }

    this.setupLighting();
    const world = createWorld(THREE, this.scene);
    this.colliders = world.colliders;
    this.minimap = new Minimap(document.getElementById('minimap'), world.mapBlocks);
    this.createWeaponView();
    this.bindEvents();
    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    this.animate();
  }

  setupLighting() {
    this.scene.add(new THREE.HemisphereLight(0x95c6ee, 0x151820, 1.15));
    const moon = new THREE.DirectionalLight(0x9dcfff, 2.4);
    moon.position.set(-25, 45, 28);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.left = -58;
    moon.shadow.camera.right = 58;
    moon.shadow.camera.top = 58;
    moon.shadow.camera.bottom = -58;
    this.scene.add(moon);
    const fill = new THREE.PointLight(0x194783, 95, 78);
    fill.position.set(0, 14, -5);
    this.scene.add(fill);
    const warm = new THREE.PointLight(0xd45024, 52, 48);
    warm.position.set(-23, 7, 20);
    this.scene.add(warm);
  }

  createWeaponView() {
    this.weaponView = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x202c38, metalness: 0.72, roughness: 0.32 });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x536d7c, metalness: 0.8, roughness: 0.26 });
    const glow = new THREE.MeshStandardMaterial({ color: 0x45e8ff, emissive: 0x168baa, emissiveIntensity: 1.8 });
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.62), dark);
    receiver.position.set(0, 0, 0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.48, 10), barrelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.045, -0.48);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.15), glow);
    sight.position.set(0, 0.14, -0.1);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.23), dark);
    stock.position.set(0, -0.17, 0.12);
    this.muzzle = new THREE.PointLight(0x38dfff, 0, 8);
    this.muzzle.position.set(0, 0.04, -0.8);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), glow);
    flash.position.copy(this.muzzle.position);
    flash.visible = false;
    this.weaponView.add(receiver, barrel, sight, stock, this.muzzle, flash);
    this.weaponFlash = flash;
    this.weaponView.position.set(0.32, -0.27, -0.56);
    this.camera.add(this.weaponView);
  }

  createEnemy() {
    const root = new THREE.Group();
    const armor = new THREE.MeshStandardMaterial({ color: 0x3c4656, metalness: 0.6, roughness: 0.36 });
    const accent = new THREE.MeshStandardMaterial({ color: 0x9d293d, emissive: 0x591326, emissiveIntensity: 1.1 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0x596878, metalness: 0.66, roughness: 0.3 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.94, 0.42), armor);
    torso.position.y = 1.22;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), headMat);
    head.position.y = 1.93;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.06), accent);
    visor.position.set(0, 1.98, -0.25);
    const legGeometry = new THREE.BoxGeometry(0.25, 0.68, 0.3);
    const leftLeg = new THREE.Mesh(legGeometry, armor);
    leftLeg.position.set(-0.2, 0.37, 0);
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 0.2;
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.7), accent);
    gun.position.set(0.48, 1.25, -0.36);
    root.add(torso, head, visor, leftLeg, rightLeg, gun);
    root.traverse((part) => {
      if (part.isMesh) {
        part.castShadow = true;
        part.userData.enemyPart = true;
      }
    });
    root.position.set(0, 0, 8);
    this.scene.add(root);
    this.enemy = {
      group: root,
      parts: [torso, head, visor, leftLeg, rightLeg, gun],
      health: 100,
      state: 'Patrol',
      patrolTarget: new THREE.Vector3(-19, 0, -18),
      lastSeen: new THREE.Vector3(0, 0, 36),
      visible: false,
      alert: 0,
      fireTimer: 1,
      reloadTimer: 0,
      ammo: 8,
      searchTimer: 0,
      strafeSide: 1,
      hitFlash: 0,
    };
    return this.enemy;
  }

  bindEvents() {
    document.getElementById('play-button').addEventListener('click', () => this.ui.showScreen('loadout-screen'));
    document.getElementById('weapons-button').addEventListener('click', () => this.ui.showScreen('loadout-screen'));
    document.getElementById('how-button').addEventListener('click', () => this.ui.showScreen('how-screen'));
    document.getElementById('settings-button').addEventListener('click', () => this.ui.showScreen('settings-screen'));
    document.getElementById('about-button').addEventListener('click', () => this.ui.showScreen('about-screen'));
    document.querySelectorAll('.back-button').forEach((button) => {
      button.addEventListener('click', () => this.ui.showScreen(button.dataset.screen));
    });
    document.getElementById('start-mission').addEventListener('click', () => this.startMatch());
    document.getElementById('resume-button').addEventListener('click', () => this.requestPointerLock());
    document.getElementById('restart-button').addEventListener('click', () => this.startMatch());
    document.getElementById('pause-restart').addEventListener('click', () => this.startMatch());
    document.getElementById('pause-menu').addEventListener('click', () => this.returnToMenu());
    document.getElementById('end-menu').addEventListener('click', () => this.returnToMenu());
    document.getElementById('sensitivity').addEventListener('input', (event) => {
      this.sensitivity = Number(event.target.value);
      document.getElementById('sensitivity-value').textContent = this.sensitivity.toFixed(4);
    });
    window.addEventListener('keydown', (event) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
      this.keys.add(event.code);
      if (event.repeat || !this.started || this.paused) return;
      if (event.code === 'Escape') this.pause();
      if (event.code === 'KeyR') this.reload();
      if (event.code === 'Digit1') this.selectWeapon(0);
      if (event.code === 'Digit2') this.selectWeapon(1);
      if (event.code === 'Space') this.shoot();
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    this.renderer.domElement.addEventListener('click', () => {
      if (this.started && !this.paused && document.pointerLockElement !== this.renderer.domElement) this.requestPointerLock();
      else if (this.started && !this.paused) this.shoot();
    });
    this.renderer.domElement.addEventListener('mousedown', (event) => {
      if (event.button === 0 && this.started && !this.paused && document.pointerLockElement === this.renderer.domElement) this.shoot();
    });
    document.addEventListener('mousemove', (event) => {
      if (!this.started || this.paused || document.pointerLockElement !== this.renderer.domElement) return;
      this.yaw -= event.movementX * this.sensitivity;
      this.pitch -= event.movementY * this.sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -1.42, 1.42);
      this.camera.rotation.set(this.pitch, this.yaw, 0);
    });
    document.addEventListener('pointerlockchange', () => {
      if (!this.started) return;
      if (document.pointerLockElement === this.renderer.domElement) {
        this.paused = false;
        this.ui.showScreen('');
        document.getElementById('lock-prompt').classList.add('hidden');
      } else if (!this.paused) {
        this.pause();
      }
    });
    document.addEventListener('pointerlockerror', () => this.ui.showToast('قفل ماوس ممکن نیست؛ روی بازی کلیک کن.'));
  }

  startMatch() {
    const first = document.getElementById('weapon-one').value;
    let second = document.getElementById('weapon-two').value;
    if (second === first) second = first === 'pulse' ? 'blaster' : 'pulse';
    this.match = {
      weaponIds: [first, second],
      weapons: [WEAPONS[first], WEAPONS[second]],
      ammo: [WEAPONS[first].magazineSize, WEAPONS[second].magazineSize],
      reserve: [WEAPONS[first].reserve, WEAPONS[second].reserve],
      selected: 0,
      reloading: false,
      reloadTimer: 0,
      difficulty: DIFFICULTIES[document.getElementById('difficulty').value],
    };
    this.disposeEnemy();
    this.score = 0;
    this.playerHealth = 100;
    this.pitch = 0;
    this.yaw = 0;
    this.camera.position.set(0, 1.68, 43);
    this.camera.rotation.set(0, this.yaw, 0);
    this.keys.clear();
    this.lastShot = 0;
    this.started = true;
    this.paused = false;
    this.enemy = this.createEnemy();
    this.ui.setScore(this.score);
    this.ui.updateHealth(this.playerHealth);
    this.updateAmmo();
    this.ui.setEnemyStatus('گشت‌زنی');
    this.ui.showHUD(true);
    this.ui.showScreen('');
    this.lockPrompt.classList.add('hidden');
    this.audioContext = this.audioContext || new (window.AudioContext || window.webkitAudioContext)();
    this.audioContext.resume();
    this.requestPointerLock();
  }

  get lockPrompt() {
    return document.getElementById('lock-prompt');
  }

  requestPointerLock() {
    const result = this.renderer.domElement.requestPointerLock();
    if (result?.catch) result.catch(() => this.ui.showToast('برای نشانه‌گیری روی صفحه کلیک کن.'));
    this.ui.showScreen('');
    this.paused = false;
  }

  pause() {
    if (!this.started) return;
    this.paused = true;
    this.ui.showScreen('pause-screen');
    this.lockPrompt.classList.add('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  returnToMenu() {
    this.started = false;
    this.paused = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.disposeEnemy();
    this.ui.showHUD(false);
    this.ui.showScreen('main-menu');
  }

  disposeEnemy() {
    if (!this.enemy) return;
    this.scene.remove(this.enemy.group);
    this.enemy.group.traverse((part) => {
      if (part.isMesh) {
        part.geometry.dispose();
        if (Array.isArray(part.material)) part.material.forEach((material) => material.dispose());
        else part.material.dispose();
      }
    });
    this.enemy = null;
  }

  selectWeapon(index) {
    if (!this.match || index < 0 || index > 1 || index === this.match.selected) return;
    this.match.selected = index;
    this.match.reloading = false;
    this.weaponView.children.forEach((part) => {
      if (part.material?.emissive) part.material.emissive.setHex(this.match.weapons[index].color);
    });
    this.updateAmmo();
    this.ui.showToast(this.match.weapons[index].name);
  }

  updateAmmo() {
    if (!this.match) return;
    const index = this.match.selected;
    this.ui.setAmmo(this.match.weapons[index], this.match.ammo[index], this.match.reserve[index], this.match.reloading);
  }

  reload() {
    if (!this.match || this.match.reloading) return;
    const index = this.match.selected;
    const weapon = this.match.weapons[index];
    if (this.match.ammo[index] === weapon.magazineSize || this.match.reserve[index] === 0) return;
    this.match.reloading = true;
    this.match.reloadTimer = weapon.reloadTime;
    this.updateAmmo();
  }

  shoot() {
    if (!this.started || this.paused || !this.match || this.match.reloading) return;
    const index = this.match.selected;
    const weapon = this.match.weapons[index];
    const now = this.clock.elapsedTime;
    if (now - this.lastShot < weapon.fireInterval) return;
    if (this.match.ammo[index] <= 0) {
      this.playTone(160, 0.055, 'square', 0.025);
      this.reload();
      return;
    }
    this.lastShot = now;
    this.match.ammo[index] -= 1;
    this.updateAmmo();
    this.weaponView.position.z = -0.47;
    this.muzzle.color.setHex(weapon.color);
    this.muzzle.intensity = 4;
    this.weaponFlash.visible = true;
    this.addTracer(this.camera.position, this.getAimEnd(weapon));
    this.playTone(weapon.id === 'pulse' ? 460 : 260, 0.09, 'sawtooth', 0.045);

    this.hitRay.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    this.hitRay.far = 85;
    const targets = [...this.colliders];
    if (this.enemy?.health > 0) targets.push(...this.enemy.parts);
    const hits = this.hitRay.intersectObjects(targets, false);
    if (hits.length && this.enemy?.health > 0 && hits[0].object.userData.enemyPart) {
      this.enemy.health = Math.max(0, this.enemy.health - weapon.damage);
      this.enemy.hitFlash = 0.13;
      this.enemy.alert = 1.8;
      this.enemy.lastSeen.copy(this.camera.position);
      this.enemy.visible = true;
      this.score += 10;
      this.ui.setScore(this.score);
      this.ui.showHit();
      this.spawnImpact(hits[0].point, weapon.color);
      if (this.enemy.health <= 0) this.finish(true);
    } else if (hits.length) {
      this.spawnImpact(hits[0].point, 0x76d9f4);
    }
  }

  getAimEnd(weapon) {
    const direction = new THREE.Vector3();
    this.camera.getWorldDirection(direction);
    direction.x += (Math.random() - 0.5) * weapon.spread;
    direction.y += (Math.random() - 0.5) * weapon.spread;
    return this.camera.position.clone().add(direction.normalize().multiplyScalar(15));
  }

  addTracer(start, end) {
    const geometry = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const material = new THREE.LineBasicMaterial({ color: this.match.weapons[this.match.selected].color, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geometry, material);
    this.scene.add(line);
    this.effects.push({ object: line, life: 0.065, maxLife: 0.065 });
  }

  spawnImpact(point, color) {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), material);
    mesh.position.copy(point);
    this.scene.add(mesh);
    this.effects.push({ object: mesh, life: 0.22, maxLife: 0.22 });
  }

  updateEffects(delta) {
    this.effects = this.effects.filter((effect) => {
      effect.life -= delta;
      if (effect.object.material) effect.object.material.opacity = Math.max(0, effect.life / effect.maxLife);
      if (effect.life <= 0) {
        this.scene.remove(effect.object);
        effect.object.geometry.dispose();
        effect.object.material.dispose();
        return false;
      }
      return true;
    });
    this.muzzle.intensity = Math.max(0, this.muzzle.intensity - delta * 38);
    if (this.muzzle.intensity <= 0.1) this.weaponFlash.visible = false;
  }

  playTone(frequency, duration, type, volume) {
    if (!this.audioContext) return;
    const oscillator = this.audioContext.createOscillator();
    const gain = this.audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(45, frequency * 0.48), this.audioContext.currentTime + duration);
    gain.gain.setValueAtTime(volume, this.audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(this.audioContext.destination);
    oscillator.start();
    oscillator.stop(this.audioContext.currentTime + duration);
  }

  collides(x, z, radius = PLAYER_RADIUS) {
    if (Math.abs(x) > ARENA_LIMIT || Math.abs(z) > ARENA_LIMIT) return true;
    return this.colliders.some((mesh) => {
      const halfX = mesh.scale.x / 2 + radius;
      const halfZ = mesh.scale.z / 2 + radius;
      return Math.abs(x - mesh.position.x) < halfX && Math.abs(z - mesh.position.z) < halfZ;
    });
  }

  updatePlayer(delta) {
    let forward = Number(this.keys.has('KeyW') || this.keys.has('ArrowUp')) - Number(this.keys.has('KeyS') || this.keys.has('ArrowDown'));
    let strafe = Number(this.keys.has('KeyD') || this.keys.has('ArrowRight')) - Number(this.keys.has('KeyA') || this.keys.has('ArrowLeft'));
    const length = Math.hypot(forward, strafe);
    if (length > 0) {
      forward /= length;
      strafe /= length;
    }
    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const speed = sprint ? 10.2 : 6.4;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const dx = (sin * forward + cos * strafe) * speed * delta;
    const dz = (cos * forward - sin * strafe) * speed * delta;
    const x = this.camera.position.x;
    const z = this.camera.position.z;
    if (!this.collides(x + dx, z)) this.camera.position.x += dx;
    if (!this.collides(this.camera.position.x, z + dz)) this.camera.position.z += dz;

    const moving = length > 0;
    const bob = moving ? Math.sin(this.clock.elapsedTime * (sprint ? 14 : 10)) * 0.025 : 0;
    this.camera.position.y = 1.68 + bob;
    this.weaponView.position.y = -0.27 + bob * 0.7;
    this.weaponView.position.z += (-0.56 - this.weaponView.position.z) * Math.min(1, delta * 12);

    if (this.match?.reloading) {
      this.match.reloadTimer -= delta;
      if (this.match.reloadTimer <= 0) {
        const index = this.match.selected;
        const weapon = this.match.weapons[index];
        const needed = weapon.magazineSize - this.match.ammo[index];
        const loaded = Math.min(needed, this.match.reserve[index]);
        this.match.ammo[index] += loaded;
        this.match.reserve[index] -= loaded;
        this.match.reloading = false;
        this.playTone(690, 0.07, 'triangle', 0.025);
        this.updateAmmo();
      }
    }
  }

  hasLineOfSight(from, to) {
    const start = from.clone();
    start.y += 1.15;
    const end = to.clone();
    end.y += 0.9;
    const direction = end.clone().sub(start);
    const distance = direction.length();
    direction.normalize();
    this.aiRay.set(start, direction);
    this.aiRay.far = distance;
    return this.aiRay.intersectObjects(this.colliders, false).length === 0;
  }

  moveEnemyToward(target, speed, delta) {
    const enemy = this.enemy;
    const position = enemy.group.position;
    const deltaX = target.x - position.x;
    const deltaZ = target.z - position.z;
    const distance = Math.hypot(deltaX, deltaZ);
    if (distance < 0.12) return distance;
    const moveX = deltaX / distance * speed * delta;
    const moveZ = deltaZ / distance * speed * delta;
    if (!this.collides(position.x + moveX, position.z, 0.52)) position.x += moveX;
    else if (!this.collides(position.x, position.z + moveZ, 0.52)) position.z += moveZ;
    else if (!this.collides(position.x + moveX * enemy.strafeSide, position.z + moveZ, 0.52)) {
      position.x += moveX * enemy.strafeSide;
      position.z += moveZ;
    }
    return distance;
  }

  updateEnemy(delta) {
    const enemy = this.enemy;
    if (!enemy || enemy.health <= 0) return;
    const playerPosition = this.camera.position;
    const dx = playerPosition.x - enemy.group.position.x;
    const dz = playerPosition.z - enemy.group.position.z;
    const distance = Math.hypot(dx, dz);
    enemy.visible = distance < 38 && this.hasLineOfSight(enemy.group.position, playerPosition);
    if (enemy.visible) {
      enemy.lastSeen.set(playerPosition.x, 0, playerPosition.z);
      enemy.alert = 2.6;
      enemy.group.rotation.y = Math.atan2(dx, dz) + Math.PI;
    } else {
      enemy.alert = Math.max(0, enemy.alert - delta);
    }
    if (enemy.hitFlash > 0) {
      enemy.hitFlash -= delta;
      enemy.parts[0].material.emissive.setHex(0x7d1422);
      if (enemy.hitFlash <= 0) enemy.parts[0].material.emissive.setHex(0x000000);
    }

    const config = this.match.difficulty;
    enemy.fireTimer -= delta;
    if (enemy.state === 'Reload') {
      enemy.reloadTimer -= delta;
      if (enemy.reloadTimer <= 0) {
        enemy.ammo = 8;
        enemy.state = enemy.visible ? 'Combat' : 'Search';
      }
    } else if (enemy.visible && enemy.alert > 0) {
      if (enemy.ammo <= 0) {
        enemy.state = 'Reload';
        enemy.reloadTimer = 1.35;
      } else if (distance > 12) {
        enemy.state = 'Chase';
        this.moveEnemyToward(playerPosition, 2.8, delta);
      } else if (distance < 5) {
        enemy.state = 'Take Cover';
        const awayX = -dx / Math.max(distance, 0.1);
        const awayZ = -dz / Math.max(distance, 0.1);
        this.moveEnemyToward(new THREE.Vector3(enemy.group.position.x + awayX * 5, 0, enemy.group.position.z + awayZ * 5), 2.2, delta);
      } else {
        enemy.state = 'Combat';
        enemy.strafeSide = Math.sin(this.clock.elapsedTime * 0.8) > 0 ? 1 : -1;
        const sideTarget = new THREE.Vector3(
          enemy.group.position.x + (dz / Math.max(distance, 0.1)) * enemy.strafeSide * 0.85,
          0,
          enemy.group.position.z - (dx / Math.max(distance, 0.1)) * enemy.strafeSide * 0.85,
        );
        this.moveEnemyToward(sideTarget, 1.35, delta);
        if (enemy.fireTimer <= 0) this.enemyShoot();
      }
    } else if (enemy.alert > 0) {
      enemy.state = 'Search';
      enemy.searchTimer += delta;
      this.moveEnemyToward(enemy.lastSeen, 2.2, delta);
      if (enemy.searchTimer > 5) {
        enemy.alert = 0;
        enemy.searchTimer = 0;
      }
    } else {
      enemy.state = 'Patrol';
      if (this.moveEnemyToward(enemy.patrolTarget, 1.6, delta) < 0.5) {
        enemy.patrolTarget.set((Math.random() - 0.5) * 72, 0, (Math.random() - 0.5) * 72);
        if (this.collides(enemy.patrolTarget.x, enemy.patrolTarget.z, 1)) enemy.patrolTarget.set(-20, 0, -18);
      }
      const toTarget = enemy.patrolTarget.clone().sub(enemy.group.position);
      enemy.group.rotation.y = Math.atan2(toTarget.x, toTarget.z) + Math.PI;
    }

    const stateLabels = { Patrol: 'گشت‌زنی', Search: 'جست‌وجو', Chase: 'تعقیب', Combat: 'درگیری', 'Take Cover': 'پناه‌گیری', Reload: 'تعویض خشاب' };
    this.ui.setEnemyStatus(stateLabels[enemy.state] || 'گشت‌زنی');
  }

  enemyShoot() {
    const enemy = this.enemy;
    if (!enemy || !enemy.visible || enemy.health <= 0) return;
    const start = enemy.group.position.clone();
    start.y = 1.5;
    const target = this.camera.position.clone();
    const distance = start.distanceTo(target);
    if (distance > 24 || !this.hasLineOfSight(start, target)) return;
    enemy.fireTimer = this.match.difficulty.fireInterval;
    enemy.ammo -= 1;
    this.minimap.ping(this.clock.elapsedTime);
    this.playTone(145, 0.11, 'square', 0.025);
    if (Math.random() < this.match.difficulty.accuracy) {
      this.playerHealth = Math.max(0, this.playerHealth - this.match.difficulty.damage);
      this.ui.updateHealth(this.playerHealth);
      this.ui.showDamage();
      this.damageCooldown = 0.4;
      if (this.playerHealth <= 0) this.finish(false);
    }
  }

  finish(won) {
    if (!this.started) return;
    this.started = false;
    this.paused = false;
    if (document.pointerLockElement) document.exitPointerLock();
    if (won && this.enemy) {
      this.enemy.state = 'Dead';
      this.enemy.group.rotation.x = -Math.PI / 2;
      this.enemy.group.position.y = 0.15;
    }
    this.ui.showEnd(won, this.score);
  }

  update(delta) {
    if (this.started && !this.paused) {
      this.updatePlayer(delta);
      this.updateEnemy(delta);
      this.minimap.update(this.camera.position, this.enemy, this.yaw, this.clock.elapsedTime);
    }
    this.updateEffects(delta);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const delta = Math.min(this.clock.getDelta(), 0.05);
    this.update(delta);
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
