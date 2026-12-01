import { input } from './state.js';
import { initAudio } from './audio.js';

let attached = false;

function updatePointerPosition(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
  input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
}

export function attachInput(canvas, onPause) {
  if (attached) return;
  attached = true;

  window.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    if (key === ' ' || key.startsWith('arrow')) event.preventDefault();
    if (key === 'escape') {
      onPause();
      return;
    }
    input.keys[key] = true;
    initAudio();
  });

  window.addEventListener('keyup', event => {
    input.keys[event.key.toLowerCase()] = false;
  });

  window.addEventListener('blur', () => {
    input.isShooting = false;
    input.isRightClicking = false;
    for (const key of Object.keys(input.keys)) input.keys[key] = false;
  });

  canvas.addEventListener('pointermove', event => updatePointerPosition(canvas, event));
  canvas.addEventListener('pointerdown', event => {
    updatePointerPosition(canvas, event);
    initAudio();
    if (event.button === 0) input.isShooting = true;
    if (event.button === 2) input.isRightClicking = true;
    try { canvas.setPointerCapture(event.pointerId); } catch { /* 部分瀏覽器不支援 */ }
  });

  // 在整個視窗監聽放開事件，避免滑鼠移出畫布後仍持續射擊。
  window.addEventListener('pointerup', event => {
    if (event.button === 0) input.isShooting = false;
    if (event.button === 2) input.isRightClicking = false;
  });

  canvas.addEventListener('contextmenu', event => event.preventDefault());
}
