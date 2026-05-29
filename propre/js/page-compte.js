/**
 * LA FERME DES GARRATES — Page Mon Compte
 * ========================================
 */

'use strict';

document.addEventListener('DOMContentLoaded', async () => {

  try { await DB.init(); } catch(e) { console.warn('DB init:', e); }
  Utils.initBurger();
  Auth.init();

  const session    = Utils.getSession();
  const ecranOff   = document.getElementById('ecran-non-connecte');
  const ecranOn    = document.getElementById('ecran-compte');

  // ── Non connecté ─────────────────────────────────
  if (!session) {
    ecranOff.style.display = 'block';
    document.getElementById('btn-vers-auth')?.addEventListener('click', () => Auth.ouvrirModal());
    document.getElementById('form-connexion')?.addEventListener('submit', () => {
      setTimeout(() => location.reload(), 300);
    });
    return;
  }

  // ── Connecté ─────────────────────────────────────
  ecranOn.style.display = 'block';

  const initiales = (session.prenom[0] + session.nom[0]).toUpperCase();
  document.getElementById('compte-avatar').textContent        = initiales;
  document.getElementById('compte-nom').textContent           = `${session.prenom} ${session.nom}`;
  document.getElementById('compte-email-display').textContent = session.email;

  // ── Navigation panels ─────────────────────────────
  document.querySelectorAll('[data-compte-nav]').forEach(item => {
    item.addEventListener('click', () => {
      document.querySelectorAll('[data-compte-nav]').forEach(i => i.classList.remove('active'));
      document.querySelectorAll('[data-compte-panel]').forEach(p => p.classList.remove('active'));
      item.classList.add('active');
      document.querySelector(`[data-compte-panel="${item.dataset.compteNav}"]`)?.classList.add('active');
    });
  });

  // ── Déconnexion ───────────────────────────────────
  document.getElementById('btn-deconnexion')?.addEventListener('click', () => {
    Utils.setSession(null);
    window.location.href = '../index.html';
  });

  // ── Panel Commandes ───────────────────────────────
  const listeEl = document.getElementById('mes-commandes');
  try {
    const commandes = await DB.getCommandesClient(session.email);
    if (!commandes.length) {
      listeEl.innerHTML = `
        <div class="liste-vide">
          <div class="liste-vide__icon">📭</div>
          <p>Vous n'avez pas encore passé de commande.</p>
          <a href="commandes.html" class="btn btn--primaire">🛒 Passer ma première commande</a>
        </div>`;
    } else {
      listeEl.innerHTML = commandes.map(cmd => `
        <div class="cmd-card">
          <div class="cmd-card__header">
            <span class="cmd-card__id">${cmd.id}</span>
            <span class="badge badge--${cmd.statut}">${Utils.libStatut(cmd.statut)}</span>
          </div>
          <div class="cmd-card__date">${Utils.dateHeureHumaine(cmd.dateCommande)}</div>
          <div class="cmd-card__lignes">
            ${(cmd.lignes || []).map(l => `${l.nom} — ${l.option}`).join('<br>')}
          </div>
          <div class="cmd-card__footer">
            <span class="cmd-card__total">${Utils.prix(cmd.total)}</span>
            <span class="cmd-card__meta">${Utils.libPaiement(cmd.paiement)} · ${cmd.creneau}</span>
          </div>
        </div>`).join('');
    }
  } catch {
    listeEl.innerHTML = '<p class="erreur-chargement">Impossible de charger vos commandes.</p>';
  }

  // ── Panel Profil ──────────────────────────────────
  document.getElementById('profil-prenom').value    = session.prenom;
  document.getElementById('profil-nom').value       = session.nom;
  document.getElementById('profil-telephone').value = session.telephone || '';
  document.getElementById('profil-email').value     = session.email;

  document.getElementById('form-profil')?.addEventListener('submit', async e => {
    e.preventDefault();
    const prenom    = document.getElementById('profil-prenom').value.trim();
    const nom       = document.getElementById('profil-nom').value.trim();
    const telephone = document.getElementById('profil-telephone').value.trim();
    const ok = await DB.majClient(session.id, { prenom, nom, telephone });
    if (ok) {
      Utils.setSession({ ...session, prenom, nom, telephone });
      document.getElementById('compte-nom').textContent = `${prenom} ${nom}`;
      Utils.toast('Profil mis à jour !');
    }
  });

  // ── Panel Sécurité ────────────────────────────────
  document.getElementById('form-mdp')?.addEventListener('submit', async e => {
    e.preventDefault();
    const ancien  = document.getElementById('mdp-ancien').value;
    const nouveau = document.getElementById('mdp-nouveau').value;
    const conf    = document.getElementById('mdp-confirm').value;
    const errEl   = document.getElementById('mdp-erreur');
    errEl.style.display = 'none';

    if (nouveau !== conf)    { errEl.textContent = 'Les mots de passe ne correspondent pas.'; errEl.style.display = 'block'; return; }
    if (nouveau.length < 6) { errEl.textContent = 'Minimum 6 caractères.'; errEl.style.display = 'block'; return; }

    const res = await DB.changerMotDePasse(session.id, ancien, nouveau);
    if (res.ok) { Utils.toast('Mot de passe modifié !'); document.getElementById('form-mdp').reset(); }
    else        { errEl.textContent = res.erreur; errEl.style.display = 'block'; }
  });

  // ── Panel Factures Pro ────────────────────────────
  if (session.comptePro) {
    _initPanelFactures();
  }

  async function _initPanelFactures() {
    const nav          = document.querySelector('[data-compte-nav="securite"]');
    const panelSecurite = document.querySelector('[data-compte-panel="securite"]');
    if (!nav || document.querySelector('[data-compte-nav="factures"]')) return;

    // Ajouter l'onglet nav
    const navFac = document.createElement('div');
    navFac.className        = 'compte-nav-item';
    navFac.dataset.compteNav = 'factures';
    navFac.innerHTML        = '<span>🧾</span> Mes factures';
    nav.parentNode.insertBefore(navFac, nav);

    navFac.addEventListener('click', () => {
      document.querySelectorAll('[data-compte-nav]').forEach(i => i.classList.remove('active'));
      document.querySelectorAll('[data-compte-panel]').forEach(p => p.classList.remove('active'));
      navFac.classList.add('active');
      document.querySelector('[data-compte-panel="factures"]')?.classList.add('active');
    });

    // Ajouter le panel
    const panelFac = document.createElement('div');
    panelFac.className        = 'compte-panel';
    panelFac.dataset.comptePanel = 'factures';
    panelFac.innerHTML        = `
      <div class="compte-section">
        <h3>🧾 Mes factures</h3>
        <div id="mes-factures"><p class="chargement">Chargement…</p></div>
      </div>`;
    panelSecurite.parentNode.insertBefore(panelFac, panelSecurite);

    try {
      const factures = await Factures.getByClient(session.email);
      const el = document.getElementById('mes-factures');
      if (!factures.length) {
        el.innerHTML = '<p class="liste-vide-texte">Aucune facture pour le moment.</p>';
        return;
      }
      el.innerHTML = factures.map(f => `
        <div class="cmd-card">
          <div class="cmd-card__header">
            <span class="cmd-card__id">${f.numero}</span>
            <span class="badge badge--${f.statut === 'payee' ? 'confirmee' : f.statut === 'annulee' ? 'annulee' : 'nouvelle'}">
              ${f.statut === 'payee' ? '✅ Payée' : f.statut === 'annulee' ? '❌ Annulée' : '⏳ Émise'}
            </span>
          </div>
          <div class="cmd-card__date">${Utils.dateHumaine(f.date_emission)}</div>
          <div class="cmd-card__lignes">
            ${(f.lignes || []).filter(l => !l._entete).map(l => `${l.nom} — ${l.option}`).join('<br>')}
          </div>
          <div class="cmd-card__footer">
            <span class="cmd-card__total">${Utils.prix(f.total_ttc)}</span>
            <button class="btn btn--sm btn--secondaire btn-print-facture" data-id="${f.id}">🖨️ Télécharger</button>
          </div>
        </div>`).join('');

      el.querySelectorAll('.btn-print-facture').forEach(btn => {
        btn.addEventListener('click', () => {
          const f = factures.find(x => x.id === btn.dataset.id);
          if (f) PrintFacture.generer(f);
        });
      });
    } catch {
      document.getElementById('mes-factures').innerHTML =
        '<p class="erreur-chargement">Impossible de charger vos factures.</p>';
    }
  }

  // ── Supprimer le compte ───────────────────────────
  document.getElementById('btn-supprimer-compte')?.addEventListener('click', async () => {
    if (!confirm('Supprimer définitivement votre compte ? Cette action est irréversible.')) return;
    await DB.supprimerClient(session.id);
    Utils.setSession(null);
    Utils.toast('Compte supprimé.');
    setTimeout(() => window.location.href = '../index.html', 1000);
  });
});
