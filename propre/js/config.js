/**
 * LA FERME DES GARRATES — Configuration
 * ======================================
 * Seul fichier à modifier pour la mise en production.
 */

'use strict';

const CONFIG = {

  // ── Mode ─────────────────────────────────────────
  // 'local'  : données localStorage (tests sans compte)
  // 'cloud'  : données Supabase (production)
  MODE: 'cloud',

  // ── Supabase ─────────────────────────────────────
  SUPABASE_URL:      'https://tywnqjknepvdobiaiqaq.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR5d25xamtuZXB2ZG9iaWFpcWFxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1OTE2NjksImV4cCI6MjA5NTE2NzY2OX0.Bemj5d5OUTJT17LcArrdCb0tMKHRbpz-9kY8eBhgIX0',

  // ── Resend (emails) ──────────────────────────────
  RESEND_API_KEY: 're_UQFY8hTq_EUJsn3P4D8fHAKzGrqnHCHKz',

  // ── Emails ───────────────────────────────────────
  EMAIL_ADMIN:      'adham@fermedesgarrates.fr',
  EMAIL_EXPEDITEUR: 'commandes@fermedesgarrates.fr',

  // ── Sécurité ─────────────────────────────────────
  MOT_DE_PASSE_ADMIN: 'garrates2025',        // À changer avant la mise en ligne !
  SALT_CLIENT:        'fdg$G4rr4t3s!2025#s3cur3', // ⚠️ Ne jamais modifier après le 1er compte

  // ── Identité ─────────────────────────────────────
  NOM:          'La Ferme des Garrates',
  SLOGAN:       'Maraîchage Bio · Sussargues',
  TELEPHONE:    '06 06 50 59 83',
  EMAIL:        'lafermedesgarrates@gmail.com',
  ADRESSE:      'Lieu-dit Les Garrates',
  VILLE:        'Sussargues',
  CODE_POSTAL:  '34160',
  SIRET:        '752 415 323 00027',

  // ── Réseaux sociaux ──────────────────────────────
  FACEBOOK:  'https://www.facebook.com/lafermedesgarrates',
  INSTAGRAM: '',
  WHATSAPP:  '',
  TIKTOK:    '',

  // ── Paiement en ligne ────────────────────────────
  // PayPal.me : ex 'https://paypal.me/AdhamMoungui'
  PAYPAL_ME: '',
  // SumUp : lien généré depuis Dashboard → Liens de paiement
  SUMUP_LINK: '',
  // Contact pour preuve de paiement (email ou tél)
  CONTACT_PAIEMENT: '',

};

// Validation au démarrage : bascule en local si clés cloud manquantes
(function valider() {
  if (CONFIG.MODE !== 'cloud') return;
  const manquants = ['SUPABASE_URL', 'SUPABASE_ANON_KEY']
    .filter(k => !CONFIG[k] || CONFIG[k].startsWith('VOTRE_'));
  if (manquants.length) {
    console.warn('FDG — Clés Supabase manquantes, mode local activé.');
    CONFIG.MODE = 'local';
  }
})();
