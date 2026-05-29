/**
 * LA FERME DES GARRATES — Page Commandes
 * =======================================
 */

'use strict';

document.addEventListener('DOMContentLoaded', async () => {

  try { await DB.init(); } catch(e) { console.warn('DB init:', e); }
  Utils.initBurger();
  Auth.init();

  // ── Paniers ───────────────────────────────────────
  const panier    = {}; // { produitId: { produit, option, sousTotal } }
  const panierPro = {}; // même structure pour les produits pro

  // ── Session & droits client ───────────────────────
  const session = Utils.getSession();
  let clientDB  = null;

  if (session) {
    const clients = await DB.getClients();
    clientDB = clients.find(c => c.id === session.id) || null;
    if (clientDB) {
      Utils.setSession({
        ...session,
        comptePro:                  clientDB.comptePro || false,
        paiementEnLigneObligatoire: clientDB.paiementEnLigneObligatoire !== false,
        paiementMensuel:            clientDB.paiementMensuel || false,
      });
    }
  }

  const clientActif          = clientDB || session;
  const paiementEnLigneForce = !clientActif || (clientActif.paiementEnLigneObligatoire !== false);
  const estClientPro         = clientActif?.comptePro === true;
  const estPaiementMensuel   = clientActif?.paiementMensuel === true;

  // ── Texte intro ──────────────────────────────────
  const zoneTexte = document.getElementById('commande-texte');
  if (zoneTexte) DB.getConfig('texte_commande').then(t => { zoneTexte.textContent = t; });

  // ── Créneaux ─────────────────────────────────────
  const creneauxBoxEl   = document.getElementById('creneaux-liste');
  const selectCreneauEl = document.getElementById('select-creneau');

  // Retourne true si le créneau est encore commandable (pas le jour J)
  function creneauDisponible(label) {
    const JOURS = { lundi: 1, mardi: 2, mercredi: 3, jeudi: 4, vendredi: 5, samedi: 6, dimanche: 0 };
    const mot = label.trim().split(/[\s,]/)[0].toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const jourCreneau = JOURS[mot];
    if (jourCreneau === undefined) return true;
    const joursRestants = (jourCreneau - new Date().getDay() + 7) % 7;
    return joursRestants > 0;
  }

  async function chargerCreneaux() {
    const creneaux = await DB.getCreneaux(true);
    const dispo    = creneaux.filter(c =>  creneauDisponible(c.label));
    const bloques  = creneaux.filter(c => !creneauDisponible(c.label));

    if (creneauxBoxEl) {
      creneauxBoxEl.innerHTML = [
        ...dispo.map(c   => `<div class="creneau-item"><span>📅</span><span>${c.label}</span></div>`),
        ...bloques.map(c => `<div class="creneau-item creneau-item--ferme"><span>🔒</span><span>${c.label}</span></div>`),
      ].join('') || '<p class="creneau-vide">Aucun créneau disponible cette semaine.</p>';
    }

    if (selectCreneauEl) {
      let html = '<option value="">— Choisissez un créneau —</option>';
      html += dispo.map(c  => `<option value="${c.id}">${c.label}</option>`).join('');
      if (bloques.length) {
        html += `<optgroup label="❌ Commandes fermées (délai dépassé)">`;
        html += bloques.map(c => `<option value="" disabled>${c.label} — fermé</option>`).join('');
        html += `</optgroup>`;
      }
      selectCreneauEl.innerHTML = html;

      if (!dispo.length) {
        selectCreneauEl.disabled = true;
        const btnCommander = document.getElementById('btn-commander');
        if (btnCommander) {
          btnCommander.disabled    = true;
          btnCommander.textContent = '❌ Aucun créneau disponible cette semaine';
        }
        const wrap = selectCreneauEl.closest('.form-section');
        if (wrap) {
          const alerte = document.createElement('div');
          alerte.className = 'alerte-creneau';
          alerte.textContent = '⏰ Les commandes sont fermées pour tous les créneaux de cette semaine. Revenez lundi !';
          wrap.insertBefore(alerte, selectCreneauEl);
        }
      }
    }
    return dispo;
  }

  const creneauxDispo = await chargerCreneaux();

  // ── Restrictions paiement ─────────────────────────
  if (estPaiementMensuel && estClientPro) {
    // Facturation mensuelle : masquer la section paiement
    const sectPaiement = [...document.querySelectorAll('.form-section')]
      .find(s => s.querySelector('.paiement-options'));
    if (sectPaiement) {
      sectPaiement.style.display = 'none';
      const input = document.createElement('input');
      input.type = 'radio'; input.name = 'paiement'; input.value = 'mensuel';
      input.checked = true; input.hidden = true;
      sectPaiement.appendChild(input);
    }
  } else if (paiementEnLigneForce) {
    // Masquer l'option espèces
    document.querySelector('.paiement-option[data-paiement="espece"]')
      ?.style.setProperty('display', 'none');
  }

  // ── Onglets boutique (pro uniquement) ─────────────
  const ongletsEl       = document.getElementById('boutique-onglets');
  const panelPart       = document.getElementById('panel-particulier');
  const panelPro        = document.getElementById('panel-pro');
  let   filtreProActuel = 'tous';
  let   produitsPro     = [];

  if (estClientPro && ongletsEl) {
    ongletsEl.style.display = 'block';

    function majOnglets(actif) {
      document.querySelectorAll('.boutique-onglet').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.onglet === actif);
      });
      if (panelPart) panelPart.style.display = actif === 'particulier' ? 'block' : 'none';
      if (panelPro)  panelPro.style.display  = actif === 'pro'         ? 'block' : 'none';
    }

    document.querySelectorAll('.boutique-onglet').forEach(btn =>
      btn.addEventListener('click', () => majOnglets(btn.dataset.onglet)));

    produitsPro = await DB.getProduitsPro(true);
    afficherProduitsPro();

    document.querySelectorAll('.filtre-btn-pro').forEach(btn =>
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filtre-btn-pro').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        filtreProActuel = btn.dataset.filtrePro;
        afficherProduitsPro();
      }));
  }

  function afficherProduitsPro() {
    const grid  = document.getElementById('produits-pro-grid');
    if (!grid) return;
    const liste = filtreProActuel === 'tous'
      ? produitsPro
      : produitsPro.filter(p => p.categorie === filtreProActuel);

    grid.innerHTML = liste.length
      ? liste.map(p => _cardProduit(p, true)).join('')
      : '<p class="produits-vide">Aucun produit dans cette catégorie.</p>';

    _bindSelects(grid, produitsPro, panierPro, 'idPro', 'st-pro-');
  }

  // ── Catalogue standard ────────────────────────────
  const produitsGridEl = document.getElementById('produits-grid');
  let   produits       = [];
  let   filtreActuel   = 'tous';

  produits = await DB.getProduits(true);
  afficherProduits();

  function afficherProduits() {
    if (!produitsGridEl) return;
    const liste = filtreActuel === 'tous'
      ? produits
      : produits.filter(p => p.categorie === filtreActuel);

    produitsGridEl.innerHTML = liste.length
      ? liste.map(p => _cardProduit(p, false)).join('')
      : '<p class="produits-vide">Aucun produit dans cette catégorie.</p>';

    _bindSelects(produitsGridEl, produits, panier, 'id', 'st-');
  }

  document.querySelectorAll('.filtre-btn').forEach(btn =>
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filtre-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filtreActuel = btn.dataset.filtre;
      afficherProduits();
    }));

  // ── Helpers HTML ──────────────────────────────────
  function _cardProduit(p, isPro) {
    const attr = isPro ? `data-id-pro="${p.id}"` : `data-id="${p.id}"`;
    const stId = isPro ? `st-pro-${p.id}` : `st-${p.id}`;
    return `
    <div class="produit-card" ${attr}>
      <div class="produit-card__img">
        ${p.image
          ? `<img src="${p.image}" alt="${p.nom}" loading="lazy">`
          : `<div class="ph"><span>${isPro ? '🏭' : '🌿'}</span><small>${p.nom}</small></div>`}
        <span class="produit-card__cat">${p.categorie}</span>
      </div>
      <div class="produit-card__body">
        <div class="produit-card__nom">${p.nom}</div>
        <div class="produit-card__prix">
          <span class="produit-card__prix-val">${Utils.prix(p.prix)}</span>
          <span class="produit-card__prix-unit">/ ${p.unite}</span>
        </div>
        <select class="produit-card__select" data-id${isPro ? '-pro' : ''}="${p.id}" aria-label="Quantité">
          <option value="">— Choisir une quantité —</option>
          ${p.options.map(o => `<option value="${o}">${o}</option>`).join('')}
        </select>
        <div class="produit-card__sous-total" id="${stId}"></div>
      </div>
    </div>`;
  }

  function _bindSelects(container, liste, panierCible, dataAttr, stPrefix) {
    container.querySelectorAll(`.produit-card__select[data-${dataAttr}]`).forEach(sel => {
      sel.addEventListener('change', () => {
        const id      = sel.dataset[dataAttr === 'id' ? 'id' : 'idPro'];
        const produit = liste.find(p => p.id === id);
        const option  = sel.value;
        const stEl    = document.getElementById(`${stPrefix}${id}`);

        if (!option) {
          delete panierCible[id];
          if (stEl) stEl.innerHTML = '';
        } else {
          const sousTotal    = Utils.calculerSousTotal(produit.prix, option);
          panierCible[id]    = { produit, option, sousTotal };
          if (stEl) stEl.innerHTML = `Sous-total : <strong>${Utils.prix(sousTotal)}</strong>`;
        }
        majPanier();
      });
    });
  }

  // ── Panier ────────────────────────────────────────
  const panierListeEl = document.getElementById('panier-liste');
  const panierTotalEl = document.getElementById('panier-total');
  const btnCommander  = document.getElementById('btn-commander');

  function majPanier() {
    const items = [...Object.values(panier), ...Object.values(panierPro)];

    if (!items.length) {
      panierListeEl.innerHTML = '<p class="panier__vide">Votre panier est vide.<br>Sélectionnez des produits ci-dessus.</p>';
      panierTotalEl.textContent = '0,00\u00a0€';
      if (btnCommander) btnCommander.disabled = true;
      return;
    }

    const total = items.reduce((s, i) => s + i.sousTotal, 0);
    panierTotalEl.textContent = Utils.prix(total);

    panierListeEl.innerHTML = items.map(item => {
      const isPro = !!panierPro[item.produit.id];
      return `
      <div class="panier__ligne">
        <div>
          <div class="panier__ligne-nom">
            ${item.produit.nom}
            ${isPro ? '<span class="badge-pro-mini">PRO</span>' : ''}
          </div>
          <div class="panier__ligne-qte">${item.option}</div>
        </div>
        <div class="panier__ligne-actions">
          <span class="panier__ligne-prix">${Utils.prix(item.sousTotal)}</span>
          <button class="panier__ligne-sup" data-id="${item.produit.id}" data-pro="${isPro}" title="Retirer">✕</button>
        </div>
      </div>`;
    }).join('');

    panierListeEl.querySelectorAll('.panier__ligne-sup').forEach(btn => {
      btn.addEventListener('click', () => {
        const id    = btn.dataset.id;
        const isPro = btn.dataset.pro === 'true';
        const sel   = isPro
          ? document.querySelector(`.produit-card__select[data-id-pro="${id}"]`)
          : produitsGridEl?.querySelector(`.produit-card__select[data-id="${id}"]`);
        if (sel) {
          sel.value = '';
          const stEl = document.getElementById(`${isPro ? 'st-pro-' : 'st-'}${id}`);
          if (stEl) stEl.innerHTML = '';
        }
        if (isPro) delete panierPro[id];
        else       delete panier[id];
        majPanier();
      });
    });

    if (btnCommander) btnCommander.disabled = false;
  }

  majPanier();

  // ── Mode de paiement ─────────────────────────────
  document.querySelectorAll('.paiement-option').forEach(opt => {
    opt.addEventListener('click', () => {
      document.querySelectorAll('.paiement-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      opt.querySelector('input[type="radio"]').checked = true;
      document.querySelectorAll('.paiement-info').forEach(el => el.classList.remove('visible'));
      document.getElementById(`paiement-info-${opt.dataset.paiement}`)?.classList.add('visible');
    });
  });

  // ── Pré-remplissage formulaire si connecté ────────
  if (session) {
    [['prenom', session.prenom], ['nom', session.nom],
     ['telephone', session.telephone], ['email', session.email]].forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el && val) el.value = val;
    });
  }

  // ── Soumission commande ───────────────────────────
  document.getElementById('form-commande')?.addEventListener('submit', async e => {
    e.preventDefault();

    const tousItems = { ...panier, ...panierPro };
    if (!Object.keys(tousItems).length) {
      Utils.toast('Votre panier est vide.', 'erreur'); return;
    }

    const paiementInput = e.target.querySelector('input[name="paiement"]:checked');
    if (!paiementInput) {
      Utils.toast('Choisissez un mode de paiement.', 'erreur'); return;
    }

    if (paiementEnLigneForce && paiementInput.value === 'espece') {
      Utils.toast('Veuillez choisir un paiement en ligne pour votre première commande.', 'erreur'); return;
    }

    const creneauId = selectCreneauEl?.value;
    if (!creneauId) {
      Utils.toast('Choisissez un créneau de récupération.', 'erreur'); return;
    }

    const creneauLabel = creneauxDispo.find(c => c.id === creneauId)?.label || creneauId;
    const tousLignes   = [...Object.values(panier), ...Object.values(panierPro)];
    const total        = tousLignes.reduce((s, i) => s + i.sousTotal, 0);

    const commande = {
      client: {
        prenom:      document.getElementById('prenom').value.trim(),
        nom:         document.getElementById('nom').value.trim(),
        telephone:   document.getElementById('telephone').value.trim(),
        email:       document.getElementById('email').value.trim(),
        commentaire: document.getElementById('commentaire').value.trim(),
      },
      creneau:      creneauLabel,
      paiement:     paiementInput.value,
      typeCatalogue: Object.keys(panierPro).length > 0 ? 'pro' : 'standard',
      lignes: tousLignes.map(item => ({
        nom:          item.produit.nom,
        option:       item.option,
        prixUnitaire: item.produit.prix,
        unite:        item.produit.unite,
        sousTotal:    item.sousTotal,
        pro:          !!panierPro[item.produit.id],
      })),
      total,
      newsletter: document.getElementById('newsletter')?.checked || false,
    };

    if (btnCommander) {
      btnCommander.disabled    = true;
      btnCommander.textContent = 'Traitement…';
    }

    try {
      const cmdId  = await DB.ajouterCommande(commande);
      const cmdObj = { ...commande, id: cmdId, dateCommande: new Date().toISOString() };

      // Facturation pro
      if (commande.typeCatalogue === 'pro' && estClientPro) {
        try {
          await (estPaiementMensuel
            ? Factures.ajouterOuMettreAJourMensuelle(cmdObj)
            : Factures.creer(cmdObj));
        } catch (e) {
          Utils.toast('Commande enregistrée — erreur facturation : ' + e.message, 'erreur');
        }
      } else if (commande.client.email) {
        Notif.confirmationClient(cmdObj);
      }

      // Afficher l'écran de succès
      if (estPaiementMensuel && commande.typeCatalogue === 'pro') {
        _succes({ cmdId, total, icon: '📅', titre: 'Commande enregistrée !',
          paiement: '📅 Vous serez facturé en fin de mois.' });
      } else if (paiementInput.value === 'espece') {
        _succes({ cmdId, total,
          paiement: 'Paiement en espèces à la récupération. Merci de prévoir la monnaie si possible.' });
      } else {
        _succesPaiementLigne(cmdId, total, paiementInput.value);
      }

    } catch (err) {
      console.error('Erreur commande:', err);
      Utils.toast('Erreur lors de l\'enregistrement. Réessayez.', 'erreur');
      if (btnCommander) {
        btnCommander.disabled    = false;
        btnCommander.textContent = '✅ Valider ma commande';
      }
    }
  });

  // ── Écrans de succès ──────────────────────────────
  function _succes({ cmdId, total, icon = '✅', titre = 'Commande envoyée !', paiement }) {
    document.getElementById('commande-form-wrap')?.style.setProperty('display', 'none');
    const succes = document.getElementById('commande-succes');
    if (!succes) return;
    succes.style.display = 'block';
    const iconEl = succes.querySelector('.commande-succes__icon');
    const titreEl = succes.querySelector('h2');
    if (iconEl)  iconEl.textContent  = icon;
    if (titreEl) titreEl.textContent = titre;
    document.getElementById('succes-id').textContent      = cmdId;
    document.getElementById('succes-total').textContent   = Utils.prix(total);
    document.getElementById('succes-paiement').textContent = paiement;
    succes.scrollIntoView({ behavior: 'smooth' });
  }

  function _succesPaiementLigne(cmdId, total, mode) {
    document.getElementById('commande-form-wrap')?.style.setProperty('display', 'none');
    const succes = document.getElementById('commande-succes-paiement');
    if (!succes) return;
    succes.style.display = 'block';
    document.getElementById('succes-paiement-id').textContent    = cmdId;
    document.getElementById('succes-paiement-total').textContent = Utils.prix(total);

    const contactEl = document.getElementById('succes-contact-paiement');
    if (contactEl && CONFIG.CONTACT_PAIEMENT) {
      contactEl.style.display = 'list-item';
      contactEl.innerHTML = `Envoyez la confirmation de paiement à <strong>${CONFIG.CONTACT_PAIEMENT}</strong> avec votre numéro de commande.`;
    }

    const zoneEl = document.getElementById('succes-zone-paiement');
    if (zoneEl) zoneEl.innerHTML = _htmlBoutonPaiement(mode, total, cmdId);

    succes.scrollIntoView({ behavior: 'smooth' });
  }

  function _htmlBoutonPaiement(mode, total, cmdId) {
    if (mode === 'paypal' && CONFIG.PAYPAL_ME) {
      const lien = CONFIG.PAYPAL_ME.replace(/\/$/, '') + '/' + total.toFixed(2) + '/EUR';
      return `<div class="succes-paiement-bloc">
        <p>Cliquez pour régler <strong>${Utils.prix(total)}</strong> via PayPal :</p>
        <a href="${lien}" target="_blank" rel="noopener" class="btn btn--primaire btn--lg">🅿️ Payer ${Utils.prix(total)} sur PayPal</a>
      </div>`;
    }
    if (mode === 'sumup' && CONFIG.SUMUP_LINK) {
      return `<div class="succes-paiement-bloc">
        <p>Cliquez pour régler <strong>${Utils.prix(total)}</strong> par carte :</p>
        <a href="${CONFIG.SUMUP_LINK}" target="_blank" rel="noopener" class="btn btn--primaire btn--lg">💳 Payer ${Utils.prix(total)} par carte</a>
      </div>`;
    }
    // Fallback : instructions manuelles
    return `<div class="succes-paiement-bloc succes-paiement-bloc--info">
      <strong>${mode === 'paypal' ? '🅿️ Paiement PayPal' : '💳 Paiement par carte'}</strong>
      <p>Contactez Adham au <strong>${CONFIG.TELEPHONE}</strong> pour finaliser le règlement de <strong>${Utils.prix(total)}</strong>.<br>
      Référence : <strong>${cmdId}</strong></p>
    </div>`;
  }
});
