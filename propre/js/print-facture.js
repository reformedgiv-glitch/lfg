/**
 * LA FERME DES GARRATES — Impression Factures Pro
 * ================================================
 */

'use strict';

const PrintFacture = {

  generer(f) {
    const lignes = (f.lignes || []).filter(l => !l._entete).map(l => `
      <tr>
        <td>${l.nom}${l.pro ? ' <span class="badge-pro">PRO</span>' : ''}</td>
        <td style="text-align:center">${l.option}</td>
        <td style="text-align:right">${Utils.prix(l.prixUnitaire || 0)} / ${l.unite || ''}</td>
        <td style="text-align:right"><strong>${Utils.prix(l.sousTotal)}</strong></td>
      </tr>`).join('');

    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
    <title>Facture ${f.numero}</title>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body { font-family: Arial, sans-serif; font-size: 13px; color: #1a1a1a; padding: 32px; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #6B4226; padding-bottom: 18px; margin-bottom: 24px; }
      .header h1 { color: #6B4226; font-size: 22px; margin-bottom: 4px; }
      .header p { font-size: 11px; color: #888; margin-top: 2px; }
      .header-right { text-align: right; }
      .fac-num { font-size: 20px; font-weight: 700; color: #6B4226; }
      .fac-date { font-size: 11px; color: #888; margin-top: 3px; }
      .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
      .info-box { background: #f9f7f3; border-radius: 6px; padding: 12px 14px; }
      .info-box h3 { font-size: 10px; text-transform: uppercase; letter-spacing: .07em; color: #888; margin-bottom: 6px; }
      table { width: 100%; border-collapse: collapse; }
      th { background: #6B4226; color: #fff; padding: 7px 10px; text-align: left; font-size: 11px; }
      td { padding: 7px 10px; border-bottom: 1px solid #eee; vertical-align: top; }
      tr:nth-child(even) td { background: #faf8f5; }
      .badge-pro { background: #6B4226; color: #fff; font-size: .65rem; padding: .1rem .3rem; border-radius: 3px; }
      .total-block { text-align: right; padding: 12px 0; border-top: 2px solid #6B4226; margin-top: 4px; }
      .total-block .tva-note { font-size: 11px; color: #aaa; margin-bottom: 4px; }
      .total-block .total-val { font-size: 24px; font-weight: 700; color: #6B4226; }
      .mention-reglement { background: #fef3c7; border: 1px solid #fde68a; border-radius: 6px; padding: 10px 14px; margin-top: 18px; font-size: 12px; color: #92400e; }
      .footer-legal { margin-top: 28px; border-top: 1px solid #eee; padding-top: 14px; font-size: 10px; color: #aaa; text-align: center; line-height: 1.8; }
      @media print { body { padding: 0; } }
    </style></head>
    <body>

    <div class="header">
      <div>
        <h1>${CONFIG.NOM}</h1>
        <p>${CONFIG.ADRESSE} · ${CONFIG.CODE_POSTAL} ${CONFIG.VILLE}</p>
        <p>SIRET : ${CONFIG.SIRET} · ${CONFIG.EMAIL}</p>
        <p>Tél. : ${CONFIG.TELEPHONE}</p>
      </div>
      <div class="header-right">
        <div class="fac-num">FACTURE ${f.numero}</div>
        <div class="fac-date">Émise le ${Utils.dateHumaine(f.date_emission)}</div>
        ${f.date_paiement ? `<div class="fac-date" style="color:#2D5016;font-weight:700">Payée le ${Utils.dateHumaine(f.date_paiement)}</div>` : ''}
      </div>
    </div>

    <div class="grid-2">
      <div class="info-box">
        <h3>Client</h3>
        <strong>${f.client?.prenom} ${f.client?.nom}</strong><br>
        ${f.client?.email    ? f.client.email    + '<br>' : ''}
        ${f.client?.telephone ? f.client.telephone : ''}
      </div>
      <div class="info-box">
        <h3>Détails</h3>
        Réf. commande : <strong style="font-family:monospace">${f.commande_id}</strong><br>
        Type : Compte professionnel<br>
        Statut : <strong>${f.statut === 'payee' ? '✅ Payée' : f.statut === 'annulee' ? '❌ Annulée' : '⏳ En attente'}</strong>
      </div>
    </div>

    <table>
      <thead><tr>
        <th>Désignation</th>
        <th style="text-align:center">Conditionnement</th>
        <th style="text-align:right">Prix unitaire</th>
        <th style="text-align:right">Montant HT</th>
      </tr></thead>
      <tbody>${lignes}</tbody>
    </table>

    <div class="total-block">
      <div class="tva-note">TVA non applicable — Article 293B du CGI</div>
      <div class="tva-note">Montant HT = Montant TTC</div>
      <div>
        <span style="font-size:13px;color:#888;margin-right:12px">TOTAL TTC</span>
        <span class="total-val">${Utils.prix(f.total_ttc)}</span>
      </div>
    </div>

    <div class="mention-reglement">
      <strong>Modalités de règlement :</strong> Paiement à la récupération de la commande ou selon les modalités convenues.
      En cas de retard de paiement, des pénalités de retard au taux légal en vigueur seront appliquées (art. L441-10 C.com.).
      Indemnité forfaitaire pour frais de recouvrement : 40€.
    </div>

    <div class="footer-legal">
      ${CONFIG.NOM} · SIRET ${CONFIG.SIRET} · ${CONFIG.ADRESSE}, ${CONFIG.CODE_POSTAL} ${CONFIG.VILLE}<br>
      TVA non applicable, art. 293B du CGI · Organisme certificateur : Ecocert France · FR-BIO-01
    </div>

    </body></html>`;

    Utils.imprimer(html);
  },
};
