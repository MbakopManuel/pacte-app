const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Même creux que dans l'application : un vrai push-up filmé de profil. */
const DIP = [0, .02, .08, .2, .34, .5, .7, .92, 1, .76, .48, .28, .15, .06, .01, 0];
function dip(t) {
  const x = Math.min(Math.max(t, 0), 1) * (DIP.length - 1);
  const i = Math.min(Math.floor(x), DIP.length - 2), f = x - i;
  const p = (k) => DIP[Math.min(Math.max(k, 0), DIP.length - 1)];
  const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
  return Math.max(0, b + f * (c - a) / 2 + f * f * (a - 2.5 * b + 2 * c - d / 2) + f * f * f * (1.5 * (b - c) + (d - a) / 2));
}
const depth = (rep) => .84 + .16 * Math.abs(Math.sin(rep * 2.3));
function wave(reps, width, height, total = Math.ceil(reps)) {
  const steps = Math.max(2, Math.round(reps * 28));
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const at = Math.min((i / steps) * reps, reps - 1e-6), rep = Math.floor(Math.max(at, 0));
    d += `${i ? 'L' : 'M'}${((at / total) * width).toFixed(1)} ${(3 + dip(at - rep) * depth(rep) * (height - 6)).toFixed(1)}`;
  }
  return d;
}

/* Silhouette de profil : pieds fixes, mains au sol, coude déduit de la hauteur des épaules. */
const HAND = [110, 186], ANKLE = [346, 166], TOE = [357, 186], BODY = 240, BONE = 49;
const joints = Array.from({ length: 8 }, () => {
  const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  c.setAttribute('r', 5.5);
  return $('joints').appendChild(c);
});
joints[7].setAttribute('r', 13);
function pose(d) {
  const y = 91 + d * 64;
  const shoulder = [ANKLE[0] - Math.sqrt(BODY ** 2 - (ANKLE[1] - y) ** 2), y];
  const along = (t, lift = 0) => [shoulder[0] + (ANKLE[0] - shoulder[0]) * t, shoulder[1] + (ANKLE[1] - shoulder[1]) * t + lift];
  const hip = along(.45, -3), knee = along(.74, -1), head = along(-.13, -7), neck = along(-.075, -4);
  const [dx, dy] = [HAND[0] - shoulder[0], HAND[1] - shoulder[1]], gap = Math.hypot(dx, dy);
  const out = Math.sqrt(Math.max(0, BONE ** 2 - (gap / 2) ** 2));
  const elbow = [shoulder[0] + dx / 2 + (dy / gap) * out, shoulder[1] + dy / 2 - (dx / gap) * out];
  const line = (...points) => 'M' + points.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L');
  const trunk = line(neck, shoulder, hip, knee, ANKLE, TOE), arm = line(shoulder, elbow, HAND);
  $('body').setAttribute('d', trunk);
  $('arm').setAttribute('d', arm);
  $('glow').setAttribute('d', trunk + arm);
  const deep = d > .73;
  $('arm').setAttribute('stroke', deep ? '#FF9A5C' : '#EDF1FA');
  $('arm').setAttribute('stroke-width', deep ? 7 : 4.5);
  [shoulder, elbow, HAND, hip, knee, ANKLE, TOE, head].forEach(([cx, cy], i) => {
    joints[i].setAttribute('cx', cx);
    joints[i].setAttribute('cy', cy);
  });
}
const GOAL = 10, REP = 1700, REST = 2600;
function show(reps) {
  const count = Math.floor(reps + .28), rep = Math.floor(Math.min(reps, GOAL - 1e-6));
  pose(reps >= GOAL ? 0 : dip(reps - rep) * depth(rep));
  $('count').textContent = Math.min(count, GOAL);
  $('state').textContent = reps >= GOAL ? 'Objectif tenu' : count > 1 ? 'push-ups' : 'push-up';
  $('done').setAttribute('d', reps > 0 ? wave(reps, 1000, 74, GOAL) : 'M0 3');
  $('todo').setAttribute('d', reps < GOAL ? `M${(reps / GOAL) * 1000 + 8} 3H1000` : 'M0 0');
}
if (still) show(6.52);
else {
  let elapsed = REP * 2.2, last = null, frame = 0;
  const tick = (now) => {
    // Un onglet resté caché ne doit pas faire sauter le compte.
    elapsed += last === null ? 0 : Math.min(now - last, 60);
    last = now;
    if (elapsed > GOAL * REP + REST) elapsed = 0;
    show(Math.min(elapsed / REP, GOAL));
    frame = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([{ isIntersecting }]) => {
    cancelAnimationFrame(frame);
    last = null;
    if (isIntersecting) frame = requestAnimationFrame(tick);
  }).observe(document.querySelector('.stage'));
}

/* L'équipe : la journée se complète quand on touche le bouton. */
for (const svg of document.querySelectorAll('[data-reps]')) {
  const reps = Number(svg.dataset.reps);
  const stroke = 'fill="none" vector-effect="non-scaling-stroke" stroke-linejoin="round"';
  const line = svg.hasAttribute('data-todo');
  svg.innerHTML = (line ? `<path class="todo" d="M0 3H600" stroke="#9AA6BF" stroke-width="2" stroke-dasharray="22 10" ${stroke}/>` : '')
    + `<path class="done" pathLength="1" d="${wave(reps, 600, 34)}" stroke="#7F9BFF" stroke-width="3" ${line ? stroke.replace('vector-effect="non-scaling-stroke"', '') : stroke}/>`;
}
$('play').onclick = () => {
  const row = $('you');
  if (row.classList.contains('full')) {
    row.classList.remove('go', 'full');
    $('mine').textContent = '0 / 10';
    $('days').textContent = '6';
    $('play').textContent = 'Faire vos 10 push-ups';
    return;
  }
  if (row.classList.contains('go')) return;
  row.classList.add('go');
  let n = still ? 10 : 0;
  const step = () => {
    $('mine').textContent = `${n} / 10`;
    if (n++ < 10) return setTimeout(step, 160);
    row.classList.add('full');
    $('days').textContent = '7';
    $('play').textContent = 'Recommencer';
  };
  step();
};

/* Invitation : le code suit le dièse, il n'est jamais envoyé au site. */
const agent = navigator.userAgent, android = /Android/i.test(agent), iphone = /iPhone|iPad|iPod/i.test(agent);
function invite() {
  let raw = '';
  try { raw = decodeURIComponent(location.hash.slice(1)); } catch { /* lien abîmé : page ordinaire */ }
  raw = raw.toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (raw.length !== 8) return;
  $('code').textContent = `${raw.slice(0, 4)}-${raw.slice(4)}`;
  $('code').setAttribute('aria-label', `Votre code : ${$('code').textContent}`);
  $('code').hidden = false;
  $('title').textContent = "Votre équipe n'attend que vous";
  $('last').textContent = "Revenez ici et ouvrez l'invitation";
  $('lastText').textContent = 'Votre code sera déjà rempli dans l’application.';
  // Si l'application manque, Android revient ici avec « ?absente ».
  const back = `${location.origin}${location.pathname}?absente#${raw}`;
  const open = `intent://rejoindre?code=${raw}#Intent;scheme=pacte;package=app.pacte.mobile;S.browser_fallback_url=${encodeURIComponent(back)};end`;
  $('join').href = $('have').href = open;
  $('join').hidden = $('have').hidden = !android;
}
invite();
addEventListener('hashchange', invite);
$('missing').hidden = !android || !location.search.includes('absente');
// Le téléchargement lancé, la suite est plus bas.
$('get').addEventListener('click', () => setTimeout(() => $('install').scrollIntoView(), 600));

if (!android) {
  $('get').hidden = $('install').hidden = true;
  $('other').hidden = false;
  $('other').textContent = iphone
    ? "Pacte n'existe que sur Android pour l'instant."
    : 'Pacte s’installe sur un téléphone Android. Scannez ce carré avec son appareil photo :';
  if (!iphone) {
    const script = document.createElement('script');
    script.src = 'qr.js';
    script.onload = () => {
      const draw = () => {
        const code = qrcode(0, 'M');
        code.addData(location.href.split('?')[0].split('#')[0] + location.hash);
        code.make();
        $('qr').innerHTML = code.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
        $('qr').hidden = false;
      };
      draw();
      addEventListener('hashchange', draw);
    };
    document.body.append(script);
  }
}
