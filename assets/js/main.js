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
});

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
