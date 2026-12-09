// Mobile menu + dropdown toggles
document.addEventListener('DOMContentLoaded', function () {
  var toggle = document.querySelector('.nav-toggle');
  var menu = document.querySelector('.menu');
  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      menu.classList.toggle('show');
      toggle.setAttribute('aria-expanded', menu.classList.contains('show'));
    });
  }
  document.querySelectorAll('.menu > li > button').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var li = btn.parentElement;
      var wasOpen = li.classList.contains('open');
      document.querySelectorAll('.menu > li.open').forEach(function (x) { x.classList.remove('open'); });
      if (!wasOpen) li.classList.add('open');
    });
  });
  document.addEventListener('click', function () {
    document.querySelectorAll('.menu > li.open').forEach(function (x) { x.classList.remove('open'); });
  });
  var yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();

  initHeroPipeline();
  initScrollReveal();
  initReadingProgress();
  initArticleTOC();
  initLayeredDemo();
  initSmartContactForm();
  initContactPrefill();
  initNotesFilter();
  initLiveFeeds();
});

// Live feed widgets — any element with [data-feed-data] loads a local JSON file
// (produced by scripts/fetch_feeds.py on a GitHub Actions schedule) and renders
// the currently selected tab's items.
function initLiveFeeds() {
  var widgets = document.querySelectorAll('[data-feed-data]');
  if (!widgets.length) return;
  widgets.forEach(function (w) {
    var src = w.getAttribute('data-feed-data');
    var limit = parseInt(w.getAttribute('data-feed-limit') || '5', 10);
    var list = w.querySelector('.live-feed-list');
    var tabs = w.querySelector('.live-feed-tabs');
    var sourceLine = w.querySelector('.live-feed-source');
    if (!list || !src) return;

    function renderError() {
      list.innerHTML = '<li class="live-feed-error">Latest posts unavailable right now.</li>';
    }

    function renderTab(data, key) {
      var feed = data.feeds && data.feeds[key];
      if (!feed) { renderError(); return; }
      var items = (feed.items || []).slice(0, limit);
      list.innerHTML = '';
      if (!items.length) {
        var empty = document.createElement('li');
        empty.className = 'live-feed-error';
        empty.textContent = 'No posts cached yet — refresh in a few minutes.';
        list.appendChild(empty);
      } else {
        items.forEach(function (it) {
          var li = document.createElement('li');
          var a = document.createElement('a');
          a.href = it.link || '#';
          a.target = '_blank';
          a.rel = 'noopener';
          a.textContent = (it.title || '').trim();
          li.appendChild(a);
          if (it.date) {
            var d = new Date(it.date);
            if (!isNaN(d)) {
              var span = document.createElement('span');
              span.className = 'live-date';
              span.textContent = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
              li.appendChild(span);
            }
          }
          list.appendChild(li);
        });
      }
      if (sourceLine && feed.site_url) {
        sourceLine.innerHTML = 'Live from <a href="' + feed.site_url + '" target="_blank" rel="noopener">' +
                               (feed.label || key) + '</a>. Links open on their site.';
      }
    }

    fetch(src, { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        var defaultKey = tabs ? (tabs.querySelector('button.active') || tabs.querySelector('button')).getAttribute('data-tab') : null;
        if (!defaultKey) { renderError(); return; }
        renderTab(data, defaultKey);
        if (tabs) {
          tabs.addEventListener('click', function (e) {
            var btn = e.target.closest('button');
            if (!btn) return;
            tabs.querySelectorAll('button').forEach(function (b) { b.classList.remove('active'); });
            btn.classList.add('active');
            renderTab(data, btn.getAttribute('data-tab'));
          });
        }
      })
      .catch(renderError);
  });
}

// Field Notes index: filter cards by tool when a pill is clicked.
function initNotesFilter() {
  var filter = document.querySelector('.notes-filter');
  if (!filter) return;
  var cards = document.querySelectorAll('.note-card');
  filter.addEventListener('click', function (e) {
    var btn = e.target.closest('button');
    if (!btn) return;
    filter.querySelectorAll('button').forEach(function (b) { b.classList.remove('active'); });
    btn.classList.add('active');
    var tool = btn.getAttribute('data-tool');
    cards.forEach(function (c) {
      c.style.display = (tool === 'All' || c.getAttribute('data-tool') === tool) ? '' : 'none';
    });
  });
}

// Pre-fill the contact form from ?topic=... when the user arrives from the
// "What's getting in the way today?" diagnostic on the home page.
function initContactPrefill() {
  var form = document.querySelector('.form[action*="formsubmit"]');
  if (!form) return;
  var params = new URLSearchParams(window.location.search);
  var topic = params.get('topic');
  if (!topic) return;
  var MAP = {
    'analytics-bi':        { name: 'Business Intelligence',         msg: "Our reports show different totals depending on who you ask. We'd like help building a trusted single source of truth." },
    'dataops':             { name: 'DataOps & Automation',          msg: "Our team spends too much time on manual exports and spreadsheet prep. We'd like to automate it and get those hours back." },
    'ai-integration':      { name: 'AI Integration',                msg: "We're exploring where AI could genuinely help in our business. Looking for a grounded conversation about options and guardrails." },
    'sql-server-to-azure': { name: 'Legacy Modernization',          msg: "Our data platform is aging. We want to modernize it carefully, in stages, without disrupting the business." }
  };
  var t = MAP[topic];
  if (!t) return;
  var select = form.querySelector('select[name="service"]');
  if (select) {
    for (var i = 0; i < select.options.length; i++) {
      if (select.options[i].textContent.trim() === t.name) { select.selectedIndex = i; break; }
    }
  }
  var textarea = form.querySelector('textarea[name="message"]');
  if (textarea && !textarea.value) textarea.value = t.msg;
}

// Scroll-reveal: fade/slide each major block into view as it enters the viewport.
// Groups of siblings (feature tiles, pillar cards, industries, post cards, steps)
// are staggered by their position in the group.
function initScrollReveal() {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) return;

  // Blocks to reveal. Avoid anything inside .hero (already visible on load).
  var selector = '.section-head, .feature, .pillar, .industry, .post-card, .step, .cta-banner, .side-box, .form, .article.prose';
  var targets = Array.prototype.filter.call(
    document.querySelectorAll(selector),
    function (el) { return !el.closest('.hero'); }
  );
  if (!targets.length) return;

  // Stagger siblings within the same group.
  targets.forEach(function (el) {
    el.classList.add('reveal');
    var siblings = Array.prototype.filter.call(
      el.parentElement.children,
      function (s) { return s.classList.contains('reveal'); }
    );
    var idx = siblings.indexOf(el);
    if (idx > 0) el.style.transitionDelay = Math.min(idx, 5) * 80 + 'ms';
  });

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) {
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

  targets.forEach(function (el) { io.observe(el); });
}

// Thin progress bar at the top of the viewport that fills as the article is read.
function initReadingProgress() {
  var article = document.querySelector('.article.prose');
  if (!article) return;
  var bar = document.createElement('div');
  bar.className = 'reading-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  function update() {
    var rect = article.getBoundingClientRect();
    var total = article.offsetHeight - window.innerHeight + 80;
    if (total <= 0) { bar.style.width = '100%'; return; }
    var scrolled = -rect.top + 80;
    var pct = Math.max(0, Math.min(1, scrolled / total));
    bar.style.width = (pct * 100) + '%';
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

// Floating table of contents for article pages (desktop only, 2+ headings).
function initArticleTOC() {
  var article = document.querySelector('.article.prose');
  if (!article) return;
  var headings = article.querySelectorAll('h3');
  if (headings.length < 2) return;
  if (window.matchMedia && window.matchMedia('(max-width: 1240px)').matches) return;

  function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48); }
  headings.forEach(function (h, i) { if (!h.id) h.id = 'sec-' + i + '-' + slug(h.textContent.trim()); });

  var toc = document.createElement('nav');
  toc.className = 'article-toc';
  toc.setAttribute('aria-label', 'On this page');
  var html = ['<div class="toc-label">On this page</div><ul>'];
  headings.forEach(function (h) {
    html.push('<li><a href="#' + h.id + '" data-target="' + h.id + '">' + h.textContent + '</a></li>');
  });
  html.push('</ul>');
  toc.innerHTML = html.join('');
  document.body.appendChild(toc);

  var links = toc.querySelectorAll('a');
  var byId = {};
  links.forEach(function (a) { byId[a.getAttribute('data-target')] = a; });

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) {
        links.forEach(function (a) { a.classList.remove('active'); });
        var a = byId[e.target.id];
        if (a) a.classList.add('active');
      }
    });
  }, { rootMargin: '-12% 0px -60% 0px' });
  headings.forEach(function (h) { io.observe(h); });
}

// Clickable raw/refined/business-ready tabs on the layered-data demo.
function initLayeredDemo() {
  var demo = document.getElementById('layered-demo');
  if (!demo) return;
  var tabs = demo.querySelectorAll('.layered-tabs button');
  tabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var stage = btn.getAttribute('data-stage');
      tabs.forEach(function (b) { b.classList.toggle('active', b === btn); });
      demo.setAttribute('data-stage', stage);
      demo.querySelectorAll('[data-table]').forEach(function (t) { t.hidden = t.getAttribute('data-table') !== stage; });
      demo.querySelectorAll('[data-note]').forEach(function (n) { n.hidden = n.getAttribute('data-note') !== stage; });
    });
  });
}

// Contact form: live validation, AJAX submit to FormSubmit, success state.
function initSmartContactForm() {
  var form = document.querySelector('.form[action*="formsubmit.co"]');
  if (!form) return;
  var action = form.getAttribute('action');
  // Upgrade to FormSubmit's AJAX endpoint.
  var ajaxAction = action.replace('://formsubmit.co/', '://formsubmit.co/ajax/');

  function showFieldError(input, msg) {
    var err = input.parentElement.querySelector('.field-error');
    if (!err) {
      err = document.createElement('span');
      err.className = 'field-error';
      input.parentElement.appendChild(err);
    }
    err.textContent = msg;
    input.classList.add('invalid');
  }
  function clearFieldError(input) {
    var err = input.parentElement.querySelector('.field-error');
    if (err) err.textContent = '';
    input.classList.remove('invalid');
  }
  function validateField(input) {
    var v = (input.value || '').trim();
    if (input.required && !v) { showFieldError(input, 'This field is required.'); return false; }
    if (input.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      showFieldError(input, 'Please enter a complete email address.'); return false;
    }
    clearFieldError(input);
    return true;
  }
  form.querySelectorAll('input, textarea, select').forEach(function (el) {
    if (el.type === 'hidden') return;
    el.addEventListener('blur', function () { validateField(el); });
    el.addEventListener('input', function () { if (el.classList.contains('invalid')) validateField(el); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var ok = true;
    form.querySelectorAll('input, textarea, select').forEach(function (el) {
      if (el.type === 'hidden') return;
      if (!validateField(el)) ok = false;
    });
    if (!ok) return;

    var btn = form.querySelector('button[type="submit"]');
    var originalText = btn.textContent;
    btn.disabled = true;
    btn.classList.add('loading');
    btn.textContent = 'Sending…';

    var data = {};
    new FormData(form).forEach(function (v, k) { data[k] = v; });

    fetch(ajaxAction, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(data)
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, json: j }; }); })
      .then(function (res) {
        if (!res.ok || (res.json && res.json.success === 'false')) throw new Error('send-failed');
        var success = document.createElement('div');
        success.className = 'form-success';
        success.innerHTML = '<div class="check">✓</div><h3>Thanks — message received.</h3><p>We\'ll reply within one business day. In the meantime, you can <a href="../insights/index.html">browse insights</a> or <a href="../index.html">head back to the home page</a>.</p>';
        form.parentElement.replaceChild(success, form);
      })
      .catch(function () {
        btn.disabled = false;
        btn.classList.remove('loading');
        btn.textContent = originalText;
        var warn = form.querySelector('.form-warning');
        if (!warn) {
          warn = document.createElement('p');
          warn.className = 'form-warning';
          form.insertBefore(warn, btn);
        }
        warn.textContent = 'Something went wrong sending the message. Please try again, or email us directly.';
      });
  });
}

// Animated data-pipeline hero: a subtle SVG visualization behind the home hero
// that shows packets flowing Sources -> Integration -> Platform -> Analytics.
function initHeroPipeline() {
  var hero = document.querySelector('.hero:not(.hero-sm)');
  if (!hero) return;
  if (window.matchMedia && window.matchMedia('(max-width: 720px)').matches) return;

  var SVG = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'hero-pipeline');
  svg.setAttribute('viewBox', '0 0 1200 500');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  svg.setAttribute('aria-hidden', 'true');
  hero.insertBefore(svg, hero.firstChild);

  var NODES = [
    { x: 680,  y: 150, label: 'Sources'     },
    { x: 830,  y: 320, label: 'Integration' },
    { x: 990,  y: 170, label: 'Platform'    },
    { x: 1130, y: 310, label: 'Analytics'   }
  ];
  var R = 28;

  // Connecting lines (each edge is drawn once)
  NODES.forEach(function (n, i) {
    if (i === NODES.length - 1) return;
    var b = NODES[i + 1];
    var line = document.createElementNS(SVG, 'line');
    line.setAttribute('x1', n.x); line.setAttribute('y1', n.y);
    line.setAttribute('x2', b.x); line.setAttribute('y2', b.y);
    line.setAttribute('stroke', '#2ec5d3');
    line.setAttribute('stroke-opacity', '0.28');
    line.setAttribute('stroke-width', '1.4');
    svg.appendChild(line);
  });

  // Nodes: glow + ring + inner dot + label
  NODES.forEach(function (n, i) {
    var glow = document.createElementNS(SVG, 'circle');
    glow.setAttribute('cx', n.x); glow.setAttribute('cy', n.y);
    glow.setAttribute('r', R * 1.9);
    glow.setAttribute('fill', '#1f7aec');
    glow.setAttribute('class', 'hp-glow');
    glow.style.animationDelay = (i * 0.55) + 's';
    svg.appendChild(glow);

    var ring = document.createElementNS(SVG, 'circle');
    ring.setAttribute('cx', n.x); ring.setAttribute('cy', n.y);
    ring.setAttribute('r', R);
    ring.setAttribute('fill', '#0a1628');
    ring.setAttribute('stroke', '#2ec5d3');
    ring.setAttribute('stroke-width', '1.8');
    ring.setAttribute('stroke-opacity', '0.85');
    svg.appendChild(ring);

    var core = document.createElementNS(SVG, 'circle');
    core.setAttribute('cx', n.x); core.setAttribute('cy', n.y);
    core.setAttribute('r', 5.5);
    core.setAttribute('fill', '#5aa5ff');
    svg.appendChild(core);

    var label = document.createElementNS(SVG, 'text');
    label.setAttribute('x', n.x); label.setAttribute('y', n.y + R + 22);
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('fill', '#c4d1e3');
    label.setAttribute('font-family', 'Inter, system-ui, sans-serif');
    label.setAttribute('font-size', '13');
    label.setAttribute('font-weight', '500');
    label.setAttribute('letter-spacing', '0.5');
    label.textContent = n.label;
    svg.appendChild(label);
  });

  // Flowing packets
  var packets = [];
  var pg = document.createElementNS(SVG, 'g');
  svg.appendChild(pg);
  for (var i = 0; i < NODES.length - 1; i++) {
    for (var j = 0; j < 3; j++) {
      var p = document.createElementNS(SVG, 'circle');
      p.setAttribute('r', 3.4);
      p.setAttribute('fill', '#2ec5d3');
      p.setAttribute('opacity', '0.9');
      pg.appendChild(p);
      packets.push({ el: p, edge: i, t: (j / 3) + (i * 0.12) });
    }
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lastTime = performance.now();
  var running = true;

  function placePackets() {
    packets.forEach(function (p) {
      var a = NODES[p.edge], b = NODES[p.edge + 1];
      p.el.setAttribute('cx', a.x + (b.x - a.x) * p.t);
      p.el.setAttribute('cy', a.y + (b.y - a.y) * p.t);
    });
  }

  function tick(now) {
    if (!running) return;
    var dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    packets.forEach(function (p) {
      p.t += dt * 0.22;
      if (p.t > 1) p.t -= 1;
    });
    placePackets();
    requestAnimationFrame(tick);
  }

  placePackets();
  if (!reduce) requestAnimationFrame(tick);

  document.addEventListener('visibilitychange', function () {
    running = !document.hidden;
    if (running && !reduce) { lastTime = performance.now(); requestAnimationFrame(tick); }
  });
}
