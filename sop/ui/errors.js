/* SOP Builder loud errors: every unexpected condition shows a red banner. Never a blank screen, never a swallowed error. Build 76b
   (spec/example_forms_76b.md part 6): the banner says what happened in plain words and what to do; the place and the full technical text
   wait behind "+ details"; an action that works afterwards clears it. Classic script (global ERRORS). */
const ERRORS = (function () {
  const TODO = 'Try again. If it comes back, open + details and send them to Vishal.';
  let lastAt = 0;
  function el() { return document.getElementById('error-banner'); }
  function plain(text) { return (typeof ENGINE_FORMS !== 'undefined') ? ENGINE_FORMS.plainError(text) : text; }
  function show(place, err) {
    const msg = (err && err.message) ? err.message : String(err);
    const text = (msg.indexOf(place) === 0 ? '' : place + ': ') + msg;
    console.error('[error] ' + text, err);
    lastAt = Date.now();
    const b = el();
    if (!b) { alert(text); return; }
    const line = document.createElement('div');
    line.className = 'error-line';
    line.innerHTML = '<span class="err-plain"></span> <button type="button" class="err-more">+ details</button><div class="err-details" hidden></div>';
    line.querySelector('.err-plain').textContent = plain(text) + ' ' + TODO;
    line.querySelector('.err-details').textContent = text;
    line.querySelector('.err-more').onclick = function () {
      const d = line.querySelector('.err-details');
      d.hidden = !d.hidden;
      this.textContent = d.hidden ? '+ details' : '− details';
    };
    b.appendChild(line);
    b.hidden = false;
  }
  function clear() {
    const b = el();
    if (b) { b.innerHTML = ''; b.hidden = true; }
    lastAt = 0;
  }
  /* clearOlder(t): an action started at time t worked; an error shown before it goes */
  function clearOlder(t) { if (lastAt && lastAt < t) { clear(); } }
  function install() {
    window.addEventListener('error', function (e) {
      show('window', e.error || e.message);
    });
    window.addEventListener('unhandledrejection', function (e) {
      show('promise', e.reason);
    });
  }
  return { show: show, clear: clear, clearOlder: clearOlder, install: install };
})();
