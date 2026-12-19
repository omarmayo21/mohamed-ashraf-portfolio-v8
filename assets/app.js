(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(pointer:fine)').matches;
  var wide = window.matchMedia('(min-width:821px)').matches;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  /* ---------- preloader ---------- */
  var pre = document.getElementById('pre');
  var done = false;
  function ready() {
    if (done) return; done = true;
    document.body.classList.add('ready');
    if (pre) { pre.classList.add('gone'); setTimeout(function(){ pre.style.display = 'none'; }, 1150); }
  }
  if (reduce) { ready(); }
  else {
    window.addEventListener('load', function () { setTimeout(ready, 240); });
    setTimeout(ready, 620);
  }

  /* ---------- scroll engine ---------- */
  var screens = [].slice.call(document.querySelectorAll('[data-screen]'));
  var pin = document.querySelector('[data-pin]');
  var track = document.querySelector('[data-track]');
  var kinetic = [].slice.call(document.querySelectorAll('[data-kinetic]'));
  var vh = window.innerHeight;
  var travel = 0;

  var fan = document.querySelector('.fan');
  var fanMid = document.querySelector('.fan .f3');
  function measure() {
    vh = window.innerHeight;
    if (fan && fanMid && wide && !reduce) {
      fan.style.setProperty('--fx', Math.round(fan.clientWidth / 2 - (fanMid.offsetLeft + fanMid.offsetWidth / 2)) + 'px');
    }
    if (!pin || !track) return;
    if (wide && !reduce) {
      travel = Math.max(0, track.scrollWidth - window.innerWidth + 40);
      pin.style.setProperty('--travel', travel.toFixed(0) + 'px');
      pin.style.setProperty('--hold', Math.round(travel * 1.05) + 'px');
    } else {
      travel = 0;
      pin.style.setProperty('--travel', '0px');
      pin.style.setProperty('--hold', '0px');
    }
  }

  var lastY = window.scrollY, lastT = performance.now(), vel = 0, ticking = false;

  function tick() {
    var y = window.scrollY, now = performance.now();
    var dt = Math.max(8, now - lastT);
    vel += ((y - lastY) / dt * 16 - vel) * 0.18;
    lastY = y; lastT = now;

    var curId = null, best = 0;
    for (var i = 0; i < screens.length; i++) {
      var s = screens[i];
      var r = s.getBoundingClientRect();
      s.style.setProperty('--p', clamp(1 - r.top / vh, 0, 1).toFixed(3));
      var cov = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      if (cov >= best) { best = cov; curId = s.id; }
    }
    var lit = curId === 'campaigns' || curId === 'social' || curId === 'identity';
    if (lit !== document.body.classList.contains('lit')) document.body.classList.toggle('lit', lit);
    if (pin && travel) {
      var pr = pin.getBoundingClientRect();
      var span = pin.offsetHeight - vh;
      pin.style.setProperty('--q', clamp(-pr.top / (span || 1), 0, 1).toFixed(4));
    }
    var sk = clamp(vel * 0.26, -5, 5), sh = clamp(vel * 0.85, -22, 22);
    for (var k = 0; k < kinetic.length; k++) {
      kinetic[k].style.setProperty('--sk', sk.toFixed(2) + 'deg');
      kinetic[k].style.setProperty('--sh', sh.toFixed(1) + 'px');
    }
  }
  function onScroll() { tick(); }

  /* ---------- cursor ---------- */
  if (fine && wide && !reduce) {
    var dot = document.getElementById('cur-dot');
    var ring = document.getElementById('cur-ring');
    var mx = window.innerWidth / 2, my = window.innerHeight / 2, rx = mx, ry = my;
    document.addEventListener('pointermove', function (e) {
      mx = e.clientX; my = e.clientY;
      if (dot) dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)';
      if (ring) {
        var t = e.target;
        ring.classList.toggle('hot', !!(t.closest && t.closest('a,button')));
        ring.classList.toggle('piece', !!(t.closest && t.closest('figure')));
      }
      document.body.classList.add('has-cur');
    }, { passive: true });
    (function loop() {
      rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16;
      if (ring) ring.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0)';
      requestAnimationFrame(loop);
    })();

    [].forEach.call(document.querySelectorAll('[data-magnet]'), function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        el.style.transform = 'translate(' + (dx * 16).toFixed(1) + 'px,' + (dy * 11).toFixed(1) + 'px)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });

    /* lens over each work piece: the same image, a touch larger, inside a circle at the cursor */
    [].forEach.call(document.querySelectorAll('figure'), function (f) {
      var img = f.querySelector('img');
      if (!img) return;
      var lens = document.createElement('span');
      lens.className = 'lens';
      lens.style.backgroundImage = 'url("' + (img.currentSrc || img.getAttribute('src')) + '")';
      f.appendChild(lens);
      f.addEventListener('pointermove', function (e) {
        var r = f.getBoundingClientRect();
        f.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
        f.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
      });
    });
  }

  /* ---------- reveal for the simple (mobile / reduced) path ---------- */
  var rise = [].slice.call(document.querySelectorAll('[data-rise]'));
  if (reduce) {
    rise.forEach(function (el) { el.classList.add('in'); });
  } else {
    var pending = rise.slice();
    function check() {
      if (!pending.length) return;
      var h = window.innerHeight;
      pending = pending.filter(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < h * 0.94 && r.bottom > 0) { el.classList.add('in'); return false; }
        return true;
      });
    }
    window.addEventListener('scroll', check, { passive: true });
    check();
  }

  /* ---------- clock ---------- */
  var clock = document.querySelector('[data-clock]');
  if (clock) {
    var fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo', hour12: false });
    var set = function () { clock.textContent = fmt.format(new Date()); };
    set(); setInterval(set, 20000);
  }

  window.addEventListener('resize', function () { measure(); onScroll(); });
  window.addEventListener('load', function () { measure(); onScroll(); });
  measure(); tick();
  (function loop(){ tick(); requestAnimationFrame(loop); })();
})();
