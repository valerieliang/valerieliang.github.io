/* =========================================================================
   main.js — shared chrome for every page.

   The greeter on the contact card, the mobile nav drawer, the scroll-reveal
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
      '<g class="blink-eyes" fill="#1c3350"><circle cx="30" cy="61" r="4.6"/><circle cx="90" cy="61" r="4.6"/></g>' +
      '<g fill="#fff"><circle cx="31.6" cy="59.4" r="1.6"/><circle cx="91.6" cy="59.4" r="1.6"/></g>' +
      '<g fill="#f3b4c6" opacity="0.7"><ellipse cx="31" cy="72" rx="6" ry="3.2"/><ellipse cx="89" cy="72" rx="6" ry="3.2"/></g>' +
      '<path d="M40,69 Q60,84 80,69" fill="none" stroke="#2c486b" stroke-width="2.6" stroke-linecap="round"/>' +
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

  // The scrim dims the reading column; the ocean canvases sit around it.
  mount('<div class="content-scrim" aria-hidden="true"></div>', document.body);
  if (window.Ocean) window.Ocean.start(!!document.getElementById('hero'));

  var greeter = document.getElementById('greeter');
  if (greeter) greeter.innerHTML = WAVING_WHALE_SHARK;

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
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }
      }
    }

    if (!opened) activate(tabs[0].dataset.panel, false);
  }

  document.querySelectorAll('[data-subtab-group]').forEach(initSubtabGroup);

})();
