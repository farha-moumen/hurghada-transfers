/* Red Sea Line — interactions */
(function () {
  'use strict';

  /* header state */
  var header = document.querySelector('.site-header');
  var isHome = document.body.classList.contains('page-home');
  function onScroll() {
    if (!header) return;
    var stuck = window.scrollY > (isHome ? 40 : 8);
    header.classList.toggle('is-stuck', stuck);
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* mobile nav */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      document.body.classList.toggle('nav-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        nav.classList.remove('is-open');
        document.body.classList.remove('nav-open');
      }
    });
  }

  /* reveal on scroll */
  var reveals = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && reveals.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* price widget */
  var widget = document.querySelector('[data-widget]');
  if (widget) {
    var dest = widget.querySelector('#w-dest');
    var veh = widget.querySelector('#w-vehicle');
    var out = widget.querySelector('[data-price]');
    var note = widget.querySelector('[data-price-note]');
    function update() {
      var opt = dest.options[dest.selectedIndex];
      var v = veh.value;
      var price = opt.getAttribute('data-' + v);
      var name = veh.options[veh.selectedIndex].getAttribute('data-name');
      if (out) out.textContent = '';
      if (note) note.textContent = name || '';
    }
    dest.addEventListener('change', update);
    veh.addEventListener('change', update);
    update();

    var go = widget.querySelector('[data-widget-go]');
    if (go) {
      go.addEventListener('click', function (e) {
        e.preventDefault();
        var q = 'dest=' + encodeURIComponent(dest.value) + '&vehicle=' + encodeURIComponent(veh.value);
        var d = widget.querySelector('#w-date');
        if (d && d.value) q += '&date=' + encodeURIComponent(d.value);
        window.location.href = widget.getAttribute('data-book-page') + '?' + q;
      });
    }
  }

  /* prefill booking form from url */
  var form = document.querySelector('[data-book-form]');
  if (form) {
    var params = new URLSearchParams(window.location.search);
    ['dest', 'vehicle', 'date', 'tour', 'type'].forEach(function (k) {
      if (!params.has(k)) return;
      var el = form.querySelector('[name="' + k + '"]');
      if (!el) return;
      var val = params.get(k);
      var found = false;
      Array.prototype.forEach.call(el.options || [], function (o) {
        if (o.value === val) { el.value = val; found = true; }
      });
      if (el.type === 'date') el.value = val;
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var status = form.querySelector('[data-form-status]');
      var btn = form.querySelector('button[type="submit"]');
      if (form.checkValidity && !form.checkValidity()) {
        if (form.reportValidity) form.reportValidity();
        return;
      }
      var endpoint = form.getAttribute('data-endpoint');
      if (form.getAttribute('data-enabled') !== '1' || !endpoint) {
        if (status) {
          status.className = 'form-status is-err';
          status.textContent = form.getAttribute('data-off') || '';
        }
        return;
      }
      var data = {};
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name || !el.value) return;
        if (el.type === 'submit' || el.type === 'button' || el.type === 'hidden') return;
        var label = form.querySelector('label[for="' + el.id + '"]');
        var text = label ? label.textContent.replace(/\s*\*$/, '').trim() : el.name;
        var shown = el.tagName === 'SELECT' ? el.options[el.selectedIndex].text : el.value;
        data[text] = shown;
      });
      data['Strona'] = data['Strona'] || location.pathname;
      var ak = form.getAttribute('data-access-key');
      if (ak) data.access_key = ak;
      var subject = form.querySelector('input[name="_subject"]');
      if (subject) data._subject = subject.value;
      var label0 = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = form.getAttribute('data-sending') || label0; }
      if (status) { status.className = 'form-status'; status.textContent = ''; }
      var ctrl = ('AbortController' in window) ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 9000) : null;
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        signal: ctrl ? ctrl.signal : undefined,
        body: JSON.stringify(data)
      }).then(function (r) {
        return r.json().catch(function () { return {}; });
      }).then(function (res) {
        if (timer) clearTimeout(timer);
        var ok = res && (res.success === 'true' || res.success === true);
        if (status) {
          status.className = 'form-status ' + (ok ? 'is-ok' : 'is-err');
          status.textContent = ok ? form.getAttribute('data-ok') : form.getAttribute('data-err');
        }
        if (ok && form.reset) form.reset();
      }).catch(function () {
        if (timer) clearTimeout(timer);
        if (status) {
          status.className = 'form-status is-err';
          status.textContent = form.getAttribute('data-err');
        }
      }).then(function () {
        if (btn) { btn.disabled = false; btn.textContent = form.getAttribute('data-submit') || label0; }
      });
    });
  }


  /* visitor counter: the figure is 2000 plus the real count from the counter service.
     A visitor is counted once; a reload only reads the number. */
  var vis = document.querySelector('[data-visits]');
  if (vis) {
    var counted = false;
    try { counted = localStorage.getItem('rsl_visit') === '1'; } catch (err) {}
    var url = 'https://abacus.jasoncameron.dev/' + (counted ? 'get' : 'hit') + '/red-sealine/guests';
    fetch(url, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      var n0 = null;
      if (d && typeof d.value === 'number') n0 = d.value;
      else if (d && d.error) n0 = 0;            /* the counter has no visits yet */
      if (n0 === null) return;
      if (!counted) { try { localStorage.setItem('rsl_visit', '1'); } catch (err) {} }
      var n = n0;
      if (!(n > 0)) return;                      /* nothing real to show yet */
      var el = vis.querySelector('[data-visits-n]');
      if (el) {
        try { el.textContent = new Intl.NumberFormat(document.documentElement.lang || 'pl').format(n); }
        catch (err) { el.textContent = String(n); }
      }
      vis.hidden = false;
    }).catch(function () {});
  }


  /* remember the language a visitor picks, so the root does not bounce them */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('.lang a') : null;
    if (!a) return;
    var code = a.getAttribute('hreflang');
    if (!code) return;
    try {
      localStorage.setItem('rsl_lang_v2', JSON.stringify({ l: code, t: Date.now() }));
      localStorage.removeItem('rsl_lang');
    } catch (err) {}
  });

  /* year */
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
