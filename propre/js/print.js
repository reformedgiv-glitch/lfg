/**
 * LA FERME DES GARRATES — Impression / PDF
 * ==========================================
 * Génère des documents imprimables via iframe.
 */

'use strict';

const Print = {

  _css: `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, sans-serif; font-size: 13px; color: #1A1A1A; padding: 28px; }
    h1 { color: #2D5016; font-size: 20px; }
    h2 { font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em;
         color: #6B4226; margin: 18px 0 8px; border-bottom: 2px solid #d4a97a; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #2D5016; color: #fff; padding: 7px 10px; text-align: left; font-size: 11px; }
    td { padding: 7px 10px; border-bottom: 1px solid #eee; vertical-align: top; }
    tr:nth-child(even) td { background: #f9f7f3; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; }
    .badge-nouvelle  { background: #d6eaf8; color: #1a5276; }
    .badge-confirmee { background: #d5f5e3; color: #1e8449; }
    .badge-prete     { background: #fde8d8; color: #7e5109; }
    .badge-livree    { background: #ecf0f1; color: #7f8c8d; }
    .badge-annulee   { background: #fadbd8; color: #922b21; }
    .total-card { border: 2px solid #eee; border-radius: 8px; padding: 12px 16px; text-align: center; }
    .total-card.vert  { border-color: #2D5016; }
    .total-card.brun  { border-color: #6B4226; }
    .total-card.bleu  { border-color: #2980b9; }
    .tc-val { font-size: 22px; font-weight: 700; }
    .vert { color: #2D5016; } .brun { color: #6B4226; } .bleu { color: #2980b9; }
    .footer { margin-top: 28px; text-align: center; font-size: 10px; color: #aaa;
              border-top: 1px solid #eee; padding-top: 12px; }
    @media print { body { padding: 0; } }
  `,

  _doc(titre, corps) {
    return `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
    <title>${titre}</title><style>${this._css}</style></head>
    <body>${corps}
    <div class="footer">${CONFIG.NOM} · ${CONFIG.VILLE} (${CONFIG.CODE_POSTAL})</div>
    </body></html>`;
  },

  // ── Bon de commande individuel ────────────────────
  bon(cmd) {
    const lignes = (cmd.lignes || []).map(l => `
      <tr>
        <td>${l.nom}${l.pro ? ' <span style="font-size:.7rem;background:#6B4226;color:#fff;padding:.1rem .3rem;border-radius:3px">PRO</span>' : ''}</td>
        <td style="text-align:center">${l.option}</td>
        <td style="text-align:right">${Utils.prix(l.prixUnitaire)} / ${l.unite || ''}</td>
        <td style="text-align:right"><strong>${Utils.prix(l.sousTotal)}</strong></td>
      </tr>`).join('');

    const corps = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #2D5016;padding-bottom:14px;margin-bottom:18px">
        <div>
          <h1>🌿 ${CONFIG.NOM}</h1>
          <p style="color:#888;font-size:11px;margin-top:3px">${CONFIG.SLOGAN}</p>
        </div>
        <div style="text-align:right">
          <div style="font-size:20px;font-weight:700;color:#6B4226">${cmd.id}</div>
          <div style="font-size:11px;color:#888;margin-top:2px">Reçue le ${Utils.dateHeureHumaine(cmd.dateCommande)}</div>
          <span class="badge badge-${cmd.statut}">${Utils.libStatut(cmd.statut)}</span>
        </div>
      </div>
      <h2>Client</h2>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:4px">
        <div><span style="font-size:10px;color:#888;display:block">Prénom & Nom</span><strong>${cmd.client.prenom} ${cmd.client.nom}</strong></div>
        <div><span style="font-size:10px;color:#888;display:block">Téléphone</span><strong>${cmd.client.telephone}</strong></div>
        <div><span style="font-size:10px;color:#888;display:block">Email</span>${cmd.client.email || '—'}</div>
        <div><span style="font-size:10px;color:#888;display:block">Créneau</span><strong>${cmd.creneau}</strong></div>
        <div><span style="font-size:10px;color:#888;display:block">Paiement</span>${Utils.libPaiement(cmd.paiement)}</div>
        ${cmd.client.commentaire ? `<div style="grid-column:1/-1"><span style="font-size:10px;color:#888;display:block">Note</span><em>${cmd.client.commentaire}</em></div>` : ''}
      </div>
      <h2>Détail de la commande</h2>
      <table>
        <thead><tr>
          <th>Produit</th>
          <th style="text-align:center">Quantité</th>
          <th style="text-align:right">Prix unit.</th>
          <th style="text-align:right">Sous-total</th>
        </tr></thead>
        <tbody>${lignes}</tbody>
      </table>
      <div style="text-align:right;padding:10px 0;border-top:2px solid #2D5016;margin-top:2px">
        <span style="font-size:12px;color:#888;margin-right:12px">TOTAL</span>
        <span style="font-size:22px;font-weight:700;color:#6B4226">${Utils.prix(cmd.total)}</span>
      </div>`;

    Utils.imprimer(this._doc(`Commande ${cmd.id}`, corps));
  },

  // ── Récapitulatif global ──────────────────────────
  recap(commandes) {
    if (!commandes?.length) { Utils.toast('Aucune commande à imprimer.', 'erreur'); return; }

    const map = {};
    commandes.forEach(cmd => {
      (cmd.lignes || []).forEach(l => {
        if (!map[l.nom]) map[l.nom] = { nom: l.nom, qte: 0, total: 0, nb: 0 };
        map[l.nom].qte   += Utils.parseQuantite(l.option);
        map[l.nom].total += l.sousTotal;
        map[l.nom].nb++;
      });
    });

    const totalGlobal = commandes.reduce((s, c) => s + c.total, 0);
    const totalEspece = commandes.filter(c => c.paiement === 'espece').reduce((s, c) => s + c.total, 0);
    const totalCB     = commandes.filter(c => c.paiement !== 'espece').reduce((s, c) => s + c.total, 0);
    const nbEspece    = commandes.filter(c => c.paiement === 'espece').length;
    const nbCB        = commandes.filter(c => c.paiement !== 'espece').length;

    const produitsRows = Object.values(map).sort((a, b) => a.nom.localeCompare(b.nom)).map(p => `
      <tr>
        <td><strong>${p.nom}</strong></td>
        <td style="text-align:center">${p.nb} cmd</td>
        <td style="text-align:center;font-weight:700">${p.qte % 1 === 0 ? p.qte : p.qte.toFixed(2)}</td>
        <td style="text-align:right;font-weight:700">${Utils.prix(p.total)}</td>
      </tr>`).join('');

    const commandesRows = commandes.map(c => `
      <tr>
        <td style="font-size:11px;color:#888">${c.id}</td>
        <td><strong>${c.client.prenom} ${c.client.nom}</strong><br><small style="color:#888">${c.client.telephone}</small></td>
        <td style="font-size:12px">${c.creneau}</td>
        <td style="font-size:12px">${(c.lignes || []).map(l => `${l.nom} (${l.option})`).join('<br>')}</td>
        <td style="text-align:center;font-size:12px">${Utils.libPaiement(c.paiement)}</td>
        <td style="text-align:right;font-weight:700">${Utils.prix(c.total)}</td>
      </tr>`).join('');

    const corps = `
      <div style="border-bottom:3px solid #2D5016;padding-bottom:14px;margin-bottom:20px">
        <h1>🌿 Récapitulatif des commandes</h1>
        <p style="color:#888;font-size:12px;margin-top:4px">
          ${CONFIG.NOM} · Généré le ${Utils.dateHeureHumaine(new Date().toISOString())} · ${commandes.length} commande${commandes.length > 1 ? 's' : ''}
        </p>
      </div>
      <h2>Totaux par mode de paiement</h2>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:6px">
        <div class="total-card vert">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#888;margin-bottom:6px">Total général</div>
          <div class="tc-val vert">${Utils.prix(totalGlobal)}</div>
          <div style="font-size:11px;color:#aaa;margin-top:4px">${commandes.length} commande${commandes.length > 1 ? 's' : ''}</div>
        </div>
        <div class="total-card brun">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#888;margin-bottom:6px">💵 Espèces</div>
          <div class="tc-val brun">${Utils.prix(totalEspece)}</div>
          <div style="font-size:11px;color:#aaa;margin-top:4px">${nbEspece} commande${nbEspece > 1 ? 's' : ''}</div>
        </div>
        <div class="total-card bleu">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#888;margin-bottom:6px">💳 CB / PayPal</div>
          <div class="tc-val bleu">${Utils.prix(totalCB)}</div>
          <div style="font-size:11px;color:#aaa;margin-top:4px">${nbCB} commande${nbCB > 1 ? 's' : ''}</div>
        </div>
      </div>
      <h2>Quantités cumulées par produit</h2>
      <table>
        <thead><tr>
          <th>Produit</th>
          <th style="text-align:center">Commandes</th>
          <th style="text-align:center">Qté totale</th>
          <th style="text-align:right">Montant</th>
        </tr></thead>
        <tbody>${produitsRows}</tbody>
        <tfoot><tr style="background:#f0f0f0">
          <td colspan="3" style="text-align:right;font-weight:700">TOTAL</td>
          <td style="text-align:right;font-weight:700;font-size:15px">${Utils.prix(totalGlobal)}</td>
        </tr></tfoot>
      </table>
      <h2>Détail par commande</h2>
      <table>
        <thead><tr>
          <th>N°</th><th>Client</th><th>Créneau</th><th>Produits</th>
          <th style="text-align:center">Paiement</th><th style="text-align:right">Total</th>
        </tr></thead>
        <tbody>${commandesRows}</tbody>
      </table>`;

    Utils.imprimer(this._doc('Récapitulatif commandes', corps));
  },
};
