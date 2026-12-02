/* ConsultAxis consent manager (self-hosted, no third party).
   Reads the service list from <script id="consent-config"> (generated from site.config.mjs).

   - No optional service configured: nothing is stored and no banner is shown; "Cookie-Einstellungen"
     explains that no cookies are used.
   - Optional services configured (e.g. Google Analytics 4):
     * first visit: a non-blocking banner with "Alle akzeptieren", "Alle ablehnen" and "Einstellungen",
       accept and reject equally prominent; Imprint and Privacy Policy stay usable;
     * nothing optional loads before a choice; no category is preselected;
     * the choice is stored in localStorage (strictly necessary to remember consent) with the policy
       version and a timestamp; a new version asks again;
     * "Cookie-Einstellungen" in the footer reopens the settings; withdrawing deletes the analytics
       cookies and reloads so nothing keeps running. Closing a dialog is never treated as consent. */
(() => {
  'use strict';
  const el = document.getElementById('consent-config');
  if (!el) return;
  let cfg;
  try { cfg = JSON.parse(el.textContent); } catch (e) { return; }
  const T = cfg.text || {};
  const services = Array.isArray(cfg.services) ? cfg.services : [];
  const cats = [...new Set(services.map((s) => s.category))];
  const KEY = 'cx-consent';

  const read = () => {
    if (!services.length) return null;
    try { const v = JSON.parse(window.localStorage.getItem(KEY)); return v && v.version === cfg.version ? v : null; } catch (e) { return null; }
  };
  const store = (choices) => {
    const rec = { version: cfg.version, timestamp: new Date().toISOString(), choices };
    try { window.localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) { /* private mode: asked again next time */ }
    return rec;
  };
  const apply = (rec) => {
    services.forEach((s) => {
      if (!rec.choices[s.category] || !s.src || document.querySelector(`script[data-consent-id="${s.id}"]`)) return;
      const sc = document.createElement('script');
      sc.src = s.src; sc.defer = true; sc.dataset.consentId = s.id;
      if (s.ga4Id) sc.dataset.ga4 = s.ga4Id;
      document.head.appendChild(sc);
    });
    document.dispatchEvent(new CustomEvent('consent:change', { detail: rec }));
  };
  // remove analytics cookies on withdrawal (host and parent domain)
  const purge = () => {
    const host = location.hostname;
    const domains = [host, host.replace(/^www\./, ''), '.' + host.replace(/^www\./, '')];
    document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^_ga(_|$)|^_gid$|^_gat/.test(n)).forEach((n) => {
      domains.forEach((d) => { document.cookie = `${n}=; Max-Age=0; path=/; domain=${d}`; });
      document.cookie = `${n}=; Max-Age=0; path=/`;
    });
  };

  const h = (tag, props = {}, kids = []) => {
    const n = document.createElement(tag);
    Object.entries(props).forEach(([k, v]) => { if (k === 'text') n.textContent = v; else if (k === 'class') n.className = v; else n.setAttribute(k, v); });
    kids.forEach((k) => k && n.appendChild(typeof k === 'string' ? document.createTextNode(k) : k));
    return n;
  };
  const xIcon = () => { const d = document.createElement('span'); d.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'; return d.firstChild; };
  const privacyLink = () => h('a', { href: cfg.privacyUrl, text: T.privacyLink });
  const all = (v) => Object.fromEntries(cats.map((c) => [c, v]));

  let bar = null; let dlg = null;
  const closeBar = () => { if (bar) { bar.remove(); bar = null; } };

  function decide(choices) {
    const prev = read();
    const rec = store(choices);
    closeBar();
    if (dlg && dlg.open) dlg.close();
    const revoked = prev && Object.keys(prev.choices).some((k) => prev.choices[k] && !choices[k]);
    if (revoked) { purge(); window.location.reload(); } else apply(rec);
  }

  // ----- first layer: banner -----
  function showBar() {
    if (bar) return;
    const accept = h('button', { type: 'button', class: 'btn', text: T.acceptAll });
    const reject = h('button', { type: 'button', class: 'btn', text: T.rejectAll });
    const settings = h('button', { type: 'button', class: 'btn btn--ghost', text: T.settings });
    accept.addEventListener('click', () => decide(all(true)));
    reject.addEventListener('click', () => decide(all(false)));
    settings.addEventListener('click', () => openSettings());
    bar = h('section', { class: 'cookiebar', role: 'region', 'aria-labelledby': 'cookiebar-title' }, [
      h('div', {}, [
        h('h2', { id: 'cookiebar-title', text: T.bannerTitle }),
        h('p', { text: T.bannerText }),
        h('p', { class: 'cookiebar__note' }, [T.footerNote + ' ', privacyLink(), '.']),
      ]),
      h('div', { class: 'cookiebar__actions' }, [accept, reject, settings]),
    ]);
    document.body.appendChild(bar);
  }

  // ----- second layer: granular settings (also the footer link) -----
  function openSettings() {
    if (dlg) dlg.remove();
    dlg = h('dialog', { class: 'consent', 'aria-labelledby': 'consent-title' });
    const x = h('button', { type: 'button', class: 'consent__x', 'aria-label': T.close }, [xIcon()]);
    x.addEventListener('click', () => dlg.close());
    const inner = h('div', { class: 'consent__inner' });

    if (!services.length) {
      const done = h('button', { type: 'button', class: 'btn consent__done', text: T.close });
      done.addEventListener('click', () => dlg.close());
      inner.append(h('h2', { id: 'consent-title', text: T.title }), h('p', { class: 'consent__lead', text: T.noneTitle }), h('p', { text: T.noneText }), h('p', {}, [privacyLink()]), done);
    } else {
      const current = read();
      const boxes = {};
      const list = h('div', { class: 'consent__cats' });
      const nec = h('input', { type: 'checkbox', id: 'consent-necessary', checked: '', disabled: '' });
      list.append(h('div', { class: 'consent__cat' }, [h('label', { for: 'consent-necessary', text: T.necessary }), nec, h('p', { text: T.necessaryText })]));
      cats.forEach((cat) => {
        const id = 'consent-' + cat;
        const box = h('input', { type: 'checkbox', id });
        box.checked = !!(current && current.choices[cat]); // never preselected
        boxes[cat] = box;
        const details = services.filter((s) => s.category === cat).map((s) => h('p', {}, [
          h('strong', { text: s.name }), ` · ${T.provider}: ${s.provider} · ${T.location}: ${s.location}${s.cookies && s.cookies.length ? ` · ${T.cookies}: ${s.cookies.join(', ')}` : ''}. ${s.purpose || ''}`,
        ]));
        list.append(h('div', { class: 'consent__cat' }, [h('label', { for: id, text: T[cat] || cat }), box, h('p', { text: T[cat + 'Text'] || '' }), ...details]));
      });
      const accept = h('button', { type: 'button', class: 'btn btn--equal', text: T.acceptAll });
      const reject = h('button', { type: 'button', class: 'btn btn--equal', text: T.rejectAll });
      const save = h('button', { type: 'button', class: 'btn btn--ghost', text: T.save });
      accept.addEventListener('click', () => decide(all(true)));
      reject.addEventListener('click', () => decide(all(false)));
      save.addEventListener('click', () => decide(Object.fromEntries(cats.map((c) => [c, boxes[c].checked]))));
      inner.append(h('h2', { id: 'consent-title', text: T.title }), h('p', { text: T.bannerText }), list,
        h('div', { class: 'consent__actions' }, [reject, accept]), h('div', {}, [save]),
        h('p', { class: 'cookiebar__note' }, [T.footerNote + ' ', privacyLink(), '.']));
    }
    dlg.append(x, inner);
    document.body.appendChild(dlg);
    dlg.addEventListener('close', () => { const opener = document.querySelector('[data-consent-open]'); if (opener && !bar) opener.focus(); });
    dlg.showModal();
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-consent-open]');
    if (b) { e.preventDefault(); openSettings(); }
  });

  if (services.length) {
    const rec = read();
    if (rec) apply(rec); else showBar();
  }
})();
