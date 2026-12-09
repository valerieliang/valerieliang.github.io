/* =========================================================================
   main.js — shared chrome for every page.

   The light/dark switch, the pause-motion button, the greeter on the contact card, the mobile nav drawer, the scroll-reveal
   observer, the publication abstract modal and the sub-tabs. The water is
   drawn by ocean.js and the animals in it by sealife.js.
   ========================================================================= */
(function () {
  'use strict';

  var ABSTRACT_MODAL = `
  <div id="abstract-modal" class="abstract-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <div class="abstract-modal-card">
      <button class="abstract-modal-close" aria-label="Close">&times;</button>
      <p class="abstract-modal-venue" id="modal-venue"></p>
      <h3 class="abstract-modal-title" id="modal-title"></h3>
      <p class="abstract-modal-authors" id="modal-authors"></p>
      <div class="abstract-modal-divider"></div>
      <p class="abstract-modal-label">Abstract</p>
      <p class="abstract-modal-text" id="modal-abstract"></p>
      <a class="abstract-modal-code" id="modal-code" target="_blank" rel="noopener" hidden>View code &#8599;</a>
    </div>
  </div>
`;

  // The greeter: a baby whale shark waving from the contact
  // card, in the same soft colours as the swimmers in sealife.js.
  var WAVING_WHALE_SHARK =
    '<svg viewBox="0 0 124 114" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="whaleSkin" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#b4d1ee"/><stop offset="1" stop-color="#86a9d1"/>' +
      '</linearGradient></defs>' +
      '<path d="M50,24 C54,9 66,3 74,7 C69,13 69,19 72,25Z" fill="#8fb1d8"/>' +
      '<path d="M26,68 C13,71 3,84 4,93 C15,94 27,87 33,80Z" fill="#8fb1d8"/>' +
      '<path class="wave-fin" d="M94,66 C103,59 105,43 114,36 C123,44 119,69 98,82Z" fill="#9dbde2"/>' +
      '<path d="M60,20 C88,20 104,44 104,71 C104,91 86,101 60,101 C34,101 16,91 16,71 C16,44 32,20 60,20Z" fill="url(#whaleSkin)"/>' +
      '<path d="M20,78 C34,69 86,69 100,78 C96,93 81,100 60,100 C39,100 24,93 20,78Z" fill="#eef7fd"/>' +
      '<g fill="#f4fbff" opacity="0.85">' +
        '<circle cx="46" cy="32" r="2.6"/><circle cx="62" cy="29" r="2.2"/><circle cx="76" cy="34" r="2.6"/>' +
        '<circle cx="36" cy="43" r="2.2"/><circle cx="53" cy="42" r="2.8"/><circle cx="69" cy="43" r="2.2"/>' +
        '<circle cx="85" cy="45" r="2.4"/><circle cx="45" cy="53" r="1.8"/><circle cx="61" cy="54" r="2"/>' +
        '<circle cx="76" cy="53" r="1.8"/>' +
      '</g>' +
      '<g class="blink-eyes"><g class="whale-pupils">' +
        '<g fill="#1c3350"><circle cx="30" cy="61" r="4.6"/><circle cx="90" cy="61" r="4.6"/></g>' +
        '<g fill="#fff"><circle cx="31.6" cy="59.4" r="1.6"/><circle cx="91.6" cy="59.4" r="1.6"/></g>' +
      '</g></g>' +
      // Shown instead of the open eyes while it is happy: ^ ^
      '<g class="happy-eyes" fill="none" stroke="#1c3350" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M25,63 L30,57 L35,63"/><path d="M85,63 L90,57 L95,63"/>' +
      '</g>' +
      '<g class="whale-blush" fill="#f3b4c6" opacity="0.7"><ellipse cx="31" cy="72" rx="6" ry="3.2"/><ellipse cx="89" cy="72" rx="6" ry="3.2"/></g>' +
      '<path class="whale-smile" d="M40,69 Q60,84 80,69" fill="none" stroke="#2c486b" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path class="whale-grin" d="M40,69 Q60,92 80,69 Z" fill="#2c486b" stroke="#2c486b" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M8,101 q9,-6 18,0 t18,0 t18,0 t18,0 t18,0 t18,0" fill="none" stroke="#bfe3f5" stroke-opacity="0.65" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M26,110 q9,-5 18,0 t18,0 t18,0 t18,0" fill="none" stroke="#bfe3f5" stroke-opacity="0.3" stroke-width="2" stroke-linecap="round"/>' +
    '</svg>';

  function mount(html, parent) {
    if (!parent) return null;
    var holder = document.createElement('div');
    holder.innerHTML = html.trim();
    var node = holder.firstElementChild;
    parent.appendChild(node);
    return node;
  }

  /* ---------------------------------------------------------------------
     PAUSE MOTION

     One button in the nav stops everything that moves: the water, the
     sharks, the sea life and the CSS animations. The head script on each
     page has already set data-motion="off" on <html> when paused, so CSS can
     stop animations before first paint. It starts paused only when the
     visitor's system asks for reduced motion, until they choose themselves.
     --------------------------------------------------------------------- */
  function savedPaused() {
    var v = null;
    try { v = localStorage.getItem('motion'); } catch (e) {}
    if (v !== null) return v === '0';
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  var paused = savedPaused();

  if (window.Ocean) {
    window.Ocean.setSpeed(paused ? 0 : 1);
    window.Ocean.start(!!document.getElementById('hero'));
  }

  var greeter = document.getElementById('greeter');
  if (greeter) {
    greeter.innerHTML =
      '<button type="button" class="greeter-btn" aria-label="Say hi to the whale shark">' +
        WAVING_WHALE_SHARK +
      '</button>' +
      '<div class="greeter-say" role="status" aria-live="polite"></div>';
  }

  /* ---------------------------------------------------------------------
     COLOUR MODE

     The mode is chosen before first paint by a small script in each page's
     <head>; this adds the switch to the nav and remembers the choice.
     --------------------------------------------------------------------- */
  var root = document.documentElement;
  var SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/>' +
    '<path d="M12 2.5v2.6M12 18.9v2.6M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12h2.6M18.9 12h2.6M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.4 8.4 0 1 0 10.8 10.8Z"/></svg>';

  function currentMode() { return root.getAttribute('data-mode') === 'light' ? 'light' : 'dark'; }

  var navEl = document.querySelector('nav');
  var modeBtn = null;
  if (navEl) {
    var tools = document.createElement('div');
    tools.className = 'nav-tools';
    var motionBtn = document.createElement('button');
    motionBtn.type = 'button';
    motionBtn.className = 'motion-toggle';
    tools.appendChild(motionBtn);
    modeBtn = document.createElement('button');
    modeBtn.type = 'button';
    modeBtn.className = 'mode-toggle';
    tools.appendChild(modeBtn);
    var burger = document.getElementById('nav-hamburger');
    if (burger) tools.appendChild(burger);
    navEl.appendChild(tools);
  }

  function applyMode(mode, save) {
    root.setAttribute('data-mode', mode);
    if (modeBtn) {
      // The icon shows the mode you would switch to.
      modeBtn.innerHTML = mode === 'light' ? MOON : SUN;
      modeBtn.setAttribute('aria-label', mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
      modeBtn.title = modeBtn.getAttribute('aria-label');
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mode === 'light' ? '#cfeaf4' : '#03243a');
    if (save) { try { localStorage.setItem('mode', mode); } catch (e) {} }
    if (window.Ocean && window.Ocean.refresh) window.Ocean.refresh();
  }
  applyMode(currentMode(), false);

  if (modeBtn) {
    modeBtn.addEventListener('click', function () {
      root.classList.add('mode-switching');
      applyMode(currentMode() === 'light' ? 'dark' : 'light', true);
      setTimeout(function () { root.classList.remove('mode-switching'); }, 600);
    });
  }

  // Follow the OS setting until the visitor picks a mode themselves.
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: light)');
    var onSystem = function (e) {
      var saved = null;
      try { saved = localStorage.getItem('mode'); } catch (err) {}
      if (!saved) applyMode(e.matches ? 'light' : 'dark', false);
    };
    if (mq.addEventListener) mq.addEventListener('change', onSystem);
    else if (mq.addListener) mq.addListener(onSystem);
  }

  /* --- Pause motion button --------------------------------------------- */
  var PAUSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
  var PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.8v14.4a1 1 0 0 0 1.5.86l11.5-7.2a1 1 0 0 0 0-1.72L9 3.94a1 1 0 0 0-1.5.86Z"/></svg>';

  function applyPaused(on, save) {
    paused = on;
    root.setAttribute('data-motion', on ? 'off' : 'on');
    // Pausing shows the hero text in its final place; it should not fade in
    // again when motion comes back.
    if (on) root.classList.add('intro-done');
    if (window.Ocean && window.Ocean.setSpeed) window.Ocean.setSpeed(on ? 0 : 1);
    if (motionBtn) {
      // The button names what a click will do.
      var label = on ? 'Play motion' : 'Pause motion';
      motionBtn.innerHTML = (on ? PLAY_ICON : PAUSE_ICON) + '<span class="motion-toggle-text">' + label + '</span>';
      motionBtn.setAttribute('aria-label', label);
      motionBtn.title = on ? 'Motion is paused. Click to play it again.' : 'Pause all motion on the page';
      motionBtn.classList.toggle('is-paused', on);
    }
    if (save) { try { localStorage.setItem('motion', on ? '0' : '100'); } catch (e) {} }
  }
  applyPaused(paused, false);

  if (motionBtn) {
    motionBtn.addEventListener('click', function () { applyPaused(!paused, true); });
  }

  // The abstract modal is only built if the page has something to show in it.
  var hasAbstracts = document.querySelector('[data-abstract]');
  if (hasAbstracts) mount(ABSTRACT_MODAL, document.body);

  /* ---------------------------------------------------------------------
     GREETER - fades in while the contact card is on screen.
     --------------------------------------------------------------------- */
  var contactGlass = document.getElementById('contact-glass');
  if (greeter && contactGlass) {
    var greeterObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        greeter.style.opacity = entry.isIntersecting ? '1' : '0';
      });
    }, { threshold: 0.3 });
    greeterObs.observe(contactGlass);
  }

  /* ---------------------------------------------------------------------
     GREETER - interaction. Its eyes follow the pointer; a click (or Enter)
     makes it hop, blow bubbles and say something.
     --------------------------------------------------------------------- */
  var greeterBtn = greeter && greeter.querySelector('.greeter-btn');
  if (greeterBtn) {
    var pupils = greeter.querySelector('.whale-pupils');
    var say = greeter.querySelector('.greeter-say');
    var LINES = [
      'Hi there! \uD83D\uDC4B',
      'Nice to meet you!',
      'I have thousands of tiny teeth, but I don\u2019t use them to eat!',
      'Fun fact: whale sharks are the biggest fish in the sea.',
      'I only eat plankton, so no need to be shy.',
      'Every whale shark\u2019s spots are unique, like a fingerprint!',
      'Blub blub \uD83E\uDEE7'
    ];
    var clicks = 0, sayTimer = null, happyTimer = null, lookFrame = null, lookAt = null;

    // Eyes follow the pointer, a little.
    document.addEventListener('pointermove', function (e) {
      lookAt = { x: e.clientX, y: e.clientY };
      if (lookFrame) return;
      lookFrame = requestAnimationFrame(function () {
        lookFrame = null;
        var r = greeterBtn.getBoundingClientRect();
        var dx = lookAt.x - (r.left + r.width / 2);
        var dy = lookAt.y - (r.top + r.height * 0.55);
        var d = Math.sqrt(dx * dx + dy * dy) || 1;
        var k = Math.min(1, d / 160) * 1.8;
        pupils.setAttribute('transform', 'translate(' + (dx / d * k).toFixed(2) + ' ' + (dy / d * k).toFixed(2) + ')');
      });
    }, { passive: true });

    function bubbles(n) {
      for (var i = 0; i < n; i++) {
        var b = document.createElement('span');
        b.className = 'greeter-bubble';
        var size = 5 + Math.random() * 8;
        b.style.width = b.style.height = size + 'px';
        b.style.left = (30 + Math.random() * 45) + '%';
        b.style.animationDelay = (i * 0.09 + Math.random() * 0.1) + 's';
        b.style.setProperty('--drift', (Math.random() * 30 - 15) + 'px');
        greeter.appendChild(b);
        b.addEventListener('animationend', function () { this.remove(); });
      }
    }

    function speak(text) {
      say.textContent = text;
      say.classList.remove('show');
      void say.offsetWidth;            // restart the pop-in
      say.classList.add('show');
      clearTimeout(sayTimer);
      sayTimer = setTimeout(function () { say.classList.remove('show'); }, 3200);
    }

    greeterBtn.addEventListener('click', function () {
      clicks++;
      var spin = clicks % 5 === 0;
      greeterBtn.classList.remove('is-happy', 'is-spinning');
      void greeterBtn.offsetWidth;
      greeterBtn.classList.add('is-happy');
      if (spin) greeterBtn.classList.add('is-spinning');
      bubbles(spin ? 10 : 6);
      speak(spin ? 'Wheee! \uD83C\uDF00' : LINES[(clicks - 1) % LINES.length]);
      clearTimeout(happyTimer);
      happyTimer = setTimeout(function () {
        greeterBtn.classList.remove('is-happy', 'is-spinning');
      }, spin ? 1300 : 1100);
    });
  }

  /* ---------------------------------------------------------------------
     SCROLL REVEAL
     --------------------------------------------------------------------- */
  var revealObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  document.querySelectorAll('.reveal, .stagger').forEach(function (el) {
    revealObserver.observe(el);
  });

  /* ---------------------------------------------------------------------
     MOBILE NAV DRAWER
     --------------------------------------------------------------------- */
  var hamburger = document.getElementById('nav-hamburger');
  var drawer = document.getElementById('nav-drawer');

  function closeDrawer() {
    if (hamburger) hamburger.classList.remove('open');
    if (drawer) drawer.classList.remove('open');
  }

  if (hamburger && drawer) {
    hamburger.addEventListener('click', function () {
      var isOpen = hamburger.classList.toggle('open');
      drawer.classList.toggle('open', isOpen);
    });
    window.addEventListener('scroll', closeDrawer, { passive: true });
  }
  window.closeDrawer = closeDrawer;

  /* ---------------------------------------------------------------------
     ABSTRACT MODAL

     Wired by delegation, so a publication entry needs only a data-abstract
     attribute rather than an inline onclick handler.
     --------------------------------------------------------------------- */
  function openAbstractModal(el) {
    var modal = document.getElementById('abstract-modal');
    if (!modal) return;
    document.getElementById('modal-title').textContent = el.dataset.title || '';
    document.getElementById('modal-authors').textContent = el.dataset.authors || '';
    document.getElementById('modal-venue').textContent = el.dataset.venue || '';
    document.getElementById('modal-abstract').textContent = el.dataset.abstract || '';
    var code = document.getElementById('modal-code');
    if (code) {
      code.hidden = !el.dataset.code;
      if (el.dataset.code) code.href = el.dataset.code;
    }
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeAbstractModal() {
    var modal = document.getElementById('abstract-modal');
    if (!modal) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
  }

  if (hasAbstracts) {
    document.querySelectorAll('[data-abstract]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        // A real link inside the entry (e.g. "Code") goes where it points.
        if (e.target.closest && e.target.closest('a')) return;
        openAbstractModal(el);
      });
      el.addEventListener('keydown', function (e) {
        if (e.target !== el) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openAbstractModal(el);
        }
      });
    });

    // Click the backdrop or the close button to dismiss.
    document.addEventListener('click', function (e) {
      if (e.target.id === 'abstract-modal' ||
          e.target.classList.contains('abstract-modal-close')) {
        closeAbstractModal();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAbstractModal();
    });
  }

  window.openAbstractModal = openAbstractModal;
  window.closeAbstractModal = closeAbstractModal;

  /* ---------------------------------------------------------------------
     SUB-TABS

     Pages that carry a lot of content (Experience, Projects) show one group
     at a time instead of stacking every group into a long scroll. A group is
     marked up as:

       <div data-subtab-group>
         <div class="subtabs" role="tablist"> <button class="subtab"
              data-panel="research" ...> </div>
         <section class="subtab-panel" data-panel="research"> ... </section>
       </div>

     The panel name doubles as a URL hash, so experience.html#theses opens
     that group directly. A hash that names an element *inside* a panel (for
     example #jpl, which the home page links to) opens the panel holding it
     and scrolls there.
     --------------------------------------------------------------------- */
  function initSubtabGroup(group) {
    var tabs = Array.prototype.slice.call(group.querySelectorAll('.subtab'));
    var panels = Array.prototype.slice.call(group.querySelectorAll('.subtab-panel'));
    if (!tabs.length || !panels.length) return;

    function revealWithin(panel) {
      // A hidden panel never intersects the viewport, so the scroll-reveal
      // observer never fires for it and its children would stay at opacity 0.
      // Mark them visible as the panel opens.
      panel.querySelectorAll('.reveal, .stagger').forEach(function (el) {
        el.classList.add('visible');
      });
    }

    function activate(name, updateHash) {
      var match = panels.some(function (p) { return p.dataset.panel === name; });
      if (!match) return false;

      tabs.forEach(function (tab) {
        var on = tab.dataset.panel === name;
        tab.classList.toggle('active', on);
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.tabIndex = on ? 0 : -1;
      });

      panels.forEach(function (panel) {
        var on = panel.dataset.panel === name;
        panel.classList.toggle('active', on);
        panel.hidden = !on;
        if (on) revealWithin(panel);
      });

      if (updateHash && window.history && window.history.replaceState) {
        window.history.replaceState(null, '', '#' + name);
      }
      return true;
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        activate(tab.dataset.panel, true);
      });
    });

    // Left/right arrows move between tabs, per the usual tablist convention.
    var list = group.querySelector('.subtabs');
    if (list) {
      list.addEventListener('keydown', function (e) {
        var i = tabs.indexOf(document.activeElement);
        if (i === -1) return;
        var next = null;
        if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') next = tabs[0];
        else if (e.key === 'End') next = tabs[tabs.length - 1];
        if (!next) return;
        e.preventDefault();
        next.focus();
        activate(next.dataset.panel, true);
      });
    }

    // Opening state: honour the hash if it points at a panel or at something
    // inside one, otherwise fall back to the first tab.
    var hash = (window.location.hash || '').replace(/^#/, '');
    var opened = false;

    if (hash) {
      if (activate(hash, false)) {
        opened = true;
      } else {
        var target = document.getElementById(hash);
        var owner = target && target.closest ? target.closest('.subtab-panel') : null;
        if (owner && activate(owner.dataset.panel, false)) {
          opened = true;
          setTimeout(function () {
            target.scrollIntoView({ behavior: paused ? 'auto' : 'smooth', block: 'start' });
          }, 80);
        }
      }
    }

    if (!opened) activate(tabs[0].dataset.panel, false);
  }

  document.querySelectorAll('[data-subtab-group]').forEach(initSubtabGroup);

})();
