(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- Toast ---------- */
  const toast = $('#toast');
  let toastTimer;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  /* ---------- Light / dark theme toggle ---------- */
  const root = document.documentElement;
  const themeToggle = $('#themeToggle');
  const themeMeta = $('meta[name="theme-color"]');
  function applyTheme(theme, save) {
    root.setAttribute('data-theme', theme);
    const dark = theme === 'dark';
    themeToggle.setAttribute('aria-pressed', String(dark));
    themeToggle.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    if (themeMeta) themeMeta.setAttribute('content', dark ? '#000000' : '#ffffff');
    if (save) { try { localStorage.setItem('theme', theme); } catch (e) { /* storage unavailable */ } }
  }
  applyTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light', false);
  themeToggle.addEventListener('click', () => {
    applyTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true);
    showToast(root.getAttribute('data-theme') === 'dark' ? 'Dark mode on' : 'Light mode on');
  });
  // Follow the system setting live, unless the visitor picked a theme themselves
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  const onSystemChange = e => {
    let saved = null;
    try { saved = localStorage.getItem('theme'); } catch (err) { /* ignore */ }
    if (!saved) applyTheme(e.matches ? 'dark' : 'light', false);
  };
  if (systemDark.addEventListener) systemDark.addEventListener('change', onSystemChange);

  /* ---------- Nav: scrollspy + sliding indicator ---------- */
  const bar = $('#bar');
  const nav = $('#nav');
  const menuBtn = $('#menuBtn');
  const indicator = $('#navIndicator');
  const sectionLinks = $$('#navList a[href^="#"]');
  const sections = sectionLinks.map(a => $(a.getAttribute('href'))).filter(Boolean);

  function setActive(id) {
    let active = null;
    sectionLinks.forEach(a => {
      const on = a.getAttribute('href') === '#' + id;
      a.classList.toggle('active', on);
      if (on) { a.setAttribute('aria-current', 'location'); active = a; }
      else a.removeAttribute('aria-current');
    });
    if (active) {
      indicator.style.width = active.offsetWidth + 'px';
      indicator.style.transform = `translateX(${active.offsetLeft}px)`;
      indicator.classList.add('on');
    } else {
      indicator.classList.remove('on');
    }
  }
  function updateSpy() {
    const line = bar.offsetHeight + window.innerHeight * 0.35;
    let current = null;
    sections.forEach(s => { if (s.getBoundingClientRect().top <= line) current = s.id; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = sections[sections.length - 1].id;
    setActive(current);
  }

  /* ---------- Mobile menu ---------- */
  function closeMenu() {
    nav.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
  }
  menuBtn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
    if (open) $('#navList a').focus();
  });
  $$('#navList a').forEach(a => a.addEventListener('click', closeMenu));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { closeMenu(); menuBtn.focus(); }
  });
  document.addEventListener('click', e => {
    if (nav.classList.contains('open') && !e.target.closest('#nav, #menuBtn')) closeMenu();
  });

  // After an in-page jump, move focus to the target (keyboard / screen readers)
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', () => {
    const href = a.getAttribute('href');
    const target = $(href);
    if (!target || href === '#main') return;
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    setTimeout(() => target.focus({ preventScroll: true }), reduceMotion ? 0 : 600);
  }));

  /* ---------- Statement: split into words so they can light up ---------- */
  const statementText = $('#statementText');
  let words = [];
  if (statementText && !document.documentElement.classList.contains('static')) {
    const frag = document.createDocumentFragment();
    const addWords = (text, hl) => {
      text.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        const span = document.createElement('span');
        span.className = hl ? 'w hl' : 'w';
        span.textContent = part;
        frag.appendChild(span);
      });
    };
    Array.from(statementText.childNodes).forEach(node => {
      if (node.nodeType === 3) addWords(node.textContent, false);
      else addWords(node.textContent, true);
    });
    statementText.textContent = '';
    statementText.appendChild(frag);
    words = $$('.w', statementText);
  }

  /* ---------- Scroll-driven effects ---------- */
  const hero = $('#top');
  const appStage = $('#appStage');
  const statement = $('#about');
  const impact = $('#impact');
  const stats = $$('.stat');
  const statDots = $$('#statDots span');
  const isStatic = () => document.documentElement.classList.contains('static');
  let lastStat = -1;

  function sectionProgress(el) {
    const r = el.getBoundingClientRect();
    const travel = r.height - (window.innerHeight - bar.offsetHeight);
    return travel > 0 ? clamp((bar.offsetHeight - r.top) / travel) : 0;
  }

  function frame() {
    ticking = false;
    updateSpy();
    if (isStatic()) return;
    const vh = window.innerHeight;

    // Hero shrinks, fades and blurs away
    hero.style.setProperty('--p', clamp(window.scrollY / (hero.offsetHeight * 0.75)).toFixed(3));

    // Demo window scales up as it arrives
    const r = appStage.getBoundingClientRect();
    const sp = clamp((vh - r.top) / (vh * 0.75));
    appStage.style.setProperty('--s', (0.86 + 0.14 * sp).toFixed(4));

    // Statement words light up in order
    if (words.length) {
      const p = sectionProgress(statement);
      const litCount = Math.round(clamp(p * 1.25) * words.length);
      words.forEach((w, i) => w.classList.toggle('lit', i < litCount));
    }

    // Impact stats swap one at a time
    if (stats.length) {
      const idx = Math.min(stats.length - 1, Math.floor(sectionProgress(impact) * stats.length));
      if (idx !== lastStat) {
        stats.forEach((s, i) => s.classList.toggle('active', i === idx));
        statDots.forEach((d, i) => d.classList.toggle('on', i === idx));
        lastStat = idx;
      }
    }
  }
  let ticking = false;
  const requestFrame = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  window.addEventListener('scroll', requestFrame, { passive: true });
  window.addEventListener('resize', requestFrame);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(requestFrame);

  /* ---------- Reveal on scroll ---------- */
  const revealEls = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -60px 0px' });
    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('in'));
  }

  /* ---------- Highlights carousel ---------- */
  const carousel = $('#carousel');
  const cards = $$('.h-card', carousel);
  const dots = $$('#dots button');
  const prevBtn = $('#prevBtn');
  const nextBtn = $('#nextBtn');
  const cardLeft = i => cards[i].offsetLeft - cards[0].offsetLeft;
  function currentCard() {
    let best = 0, dist = Infinity;
    cards.forEach((c, i) => { const d = Math.abs(cardLeft(i) - carousel.scrollLeft); if (d < dist) { dist = d; best = i; } });
    return best;
  }
  function goToCard(i) {
    carousel.scrollTo({ left: cardLeft(clamp(i, 0, cards.length - 1)), behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  function updateCarousel() {
    const i = currentCard();
    const atEnd = carousel.scrollLeft + carousel.clientWidth >= carousel.scrollWidth - 4;
    dots.forEach((d, k) => d.setAttribute('aria-current', String(k === i)));
    prevBtn.disabled = carousel.scrollLeft <= 4;
    nextBtn.disabled = atEnd;
  }
  carousel.addEventListener('scroll', () => requestAnimationFrame(updateCarousel), { passive: true });
  prevBtn.addEventListener('click', () => goToCard(currentCard() - 1));
  nextBtn.addEventListener('click', () => goToCard(currentCard() + 1));
  dots.forEach((d, i) => d.addEventListener('click', () => goToCard(i)));
  carousel.addEventListener('keydown', e => {
    if (e.target !== carousel) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); goToCard(currentCard() + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goToCard(currentCard() - 1); }
  });
  window.addEventListener('resize', updateCarousel);

  /* ---------- Demo: autoplaying email -> ticket ----------
     Replays sample data from the AI Helpdesk project. No API calls. */
  const SAMPLES = [
    {
      subject: "Can't log in to the scheduling system",
      from: 'Sample sender, Brightline Dental',
      body: "Since this morning none of our front desk staff can log in. Password resets aren't working and patients are arriving every 15 minutes. Please help ASAP.",
      fields: { customer: 'Brightline Dental', issue: 'Login failure, scheduling software', urgency: 'High', description: 'All front desk staff locked out; blocking patient check-in.' },
    },
    {
      subject: 'Printer on 2nd floor not working',
      from: 'Sample sender, Harbor Street Law',
      body: "The shared printer on the second floor has shown an offline error since yesterday. We can use the one downstairs, so it's not urgent, but please fix it this week.",
      fields: { customer: 'Harbor Street Law', issue: 'Shared printer offline (2nd floor)', urgency: 'Low', description: 'Offline since yesterday; workaround downstairs. Fix this week.' },
    },
    {
      subject: 'New hire starting Monday',
      from: 'Sample sender, Northfield Logistics',
      body: 'A new operations coordinator starts Monday. They need a laptop, an email account, and access to the shared drive and dispatch system before 9am.',
      fields: { customer: 'Northfield Logistics', issue: 'New hire setup: device and accounts', urgency: 'Medium', description: 'Laptop, email, shared drive and dispatch access by Monday 9am.' },
    },
  ];
  const BASE_QUEUE = [
    { issue: 'VPN keeps disconnecting', customer: 'Lakeside Clinic', urgency: 'Medium' },
    { issue: 'Request for a second monitor', customer: 'Maple Accounting', urgency: 'Low' },
  ];
  const RANK = { High: 0, Medium: 1, Low: 2 };

  const chips = $$('[data-sample]');
  const pauseBtn = $('#pauseBtn');
  const pauseText = $('#pauseText');
  const pauseIcon = $('#pauseIcon');
  const subjectEl = $('#emailSubject');
  const fromEl = $('#emailFrom');
  const bodyEl = $('#emailBody');
  const statusEl = $('#aiStatus');
  const fieldRows = $$('[data-field]');
  const queueEl = $('#queue');
  const panes = { inbox: $('#paneInbox'), ai: $('#paneAI'), queue: $('#paneQueue') };

  let userPaused = false;
  let offscreen = true;
  let runId = 0;

  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const halted = () => userPaused || offscreen || document.hidden;

  async function wait(ms, id) {
    let t = 0;
    while (t < ms) {
      await new Promise(r => setTimeout(r, 40));
      if (id !== runId) throw new Error('cancelled');
      if (!halted()) t += 40;
    }
  }
  const setLive = name => Object.entries(panes).forEach(([k, el]) => el.classList.toggle('live', k === name));
  function setStatus(kind, text) {
    const icon = kind === 'busy' ? '<span class="spinner" aria-hidden="true"></span>' : kind === 'done' ? '<span class="check" aria-hidden="true"></span>' : '';
    statusEl.innerHTML = icon + esc(text);
  }
  function renderQueue(items, newIssue) {
    queueEl.innerHTML = items.map(q => `
      <li class="q-item${q.issue === newIssue ? ' new' : ''}">
        <div><div class="q-title">${esc(q.issue)}</div><div class="q-cust">${esc(q.customer)}</div></div>
        <span class="urgency ${q.urgency.toLowerCase()}">${esc(q.urgency)}</span>
      </li>`).join('');
  }
  const queueWith = f => [...BASE_QUEUE, { issue: f.issue, customer: f.customer, urgency: f.urgency }].sort((a, b) => RANK[a.urgency] - RANK[b.urgency]);
  const selectChip = i => chips.forEach(c => c.setAttribute('aria-pressed', String(Number(c.dataset.sample) === i)));

  function showFinal(i) {
    const s = SAMPLES[i];
    selectChip(i);
    subjectEl.textContent = s.subject;
    fromEl.textContent = 'From: ' + s.from;
    bodyEl.textContent = s.body;
    fieldRows.forEach(r => { r.classList.add('filled'); $('dd', r).textContent = s.fields[r.dataset.field]; });
    setStatus('done', 'Extracted 4 fields');
    renderQueue(queueWith(s.fields));
  }

  async function play(i, id) {
    const s = SAMPLES[i];
    selectChip(i);
    setLive('inbox');
    subjectEl.textContent = s.subject;
    fromEl.textContent = 'From: ' + s.from;
    bodyEl.innerHTML = '<span class="caret"></span>';
    fieldRows.forEach(r => { r.classList.remove('filled'); $('dd', r).textContent = ''; });
    setStatus('', 'Waiting for email…');
    renderQueue([...BASE_QUEUE]);
    await wait(500, id);
    for (let c = 0; c <= s.body.length; c += 3) {
      bodyEl.innerHTML = esc(s.body.slice(0, c)) + '<span class="caret"></span>';
      await wait(24, id);
    }
    bodyEl.textContent = s.body;

    setLive('ai');
    setStatus('busy', 'Reading email…');
    await wait(1100, id);
    setStatus('busy', 'Extracting fields…');
    for (const r of fieldRows) {
      $('dd', r).textContent = s.fields[r.dataset.field];
      r.classList.add('filled');
      await wait(450, id);
    }
    setStatus('done', 'Extracted 4 fields');

    setLive('queue');
    await wait(300, id);
    renderQueue(queueWith(s.fields), s.fields.issue);
    await wait(3200, id);
    setLive(null);
  }

  async function loop(start) {
    const id = ++runId;
    let i = start;
    try {
      while (true) { await play(i, id); i = (i + 1) % SAMPLES.length; }
    } catch (_) { /* a newer run took over */ }
  }

  function setPaused(p) {
    userPaused = p;
    pauseText.textContent = p ? 'Play' : 'Pause';
    pauseBtn.setAttribute('aria-label', p ? 'Play demo' : 'Pause demo');
    pauseIcon.innerHTML = p
      ? '<path d="M7 5v14l12-7z"/>'
      : '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>';
  }

  if (appStage) {
    if (reduceMotion) {
      pauseBtn.hidden = true;
      showFinal(0);
      chips.forEach(c => c.addEventListener('click', () => showFinal(Number(c.dataset.sample))));
    } else {
      chips.forEach(c => c.addEventListener('click', () => { setPaused(false); loop(Number(c.dataset.sample)); }));
      pauseBtn.addEventListener('click', () => setPaused(!userPaused));
      new IntersectionObserver(([e]) => { offscreen = !e.isIntersecting; }, { threshold: 0.25 }).observe(appStage);
      loop(0);
    }
  }

  /* ---------- Copy email ---------- */
  const copyBtn = $('#copyEmail');
  copyBtn.addEventListener('click', async () => {
    const email = copyBtn.dataset.email;
    let ok = false;
    try { await navigator.clipboard.writeText(email); ok = true; }
    catch {
      const tmp = document.createElement('textarea');
      tmp.value = email;
      tmp.setAttribute('readonly', '');
      tmp.style.position = 'absolute';
      tmp.style.left = '-9999px';
      document.body.appendChild(tmp);
      tmp.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      tmp.remove();
    }
    if (ok) {
      copyBtn.textContent = 'Copied ✓';
      showToast('Email copied to clipboard');
      setTimeout(() => { copyBtn.textContent = 'Copy email'; }, 2000);
    } else {
      showToast(`Couldn't copy. The email is ${email}`);
    }
  });

  /* ---------- Start ---------- */
  $('#year').textContent = new Date().getFullYear();
  frame();
  updateCarousel();
})();
