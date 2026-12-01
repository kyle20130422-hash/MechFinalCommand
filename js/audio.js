let audioCtx = null;

export function initAudio() {
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (error) {
    console.warn('音效系統無法啟動：', error);
  }
}

export function playTone(freq, type, duration, volume = 0.1) {
  if (!audioCtx) return;
  try {
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioCtx.destination);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + duration);
  } catch (error) {
    console.warn('播放音效失敗：', error);
  }
}

export const sfxShoot = () => playTone(800, 'square', 0.05, 0.05);
export const sfxHit = () => playTone(200, 'sawtooth', 0.1, 0.1);
export const sfxDash = () => playTone(600, 'triangle', 0.1, 0.08);
export const sfxHeal = () => playTone(1000, 'sine', 0.15, 0.1);
export const sfxBossHit = () => playTone(150, 'square', 0.15, 0.12);
export const sfxBossDefeat = () => playTone(50, 'sawtooth', 0.5, 0.2);
export const sfxShockwave = () => playTone(90, 'sine', 0.35, 0.08);
