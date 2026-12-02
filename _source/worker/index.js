// ConsultAxis contact form on Cloudflare Workers.
//
// The website itself is served as static assets; only /api/* reaches this code
// (wrangler.jsonc: assets.run_worker_first). It mirrors public/api/contact.php:
// same-origin check, honeypot, minimum fill time, server-side validation, header-injection
// protection, one plain-text email to the configured mailbox, NOTHING stored.
//
// Email is sent with Cloudflare Email Routing's send_email binding (SEND_EMAIL). Requirements:
// Email Routing enabled for consultaxis.de, info@consultaxis.de added and verified as a
// destination address. See _source/README.md, "Deployment".
import { EmailMessage } from 'cloudflare:email';
import cfg from './contact-config.json';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
});

const b64 = (str) => btoa(String.fromCharCode(...new TextEncoder().encode(str)));
const headerWord = (str) => (/^[\x20-\x7e]*$/.test(str) ? str : `=?UTF-8?B?${b64(str)}?=`);

async function handleContact(request, url, env) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
  const wantsJson = (request.headers.get('accept') || '').includes('application/json');
  let form;
  try { form = await request.formData(); } catch { return json({ ok: false, error: 'form' }, 400); }
  const get = (k) => String(form.get(k) ?? '');
  const lang = cfg.languages.includes(get('lang')) ? get('lang') : cfg.languages[0];
  const respond = (ok, status = 200, error = '') => (wantsJson
    ? json(ok ? { ok: true } : { ok: false, error }, ok ? 200 : status)
    : Response.redirect(new URL(ok ? cfg.redirects[lang].ok : cfg.redirects[lang].error, url).toString(), 303));

  const origin = request.headers.get('origin');
  if (origin) {
    let host = '';
    try { host = new URL(origin).host; } catch { /* invalid origin */ }
    if (host !== url.host) return respond(false, 403, 'origin');
  }
  if (get('website').trim() !== '') return respond(true); // honeypot: pretend success
  const ts = parseInt(get('ts'), 10) || 0;
  if (ts > 0) {
    const age = Date.now() - ts;
    if (age < 3000) return respond(true); // filled in faster than a person can
    if (age > 86400000) return respond(false, 400, 'expired');
  }

  const clean = (k, max, multiline = false) => {
    let v = get(k).replace(/\0/g, '');
    v = multiline ? v.replace(/\r\n?/g, '\n') : v.replace(/[\r\n\t]+/g, ' ');
    return [...v.trim()].slice(0, max).join('');
  };
  const name = clean('name', 200); const company = clean('company', 200); const email = clean('email', 254);
  const phone = clean('phone', 50); const area = clean('area', 40); let topic = clean('topic', 20);
  const message = clean('message', 5000, true);

  const errors = [];
  if (!name) errors.push('name');
  if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(email)) errors.push('email');
  if (!cfg.areas.includes(area)) errors.push('area');
  if (!message) errors.push('message');
  if (phone && !/^[0-9 +()/.\-]{3,50}$/.test(phone)) errors.push('phone');
  if (errors.length) return respond(false, 422, errors.join(','));
  if (!cfg.topics.includes(topic) || (topic && area !== 'realestate')) topic = '';

  const areaLabel = cfg.areaLabels[area] ?? area;
  const topicLabel = cfg.topicLabels[topic] ?? '-';
  const subject = `Website-Anfrage: ${area ? areaLabel : 'Allgemein'}${topic ? ` / ${topicLabel}` : ''} (${name})`;
  const body = [
    'Neue Anfrage über das Kontaktformular der Website', '',
    `Bereich:     ${areaLabel}`, `Thema:       ${topicLabel}`, `Name:        ${name}`,
    `Unternehmen: ${company || '-'}`, `E-Mail:      ${email}`, `Telefon:     ${phone || '-'}`,
    `Sprache:     ${lang.toUpperCase()}`, '', 'Nachricht:', message, '', '-- ',
    'Diese Nachricht wurde nicht auf dem Webserver gespeichert.',
  ].join('\r\n');
  const domain = cfg.from.split('@')[1];
  const raw = [
    `From: ${headerWord(cfg.fromName)} <${cfg.from}>`, `To: <${cfg.recipient}>`, `Reply-To: <${email}>`,
    `Subject: ${headerWord(subject)}`, `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${domain}>`, 'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: 8bit', 'X-Mailer: ConsultAxis-Website', '', body,
  ].join('\r\n');

  try {
    if (!env.SEND_EMAIL) throw new Error('SEND_EMAIL binding missing');
    await env.SEND_EMAIL.send(new EmailMessage(cfg.from, cfg.recipient, raw));
    return respond(true);
  } catch (e) {
    console.error('contact form: email not sent', e && e.message);
    return respond(false, 502, 'mail');
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/contact' || url.pathname === '/api/contact/') return handleContact(request, url, env);
    if (url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
