/**
 * LA FERME DES GARRATES — Utilitaires partagés
 * =============================================
 * Fonctions pures, aucune dépendance externe.
 */

'use strict';

const Utils = {

  // ── Formatage ─────────────────────────────────────
  prix(valeur) {
    return Number(valeur).toFixed(2).replace('.', ',') + '\u00a0€';
  },

  dateHumaine(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'long', year: 'numeric',
    });
  },

  dateHeureHumaine(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
         + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  },

  // ── Quantités ─────────────────────────────────────
  // Extrait la valeur numérique d'une option ("1.5 kg" → 1.5, "500g" → 0.5)
  parseQuantite(option) {
    const str   = (option || '').toLowerCase().trim();
    const match = str.match(/[\d.,]+/);
    if (!match) return 1;
    const val = parseFloat(match[0].replace(',', '.'));
    if (/^[\d.,]+\s*g\b/.test(str) && !/kg/.test(str)) return val / 1000;
    if (/^[\d.,]+\s*cl\b/.test(str))                   return val / 100;
    if (/^[\d.,]+\s*ml\b/.test(str))                   return val / 1000;
    return val;
  },

  calculerSousTotal(prix, option) {
    return prix * this.parseQuantite(option);
  },

  // ── Libellés ──────────────────────────────────────
  libStatut(s) {
    const map = {
      nouvelle:  'Nouvelle',
      confirmee: 'Confirmée',
      prete:     'Prête',
      livree:    'Livrée',
      annulee:   'Annulée',
    };
    return map[s] || s;
  },

  libPaiement(p) {
    const map = {
      espece: '💵 Espèces',
      paypal: '🅿️ PayPal',
      sumup:  '💳 SumUp',
    };
    return map[p] || p;
  },

  // ── Toast notifications ───────────────────────────
  toast(message, type = 'succes') {
    document.querySelectorAll('.fdg-toast').forEach(t => t.remove());
    const el = document.createElement('div');
    el.className = `fdg-toast fdg-toast--${type}`;
    el.innerHTML = `<span class="fdg-toast__icon">${type === 'succes' ? '✅' : '❌'}</span>${message}`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('fdg-toast--visible'));
    setTimeout(() => {
      el.classList.remove('fdg-toast--visible');
      setTimeout(() => el.remove(), 400);
    }, 3500);
  },

  // ── Session client ────────────────────────────────
  getSession() {
    try   { return JSON.parse(sessionStorage.getItem('fdg_session')); }
    catch { return null; }
  },

  setSession(data) {
    if (data) sessionStorage.setItem('fdg_session', JSON.stringify(data));
    else      sessionStorage.removeItem('fdg_session');
  },

  // ── Fichiers ──────────────────────────────────────
  lireImageBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload  = e => resolve(e.target.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },

  // ── Export CSV ────────────────────────────────────
  exportCSV(nom, entetes, lignes) {
    const csv  = [entetes, ...lignes]
      .map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `${nom}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },

  // ── Impression via iframe ─────────────────────────
  imprimer(html) {
    document.getElementById('fdg-print-frame')?.remove();
    const iframe = document.createElement('iframe');
    iframe.id = 'fdg-print-frame';
    iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;border:0;opacity:0;pointer-events:none;';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument;
    doc.open(); doc.write(html); doc.close();
    iframe.contentWindow.onload = () => {
      setTimeout(() => {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        setTimeout(() => iframe.remove(), 2000);
      }, 300);
    };
  },

  // ── Animations scroll ─────────────────────────────
  observerAnimations() {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
    }, { threshold: 0.1 });
    document.querySelectorAll('.anim').forEach(el => obs.observe(el));
  },

  // ── Navbar burger ─────────────────────────────────
  initBurger() {
    const burger = document.querySelector('[data-burger]');
    const nav    = document.querySelector('[data-nav-links]');
    if (!burger || !nav) return;
    burger.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      burger.setAttribute('aria-expanded', open);
    });
    nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
      nav.classList.remove('open');
      burger.setAttribute('aria-expanded', false);
    }));
  },

  // ── Bandeau cookies ───────────────────────────────
  initCookies() {
    const banner = document.getElementById('cookies-banner');
    if (!banner || localStorage.getItem('fdg_cookies')) return;
    setTimeout(() => banner.classList.add('visible'), 800);
    banner.querySelector('[data-cookies-accept]')?.addEventListener('click', () => {
      localStorage.setItem('fdg_cookies', 'oui');
      banner.classList.remove('visible');
    });
    banner.querySelector('[data-cookies-refuse]')?.addEventListener('click', () => {
      localStorage.setItem('fdg_cookies', 'non');
      banner.classList.remove('visible');
    });
  },

  // ── Placeholder image ─────────────────────────────
  placeholder(texte) {
    return `<div class="ph"><span>📷</span><small>${texte}</small></div>`;
  },
};
