// One context per document. All telephone sounds share a cancellable gain bus.
const rows = [697, 770, 852, 941];
const columns = [1209, 1336, 1477];
let context, bus, noise;
let enabled = false;
let speaking = false;

function unlock() {
  if (!enabled) return;
  try {
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      context = new Audio();
      noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.09), context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  } catch { /* Audio may be blocked by the browser. */ }
}

for (const event of ['pointerdown', 'keydown', 'touchend']) {
  document.addEventListener(event, unlock, { capture: true, passive: true });
}

export function silence() {
  if (speaking) {
    window.speechSynthesis?.cancel();
    speaking = false;
  }
  if (!bus) return;
  const previous = bus;
  previous.gain.setTargetAtTime(0, context.currentTime, 0.003);
  setTimeout(() => previous.disconnect(), 30);
  bus = null;
}

export function setSound(on) {
  enabled = on;
  if (!on) silence();
}

// Short attack and release keep both sine waves audible without edge clicks.
function tone(frequencies, at, duration, level) {
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(level, at + 0.008);
  envelope.gain.setValueAtTime(level, at + duration - 0.016);
  envelope.gain.linearRampToValueAtTime(0, at + duration);
  envelope.connect(bus);
  for (const frequency of frequencies) {
    const oscillator = context.createOscillator();
    oscillator.frequency.value = frequency;
    oscillator.connect(envelope);
    oscillator.start(at);
    oscillator.stop(at + duration);
  }
}

// A filtered impact and a lower, damped body resonance.
function knock(at, frequency, level) {
  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(level, at);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + 0.075);
  source.connect(filter).connect(envelope).connect(bus);
  source.start(at);
  tone([180, 284], at, 0.038, level * 0.12);
}

export function play(effect, index) {
  if (!enabled) return;
  unlock();
  if (!context || !noise) return;
  try {
    if (!bus) {
      bus = context.createGain();
      bus.connect(context.destination);
    }
    const now = context.currentTime;
    switch (effect) {
      case 'key':
        knock(now, 2100, 0.095);
        tone([rows[Math.floor(index / 3)], columns[index % 3]], now + 0.012, 0.115, 0.026);
        break;
      case 'lift':
        knock(now, 630, 0.18);
        knock(now + 0.046, 1700, 0.08);
        break;
      case 'ready':
        tone([350, 440], now + 0.09, 8, 0.017);
        break;
      case 'busy':
        for (const offset of [0.19, 0.89]) tone([480, 620], now + offset, 0.35, 0.023);
        break;
      case 'hang':
        knock(now, 420, 0.24);
        knock(now + 0.054, 1550, 0.16);
        break;
      case 'message':
        tone([880, 1320], now, 0.09, 0.014);
        break;
    }
  } catch { /* A suspended or unavailable device must never prevent dialing. */ }
}

export function announce(ext, title) {
  if (!enabled || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  try {
    const voices = speechSynthesis.getVoices();
    const chinese = voices.find(v => /^zh[-_]CN/i.test(v.lang))
      || voices.find(v => /^zh/i.test(v.lang));
    if (voices.length && !chinese) return;
    const digits = ext.replace(/\d/g, n => '零一二三四五六七八九'[n]);
    const message = new SpeechSynthesisUtterance('分机' + digits + '，正在为您转接，' + title);
    message.lang = 'zh-CN';
    if (chinese) message.voice = chinese;
    message.volume = 0.45;
    message.onend = message.onerror = () => { speaking = false; };
    speaking = true;
    speechSynthesis.speak(message);
  } catch { /* Speech synthesis is optional. */ }
}

window.addEventListener('pagehide', silence);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) silence();
});
