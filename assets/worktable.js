(() => {
  const banks = {"papers":{"x":118,"y":0,"w":788,"h":624,"cols":4,"count":12},"talks":{"x":633,"y":36,"w":806,"h":690,"cols":4,"count":12},"courses":{"x":0,"y":184,"w":800,"h":668,"cols":4,"count":12},"students":{"x":563,"y":402,"w":840,"h":548,"cols":4,"count":12}};
  const desk = document.querySelector('[data-worktable]');
  if (!desk) return;
  const canvas = desk.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const images = new Map();
  let hovered = '', focused = '', active = '', amount = 0, raf = 0, previous = 0;
  function wanted() { return motion.matches || document.hidden ? '' : hovered || focused; }
  function request() {
    if (!raf && !document.hidden && !motion.matches) raf = requestAnimationFrame(step);
  }
  function load(key) {
    if (!images.has(key)) {
      const image = new Image();
      images.set(key, image);
      image.onload = request;
      image.onerror = () => { if (active === key) reset(); };
      image.src = 'assets/img/desk-photo/' + key + '.webp';
    }
    return images.get(key);
  }
  function reset() {
    if (raf) cancelAnimationFrame(raf);
    raf = previous = amount = 0; active = '';
    ctx.clearRect(0,0,canvas.width,canvas.height);
    desk.dataset.active = '';
  }
  function paint() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if (!active || !amount) return;
    const b = banks[active];
    const frame = Math.round(amount * amount * (3 - 2 * amount) * b.count) - 1;
    if (frame < 0) return;
    ctx.drawImage(images.get(active),(frame%b.cols)*b.w,Math.floor(frame/b.cols)*b.h,b.w,b.h,b.x,b.y,b.w,b.h);
  }
  function step(now) {
    raf = 0;
    if (document.hidden || motion.matches) { reset(); return; }
    const target = wanted();
    const dt = previous ? Math.min(65,now-previous) : 16;
    previous = now;
    if (active && active !== target) {
      amount = Math.max(0,amount-dt/240);
      paint();
      if (!amount) active = '';
      request(); return;
    }
    if (target && load(target).naturalWidth && amount < 1) {
      active = target;
      amount = Math.min(1,amount+dt/570);
      paint();
      if (amount < 1) request();
    }
    if (!raf) previous = 0;
  }
  function changed() {
    const target = wanted();
    desk.dataset.active = target;
    if (target) load(target);
    request();
  }
  for (const item of desk.querySelectorAll('[data-object]')) {
    const key = item.dataset.object;
    item.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') {hovered=key;changed();} });
    item.addEventListener('pointerleave', () => { if (hovered===key) hovered=''; changed(); });
    item.addEventListener('focusin', () => { focused=key; changed(); });
    item.addEventListener('focusout', e => { if (!item.contains(e.relatedTarget) && focused===key) {focused='';changed();} });
  }
  const preferenceChanged = () => { reset(); changed(); };
  if (motion.addEventListener) motion.addEventListener('change', preferenceChanged);
  else if (motion.addListener) motion.addListener(preferenceChanged);
  document.addEventListener('visibilitychange', preferenceChanged);
})();

(() => {
  const reader = document.querySelector('.paper-reader');
  if (!reader || typeof reader.showModal !== 'function') return;
  const pages = {
    papers: {
      title: 'Graph of T₁',
      byline: 'Timothy O. Trujillo · Dissertation, 2014 · p. 40',
      image: 'dissertation-40.webp', pdf: 'assets/docs/trujillo-dissertation.pdf#page=51',
      alt: 'Dissertation page 40, with the definition of T₁, Figure 2.4 showing the tree, and the opening of Example 2.2.5.'
    },
    students: {
      title: 'Numerical Integration Using Polynomial Regression',
      byline: 'Nathan Collins · November 12, 2024 · p. 1',
      image: 'collins-1.webp', pdf: 'assets/docs/collins-polynomial-integration.pdf#page=1',
      alt: 'First page of Nathan Collins’s manuscript, including the abstract and introduction.'
    }
  };
  const viewport = reader.querySelector('.reader-scroll');
  const sheet = reader.querySelector('.reader-sheet img');
  const choices = [...reader.querySelectorAll('[data-document]')];
  const zoomButtons = [...reader.querySelectorAll('[data-zoom]')];
  const levels = [100, 125, 150, 200, 250];
  let level = 0;
  let opener;
  function setZoom(index) {
    level = Math.max(0, Math.min(levels.length - 1, index));
    const percent = levels[level];
    sheet.style.setProperty('--sheet-percent', percent + '%');
    sheet.style.setProperty('--sheet-max', (8.2 * percent) + 'px');
    reader.querySelector('output').textContent = percent + '%';
    zoomButtons[0].disabled = level === 0;
    zoomButtons[1].disabled = level === levels.length - 1;
  }
  function showPage(key) {
    const page = pages[key];
    reader.querySelector('#paper-title').textContent = page.title;
    reader.querySelector('#paper-byline').textContent = page.byline;
    reader.querySelector('.reader-pdf').href = page.pdf;
    sheet.alt = page.alt;
    sheet.src = 'assets/img/desk-photo/' + page.image;
    for (const button of choices) button.setAttribute('aria-pressed', String(button.dataset.document === key));
    setZoom(0);
    viewport.scrollTo(0, 0);
  }
  for (const trigger of document.querySelectorAll('[data-read-paper]')) {
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.addEventListener('click', event => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      opener = trigger.tabIndex >= 0 ? trigger : trigger.closest('.desk-item').querySelector('.caption-read');
      showPage(trigger.dataset.readPaper);
      reader.showModal();
    });
  }
  choices.forEach(button => button.addEventListener('click', () => showPage(button.dataset.document)));
  zoomButtons.forEach(button => button.addEventListener('click', () => setZoom(level + Number(button.dataset.zoom))));
  reader.querySelector('.reader-close').addEventListener('click', () => reader.close());
  reader.addEventListener('click', event => {
    if (event.target !== reader) return;
    const bounds = reader.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) reader.close();
  });
  reader.addEventListener('close', () => {
    const focus = document.activeElement;
    if (!reader.open && (!focus || focus === document.body || focus.matches('.desk-hot') || reader.contains(focus))) {
      opener?.focus({preventScroll:true});
    }
  });
})();
