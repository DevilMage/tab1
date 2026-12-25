/* Звуковые эффекты симулятора: перегорание компонентов, лопанье лампы.

   Публичный API:
     getAudioCtx()      — ленивая инициализация AudioContext
     playBurnSound()    — треск перегорания
     playLampPopSound() — «поп» лампы
     setEnabled(bool)   — вкл/выкл звук
     resume()           — разблокировать контекст (вызывается по клику)
*/
(function () {
  'use strict';

  window.SchematicApp = window.SchematicApp || {};

  let audioCtx = null;
  let soundEnabled = true;

  function getAudioCtx() {
    if (!audioCtx) {
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { return null; }
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function setEnabled(v) { soundEnabled = !!v; }
  function isEnabled() { return soundEnabled; }

  function playBurnSound() {
    if (!soundEnabled) return;
    const ac = getAudioCtx(); if (!ac) return;
    const t0 = ac.currentTime;
    const dur = 0.6;
    const buf = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 1.8) * (0.5 + 0.5 * Math.sin(t * 60));
    }
    const src = ac.createBufferSource(); src.buffer = buf;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 800;
    const g = ac.createGain(); g.gain.value = 0.45;
    src.connect(hp).connect(g).connect(ac.destination);
    src.start(t0);
  }

  function playLampPopSound() {
    if (!soundEnabled) return;
    const ac = getAudioCtx(); if (!ac) return;
    const t0 = ac.currentTime;
    const o1 = ac.createOscillator();
    o1.type = 'triangle';
    o1.frequency.setValueAtTime(2600, t0);
    o1.frequency.exponentialRampToValueAtTime(900, t0 + 0.18);
    const g1 = ac.createGain();
    g1.gain.setValueAtTime(0.28, t0);
    g1.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
    o1.connect(g1).connect(ac.destination);
    o1.start(t0); o1.stop(t0 + 0.3);

    const o2 = ac.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(4200, t0);
    o2.frequency.exponentialRampToValueAtTime(1500, t0 + 0.12);
    const g2 = ac.createGain();
    g2.gain.setValueAtTime(0.15, t0);
    g2.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
    o2.connect(g2).connect(ac.destination);
    o2.start(t0); o2.stop(t0 + 0.18);
  }

  window.SchematicApp.audio = {
    getAudioCtx,
    playBurnSound,
    playLampPopSound,
    setEnabled,
    isEnabled
  };
})();