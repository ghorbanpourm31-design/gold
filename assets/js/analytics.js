/* Google Analytics 4, loaded by consent.js ONLY after the visitor consented to "Analyse".
   Google Consent Mode v2, basic implementation: no Google tag exists on the page before
   consent; all advertising signals stay denied; analytics_storage is granted here because
   this file only ever runs after consent.
   Privacy-conscious events only: page_view (automatic), click_contact_email, click_phone,
   contact_form_start, contact_form_submit. Never names, email addresses, phone numbers or
   message text. */
(() => {
  'use strict';
  const me = document.currentScript;
  const id = me && me.dataset.ga4;
  if (!id || window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
  gtag('consent', 'update', { analytics_storage: 'granted' });
  gtag('js', new Date());
  gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
  document.head.appendChild(s);
  const ALLOWED = ['click_contact_email', 'click_phone', 'contact_form_start', 'contact_form_submit'];
  document.addEventListener('cx:track', (e) => {
    const d = e.detail || {};
    if (!ALLOWED.includes(d.name)) return;
    const params = {};
    if (d.params && typeof d.params.form_area === 'string') params.form_area = d.params.form_area.slice(0, 20); // a category, not personal data
    gtag('event', d.name, params);
  });
})();
