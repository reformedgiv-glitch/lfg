/**
 * LA FERME DES GARRATES — Authentification client
 * ================================================
 * Gestion de la modale connexion/inscription et de la session.
 */

'use strict';

const Auth = {

  init() {
    this._majNavbar();
    this._initModal();
    Utils.initCookies();
  },

  // ── Navbar ────────────────────────────────────────
  _majNavbar() {
    const zone = document.getElementById('nav-user-zone');
    if (!zone) return;
    const session = Utils.getSession();
    zone.innerHTML = session
      ? `<a href="${this._prefix()}pages/compte.html" class="nav__user-btn nav__user-btn--on">👤 ${session.prenom}</a>`
      : `<button class="nav__user-btn" id="btn-open-auth">👤 Mon compte</button>`;
    document.getElementById('btn-open-auth')?.addEventListener('click', () => this.ouvrirModal());
  },

  _prefix() {
    const p = window.location.pathname;
    return (p.includes('/pages/') || p.includes('/admin/')) ? '../' : '';
  },

  // ── Modal ─────────────────────────────────────────
  ouvrirModal(onglet = 'connexion') {
    const modal = document.getElementById('auth-modal');
    if (!modal) return;
    this._switchTab(onglet);
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    modal.querySelector('input')?.focus();
  },

  fermerModal() {
    const modal = document.getElementById('auth-modal');
    if (!modal) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
  },

  _switchTab(tab) {
    document.querySelectorAll('[data-auth-tab]').forEach(t =>
      t.classList.toggle('active', t.dataset.authTab === tab));
    document.querySelectorAll('[data-auth-panel]').forEach(p =>
      p.classList.toggle('active', p.dataset.authPanel === tab));
  },

  _showError(id, msg) {
    const el = document.getElementById(id);
    if (el) { el.textContent = msg; el.style.display = 'block'; }
  },

  _clearFeedback(...ids) {
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });
  },

  _initModal() {
    const modal = document.getElementById('auth-modal');
    if (!modal) return;

    // Fermeture
    modal.querySelector('[data-modal-close]')?.addEventListener('click', () => this.fermerModal());
    modal.addEventListener('click', e => { if (e.target === modal) this.fermerModal(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') this.fermerModal(); });

    // Onglets
    modal.querySelectorAll('[data-auth-tab]').forEach(tab =>
      tab.addEventListener('click', () => this._switchTab(tab.dataset.authTab)));

    // Connexion
    document.getElementById('form-connexion')?.addEventListener('submit', async e => {
      e.preventDefault();
      this._clearFeedback('login-erreur');
      const email = document.getElementById('login-email').value.trim();
      const mdp   = document.getElementById('login-mdp').value;
      const res   = await DB.connecterClient(email, mdp);
      if (!res.ok) { this._showError('login-erreur', res.erreur); return; }
      this.fermerModal();
      this._majNavbar();
      this._preremplirCommande(res.client);
      Utils.toast(`Bienvenue ${res.client.prenom} ! 🌿`);
    });

    // Inscription
    document.getElementById('form-inscription')?.addEventListener('submit', async e => {
      e.preventDefault();
      this._clearFeedback('reg-erreur', 'reg-succes');
      const prenom    = document.getElementById('reg-prenom').value.trim();
      const nom       = document.getElementById('reg-nom').value.trim();
      const telephone = document.getElementById('reg-telephone').value.trim();
      const email     = document.getElementById('reg-email').value.trim();
      const mdp       = document.getElementById('reg-mdp').value;
      const mdp2      = document.getElementById('reg-mdp2').value;
      const comptePro = document.getElementById('reg-compte-pro')?.checked || false;

      if (mdp !== mdp2)   { this._showError('reg-erreur', 'Les mots de passe ne correspondent pas.'); return; }
      if (mdp.length < 6) { this._showError('reg-erreur', 'Le mot de passe doit faire au moins 6 caractères.'); return; }

      const res = await DB.inscrireClient({ prenom, nom, telephone, email, motDePasse: mdp, compteProDemande: comptePro });
      if (!res.ok) { this._showError('reg-erreur', res.erreur); return; }

      await DB.connecterClient(email, mdp);
      const msgPro = comptePro ? ' Votre demande de compte professionnel est en attente de validation.' : '';
      const okEl = document.getElementById('reg-succes');
      if (okEl) { okEl.textContent = `Compte créé ! Bienvenue ${prenom} 🌿${msgPro}`; okEl.style.display = 'block'; }
      setTimeout(() => { this.fermerModal(); this._majNavbar(); }, comptePro ? 2500 : 1500);
    });
  },

  _preremplirCommande(client) {
    [['prenom', client.prenom], ['nom', client.nom],
     ['telephone', client.telephone], ['email', client.email]].forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el && !el.value && val) el.value = val;
    });
  },
};
