export class UI {
  constructor() {
    this.screens = [...document.querySelectorAll('.screen')];
    this.hud = document.getElementById('hud');
    this.toastTimer = 0;
  }

  showScreen(id) {
    this.screens.forEach((screen) => screen.classList.toggle('active', screen.id === id));
  }

  showHUD(visible) {
    this.hud.classList.toggle('hidden', !visible);
  }

  updateHealth(health) {
    document.getElementById('health-number').textContent = Math.ceil(health);
    document.getElementById('health-bar').style.width = `${Math.max(0, health)}%`;
  }

  setAmmo(weapon, ammo, reserve, reloading) {
    document.getElementById('weapon-name').textContent = weapon.name.toUpperCase();
    document.getElementById('ammo-mag').textContent = ammo;
    document.getElementById('ammo-reserve').textContent = reserve;
    document.getElementById('reload-label').textContent = reloading ? 'در حال تعویض خشاب…' : 'خشاب آماده';
  }

  setScore(score) {
    document.getElementById('score').textContent = String(score).padStart(4, '0');
  }

  setEnemyStatus(status) {
    document.getElementById('enemy-status').textContent = status;
  }

  showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 1400);
  }

  showHit() {
    const marker = document.getElementById('hit-marker');
    marker.classList.remove('hit');
    void marker.offsetWidth;
    marker.classList.add('hit');
  }

  showDamage() {
    const flash = document.getElementById('damage-flash');
    flash.classList.remove('active');
    void flash.offsetWidth;
    flash.classList.add('active');
  }

  showEnd(won, score) {
    document.getElementById('end-title').textContent = won ? 'منطقه پاک‌سازی شد' : 'ارتباط قطع شد';
    document.getElementById('end-message').textContent = won
      ? 'حریف از کار افتاد. عملیات با موفقیت انجام شد.'
      : 'سلامتی شما به پایان رسید. دوباره آمادهٔ عملیات شوید.';
    document.getElementById('final-score').textContent = String(score).padStart(4, '0');
    this.showScreen('end-screen');
    this.showHUD(false);
  }
}
