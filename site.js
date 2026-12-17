const theme = document.querySelector('#theme');
function setTheme(light) {
  document.body.classList.toggle('light', light);
  theme.setAttribute('aria-pressed', String(light));
}
// A manual choice is valid only for the current local day or night.
function localPeriod() {
  const now = new Date();
  const hour = now.getHours();
  const day = hour >= 7 && hour < 19;
  const end = new Date(now);
  end.setHours(day ? 19 : hour < 7 ? 7 : 31, 0, 0, 0);
  return { day, end: end.getTime() };
}

let overrideUntil;
try { overrideUntil = Number(localStorage.getItem('themeOverrideUntil')); } catch {}
function syncTheme() {
  const { day, end } = localPeriod();
  const light = overrideUntil === end ? !day : day;
  if (theme.getAttribute('aria-pressed') !== String(light)) {
    setTheme(light);
    draw(performance.now());
  }
}
theme.onclick = () => {
  const { day, end } = localPeriod();
  overrideUntil = document.body.classList.contains('light') === day ? end : 0;
  try { localStorage.setItem('themeOverrideUntil', String(overrideUntil)); } catch {}
  syncTheme();
};

const dialog = document.querySelector('dialog');
if (dialog) {
  const form = document.querySelector('form');
  const submit = form.querySelector('button');
  const statusText = form.querySelector('output');
  document.querySelector('#contact').onclick = () => dialog.showModal();
  document.querySelector('#close').onclick = () => dialog.close();
  form.oninput = () => {
    form.elements.message.setCustomValidity('');
    statusText.textContent = '';
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled || form.elements.botcheck.checked) return;
    if (!form.elements.message.value.trim()) {
      form.elements.message.setCustomValidity('Please enter a message.');
      form.reportValidity();
      return;
    }
    const data = new FormData(form);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    submit.disabled = true;
    statusText.textContent = 'Sending…';
    try {
      const response = await fetch(form.action, {
        method: 'POST', body: data, signal: controller.signal,
        headers: { Accept: 'application/json' }
      });
      if (!response.ok || !(await response.json()).success) throw new Error();
      if ([...data].every(([key, value]) => form.elements[key].value === value)) form.reset();
      statusText.textContent = 'Thanks! Your message was sent.';
    } catch {
      statusText.textContent = 'Couldn’t confirm delivery. Your message is still here. Please try again.';
    } finally {
      clearTimeout(timer);
      submit.disabled = false;
    }
  };
}

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let frame;
function draw(time) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const phase = reduced.matches ? 0 : time / 4600;
  ctx.clearRect(0, 0, w, h);
  const light = document.body.classList.contains('light');
  const fade = ctx.createLinearGradient(0, 0, w, 0);
  const edge = light ? '#00000055' : '#ffffff66';
  const gap = .5 - document.querySelector('main img').clientWidth / (2*w);
  fade.addColorStop(0, edge);
  fade.addColorStop(gap, 'transparent');
  fade.addColorStop(1-gap, 'transparent');
  fade.addColorStop(1, edge);
  ctx.strokeStyle = fade;
  const amplitude = Math.min(w, h) * .014;
  ctx.beginPath();
  for (let x = 0; x <= w + 2; x += 3) {
    ctx.lineTo(x, h / 2 + amplitude * Math.sin(2 * Math.PI * x / w + phase));
  }
  ctx.stroke();
}
function animate(time) {
  draw(time);
  if (!reduced.matches) frame = requestAnimationFrame(animate);
}
function resize() {
  cancelAnimationFrame(frame);
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = canvas.clientWidth * ratio;
  canvas.height = canvas.clientHeight * ratio;
  ctx.scale(ratio, ratio);
  animate(performance.now());
}
window.addEventListener('resize', resize);
reduced.addEventListener('change', resize);
resize();

syncTheme();
document.addEventListener('visibilitychange', syncTheme);
window.addEventListener('pageshow', syncTheme);
// Recheck at each minute boundary to follow clock and time zone changes.
function scheduleTheme() {
  setTimeout(() => {
    syncTheme();
    scheduleTheme();
  }, 60000 - Date.now() % 60000);
}
scheduleTheme();

// Public site identifier from Cloudflare Web Analytics, never an API key.
const analyticsToken = '';
if (analyticsToken && location.hostname === 'dele0n.com' &&
    !navigator.globalPrivacyControl && navigator.doNotTrack !== '1' &&
    !document.querySelector('[data-cf-beacon]')) {
  const beacon = document.createElement('script');
  beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  beacon.dataset.cfBeacon = JSON.stringify({ token: analyticsToken });
  document.head.append(beacon);
}
