setTimeout(() => document.querySelector("header strong, main strong").classList.add("faded"), 5000);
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
  const history = tasks.querySelector('#history');
  const ask = tasks.querySelector('#ask');
  const send = tasks.querySelector('#ask-send');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function suggestions() {
    compose.textContent = fields.some(field => field.value) ? 'Resume draft' : 'Send a message';
  }

  function showTasks() {
    chatting = true;
    dialog.classList.add('chatting');
    heading.textContent = 'Assistant';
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

  const endpoint = document.querySelector('meta[name="assistant-endpoint"]')?.content;
  let waiting = false;

  async function lookup(question) {
    if (!endpoint) return null;
    waiting = true;
    send.disabled = true;
    const pending = document.createElement('p');
    pending.textContent = 'Checking…';
    history.append(pending);
    history.scrollTop = history.scrollHeight;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
        signal: AbortSignal.timeout(4000)
      });
      if (!response.ok) return undefined;
      const { answer } = await response.json();
      return typeof answer === 'string' ? answer.trim() : null;
    } catch {
      return undefined;
    } finally {
      pending.remove();
      waiting = false;
      send.disabled = waiting || !ask.value.trim();
    }
  }

  // Public site guidance only. Personal answers belong in the private service.
  const guidance = [
    [/^(hi|hey|hello|good (morning|afternoon|evening)|how are you)$/, 'Hello!'],
    [/^(help|options|what can (i ask|you do|you help with)|how does this work|what do you do)$/,
      'I can check your local time, explain the site and help you contact the owner.'],
    [/^(thanks|thank you)( so much| very much)?$|^cheers$/, 'You’re welcome!'],
    [/^(bye|goodbye|see you|take care)$/, 'Take care!'],
    [/\b(are you|is this|am i (talking|speaking|chatting) (to|with)) (really |actually )?(an? )?(real|human|person|bot|chatbot|robot|ai|automated)\b|^who are you$/,
      'I’m an automated assistant.'],
    [/\b(how (do you|does (this|the) (chat|assistant)) work|where do your answers come from|can you (browse|search the web))\b/,
      'I match your question to prepared answers. I can’t search the web or speak for the owner.'],
    [/\b(disappear|vanish|fade|bring back|show again)\w*\b.*\b(wordmark|letters|text|dele0n)\b|\b(wordmark|letters|text|dele0n)\b.*\b(disappear|vanish|fade|go|hidden)\w*\b/,
      'The letters fade after five seconds. Hover just below the lion to reveal them again, or reload the page to replay the animation.'],
    [/\b(logo|lion|wordmark|zero|geometric animal)\b|what animal is (this|that|the logo)|what does dele0n (mean|stand for)|is (that|it) (a )?0/,
      'The logo is a geometric lion. DELE0N uses a zero in place of the letter O, just like the address dele0n.com.'],
    [/\b(who (runs|owns|made|built|created|is behind) (this|the) (site|website|page)|about (you|this site|this website)$|what is this( site| page| website)?( about)?$|what is dele0n$|who is dele0n$)\b/,
      'This is DELE0N’s personal site. You can use the chat to ask about the page or leave a message for the owner.'],
    [/\b(edit|review|correct|change)\b.*\b(reply|message|email|name|draft|typo)\b|before (i )?send(ing)?$/,
      'Before sending, choose “Review message” and tap the reply you want to edit. Once sent, a message can’t be changed here.'],
    [/\b(draft|save my message|continue later)\b/,
      'Close the chat and reopen it on this page to resume a draft. Reloading the page clears it.'],
    [/\b(anonymous|anonymously|without (an? |my )?email|why.*email|what (details|information|info).*need|need (an? |my )?email)\b/,
      'The form requires a name, an email address for replies, and your message. Please leave out passwords and sensitive details.'],
    [/\b(privacy|private|stored|saved|chat history|see my (chat|message)|receives? my|automatically sent|sent automatically|automatically send|web3forms|where does my message go)\b/,
      'Typing here doesn’t send a message to the owner. When you confirm “Send message”, Web3Forms forwards your name, email and message.'],
    [/\b(attach|attachments?|upload|send a file)\b/,
      'The form accepts text only. You can paste a link to a file you want to share.'],
    [/\b(response time|hear back|how (long|soon|fast).*reply|when.*(respond|reply))\b/,
      'There’s no promised reply time. Include your deadline and time zone if timing matters.'],
    [/\b(quote|estimate|pricing|prices?|rates?|fees?|budget|costs?|how much.*charge|what do you charge)\b/,
      'To request an estimate, choose “Send a message” and describe the work, deadline and any budget you have in mind.'],
    [/\b(schedule|arrange|book|set up)\b.*\b(call|meeting|appointment|time)\b|\b(can we (talk|meet)|schedule a chat)\b/,
      'I can’t book a meeting here. Send the owner a few possible times, your time zone and what you’d like to discuss.'],
    [/\b(portfolio|work samples|past projects|examples of (your|previous) work|see your work)\b/,
      'This page doesn’t list past work. Choose “Send a message” and mention the kind of examples you’d like to see.'],
    [/\b(freelanc(e|ing)|collaborate|collaboration|hire you|work together|taking (on )?new clients|available for|start a project|project inquiry)\b/,
      'The owner can confirm availability. Choose “Send a message” and share your goal, timeline and what you need help with.'],
    [/\b(get in touch|reach (you|out|the owner)|contact (you|the owner)|how (do|can) i (send|leave|write|email|message)|talk to (someone|a human|the owner))\b/,
      'Choose “Send a message”. I’ll ask for your name, email and message, then show you a preview before you send it.'],
    [/\b(how.*(pause|stop|resume)|moving lines|background animation|reduced motion)\b/,
      'The horizon pauses while the chat is open. Type “pause animation” to keep it still or “resume animation” to let it move again.'],
    [/\b(how|when|why|automatic|automatically|schedule|what time)\b.*\b(theme|light|dark|mode)\b|theme schedule/,
      'Light mode starts at 7 AM and dark mode at 7 PM in your local time. The top-right button changes the theme until the next switch.']
  ];

  function offerLocation() {
    if (!navigator.geolocation || !window.isSecureContext) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Show my approximate coordinates here';
    button.onclick = () => {
      button.disabled = true;
      button.textContent = 'Checking location…';
      const finish = message => {
        button.remove();
        addLine(message);
      };
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        finish(`Your browser estimates latitude ${coords.latitude.toFixed(2)}, longitude ${coords.longitude.toFixed(2)}. This site keeps the result in this chat.`);
      }, error => {
        finish(error.code === 1
          ? 'Location access is off. You can keep chatting without it.'
          : 'Your browser couldn’t locate you right now.');
      }, { timeout: 10000, enableHighAccuracy: false });
    };
    history.append(button);
    history.scrollTop = history.scrollHeight;
  }

  function answerVisitorQuestion(question) {
    const q = question.replace(/^(can you |could you )?(tell me |show me |do you know )?/, '')
      .replace(/^whats /, 'what is ').replace(/ (right now|now|here)$/, '');
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const now = new Date();
    if (/^(what time (is it|it is)|what is (my |the )?(current |local )?time|(the |my )?(local |current )?time)( for me| in my time zone)?$/.test(q)) {
      const time = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      addLine(`It’s ${time} on your device${zone ? ' (' + zone + ')' : ''}.`);
    } else if (/^(date|today|todays date|what is (today|todays date|the date|the date today|the current date)|what (day|date|day of the week) is (it|today|it today))$/.test(q)) {
      addLine(`Today is ${now.toLocaleDateString('en-US', { dateStyle: 'full' })}.`);
    } else if (/^((what is )?(my |the )?time ?zone|(what|which) time ?zone am i in)$/.test(q)) {
      addLine(zone ? `Your browser’s time zone is ${zone}.` : 'Your browser didn’t report a time zone.');
    } else if (/^(where (am i|i am|im)( visiting from| connecting from| browsing from| located| from)?|(what is |find |check )?my (current )?location|(what|which) (city|country) am i (in|visiting from))$/.test(q)) {
      addLine((zone ? `Your browser uses the ${zone} time zone. ` : '') +
        'A time zone alone can’t tell me your city or country.');
      offerLocation();
    } else {
      return false;
    }
    return true;
  }

  async function respond(text) {
    addLine(text, true);
    const q = text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
      .replace(/^whats /, 'what is ').replace(/^(hi|hello|hey|please) /, '').replace(/ please$/, '');
    if (answerVisitorQuestion(q)) return;
    if (/^(contact|email|message|resume draft|((can|could) (i|you) |i (want to|would like to) )?(send|leave|write|compose|resume) (you |the owner )?(a |an |my )?(email|message|note|draft)( to (you|the owner))?)$/.test(q)) {
      addLine('I’ll help you prepare it. You’ll review it before sending.');
      startMessage();
      return;
    }
    const [, reply] = guidance.find(([pattern]) => pattern.test(q)) || [];
    if (reply) {
      addLine(reply);
    } else if (/^(can you |could you )?((enable|use|switch to|turn on|make it|change to|toggle|switch|change) )?(the )?(dark|light|darker|lighter|theme|night|day)( mode| theme)?$/.test(q)) {
      const light = document.body.classList.contains('light');
      const target = /dark|night/.test(q) ? false : /light|day/.test(q) ? true : !light;
      if (target !== light) theme.click();
      addLine(target ? 'Light mode is on.' : 'Dark mode is on.');
    } else if (/^(pause|stop|resume|restart|freeze|play)( (the )?(motion|animation|background|horizon))?[!?. ]*$/.test(q)) {
      motionPaused = !/resume|restart|play/.test(q);
      addLine(reduced.matches ? 'Your device has reduced motion enabled.' :
        motionPaused ? 'The horizon will stay still.' : 'The horizon will move again when you close the chat.');
    } else {
      const answer = await lookup(text);
      if (!tasks.hidden && answer) {
        addLine(answer);
        return;
      }
      if (tasks.hidden) return;
      addLine(answer === undefined
        ? 'I couldn’t check that right now.'
        : 'I don’t have an answer for that.');
      if (fields[2].value) {
        addLine('Choose “Resume draft” to continue your existing message.');
      } else {
        const forward = document.createElement('button');
        forward.textContent = "Use as message";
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
    history.scrollTop = history.scrollHeight;
    ask.focus();
  }

  compose.onclick = () => respond(compose.textContent);
  ask.oninput = () => {
    send.disabled = waiting || !ask.value.trim();
    ask.style.height = 'auto';
    ask.style.height = ask.scrollHeight + 2 + 'px';
  };
  send.onclick = () => {
    const text = ask.value.trim();
    if (waiting || !text) return;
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
    heading.textContent = chatting ? 'Assistant' : 'Send a message.';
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
      statusText.textContent = 'I couldn’t confirm delivery. Your message is still here. Please try again.';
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
