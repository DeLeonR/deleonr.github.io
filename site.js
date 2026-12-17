setTimeout(() => document.querySelector("header strong").classList.add("faded"), 5000);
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
  }
}
theme.onclick = () => {
  const { day, end } = localPeriod();
  overrideUntil = document.body.classList.contains('light') === day ? end : 0;
  try { localStorage.setItem('themeOverrideUntil', String(overrideUntil)); } catch {}
  syncTheme();
};

let motionPaused = false;
const dialog = document.querySelector('dialog');
if (dialog) {
  const form = document.querySelector('form');
  const submit = form.querySelector('[type=submit]');
  const statusText = form.querySelector('output');
  const log = dialog.querySelector('#conversation');
  const next = form.querySelector('#next');
  const restart = form.querySelector('#restart');
  const heading = dialog.querySelector('#heading');
  const fields = ['name', 'email', 'message'].map(key => form.elements[key]);
  const questions = [
    'Hi! I can help you send a message. What’s your name?',
    'What email address should replies go to?',
    'What would you like to say?'
  ];
  let chatting = false;
  let step = 0;
  let sent = false;

  function bubble(text, stepIndex = -1) {
    const item = document.createElement(stepIndex >= 0 ? 'button' : 'p');
    item.textContent = text;
    if (stepIndex >= 0) {
      item.type = 'button';
      item.setAttribute('aria-label', 'Edit ' + fields[stepIndex].name + ': ' + text);
      item.onclick = () => render(stepIndex);
      item.disabled = submit.disabled;
    }
    log.append(item);
  }

  const tasks = dialog.querySelector('#tasks');
  const menu = dialog.querySelector('#menu');
  const compose = tasks.querySelector('#compose');
  const appearance = tasks.querySelector('#appearance');
  const motion = tasks.querySelector('#motion');
  const history = tasks.querySelector('#history');
  const ask = tasks.querySelector('#ask');
  const send = tasks.querySelector('#ask-send');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function suggestions() {
    compose.textContent = fields.some(field => field.value) ? 'Resume draft' : 'Send a message';
    appearance.textContent = document.body.classList.contains('light') ? 'Dark mode' : 'Light mode';
    motion.hidden = reduced.matches;
    motion.textContent = motionPaused ? 'Resume motion' : 'Pause motion';
  }

  function showTasks() {
    chatting = true;
    dialog.classList.add('chatting');
    heading.textContent = 'Site assistant';
    form.hidden = log.hidden = menu.hidden = true;
    tasks.hidden = false;
    suggestions();
    ask.focus();
    history.scrollTop = history.scrollHeight;
  }
  menu.onclick = showTasks;

  function addLine(text, visitor = false) {
    const line = document.createElement('p');
    line.textContent = text;
    if (visitor) line.className = 'visitor';
    history.append(line);
    history.scrollTop = history.scrollHeight;
  }

  function startMessage() {
    if (sent) restart.click();
    else render(step);
  }

  function respond(text) {
    addLine(text, true);
    const q = text.toLowerCase();
    if (/\b(send|leave|write|compose|resume)\b.*\b(email|message|note|draft)\b|^(contact|email|message)\b/.test(q)) {
      addLine('I’ll help you prepare it. You’ll review it before sending.');
      startMessage();
      return;
    }
    if (/\b(why|when|automatic|schedule)\b/.test(q) && /theme|light|dark|mode/.test(q)) {
      addLine('Light mode starts at 7 AM and dark mode at 7 PM, using your local time. Manual changes last until the next switch.');
    } else if (/\b(contact|reach|email|message|touch)\b/.test(q)) {
      addLine('Use the envelope for the full form, or type “send a message” and I’ll guide you through it.');
    } else if (/who (runs|owns|made|built)|about (you|this)|what is this|who are you/.test(q)) {
      addLine('This is DELE0N’s personal site. I’m a guided assistant. I can help you reach the owner or adjust the page.');
    } else if (/\b(dark|light|darker|lighter|theme|night mode|day mode)\b/.test(q)) {
      const light = document.body.classList.contains('light');
      const target = /dark|night/.test(q) ? false : /light|day/.test(q) ? true : !light;
      if (target !== light) theme.click();
      addLine(target ? 'Light mode is on.' : 'Dark mode is on.');
    } else if (/\b(pause|stop|resume|restart|freeze|play)\b/.test(q)) {
      motionPaused = !/resume|restart|play/.test(q);
      addLine(reduced.matches ? 'Your device has reduced motion enabled.' :
        motionPaused ? 'The horizon will stay still.' : 'The horizon will move again when you close the chat.');
    } else if (/\b(hi|hello|hey|help|options)\b|what can you do|how does this/.test(q)) {
      addLine('I can help you send a message, change the theme or pause the background. Try “make it darker” or “when does light mode start?”');
    } else {
      addLine('I only know about this site. Would you like to ask the owner? You can review your question before sending.');
      if (!fields[2].value) {
        const forward = document.createElement('button');
        forward.textContent = 'Use as message';
        forward.onclick = () => {
          if (fields[2].value) return startMessage();
          sent = false;
          statusText.textContent = '';
          fields[2].value = text;
          render(0);
        };
        history.append(forward);
      }
    }
    suggestions();
    history.scrollTop = history.scrollHeight;
    ask.focus();
  }

  tasks.querySelectorAll('#suggestions button').forEach(button => {
    button.onclick = () => respond(button.textContent);
  });
  ask.oninput = () => {
    send.disabled = !ask.value.trim();
    ask.style.height = 'auto';
    ask.style.height = ask.scrollHeight + 2 + 'px';
  };
  send.onclick = () => {
    const text = ask.value.trim();
    if (!text) return;
    ask.value = '';
    ask.oninput();
    respond(text);
  };
  ask.onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      send.click();
    }
  };

  function render(index) {
    tasks.hidden = true;
    form.hidden = false;
    menu.hidden = !chatting || submit.disabled;
    step = index;
    const reviewing = step === fields.length;
    log.replaceChildren();
    log.hidden = !chatting;
    dialog.classList.toggle('chatting', chatting);
    heading.textContent = chatting ? 'Site assistant' : 'Send a message.';
    fields.forEach((field, i) => {
      field.closest('label').hidden = chatting && (i !== step || sent);
      field.disabled = chatting && !reviewing && i !== step;
      if (!chatting || sent || i > step) return;
      bubble(questions[i]);
      if (i < step) bubble(field.value, i);
    });
    if (chatting && reviewing && !sent) {
      bubble('Ready to send? Tap any reply to edit it first.');
    }
    next.hidden = !chatting || reviewing;
    next.textContent = step === 2 ? 'Review message →' : 'Continue →';
    submit.hidden = chatting && (!reviewing || sent);
    restart.hidden = !chatting || !sent;
    if (chatting && dialog.open) {
      (sent ? restart : reviewing ? submit : fields[step]).focus();
      log.scrollTop = log.scrollHeight;
    }
  }

  function openContact(chat) {
    chatting = chat;
    if (!chat) {
      step = 0;
      sent = false;
    }
    if (chat && !submit.disabled) showTasks();
    else render(step);
    dialog.showModal();
    if (!tasks.hidden) ask.focus();
    updateMotion();
  }
  document.querySelector('#contact').onclick = () => openContact(false);
  document.querySelector('#chat').onclick = () => openContact(true);
  restart.onclick = () => {
    sent = false;
    statusText.textContent = '';
    render(0);
  };
  next.onclick = () => {
    const field = fields[step];
    field.value = field.value.trim();
    if (field.reportValidity()) render(step + 1);
  };
  form.addEventListener('keydown', event => {
    if (chatting && event.key === 'Enter' && !event.isComposing && fields.slice(0, 2).includes(event.target)) {
      event.preventDefault();
      next.click();
    }
  });
  document.querySelector('#close').onclick = () => dialog.close();
  form.oninput = () => {
    form.elements.message.setCustomValidity('');
    statusText.textContent = '';
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (form.hidden) return;
    if (chatting && (step !== fields.length || sent)) return;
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
    menu.hidden = true;
    fields.forEach(field => field.readOnly = true);
    log.querySelectorAll('button').forEach(button => button.disabled = true);
    statusText.textContent = 'Sending…';
    try {
      const response = await fetch(form.action, {
        method: 'POST', body: data, signal: controller.signal,
        headers: { Accept: 'application/json' }
      });
      if (!response.ok || !(await response.json()).success) throw new Error();
      if ([...data].every(([key, value]) => form.elements[key].value === value)) form.reset();
      sent = chatting;
      statusText.textContent = 'Thanks! Your message was sent.';
    } catch {
      statusText.textContent = 'Couldn’t confirm delivery. Your message is still here. Please try again.';
    } finally {
      clearTimeout(timer);
      submit.disabled = false;
      fields.forEach(field => field.readOnly = false);
      if (chatting) render(step);
    }
  };
}

function updateMotion() {
  document.body.classList.toggle('paused', motionPaused || document.hidden || Boolean(dialog?.open));
}
document.addEventListener('visibilitychange', updateMotion);
dialog?.addEventListener('close', updateMotion);
updateMotion();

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
