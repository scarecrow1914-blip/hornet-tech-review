(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  var issueId = params.get('issue') || '2026-12';
  if (!/^[a-z0-9-]+$/i.test(issueId)) issueId = '2026-12';
  var base = 'issues/' + issueId + '/';
  var book = document.getElementById('book');
  var wrap = document.getElementById('bookwrap');
  var prev = document.getElementById('prev');
  var next = document.getElementById('next');
  var counter = document.getElementById('counter');
  var pf = null, issue = null;

  function fail(msg) { var e = document.getElementById('err'); e.hidden = false; e.textContent = msg; counter.textContent = msg; }

  fetch(base + 'issue.json').then(function (r) { if (!r.ok) throw new Error('issue not found'); return r.json(); })
    .then(init).catch(function (e) { fail('Could not load this issue. Please use the PDF link.'); console.error(e); });

  function init(data) {
    issue = data;
    var n = issue.pages.length;
    document.title = issue.title + ' · ' + issue.issue + (issue.subtitle ? ': ' + issue.subtitle : '');
    document.getElementById('issue-name').textContent = issue.issue + (issue.subtitle ? ' · ' + issue.subtitle : '');
    var pdf = issue.pdfUrl || (base + issue.pdf);
    var dl = document.getElementById('pdf-link'); dl.href = pdf;
    if (issue.pdfUrl) { dl.removeAttribute('download'); dl.target = '_blank'; dl.rel = 'noopener'; dl.textContent = issue.pdfLabel || 'Full issue'; }
    else { dl.setAttribute('download', issue.pdf); }
    var fn = document.getElementById('full-issue-note'); if (fn && issue.pdfUrl) fn.href = issue.pdfUrl;
    var al = document.getElementById('a11y-link'); al.href = pdf;
    if (issue.pdfUrl && issue.a11yLabel) al.textContent = issue.a11yLabel;

    var list = document.getElementById('page-text');
    issue.pages.forEach(function (p, i) {
      var img = document.createElement('img');
      img.src = base + p.src; img.alt = p.alt || (p.label || ('Page ' + (i + 1)));
      img.draggable = false;
      var d = document.createElement('div');
      d.className = 'page'; d.appendChild(img);
      if (i === 0 || i === n - 1) d.setAttribute('data-density', 'hard');
      book.appendChild(d);
      var li = document.createElement('li'); li.textContent = (p.label || ('Page ' + (i + 1))) + ': ' + (p.alt || '');
      list.appendChild(li);
    });
    // add image styles
    var st = document.createElement('style');
    st.textContent = '.page{background:#1d2e70;overflow:hidden}.page img{width:100%;height:100%;object-fit:contain;display:block}';
    document.head.appendChild(st);

    var ratio = issue.pageHeight / issue.pageWidth;
    function avail() {
      var r = wrap.getBoundingClientRect();
      return { w: Math.max(200, r.width), h: Math.max(200, r.height) };
    }
    var a = avail();
    pf = new St.PageFlip(book, {
      width: issue.pageWidth, height: issue.pageHeight,
      size: 'stretch',
      minWidth: 200, maxWidth: 1400,
      minHeight: Math.round(200 * ratio), maxHeight: Math.round(1400 * ratio),
      showCover: true, usePortrait: true, drawShadow: true, maxShadowOpacity: 0.5,
      flippingTime: 800, mobileScrollSupport: false, swipeDistance: 30,
      startPage: Math.max(0, Math.min(n - 1, (parseInt(params.get('page'), 10) || 1) - 1))
    });
    pf.loadFromHTML(book.querySelectorAll('.page'));
    pf.on('flip', update);
    pf.on('changeOrientation', function () { setTimeout(update, 50); });
    pf.on('init', update);
    update();

    prev.addEventListener('click', function () { pf.flipPrev(); });
    next.addEventListener('click', function () { pf.flipNext(); });
    document.addEventListener('keydown', function (e) {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); pf.flipNext(); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); pf.flipPrev(); }
      else if (e.key === 'Home') { e.preventDefault(); pf.turnToPage(0); update(); }
      else if (e.key === 'End') { e.preventDefault(); pf.turnToPage(n - 1); update(); }
    });
    var fsBtn = document.getElementById('fs-btn');
    fsBtn.addEventListener('click', function () {
      var el = document.documentElement;
      if (!document.fullscreenElement) { (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el); }
      else { (document.exitFullscreen || document.webkitExitFullscreen || function () {}).call(document); }
    });
    document.addEventListener('fullscreenchange', function () {
      var on = !!document.fullscreenElement;
      fsBtn.textContent = on ? 'Exit fullscreen' : 'Fullscreen';
      fsBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 100);
    });
    // Fit the book to the available height (stretch sizing follows the container width)
    function fit() {
      var r = document.getElementById('stage').getBoundingClientRect();
      var arrows = prev.getBoundingClientRect().width * 2 + 32;
      var aw = r.width - arrows - 12, ah = r.height - 20;
      // portrait (single page) when the stage is narrower than ~760px: phones and narrow iframes
      var portrait = aw < 760;
      book.style.minWidth = portrait ? '0px' : '';
      var w = portrait ? ah / ratio : 2 * ah / ratio;
      w = Math.min(w, aw);
      wrap.style.flex = '0 0 auto';
      wrap.style.width = Math.floor(w) + 'px';
      wrap.style.height = '100%';
      setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 30);
    }
    window.addEventListener('resize', function () { clearTimeout(window.__fitT); window.__fitT = setTimeout(function () { fit(); setTimeout(function(){ window.dispatchEvent(new Event('resize')); }, 80); }, 120); });
    pf.on('changeOrientation', function () { setTimeout(fit, 60); });
    fit();
    window.hornetFlipbook = pf; // for testing
  }

  function update() {
    if (!pf || !issue) return;
    var n = issue.pages.length;
    var i = pf.getCurrentPageIndex();
    var portrait = pf.getOrientation() === 'portrait';
    var txt;
    if (i === 0) txt = 'Cover · Page 1 of ' + n;
    else if (!portrait && i < n - 1 && i % 2 === 1) txt = 'Pages ' + (i + 1) + '–' + (i + 2) + ' of ' + n;
    else if (!portrait && i < n - 1 && i % 2 === 0) txt = 'Pages ' + i + '–' + (i + 1) + ' of ' + n;
    else txt = 'Page ' + (i + 1) + ' of ' + n;
    counter.textContent = txt;
    prev.disabled = i <= 0;
    next.disabled = i >= n - 1;
  }
})();
