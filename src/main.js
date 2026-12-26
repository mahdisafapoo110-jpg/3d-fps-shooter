import { Game } from './game/Game.js';
import './style.css';

try {
  new Game();
} catch (error) {
  console.error('Game initialization failed:', error);
  const message = document.getElementById('webgl-error');
  message.textContent ||= 'بازی راه‌اندازی نشد. لطفاً از مرورگر به‌روز با پشتیبانی WebGL استفاده کن.';
  message.classList.remove('hidden');
}
