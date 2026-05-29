/**
 * LA FERME DES GARRATES — Panneau d'administration
 * ==================================================
 * Architecture par panels, chargement à la demande.
 */

'use strict';

const Admin = {

  panelActif:    'tableau-bord',
  filtreStatut:  'tous',
  filtrePeriode: 'tout',
  cmdDetail:     null,

  // ── Init ──────────────────────────────────────────
  async init() {
    if (!this._estConnecte()) {
      document.getElementById('admin-login').style.display = 'flex';
      document.getElementById('admin-app').style.display   = 'none';
      this._initLogin();
      return;
    }
    document.getElementById('admin-login').style.display = 'none';
    document.getElementById('admin-app').style.display   = 'grid';
    // DB.init() uniquement après login, pas avant
    try { await DB.init(); } catch(e) { console.warn('DB init:', e); }
    this._initNav();
    this._initModals();
    this._initRealtime();
    await this._renderPanel('tableau-bord');
  },

  _estConnecte() {
    return sessionStorage.getItem('fdg_admin') === 'ok';
  },

  // ── Anti-brute force ─────────────────────────────
  _BF_KEY:    'fdg_admin_bf',
  _BF_MAX:    5,
  _BF_DELAI:  300, // secondes (5 minutes)

  _bfGet() {
    try   { return JSON.parse(localStorage.getItem(this._BF_KEY)) || { tentatives: 0, blocageJusqu: 0 }; }
    catch { return { tentatives: 0, blocageJusqu: 0 }; }
  },
  _bfSet(d)  { localStorage.setItem(this._BF_KEY, JSON.stringify(d)); },
  _bfReset() { localStorage.removeItem(this._BF_KEY); },

  _bfSecondesRestantes() {
    return Math.max(0, Math.ceil((this._bfGet().blocageJusqu - Date.now()) / 1000));
  },

  _bfEchec() {
    const bf = this._bfGet();
    bf.tentatives++;
    if (bf.tentatives >= this._BF_MAX) {
      bf.blocageJusqu = Date.now() + this._BF_DELAI * 1000;
      bf.tentatives   = 0;
    }
    this._bfSet(bf);
  },

  _bfRestantes() {
    return Math.max(0, this._BF_MAX - this._bfGet().tentatives);
  },

  // ── Login ─────────────────────────────────────────
  _initLogin() {
    const form  = document.getElementById('form-login');
    const input = document.getElementById('admin-mdp');
    const btn   = document.querySelector('.btn-login');
    const errEl = document.getElementById('login-error');

    if (!form || !input) return;

    // Appliquer le blocage éventuel au chargement
    const _majEtat = () => {
      const secs = this._bfSecondesRestantes();
      if (secs > 0) {
        input.disabled = true;
        if (btn) btn.disabled = true;
        const min = Math.floor(secs / 60);
        const sec = String(secs % 60).padStart(2, '0');
        errEl.innerHTML     = `🔒 Trop de tentatives. Réessayez dans <strong>${min > 0 ? min + 'min ' : ''}${sec}s</strong>.`;
        errEl.style.display = 'block';
        setTimeout(_majEtat, 1000);
      } else {
        input.disabled = false;
        if (btn) btn.disabled = false;
        if (errEl.innerHTML.includes('Trop de tentatives')) {
          errEl.innerHTML     = '🔓 Accès débloqué.';
          errEl.style.color   = 'green';
          setTimeout(() => { errEl.style.display = 'none'; errEl.style.color = ''; }, 2000);
        }
      }
    };
    _majEtat();

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (this._bfSecondesRestantes() > 0) return;

      const mdp = input.value.trim();
      if (!mdp) { input.focus(); return; }

      if (mdp === CONFIG.MOT_DE_PASSE_ADMIN) {
        this._bfReset();
        sessionStorage.setItem('fdg_admin', 'ok');
        location.reload();
      } else {
        this._bfEchec();
        input.value = '';
        input.focus();
        input.classList.add('input--error');
        setTimeout(() => input.classList.remove('input--error'), 600);
        const secs = this._bfSecondesRestantes();
        if (secs > 0) {
          _majEtat();
        } else {
          const restantes     = this._bfRestantes();
          errEl.innerHTML     = `❌ Mot de passe incorrect. ${restantes} tentative${restantes > 1 ? 's' : ''} restante${restantes > 1 ? 's' : ''}.`;
          errEl.style.display = 'block';
        }
      }
    });
  },

  // ── Navigation ────────────────────────────────────
  _initNav() {
    document.querySelectorAll('[data-panel]').forEach(item => {
      item.addEventListener('click', async () => {
        document.querySelectorAll('[data-panel]').forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        document.getElementById('admin-titre').textContent =
          item.querySelector('.label')?.textContent || '';
        await this._renderPanel(item.dataset.panel);
        document.getElementById('admin-sidebar')?.classList.remove('open');
        document.getElementById('sidebar-overlay')?.classList.remove('open');
      });
    });

    const burger  = document.getElementById('btn-burger');
    const sidebar = document.getElementById('admin-sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    burger?.addEventListener('click', () => {
      sidebar?.classList.toggle('open');
      overlay?.classList.toggle('open');
    });
    overlay?.addEventListener('click', () => {
      sidebar?.classList.remove('open');
      overlay?.classList.remove('open');
    });

    document.getElementById('btn-deconnexion')?.addEventListener('click', () => {
      sessionStorage.removeItem('fdg_admin');
      location.reload();
    });
  },

  async _renderPanel(panel) {
    this.panelActif = panel;
    document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
    document.getElementById('panel-' + panel)?.classList.add('active');
    document.querySelector('.admin-content')?.scrollTo({ top: 0, behavior: 'instant' });
    const fn = this['_render_' + panel.replace(/-/g, '_')];
    if (fn) await fn.call(this);
  },

  // ── Realtime ──────────────────────────────────────
  _initRealtime() {
    DB.ecouterCommandes(cmd => {
      Utils.toast(`🔔 Nouvelle commande de ${cmd.client?.prenom} ${cmd.client?.nom} — ${Utils.prix(cmd.total)}`);
      if (this.panelActif === 'tableau-bord') this._render_tableau_bord();
      if (this.panelActif === 'commandes')    this._render_commandes();
    });
  },

  // ════════════════════════════════════════════════════
  // PANELS
  // ════════════════════════════════════════════════════

  // ── Tableau de bord ───────────────────────────────
  async _render_tableau_bord() {
    const commandes = await DB.getCommandes({ archivees: false });
    const aujourd   = new Date().toDateString();

    document.getElementById('stat-nouvelles').textContent =
      commandes.filter(c => c.statut === 'nouvelle').length;
    document.getElementById('stat-aujourd').textContent =
      commandes.filter(c => new Date(c.dateCommande).toDateString() === aujourd).length;
    document.getElementById('stat-ca').textContent =
      Utils.prix(commandes.filter(c => c.statut !== 'annulee').reduce((s, c) => s + c.total, 0));
    document.getElementById('stat-attente').textContent =
      commandes.filter(c => ['nouvelle', 'confirmee'].includes(c.statut)).length;

    const tbody = document.getElementById('tbody-dashboard');
    if (tbody) {
      tbody.innerHTML = commandes.slice(0, 5).map(c => this._ligneCommande(c)).join('')
        || '<tr><td colspan="7" class="table-empty">Aucune commande.</td></tr>';
      this._attachActionsTable(tbody);
    }
  },

  // ── Commandes ─────────────────────────────────────
  async _render_commandes() {
    const toutes    = await DB.getCommandes({ archivees: false });
    const commandes = this.filtreStatut === 'tous'
      ? toutes
      : toutes.filter(c => c.statut === this.filtreStatut);

    const tbody = document.getElementById('tbody-commandes');
    if (tbody) {
      tbody.innerHTML = commandes.map(c => this._ligneCommande(c)).join('')
        || '<tr><td colspan="7" class="table-empty">Aucune commande.</td></tr>';
      this._attachActionsTable(tbody);
    }
    this._majFiltresStatut(toutes);
  },

  _ligneCommande(c) {
    const badgePaiement = c.paiement !== 'espece'
      ? (c.paiementConfirme
          ? ' <span class="badge-inline badge-inline--ok">✅ Payé</span>'
          : ' <span class="badge-inline badge-inline--warn">⏳ En attente</span>')
      : '';
    return `
      <tr>
        <td><strong>${c.id}</strong></td>
        <td>${Utils.dateHeureHumaine(c.dateCommande)}</td>
        <td>${c.client.prenom} ${c.client.nom}<br>
            <small class="text-light">${c.client.telephone}</small></td>
        <td><span class="badge badge--${c.statut}">${Utils.libStatut(c.statut)}</span></td>
        <td>${Utils.libPaiement(c.paiement)}${badgePaiement}</td>
        <td><strong>${Utils.prix(c.total)}</strong></td>
        <td>
          <div class="table-actions">
            <button class="btn-tbl btn-detail"   data-id="${c.id}" title="Détail">👁</button>
            <button class="btn-tbl btn-print"    data-id="${c.id}" title="Imprimer">🖨️</button>
            <button class="btn-tbl btn-archiver" data-id="${c.id}" title="Archiver">🗄️</button>
            <button class="btn-tbl btn-tbl--danger btn-supprimer" data-id="${c.id}" title="Supprimer">🗑</button>
          </div>
        </td>
      </tr>`;
  },

  _attachActionsTable(container) {
    if (!container) return;
    container.querySelectorAll('.btn-detail').forEach(btn =>
      btn.addEventListener('click', () => this._ouvrirDetail(btn.dataset.id)));
    container.querySelectorAll('.btn-print').forEach(btn =>
      btn.addEventListener('click', async () => {
        const toutes = await DB.getCommandes();
        const cmd    = toutes.find(c => c.id === btn.dataset.id);
        if (cmd) Print.bon(cmd);
      }));
    container.querySelectorAll('.btn-archiver').forEach(btn =>
      btn.addEventListener('click', async () => {
        await DB.majCommande(btn.dataset.id, { archive: true, dateArchive: new Date().toISOString() });
        Utils.toast('Commande archivée.');
        this._render_commandes();
        this._render_tableau_bord();
      }));
    container.querySelectorAll('.btn-supprimer').forEach(btn =>
      btn.addEventListener('click', async () => {
        if (!confirm('Supprimer cette commande ?')) return;
        await DB.supprimerCommande(btn.dataset.id);
        Utils.toast('Commande supprimée.');
        this._render_commandes();
        this._render_tableau_bord();
      }));
  },

  _majFiltresStatut(commandes) {
    document.querySelectorAll('[data-s]').forEach(btn => {
      const s = btn.dataset.s;
      const n = s === 'tous'
        ? commandes.length
        : commandes.filter(c => c.statut === s).length;
      btn.textContent = (s === 'tous' ? 'Toutes' : Utils.libStatut(s)) + ` (${n})`;
    });
  },

  // ── Détail commande ───────────────────────────────
  async _ouvrirDetail(id) {
    const toutes = await DB.getCommandes();
    const cmd    = toutes.find(c => c.id === id);
    if (!cmd) return;
    this.cmdDetail = cmd;

    document.getElementById('detail-id').textContent       = cmd.id;
    document.getElementById('detail-date').textContent     = Utils.dateHeureHumaine(cmd.dateCommande);
    document.getElementById('detail-prenom').textContent   = cmd.client.prenom;
    document.getElementById('detail-nom').textContent      = cmd.client.nom;
    document.getElementById('detail-tel').textContent      = cmd.client.telephone;
    document.getElementById('detail-email').textContent    = cmd.client.email || '—';
    document.getElementById('detail-creneau').textContent  = cmd.creneau;
    document.getElementById('detail-paiement').textContent = Utils.libPaiement(cmd.paiement);
    document.getElementById('detail-note').textContent     = cmd.client.commentaire || '—';

    const badgeStatut = document.getElementById('detail-statut-badge');
    badgeStatut.className   = `badge badge--${cmd.statut}`;
    badgeStatut.textContent = Utils.libStatut(cmd.statut);

    document.getElementById('detail-lignes').innerHTML = cmd.lignes.map(l => `
      <tr>
        <td>${l.nom}</td>
        <td style="text-align:center">${l.option}</td>
        <td style="text-align:right">${Utils.prix(l.prixUnitaire || 0)} / ${l.unite || ''}</td>
        <td style="text-align:right"><strong>${Utils.prix(l.sousTotal)}</strong></td>
      </tr>`).join('');

    document.getElementById('detail-total').textContent         = Utils.prix(cmd.total);
    document.getElementById('select-statut-detail').value       = cmd.statut;

    // Section paiement en ligne
    const secPaiement = document.getElementById('detail-paiement-statut');
    if (secPaiement) {
      if (cmd.paiement === 'espece') {
        secPaiement.style.display = 'none';
      } else {
        secPaiement.style.display = 'flex';
        const badge  = document.getElementById('detail-paiement-badge');
        const btnPay = document.getElementById('btn-confirmer-paiement');
        if (badge) {
          badge.innerHTML = cmd.paiementConfirme
            ? '<span class="badge-paiement badge-paiement--ok">✅ Paiement confirmé</span>'
            : '<span class="badge-paiement badge-paiement--warn">⏳ En attente de paiement</span>';
        }
        if (btnPay) {
          btnPay.textContent  = cmd.paiementConfirme ? '↩️ Marquer non payé' : '✅ Confirmer le paiement';
          btnPay.dataset.id   = cmd.id;
          btnPay.dataset.etat = cmd.paiementConfirme ? 'true' : 'false';
        }
      }
    }

    document.getElementById('modal-detail').classList.add('open');
    document.body.style.overflow = 'hidden';
  },

  // ── Archives ──────────────────────────────────────
  async _render_archives() {
    let archives = await DB.getCommandes({ archivees: true });

    if (this.filtrePeriode !== 'tout') {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - parseInt(this.filtrePeriode));
      archives = archives.filter(c => new Date(c.dateArchive) >= cutoff);
    }

    const countEl = document.getElementById('archives-count');
    if (countEl) countEl.textContent = `${archives.length} archivée${archives.length !== 1 ? 's' : ''}`;

    const tbody = document.getElementById('tbody-archives');
    if (!tbody) return;

    tbody.innerHTML = archives.map(c => {
      const badgePaiement = c.paiement !== 'espece'
        ? (c.paiementConfirme
            ? ' <span class="badge-inline badge-inline--ok">✅ Payé</span>'
            : ' <span class="badge-inline badge-inline--warn">⏳ En attente</span>')
        : '';
      return `
        <tr class="row-archive">
          <td class="text-light">${c.id}</td>
          <td>${Utils.dateHeureHumaine(c.dateCommande)}</td>
          <td>${c.client.prenom} ${c.client.nom}<br>
              <small class="text-light">${c.client.telephone}</small></td>
          <td><span class="badge badge--${c.statut}">${Utils.libStatut(c.statut)}</span></td>
          <td>${Utils.libPaiement(c.paiement)}${badgePaiement}</td>
          <td><strong>${Utils.prix(c.total)}</strong></td>
          <td class="text-light">${Utils.dateHumaine(c.dateArchive)}</td>
          <td>
            <div class="table-actions">
              <button class="btn-tbl btn-detail"          data-id="${c.id}">👁</button>
              <button class="btn-tbl btn-print"           data-id="${c.id}">🖨️</button>
              <button class="btn-tbl btn-desarchiver"     data-id="${c.id}" title="Désarchiver">↩️</button>
              <button class="btn-tbl btn-tbl--danger btn-supprimer-archive" data-id="${c.id}">🗑</button>
            </div>
          </td>
        </tr>`;
    }).join('') || '<tr><td colspan="8" class="table-empty">Aucune archive.</td></tr>';

    this._attachActionsTable(tbody);

    tbody.querySelectorAll('.btn-desarchiver').forEach(btn =>
      btn.addEventListener('click', async () => {
        await DB.majCommande(btn.dataset.id, { archive: false, dateArchive: null });
        Utils.toast('Commande désarchivée.');
        this._render_archives();
        this._render_tableau_bord();
      }));

    tbody.querySelectorAll('.btn-supprimer-archive').forEach(btn =>
      btn.addEventListener('click', async () => {
        if (!confirm('Supprimer définitivement cette commande archivée ?')) return;
        await DB.supprimerCommande(btn.dataset.id);
        Utils.toast('Supprimé.');
        this._render_archives();
      }));
  },

  // ── Produits ──────────────────────────────────────
  async _render_produits() {
    const produits = await DB.getProduits();
    const grid     = document.getElementById('produits-admin-grid');
    if (!grid) return;
    grid.innerHTML = produits.length
      ? produits.map(p => this._cardProduit(p)).join('')
      : '<p class="text-light">Aucun produit. Cliquez sur « Nouveau produit ».</p>';
    this._attachActionsProduits(grid, produits, false);
  },

  _cardProduit(p, isPro = false) {
    const prefix  = isPro ? '-pro'    : '';
    const attrId  = isPro ? 'data-id-pro' : 'data-id';
    const icon    = isPro ? '🏭' : '🌿';
    const couleur = isPro ? 'var(--terre)' : 'var(--vert-clair)';
    const opts    = (p.options || []).map(o =>
      `<span class="option-tag">${o}
        <button class="option-tag__del${prefix}" data-id="${p.id}" data-opt="${o}">✕</button>
      </span>`).join('');

    const unites = isPro
      ? ['kg', 'unité', 'colis', 'palette', 'botte']
      : ['kg', 'unité', 'botte', 'pièce'];
    const optsUnite = unites.map(u =>
      `<option value="${u}" ${p.unite === u ? 'selected' : ''}>${u.charAt(0).toUpperCase() + u.slice(1)}</option>`
    ).join('');

    return `
    <div class="produit-admin ${p.actif ? '' : 'inactive'}" ${attrId}="${p.id}"
         ${isPro ? 'style="border-top:3px solid var(--terre)"' : ''}>
      <div class="produit-admin__img">
        ${p.image
          ? `<img src="${p.image}" alt="${p.nom}">`
          : `<div class="ph"><span>${icon}</span><small>Cliquer 📷 pour ajouter</small></div>`}
        ${isPro ? '<span class="badge-pro-overlay">PRO</span>' : ''}
        <label class="produit-admin__toggle" onclick="event.stopPropagation()">
          <span class="toggle">
            <input type="checkbox" class="chk-actif${prefix}" data-id="${p.id}" ${p.actif ? 'checked' : ''}>
            <span class="toggle-slider"></span>
          </span>
        </label>
        <label class="produit-admin__img-btn" for="inp-img${prefix}-${p.id}">📷</label>
        <input type="file" accept="image/*" id="inp-img${prefix}-${p.id}" class="inp-img${prefix}" data-id="${p.id}" style="display:none">
      </div>
      <div class="produit-admin__body">
        <div class="produit-admin__fields">
          <div class="form-group">
            <label>Nom</label>
            <input class="input inp-nom${prefix}" type="text" value="${p.nom}" data-id="${p.id}">
          </div>
          <div class="form-group">
            <label>Catégorie</label>
            <select class="input input--select inp-cat${prefix}" data-id="${p.id}">
              <option value="legumes" ${p.categorie === 'legumes' ? 'selected' : ''}>Légumes</option>
              <option value="fruits"  ${p.categorie === 'fruits'  ? 'selected' : ''}>Fruits</option>
              <option value="autres"  ${p.categorie === 'autres'  ? 'selected' : ''}>Autres</option>
            </select>
          </div>
          <div class="form-group">
            <label>Prix (€)</label>
            <input class="input inp-prix${prefix}" type="number" step="0.01" min="0" value="${p.prix}" data-id="${p.id}">
          </div>
          <div class="form-group">
            <label>Unité de vente</label>
            <select class="input input--select inp-unite${prefix}" data-id="${p.id}">${optsUnite}</select>
          </div>
          <div class="form-group">
            <label>${isPro ? 'Conditionnements' : 'Options de quantité'}</label>
            <div class="options-tags">${opts}</div>
            <div class="add-option">
              <input type="text" class="inp-new-opt${prefix}" data-id="${p.id}"
                     placeholder="${isPro ? 'ex: 5 kg, 10 kg…' : 'ex: 1 kg, 3 pièces…'}">
              <button class="btn-add-opt${prefix}" data-id="${p.id}">+ Ajouter</button>
            </div>
          </div>
        </div>
        <div class="produit-admin__footer">
          <button class="btn btn--sm btn--danger btn-suppr-produit${prefix}" data-id="${p.id}">🗑</button>
          <button class="btn btn--sm btn--primaire btn-save-produit${prefix}" data-id="${p.id}"
                  ${isPro ? 'style="background:var(--terre)"' : ''}>💾 Sauvegarder</button>
        </div>
      </div>
    </div>`;
  },

  _attachActionsProduits(grid, produits, isPro) {
    const p  = isPro ? '-pro' : '';
    const db = isPro ? DB.sauvegarderProduitPro.bind(DB) : DB.sauvegarderProduit.bind(DB);
    const del= isPro ? DB.supprimerProduitPro.bind(DB)   : DB.supprimerProduit.bind(DB);
    const re = isPro ? () => this._render_produits_pro() : () => this._render_produits();

    grid.querySelectorAll(`.chk-actif${p}`).forEach(chk =>
      chk.addEventListener('change', async () => {
        const prod = produits.find(x => x.id === chk.dataset.id);
        if (!prod) return;
        prod.actif = chk.checked;
        await db(prod);
        Utils.toast(chk.checked ? `${prod.nom} activé` : `${prod.nom} désactivé`);
      }));

    grid.querySelectorAll(`.inp-img${p}`).forEach(inp =>
      inp.addEventListener('change', async () => {
        const file = inp.files[0]; if (!file) return;
        const b64  = await Utils.lireImageBase64(file);
        const prod = produits.find(x => x.id === inp.dataset.id);
        if (!prod) return;
        prod.image = b64;
        await db(prod);
        re();
        Utils.toast('Image mise à jour !');
      }));

    grid.querySelectorAll(`.btn-save-produit${p}`).forEach(btn =>
      btn.addEventListener('click', async () => {
        const id   = btn.dataset.id;
        const attr = isPro ? `[data-id-pro="${id}"]` : `[data-id="${id}"]`;
        const card = grid.querySelector(`.produit-admin${attr}`);
        const prod = produits.find(x => x.id === id);
        if (!prod || !card) return;
        prod.nom      = card.querySelector(`.inp-nom${p}`).value.trim();
        prod.categorie= card.querySelector(`.inp-cat${p}`).value;
        prod.prix     = parseFloat(card.querySelector(`.inp-prix${p}`).value) || 0;
        prod.unite    = card.querySelector(`.inp-unite${p}`).value;
        await db(prod);
        re();
        Utils.toast(`${prod.nom} sauvegardé !`);
      }));

    grid.querySelectorAll(`.btn-suppr-produit${p}`).forEach(btn =>
      btn.addEventListener('click', async () => {
        if (!confirm('Supprimer ce produit ?')) return;
        await del(btn.dataset.id);
        re();
        Utils.toast('Produit supprimé.');
      }));

    grid.querySelectorAll(`.btn-add-opt${p}`).forEach(btn =>
      btn.addEventListener('click', async () => {
        const id   = btn.dataset.id;
        const attr = isPro ? `[data-id-pro="${id}"]` : `[data-id="${id}"]`;
        const inp  = grid.querySelector(`.produit-admin${attr} .inp-new-opt${p}`);
        const val  = inp?.value.trim();
        if (!val) return;
        const prod = produits.find(x => x.id === id);
        if (prod && !prod.options.includes(val)) {
          prod.options.push(val);
          await db(prod);
          re();
          Utils.toast(`Option "${val}" ajoutée.`);
        }
      }));

    grid.querySelectorAll(`.option-tag__del${p}`).forEach(btn =>
      btn.addEventListener('click', async () => {
        const prod = produits.find(x => x.id === btn.dataset.id);
        if (!prod) return;
        prod.options = prod.options.filter(o => o !== btn.dataset.opt);
        await db(prod);
        re();
      }));
  },

  // ── Produits Pro ──────────────────────────────────
  async _render_produits_pro() {
    const produits = await DB.getProduitsPro();
    const grid     = document.getElementById('produits-pro-admin-grid');
    if (!grid) return;
    grid.innerHTML = produits.length
      ? produits.map(p => this._cardProduit(p, true)).join('')
      : '<p class="text-light">Aucun produit pro.</p>';
    this._attachActionsProduits(grid, produits, true);
  },

  // ── Créneaux ──────────────────────────────────────
  async _render_creneaux() {
    const creneaux = await DB.getCreneaux();
    const liste    = document.getElementById('creneaux-admin');
    if (!liste) return;

    liste.innerHTML = creneaux.map(c => `
      <div class="creneau-admin" data-id="${c.id}">
        <label class="toggle">
          <input type="checkbox" class="chk-creneau" data-id="${c.id}" ${c.actif ? 'checked' : ''}>
          <span class="toggle-slider"></span>
        </label>
        <input class="input inp-creneau" type="text" value="${c.label}" data-id="${c.id}">
        <button class="btn btn--sm btn--primaire btn-save-creneau" data-id="${c.id}">💾</button>
        <button class="btn btn--sm btn--danger  btn-del-creneau"  data-id="${c.id}">🗑</button>
      </div>`).join('');

    liste.querySelectorAll('.chk-creneau').forEach(chk =>
      chk.addEventListener('change', async () => {
        const c = creneaux.find(x => x.id === chk.dataset.id);
        if (c) { c.actif = chk.checked; await DB.sauvegarderCreneau(c); Utils.toast('Créneau mis à jour.'); }
      }));

    liste.querySelectorAll('.btn-save-creneau').forEach(btn =>
      btn.addEventListener('click', async () => {
        const inp = liste.querySelector(`.inp-creneau[data-id="${btn.dataset.id}"]`);
        const c   = creneaux.find(x => x.id === btn.dataset.id);
        if (c && inp) { c.label = inp.value.trim(); await DB.sauvegarderCreneau(c); Utils.toast('Créneau sauvegardé.'); }
      }));

    liste.querySelectorAll('.btn-del-creneau').forEach(btn =>
      btn.addEventListener('click', async () => {
        if (!confirm('Supprimer ce créneau ?')) return;
        await DB.supprimerCreneau(btn.dataset.id);
        this._render_creneaux();
        Utils.toast('Créneau supprimé.');
      }));
  },

  // ── Texte commande ────────────────────────────────
  async _render_texte() {
    const area = document.getElementById('admin-texte');
    if (area) area.value = await DB.getConfig('texte_commande');
  },

  // ── News ──────────────────────────────────────────
  async _render_news() {
    const news  = await DB.getNews();
    const liste = document.getElementById('news-admin-liste');
    if (!liste) return;

    liste.innerHTML = news.length
      ? news.map(n => `
          <div class="news-admin-item">
            <div class="news-admin-item__info">
              <strong>${n.titre}</strong>
              <small>${Utils.dateHumaine(n.date)} · ${n.categorie}</small>
            </div>
            <span class="badge badge--${n.publie ? 'confirmee' : 'annulee'}">
              ${n.publie ? 'Publié' : 'Brouillon'}
            </span>
            <div class="news-admin-item__actions">
              <button class="btn-tbl btn-edit-news" data-id="${n.id}">✏️ Modifier</button>
              <button class="btn-tbl btn-tbl--danger btn-del-news" data-id="${n.id}">🗑</button>
            </div>
          </div>`).join('')
      : '<p class="text-light">Aucune actualité.</p>';

    liste.querySelectorAll('.btn-edit-news').forEach(btn =>
      btn.addEventListener('click', async () => {
        const all  = await DB.getNews();
        const item = all.find(n => n.id === btn.dataset.id);
        if (item) this._ouvrirModalNews(item);
      }));

    liste.querySelectorAll('.btn-del-news').forEach(btn =>
      btn.addEventListener('click', async () => {
        if (!confirm('Supprimer cette actualité ?')) return;
        await DB.supprimerNews(btn.dataset.id);
        this._render_news();
        Utils.toast('Actualité supprimée.');
      }));
  },

  // ── Clients ───────────────────────────────────────
  async _render_clients() {
    const [clients, commandes] = await Promise.all([DB.getClients(), DB.getCommandes()]);
    const grid    = document.getElementById('clients-admin-grid');
    const countEl = document.getElementById('clients-count');
    if (!grid) return;

    if (countEl) countEl.textContent = `${clients.length} client${clients.length !== 1 ? 's' : ''}`;

    if (!clients.length) {
      grid.innerHTML = '<p class="text-light" style="grid-column:1/-1">Aucun client inscrit.</p>';
      return;
    }

    grid.innerHTML = clients.map(c => {
      const initiales   = ((c.prenom || '?')[0] + (c.nom || '?')[0]).toUpperCase();
      const mesCmds     = commandes.filter(cmd => cmd.client?.email?.toLowerCase() === c.email.toLowerCase());
      const caClient    = mesCmds.reduce((s, cmd) => s + cmd.total, 0);
      const estPro      = !!c.comptePro;
      const proAttente  = !!c.compteProDemande && !c.comptePro;
      const espAuthorise= c.paiementEnLigneObligatoire === false;

      return `
      <div class="client-card ${c.actif ? '' : 'inactive'}">
        <div class="client-card__head">
          <div class="client-avatar" style="background:${estPro ? 'var(--terre)' : 'var(--vert-clair)'}">
            ${initiales}
          </div>
          <div class="client-card__infos">
            <div class="client-card__nom">
              ${c.prenom} ${c.nom}
              ${estPro     ? '<span class="badge-mini badge-mini--pro">PRO</span>'      : ''}
              ${proAttente ? '<span class="badge-mini badge-mini--warn">PRO ⏳</span>'  : ''}
            </div>
            <div class="client-card__email">${c.email}</div>
          </div>
        </div>
        <div class="client-card__body">
          <div class="client-stat"><span>📱</span><span>${c.telephone || '—'}</span></div>
          <div class="client-stat"><span>📅 Inscrit</span><span>${Utils.dateHumaine(c.dateInscription || c.created_at)}</span></div>
          <div class="client-stat"><span>📦 Commandes</span><span>${mesCmds.length}</span></div>
          <div class="client-stat"><span>💶 Total</span><span>${Utils.prix(caClient)}</span></div>
          <div class="client-stat">
            <span>Statut</span>
            <span class="${c.actif ? 'text-vert' : 'text-rouge'}">${c.actif ? 'Actif' : 'Désactivé'}</span>
          </div>
        </div>
        <div class="client-card__toggles">
          <div class="client-toggle-ligne">
            <span>💵 Paiement espèces autorisé</span>
            <label class="toggle">
              <input type="checkbox" class="chk-paiement" data-id="${c.id}" ${espAuthorise ? 'checked' : ''}>
              <span class="toggle-slider"></span>
            </label>
          </div>
          <div class="client-toggle-ligne">
            <span>🏭 Accès catalogue pro${proAttente ? ' <em class="text-warn">(demandé)</em>' : ''}</span>
            <label class="toggle">
              <input type="checkbox" class="chk-pro" data-id="${c.id}" ${estPro ? 'checked' : ''}>
              <span class="toggle-slider"></span>
            </label>
          </div>
          ${estPro ? `
          <div class="client-toggle-ligne client-toggle-ligne--sub">
            <span>📅 Facturation mensuelle</span>
            <label class="toggle">
              <input type="checkbox" class="chk-mensuel" data-id="${c.id}" ${c.paiementMensuel ? 'checked' : ''}>
              <span class="toggle-slider"></span>
            </label>
          </div>` : ''}
        </div>
        <div class="client-card__footer">
          <button class="btn-tbl btn-toggle-client" data-id="${c.id}" data-actif="${c.actif}">
            ${c.actif ? '🚫 Désactiver' : '✅ Réactiver'}
          </button>
          <button class="btn-tbl btn-tbl--danger btn-del-client" data-id="${c.id}">🗑</button>
        </div>
      </div>`;
    }).join('');

    // Listeners
    grid.querySelectorAll('.btn-toggle-client').forEach(btn =>
      btn.addEventListener('click', async () => {
        const estActif = btn.dataset.actif === 'true';
        await DB.majClient(btn.dataset.id, { actif: !estActif });
        btn.dataset.actif    = String(!estActif);
        btn.textContent      = !estActif ? '🚫 Désactiver' : '✅ Réactiver';
        btn.closest('.client-card')?.classList.toggle('inactive', estActif);
        Utils.toast(!estActif ? 'Compte réactivé.' : 'Compte désactivé.');
      }));

    grid.querySelectorAll('.chk-paiement').forEach(chk =>
      chk.addEventListener('change', async () => {
        chk.disabled = true;
        await DB.majClient(chk.dataset.id, { paiementEnLigneObligatoire: !chk.checked });
        chk.disabled = false;
        Utils.toast(chk.checked ? '💵 Paiement espèces activé.' : '💳 Paiement en ligne obligatoire.');
      }));

    grid.querySelectorAll('.chk-pro').forEach(chk =>
      chk.addEventListener('change', async () => {
        chk.disabled = true;
        await DB.majClient(chk.dataset.id, { comptePro: chk.checked, compteProDemande: chk.checked });
        chk.disabled = false;

        // Afficher/masquer toggle mensuel
        const card    = chk.closest('.client-card');
        const toggles = card?.querySelector('.client-card__toggles');
        let   ligneM  = toggles?.querySelector('.client-toggle-ligne--sub');

        if (chk.checked && !ligneM) {
          const div = document.createElement('div');
          div.className = 'client-toggle-ligne client-toggle-ligne--sub';
          div.innerHTML = `<span>📅 Facturation mensuelle</span>
            <label class="toggle">
              <input type="checkbox" class="chk-mensuel" data-id="${chk.dataset.id}">
              <span class="toggle-slider"></span>
            </label>`;
          toggles?.appendChild(div);
          div.querySelector('.chk-mensuel').addEventListener('change', async e => {
            e.target.disabled = true;
            await DB.majClient(e.target.dataset.id, { paiementMensuel: e.target.checked });
            e.target.disabled = false;
            Utils.toast(e.target.checked ? '📅 Facturation mensuelle activée.' : '🧾 Facturation par commande.');
          });
        } else if (!chk.checked && ligneM) {
          ligneM.remove();
        }

        // Badge PRO dans le nom
        const nomEl   = card?.querySelector('.client-card__nom');
        const badgePro= nomEl?.querySelector('.badge-mini--pro');
        if (chk.checked && !badgePro) {
          nomEl?.insertAdjacentHTML('beforeend', '<span class="badge-mini badge-mini--pro">PRO</span>');
        } else if (!chk.checked && badgePro) {
          badgePro.remove();
        }
        Utils.toast(chk.checked ? '🏭 Compte professionnel activé.' : '👤 Retour au compte standard.');
      }));

    grid.querySelectorAll('.chk-mensuel').forEach(chk =>
      chk.addEventListener('change', async () => {
        chk.disabled = true;
        await DB.majClient(chk.dataset.id, { paiementMensuel: chk.checked });
        chk.disabled = false;
        Utils.toast(chk.checked ? '📅 Facturation mensuelle activée.' : '🧾 Facturation par commande.');
      }));

    grid.querySelectorAll('.btn-del-client').forEach(btn =>
      btn.addEventListener('click', async () => {
        if (!confirm('Supprimer définitivement ce client ?')) return;
        await DB.supprimerClient(btn.dataset.id);
        this._render_clients();
        Utils.toast('Client supprimé.');
      }));
  },

  // ── Factures ──────────────────────────────────────
  async _render_factures() {
    const tbody = document.getElementById('tbody-factures');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="7" class="table-empty">Chargement…</td></tr>';

    let toutes;
    try {
      toutes = await Factures.getAll();
    } catch (e) {
      tbody.innerHTML = `<tr><td colspan="7" class="table-empty text-rouge">Erreur : ${e.message}</td></tr>`;
      return;
    }

    // Stats
    const totalEmis    = toutes.reduce((s, f) => s + (f.total_ttc || 0), 0);
    const totalPaye    = toutes.filter(f => f.statut === 'payee').reduce((s, f) => s + f.total_ttc, 0);
    const totalAttente = toutes.filter(f => f.statut === 'emise').reduce((s, f) => s + f.total_ttc, 0);
    const elEmis    = document.getElementById('fac-total-emis');
    const elPaye    = document.getElementById('fac-total-paye');
    const elAttente = document.getElementById('fac-total-attente');
    if (elEmis)    elEmis.textContent    = Utils.prix(totalEmis);
    if (elPaye)    elPaye.textContent    = Utils.prix(totalPaye);
    if (elAttente) elAttente.textContent = Utils.prix(totalAttente);

    const BADGES = { emise: 'badge-nouvelle', payee: 'badge-confirmee', annulee: 'badge-annulee' };
    const LABELS = { emise: '⏳ Émise',        payee: '✅ Payée',         annulee: '❌ Annulée' };

    const filtre   = document.getElementById('filtre-statut-facture')?.value || 'tous';
    const factures = filtre === 'tous' ? toutes : toutes.filter(f => f.statut === filtre);

    if (!factures.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="table-empty">Aucune facture.</td></tr>';
    } else {
      tbody.innerHTML = factures.map(f => {
        const estMens = f.numero?.includes('MENS');
        const nbCmds  = (f.commandes_ids || [f.commande_id]).length;
        return `
          <tr>
            <td>
              <strong class="font-mono">${f.numero}</strong>
              ${estMens ? '<span class="badge-mini badge-mini--warn">📅 MENS.</span>' : ''}
            </td>
            <td>
              <strong>${f.client?.prenom} ${f.client?.nom}</strong><br>
              <small class="text-light">${f.client?.email || ''}</small>
            </td>
            <td>${Utils.dateHumaine(f.date_emission)}</td>
            <td class="text-light">
              ${estMens
                ? `<span class="text-terre font-bold">${nbCmds} commande${nbCmds > 1 ? 's' : ''}</span>`
                : `<span class="font-mono">${f.commande_id}</span>`}
            </td>
            <td style="text-align:right;font-weight:700">${Utils.prix(f.total_ttc)}</td>
            <td style="text-align:center">
              <span class="badge ${BADGES[f.statut] || ''}">${LABELS[f.statut] || f.statut}</span>
            </td>
            <td style="text-align:center">
              <div class="table-actions" style="justify-content:center">
                <button class="btn-tbl btn-detail-fac" data-id="${f.id}" title="Détail">👁</button>
                <button class="btn-tbl btn-email-fac"  data-id="${f.id}" title="Envoyer" ${!f.client?.email ? 'disabled' : ''}>📧</button>
              </div>
            </td>
          </tr>`;
      }).join('');
    }

    tbody.querySelectorAll('.btn-detail-fac').forEach(btn =>
      btn.addEventListener('click', () => {
        const f = toutes.find(x => x.id === btn.dataset.id);
        if (f) this._ouvrirDetailFacture(f);
      }));

    tbody.querySelectorAll('.btn-email-fac').forEach(btn =>
      btn.addEventListener('click', async () => {
        const f = toutes.find(x => x.id === btn.dataset.id);
        if (!f?.client?.email) return;
        if (!confirm(`Envoyer la facture ${f.numero} à ${f.client.email} ?`)) return;
        btn.disabled = true; btn.textContent = '⏳';
        try   { await Notif.factureProClient(f); Utils.toast(`📧 Facture envoyée à ${f.client.email} !`); }
        catch { Utils.toast('Erreur lors de l\'envoi.', 'erreur'); }
        btn.disabled = false; btn.textContent = '📧';
      }));

    // Filtre (1 seul listener)
    const filtreEl = document.getElementById('filtre-statut-facture');
    if (filtreEl && !filtreEl.dataset.init) {
      filtreEl.dataset.init = '1';
      filtreEl.addEventListener('change', () => this._render_factures());
    }

    // Export CSV (1 seul listener)
    const csvBtn = document.getElementById('btn-export-factures-csv');
    if (csvBtn && !csvBtn.dataset.init) {
      csvBtn.dataset.init = '1';
      csvBtn.addEventListener('click', () =>
        Utils.exportCSV('factures_pro',
          ['N° Facture', 'Client', 'Email', 'Date', 'Commande', 'Total TTC', 'Statut'],
          toutes.map(f => [f.numero, `${f.client?.prenom} ${f.client?.nom}`,
            f.client?.email || '', Utils.dateHumaine(f.date_emission),
            f.commande_id, Utils.prix(f.total_ttc), f.statut])));
    }
  },

  _ouvrirDetailFacture(f) {
    const BADGES = { emise: '#f59e0b', payee: '#2D5016', annulee: '#c0392b' };
    const LABELS = { emise: '⏳ Émise', payee: '✅ Payée', annulee: '❌ Annulée' };

    document.getElementById('fac-detail-numero').textContent       = f.numero;
    document.getElementById('fac-detail-date').textContent         = 'Émise le ' + Utils.dateHumaine(f.date_emission);
    document.getElementById('fac-detail-client-nom').textContent   = `${f.client?.prenom || ''} ${f.client?.nom || ''}`;
    document.getElementById('fac-detail-client-email').textContent = f.client?.email    || '—';
    document.getElementById('fac-detail-client-tel').textContent   = f.client?.telephone || '—';
    document.getElementById('fac-detail-commande-id').textContent  = f.commande_id      || '—';
    document.getElementById('fac-detail-type').textContent         = f.numero?.includes('MENS')
      ? '📅 Facture mensuelle cumulative'
      : '🧾 Facture par commande';
    document.getElementById('fac-detail-total').textContent        = Utils.prix(f.total_ttc);
    document.getElementById('fac-detail-paiement-date').textContent=
      f.date_paiement ? 'Payée le ' + Utils.dateHumaine(f.date_paiement) : '';

    const badge = document.getElementById('fac-detail-statut-badge');
    badge.innerHTML = `<span style="background:${BADGES[f.statut] || '#888'};color:#fff;padding:.3rem .8rem;border-radius:6px;font-weight:700;font-size:.85rem">
      ${LABELS[f.statut] || f.statut}</span>`;

    document.getElementById('fac-detail-statut-select').value = f.statut;

    const lignesEl = document.getElementById('fac-detail-lignes');
    const lignes   = (f.lignes || []).filter(l => !l._entete);
    lignesEl.innerHTML = lignes.length
      ? lignes.map((l, i) => `
          <tr style="background:${i % 2 === 0 ? '#fff' : 'var(--creme)'}">
            <td>${l.nom || '—'}${l.pro ? '<span class="badge-mini badge-mini--pro">PRO</span>' : ''}</td>
            <td style="text-align:center;color:var(--texte-leger)">${l.option || '—'}</td>
            <td style="text-align:right;font-weight:700">${Utils.prix(l.sousTotal || 0)}</td>
          </tr>`).join('')
      : '<tr><td colspan="3" class="table-empty">Aucune ligne</td></tr>';

    // Remplacer les boutons pour éviter les doublons de listeners
    ['fac-detail-save-statut', 'fac-detail-print', 'fac-detail-email'].forEach(id => {
      const old = document.getElementById(id);
      if (!old) return;
      const neu = old.cloneNode(true);
      old.parentNode.replaceChild(neu, old);
    });

    document.getElementById('fac-detail-save-statut')?.addEventListener('click', async () => {
      const btn      = document.getElementById('fac-detail-save-statut');
      const newStatut= document.getElementById('fac-detail-statut-select').value;
      if (newStatut === f.statut) { Utils.toast('Statut inchangé.'); return; }
      btn.disabled = true;
      await Factures.majStatut(f.id, newStatut);
      f.statut = newStatut;
      badge.innerHTML = `<span style="background:${BADGES[newStatut] || '#888'};color:#fff;padding:.3rem .8rem;border-radius:6px;font-weight:700;font-size:.85rem">
        ${LABELS[newStatut] || newStatut}</span>`;
      if (newStatut === 'payee') {
        document.getElementById('fac-detail-paiement-date').textContent =
          'Payée le ' + Utils.dateHumaine(new Date().toISOString());
      }
      btn.disabled = false;
      Utils.toast(newStatut === 'payee' ? '✅ Facture payée !' : 'Statut mis à jour.');
      this._render_factures();
    });

    document.getElementById('fac-detail-print')?.addEventListener('click', () => PrintFacture.generer(f));

    const emailBtn = document.getElementById('fac-detail-email');
    if (emailBtn) {
      if (!f.client?.email) {
        emailBtn.disabled = true;
      } else {
        emailBtn.addEventListener('click', async () => {
          if (!confirm(`Envoyer la facture ${f.numero} à ${f.client.email} ?`)) return;
          emailBtn.disabled = true; emailBtn.textContent = '⏳ Envoi…';
          try   { await Notif.factureProClient(f); Utils.toast(`📧 Envoyé à ${f.client.email} !`); }
          catch (e) { Utils.toast('Erreur envoi : ' + e.message, 'erreur'); }
          emailBtn.disabled = false; emailBtn.textContent = '📧 Envoyer par email';
        });
      }
    }

    document.getElementById('modal-facture-detail').classList.add('open');
    document.body.style.overflow = 'hidden';
  },

  // ── Factures mensuelles ───────────────────────────
  async _render_factures_mensuelles() {
    const container = document.getElementById('factures-mensuelles-container');
    if (!container) return;

    const clients = (await DB.getClients()).filter(c => c.comptePro && c.paiementMensuel);
    if (!clients.length) {
      container.innerHTML = '<p class="text-light">Aucun client avec facturation mensuelle activée.</p>';
      return;
    }

    const now          = new Date();
    const moisActuel   = now.getMonth();
    const annee        = now.getFullYear();
    const moisPrec     = moisActuel === 0 ? 11 : moisActuel - 1;
    const anneePrec    = moisActuel === 0 ? annee - 1 : annee;
    const NOMS_MOIS    = ['Janvier','Février','Mars','Avril','Mai','Juin',
                          'Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

    const toutesCommandes = await DB.getCommandes();
    container.innerHTML   = '';

    for (const client of clients) {
      const cmdsMois = toutesCommandes.filter(cmd => {
        if (cmd.client?.email?.toLowerCase() !== client.email.toLowerCase()) return false;
        if (cmd.typeCatalogue !== 'pro') return false;
        const d = new Date(cmd.dateCommande);
        return d.getMonth() === moisPrec && d.getFullYear() === anneePrec;
      });
      const cmdsMoisActuel = toutesCommandes.filter(cmd => {
        if (cmd.client?.email?.toLowerCase() !== client.email.toLowerCase()) return false;
        if (cmd.typeCatalogue !== 'pro') return false;
        const d = new Date(cmd.dateCommande);
        return d.getMonth() === moisActuel && d.getFullYear() === annee;
      });

      const totalMois       = cmdsMois.reduce((s, c) => s + c.total, 0);
      const totalMoisActuel = cmdsMoisActuel.reduce((s, c) => s + c.total, 0);
      const initiales       = ((client.prenom || '?')[0] + (client.nom || '?')[0]).toUpperCase();

      const card = document.createElement('div');
      card.className = 'client-card';
      card.style.cssText = 'border-top:3px solid #f59e0b;margin-bottom:var(--m)';
      card.innerHTML = `
        <div class="client-card__head">
          <div class="client-avatar" style="background:var(--terre)">${initiales}</div>
          <div class="client-card__infos">
            <div class="client-card__nom">
              ${client.prenom} ${client.nom}
              <span class="badge-mini badge-mini--pro">PRO</span>
              <span class="badge-mini badge-mini--warn">📅 MENSUEL</span>
            </div>
            <div class="client-card__email">${client.email}</div>
          </div>
        </div>
        <div class="client-card__body">
          <div class="client-stat"><span>📦 Cmds ${NOMS_MOIS[moisPrec]}</span>
            <span>${cmdsMois.length} commande${cmdsMois.length !== 1 ? 's' : ''}</span></div>
          <div class="client-stat"><span>💶 Total ${NOMS_MOIS[moisPrec]}</span>
            <span><strong>${Utils.prix(totalMois)}</strong></span></div>
          <div class="client-stat"><span>🔄 En cours (${NOMS_MOIS[moisActuel]})</span>
            <span>${Utils.prix(totalMoisActuel)}</span></div>
        </div>
        <div style="padding:var(--m);border-top:1px solid var(--creme-fonce)">
          ${cmdsMois.length ? `
            <div class="text-light" style="margin-bottom:var(--s);font-size:.83rem">
              ${cmdsMois.map(c => `<div>• ${Utils.dateHumaine(c.dateCommande)} — ${Utils.prix(c.total)} (${c.id})</div>`).join('')}
            </div>
            <button class="btn btn--primaire btn--sm btn-gen-facture-mensuelle"
                    data-client-id="${client.id}" style="background:var(--terre)">
              🧾 Générer facture ${NOMS_MOIS[moisPrec]} (${Utils.prix(totalMois)})
            </button>` :
          `<p class="text-light" style="font-size:.85rem;font-style:italic">
            Aucune commande pro en ${NOMS_MOIS[moisPrec]}.</p>`}
        </div>`;

      container.appendChild(card);

      card.querySelector('.btn-gen-facture-mensuelle')?.addEventListener('click', async () => {
        if (!confirm(`Générer la facture ${NOMS_MOIS[moisPrec]} pour ${client.prenom} ${client.nom} (${Utils.prix(totalMois)}) ?`)) return;
        try {
          const lignesRecap = cmdsMois.flatMap(cmd => cmd.lignes || []);
          const cmdRecap    = {
            id:            `RECAP-${NOMS_MOIS[moisPrec].toUpperCase()}-${annee}`,
            client:        { prenom: client.prenom, nom: client.nom, email: client.email, telephone: client.telephone },
            lignes:        lignesRecap,
            total:         totalMois,
            typeCatalogue: 'pro',
            dateCommande:  new Date().toISOString(),
          };
          const facture = await Factures.creer(cmdRecap);
          if (client.email) await Notif.factureProClient(facture);
          Utils.toast(`✅ Facture ${facture.numero} générée !`);
          this._render_factures_mensuelles();
          this._render_factures();
        } catch (e) {
          Utils.toast('Erreur : ' + e.message, 'erreur');
        }
      });
    }
  },

  // ════════════════════════════════════════════════════
  // MODALS
  // ════════════════════════════════════════════════════

  _fermerModal(id) {
    document.getElementById(id)?.classList.remove('open');
    document.body.style.overflow = '';
  },

  _ouvrirModalNews(news) {
    const form = document.getElementById('form-news');
    if (!form) return;
    form.dataset.editId                                  = news?.id    || '';
    form.querySelector('#news-titre').value              = news?.titre || '';
    form.querySelector('#news-categorie').value          = news?.categorie || 'Saison';
    form.querySelector('#news-date').value               = news?.date  || new Date().toISOString().slice(0, 10);
    form.querySelector('#news-resume').value             = news?.resume  || '';
    form.querySelector('#news-contenu').value            = news?.contenu || '';
    form.querySelector('#news-publie').checked           = news?.publie  ?? true;
    document.getElementById('modal-news-admin').classList.add('open');
    document.body.style.overflow = 'hidden';
  },

  _initModals() {
    // Fermeture par croix ou fond
    ['modal-detail', 'modal-nouveau-produit', 'modal-nouveau-produit-pro',
     'modal-news-admin', 'modal-facture-detail'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.querySelector('[data-close], [id$="-close"]')
        ?.addEventListener('click', () => this._fermerModal(id));
      el.addEventListener('click', e => { if (e.target === el) this._fermerModal(id); });
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape')
        ['modal-detail', 'modal-nouveau-produit', 'modal-nouveau-produit-pro',
         'modal-news-admin', 'modal-facture-detail'].forEach(id => this._fermerModal(id));
    });

    // ── Détail commande ───────────────────────────
    document.getElementById('btn-maj-statut')?.addEventListener('click', async () => {
      const statut = document.getElementById('select-statut-detail').value;
      if (!this.cmdDetail) return;
      await DB.majCommande(this.cmdDetail.id, { statut });
      this._fermerModal('modal-detail');
      this._render_commandes();
      this._render_tableau_bord();
      Utils.toast('Statut mis à jour.');
    });

    document.getElementById('btn-archiver-detail')?.addEventListener('click', async () => {
      if (!this.cmdDetail) return;
      await DB.majCommande(this.cmdDetail.id, { archive: true, dateArchive: new Date().toISOString() });
      this._fermerModal('modal-detail');
      this._render_commandes();
      this._render_tableau_bord();
      Utils.toast('Commande archivée.');
    });

    document.getElementById('btn-print-detail')?.addEventListener('click', () => {
      if (this.cmdDetail) Print.bon(this.cmdDetail);
    });

    document.getElementById('btn-confirmer-paiement')?.addEventListener('click', async () => {
      const btn     = document.getElementById('btn-confirmer-paiement');
      const estPaye = btn.dataset.etat === 'true';
      await DB.majCommande(btn.dataset.id, { paiementConfirme: !estPaye });
      if (this.cmdDetail) this.cmdDetail.paiementConfirme = !estPaye;
      const badge = document.getElementById('detail-paiement-badge');
      if (badge) {
        badge.innerHTML = !estPaye
          ? '<span class="badge-paiement badge-paiement--ok">✅ Paiement confirmé</span>'
          : '<span class="badge-paiement badge-paiement--warn">⏳ En attente de paiement</span>';
      }
      btn.textContent  = !estPaye ? '↩️ Marquer non payé' : '✅ Confirmer le paiement';
      btn.dataset.etat = String(!estPaye);
      Utils.toast(!estPaye ? '✅ Paiement confirmé !' : 'Paiement marqué en attente.');
      this._render_commandes();
      this._render_tableau_bord();
    });

    // ── Filtres commandes ─────────────────────────
    document.querySelectorAll('[data-s]').forEach(btn =>
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-s]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.filtreStatut = btn.dataset.s;
        this._render_commandes();
      }));

    // ── Actions globales commandes ────────────────
    document.getElementById('btn-archiver-livrees')?.addEventListener('click', async () => {
      const n = await DB.archiverLivrees();
      if (!n) { Utils.toast('Aucune commande livrée/annulée à archiver.', 'erreur'); return; }
      this._render_commandes();
      this._render_archives();
      this._render_tableau_bord();
      Utils.toast(`${n} commande${n > 1 ? 's' : ''} archivée${n > 1 ? 's' : ''} ✅`);
    });

    document.getElementById('btn-print-recap')?.addEventListener('click', async () => {
      const cmds    = await DB.getCommandes({ archivees: false });
      const actives = cmds.filter(c => ['nouvelle', 'confirmee', 'prete'].includes(c.statut));
      Print.recap(actives);
    });

    document.getElementById('btn-print-tout')?.addEventListener('click', async () =>
      Print.recap(await DB.getCommandes({ archivees: false })));

    document.getElementById('btn-export-csv')?.addEventListener('click', async () => {
      const cmds = await DB.getCommandes({ archivees: false });
      Utils.exportCSV('commandes_ferme',
        ['ID', 'Date', 'Prénom', 'Nom', 'Téléphone', 'Email', 'Créneau', 'Paiement', 'Total', 'Statut', 'Produits'],
        cmds.map(c => [c.id, Utils.dateHeureHumaine(c.dateCommande), c.client.prenom, c.client.nom,
          c.client.telephone, c.client.email || '', c.creneau, c.paiement,
          c.total.toFixed(2), c.statut, (c.lignes || []).map(l => `${l.nom} (${l.option})`).join(' | ')]));
    });

    // ── Actions archives ──────────────────────────
    document.getElementById('btn-export-archives')?.addEventListener('click', async () => {
      const archives = await DB.getCommandes({ archivees: true });
      Utils.exportCSV('archives_ferme',
        ['ID', 'Date', 'Prénom', 'Nom', 'Téléphone', 'Email', 'Créneau', 'Paiement', 'Total', 'Statut', 'Archivée le'],
        archives.map(c => [c.id, Utils.dateHeureHumaine(c.dateCommande), c.client.prenom, c.client.nom,
          c.client.telephone, c.client.email || '', c.creneau, c.paiement,
          c.total.toFixed(2), c.statut, Utils.dateHumaine(c.dateArchive)]));
    });

    document.getElementById('btn-vider-archives')?.addEventListener('click', async () => {
      const archives = await DB.getCommandes({ archivees: true });
      if (!archives.length) { Utils.toast('Aucune archive.', 'erreur'); return; }
      if (!confirm(`Supprimer définitivement ${archives.length} archive(s) ? Irréversible.`)) return;
      await Promise.all(archives.map(c => DB.supprimerCommande(c.id)));
      this._render_archives();
      Utils.toast('Archives vidées.');
    });

    document.getElementById('btn-print-archives')?.addEventListener('click', async () =>
      Print.recap(await DB.getCommandes({ archivees: true })));

    document.getElementById('archives-periode')?.addEventListener('change', e => {
      this.filtrePeriode = e.target.value;
      this._render_archives();
    });

    // ── Export clients ────────────────────────────
    document.getElementById('btn-export-clients')?.addEventListener('click', async () => {
      const clients = await DB.getClients();
      Utils.exportCSV('clients_ferme',
        ['Prénom', 'Nom', 'Email', 'Téléphone', 'Inscrit le', 'Actif'],
        clients.map(c => [c.prenom, c.nom, c.email, c.telephone || '',
          Utils.dateHumaine(c.dateInscription || c.created_at), c.actif ? 'Oui' : 'Non']));
    });

    // ── Texte commande ────────────────────────────
    document.getElementById('btn-save-texte')?.addEventListener('click', async () => {
      await DB.setConfig('texte_commande', document.getElementById('admin-texte')?.value || '');
      Utils.toast('Texte sauvegardé !');
    });

    // ── Nouveau produit ───────────────────────────
    document.getElementById('btn-nouveau-produit')?.addEventListener('click', () => {
      document.getElementById('modal-nouveau-produit').classList.add('open');
      document.body.style.overflow = 'hidden';
    });

    document.getElementById('form-nouveau-produit')?.addEventListener('submit', async e => {
      e.preventDefault();
      const form  = e.target;
      const file  = form.querySelector('#np-image').files[0];
      const image = file ? await Utils.lireImageBase64(file) : null;
      const opts  = form.querySelector('#np-options').value.split('\n').map(s => s.trim()).filter(Boolean);
      await DB.sauvegarderProduit({
        nom:       form.querySelector('#np-nom').value.trim(),
        categorie: form.querySelector('#np-categorie').value,
        prix:      parseFloat(form.querySelector('#np-prix').value) || 0,
        unite:     form.querySelector('#np-unite').value,
        options:   opts, image, actif: true,
      });
      this._fermerModal('modal-nouveau-produit');
      form.reset();
      this._render_produits();
      Utils.toast('Produit ajouté !');
    });

    // ── Nouveau produit pro ───────────────────────
    document.getElementById('btn-nouveau-produit-pro')?.addEventListener('click', () => {
      document.getElementById('modal-nouveau-produit-pro').classList.add('open');
      document.body.style.overflow = 'hidden';
    });

    document.getElementById('form-nouveau-produit-pro')?.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.target;
      const opts = form.querySelector('#npp-options').value.split('\n').map(s => s.trim()).filter(Boolean);
      await DB.sauvegarderProduitPro({
        nom:       form.querySelector('#npp-nom').value.trim(),
        categorie: form.querySelector('#npp-categorie').value,
        prix:      parseFloat(form.querySelector('#npp-prix').value) || 0,
        unite:     form.querySelector('#npp-unite').value,
        options:   opts, image: null, actif: true,
      });
      this._fermerModal('modal-nouveau-produit-pro');
      form.reset();
      this._render_produits_pro();
      Utils.toast('Produit pro ajouté !');
    });

    // ── News ──────────────────────────────────────
    document.getElementById('btn-nouvelle-news')?.addEventListener('click', () =>
      this._ouvrirModalNews(null));

    document.getElementById('form-news')?.addEventListener('submit', async e => {
      e.preventDefault();
      const form   = e.target;
      const file   = form.querySelector('#news-image-file').files[0];
      const editId = form.dataset.editId || null;
      const imgExist = editId ? (await DB.getNews()).find(n => n.id === editId)?.image : null;
      const image  = file ? await Utils.lireImageBase64(file) : imgExist;
      await DB.sauvegarderNews({
        id:        editId || undefined,
        titre:     form.querySelector('#news-titre').value.trim(),
        categorie: form.querySelector('#news-categorie').value,
        date:      form.querySelector('#news-date').value,
        resume:    form.querySelector('#news-resume').value.trim(),
        contenu:   form.querySelector('#news-contenu').value.trim(),
        publie:    form.querySelector('#news-publie').checked,
        image,
      });
      this._fermerModal('modal-news-admin');
      form.reset();
      delete form.dataset.editId;
      this._render_news();
      Utils.toast('Actualité sauvegardée !');
    });

    // ── Nouveau créneau ───────────────────────────
    document.getElementById('btn-nouveau-creneau')?.addEventListener('click', async () => {
      await DB.sauvegarderCreneau({ label: 'Nouveau créneau — à modifier', actif: true, position: 99 });
      this._render_creneaux();
    });
  },
};

document.addEventListener('DOMContentLoaded', () => Admin.init());
