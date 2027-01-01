const KEY = 'ffhub-interface-sounds';
let context;

export function isSoundEnabled() {
  try { return localStorage.getItem(KEY) === 'on'; } catch { return false; }
}

export function setSoundEnabled(enabled) {
  try { localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch { /* Storage can be unavailable in private browsing. */ }
  if (enabled) playTone('toggle');
}

function playTone(kind = 'tap') {
  if (!isSoundEnabled()) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    context ||= new AudioContextClass();
    if (context.state === 'suspended') context.resume().catch(() => {});
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    const frequency = kind === 'toggle' ? 720 : 480;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.22, now + 0.045);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.1);
  } catch { /* Audio is an optional enhancement, never a blocker. */ }
}

// A restrained UI tick. Audio remains off until the visitor opts in.
document.addEventListener('click', (event) => {
  if (event.target.closest('.sound-toggle')) return;
  if (event.target.closest('button, .btn, .nav-link, .drawer__link, .brand-chip, .card a')) playTone();
}, { passive: true });
