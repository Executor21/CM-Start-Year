/* English / Greek. The program writes its texts in English; here every text on the page is looked up in lang_el.js and replaced.
   Names and texts of the game are left alone: everything inside .notr. Going back to English puts the first texts back. */
(function (g) {
  'use strict';
  const EL = g.LANG_EL, ATTRS = ['title', 'placeholder', 'data-tip'];
  const texts = new Map(Object.entries(EL.text).map(([k, v]) => [k.toLowerCase(), v]));   // titlecase.js may have changed the capitals
  const first = new WeakMap(), firstAttr = new WeakMap();                                // node -> { en, el }
  let lang = 'en';
  function one(s) {
    const hit = texts.get(s.toLowerCase()); if (hit !== undefined) return hit;
    for (const [re, to] of EL.patterns) { const m = re.exec(s); if (m) return typeof to === 'function' ? to(...m.slice(1).map(x => x === undefined ? '' : x), one) : to.replace(/\$(\d)/g, (_, n) => m[n] ?? ''); }
    return null;
  }
  function el(s) {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s); if (!/[a-z]/i.test(m[2])) return s;
    const whole = one(m[2]); if (whole !== null) return m[1] + whole + m[3];
    if (!m[2].includes('\n')) {   // a text of several sentences, when each one is known
      const l = m[2].split(/(?<=[.!?]) (?=[A-Z0-9])/); if (l.length > 1) { const to = l.map(one); if (to.every(x => x !== null)) return m[1] + to.join(' ') + m[3]; }
    }
    if (m[2].includes('\n')) return m[1] + m[2].split('\n').map(l => el(l)).join('\n') + m[3];
    return s;
  }
  const t = s => lang === 'el' ? el(String(s)) : String(s);
  function text(n) {
    const v = n.nodeValue; if (!v || !v.trim()) return;
    const p = n.parentElement; if (!p || p.closest('script, style, .notr')) return;
    const was = first.get(n); if (was && was.el === v) return;
    if (lang !== 'el') return;
    const to = el(v); if (to === v) return;
    first.set(n, { en: v, el: to }); n.nodeValue = to;
  }
  function attrs(e) {
    if (e.closest('.notr')) return;
    for (const a of ATTRS) {
      const v = e.getAttribute(a); if (!v) continue;
      const m = firstAttr.get(e) || {}; if (m[a] && m[a].el === v) continue;
      if (lang !== 'el') continue;
      const to = a === 'data-tip' ? el(v.replace(/\\n/g, '\n')) : el(v); if (to === v) continue;
      m[a] = { en: v, el: to }; firstAttr.set(e, m); e.setAttribute(a, to);
    }
  }
  function each(root, onText, onEl) {
    if (root.nodeType === 3) return onText(root);
    if (root.nodeType !== 1) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n = root;
    do { if (n.nodeType === 3) onText(n); else onEl(n); } while ((n = w.nextNode()));
  }
  function set(l) {
    lang = l === 'el' ? 'el' : 'en'; 
    document.documentElement.lang = lang;
    if (lang === 'el') each(document.body, text, attrs);
    else each(document.body, n => { const w = first.get(n); if (w && w.el === n.nodeValue) { first.delete(n); n.nodeValue = w.en; } },
      e => { const m = firstAttr.get(e); if (m) for (const a in m) if (e.getAttribute(a) === m[a].el) e.setAttribute(a, m[a].en); firstAttr.delete(e); });
  }
  g.I18N = { t, set, lang: () => lang };
  document.documentElement.lang = lang;
  if (lang === 'el') each(document.body, text, attrs);
  new MutationObserver(ms => {
    for (const m of ms) { if (m.type === 'characterData') text(m.target); else if (m.type === 'attributes') attrs(m.target); else m.addedNodes.forEach(n => each(n, text, attrs)); }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
})(window);
