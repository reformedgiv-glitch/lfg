/**
 * LA FERME DES GARRATES — Notifications email
 * ============================================
 * Envoi via Resend API (gratuit jusqu'à 3 000/mois).
 * Ne bloque jamais la commande en cas d'échec.
 */

'use strict';

const Notif = {

  _envoyer(payload) {
    if (!CONFIG.RESEND_API_KEY || CONFIG.RESEND_API_KEY.startsWith('re_XXX')) {
      console.info('Notifications désactivées — configurez RESEND_API_KEY dans config.js');
      return Promise.resolve();
    }
    return fetch('https://api.resend.com/emails', {
      method:  'POST',
      headers: {
        'Authorization': `Bearer ${CONFIG.RESEND_API_KEY}`,
        'Content-Type':  'application/json',
      },
      body: JSON.stringify(payload),
    }).catch(e => console.error('Resend:', e));
  },

  // ── Email admin : nouvelle commande ───────────────
  async nouvelleCommande(cmd) {
    const lignesHTML = (cmd.lignes || []).map(l => `
      <tr>
        <td style="padding:7px 12px;border-bottom:1px solid #eee">${l.nom}</td>
        <td style="padding:7px 12px;border-bottom:1px solid #eee;text-align:center">${l.option}</td>
        <td style="padding:7px 12px;border-bottom:1px solid #eee;text-align:right;font-weight:700">${Utils.prix(l.sousTotal)}</td>
      </tr>`).join('');

    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Arial,sans-serif">
<div style="max-width:560px;margin:32px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,.08)">
  <div style="background:#2D5016;padding:28px 32px;text-align:center">
    <div style="font-size:36px;margin-bottom:6px">🌿</div>
    <h1 style="color:#D8F3DC;margin:0;font-size:20px">Nouvelle commande reçue !</h1>
    <p style="color:rgba(216,243,220,.7);margin:4px 0 0;font-size:13px">${CONFIG.NOM}</p>
  </div>
  <div style="background:#F5EDD8;padding:12px 32px;display:flex;justify-content:space-between;align-items:center">
    <strong style="color:#6B4226;font-size:15px">${cmd.id}</strong>
    <span style="font-size:12px;color:#888">${Utils.dateHeureHumaine(cmd.dateCommande)}</span>
  </div>
  <div style="padding:24px 32px">
    <h2 style="color:#2D5016;font-size:13px;text-transform:uppercase;letter-spacing:.08em;margin:0 0 12px;border-bottom:2px solid #f0f0f0;padding-bottom:6px">👤 Client</h2>
    <table style="width:100%;font-size:14px;margin-bottom:20px">
      <tr><td style="padding:3px 0;color:#888;width:110px">Nom</td><td style="font-weight:700">${cmd.client?.prenom} ${cmd.client?.nom}</td></tr>
      <tr><td style="padding:3px 0;color:#888">Téléphone</td><td><a href="tel:${cmd.client?.telephone}" style="color:#2D5016;font-weight:700">${cmd.client?.telephone}</a></td></tr>
      ${cmd.client?.email ? `<tr><td style="padding:3px 0;color:#888">Email</td><td>${cmd.client.email}</td></tr>` : ''}
      <tr><td style="padding:3px 0;color:#888">Créneau</td><td style="font-weight:700;color:#6B4226">📅 ${cmd.creneau}</td></tr>
      <tr><td style="padding:3px 0;color:#888">Paiement</td><td>${Utils.libPaiement(cmd.paiement)}</td></tr>
      ${cmd.client?.commentaire ? `<tr><td style="padding:3px 0;color:#888;vertical-align:top">Note</td><td style="color:#555;font-style:italic">${cmd.client.commentaire}</td></tr>` : ''}
    </table>
    <h2 style="color:#2D5016;font-size:13px;text-transform:uppercase;letter-spacing:.08em;margin:0 0 12px;border-bottom:2px solid #f0f0f0;padding-bottom:6px">🥦 Commande</h2>
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      <thead><tr style="background:#f8f8f8">
        <th style="padding:7px 12px;text-align:left;font-size:11px;color:#888;text-transform:uppercase">Produit</th>
        <th style="padding:7px 12px;text-align:center;font-size:11px;color:#888;text-transform:uppercase">Qté</th>
        <th style="padding:7px 12px;text-align:right;font-size:11px;color:#888;text-transform:uppercase">Prix</th>
      </tr></thead>
      <tbody>${lignesHTML}</tbody>
    </table>
    <div style="text-align:right;padding:12px 0;border-top:2px solid #2D5016;margin:4px 0 24px">
      <span style="font-size:12px;color:#888;margin-right:10px">TOTAL</span>
      <span style="font-size:22px;font-weight:700;color:#6B4226">${Utils.prix(cmd.total)}</span>
    </div>
    <div style="text-align:center">
      <a href="${window.location.origin}/admin/" style="display:inline-block;background:#2D5016;color:#fff;padding:13px 30px;border-radius:8px;text-decoration:none;font-weight:700;font-size:14px">Gérer cette commande →</a>
    </div>
  </div>
  <div style="background:#f8f8f8;padding:14px 32px;text-align:center;border-top:1px solid #eee">
    <p style="margin:0;font-size:11px;color:#bbb">${CONFIG.NOM} · ${CONFIG.VILLE} · Email automatique</p>
  </div>
</div></body></html>`;

    return this._envoyer({
      from:    CONFIG.EMAIL_EXPEDITEUR,
      to:      [CONFIG.EMAIL_ADMIN],
      subject: `🌿 Commande ${cmd.id} — ${cmd.client?.prenom} ${cmd.client?.nom} — ${Utils.prix(cmd.total)}`,
      html,
    });
  },

  // ── Email client : confirmation ────────────────────
  async confirmationClient(cmd) {
    if (!cmd.client?.email) return;
    const lignesHTML = (cmd.lignes || []).map(l => `
      <tr>
        <td style="padding:6px 10px;border-bottom:1px solid #eee;font-size:13px">${l.nom}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #eee;font-size:13px;text-align:center">${l.option}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #eee;font-size:13px;text-align:right">${Utils.prix(l.sousTotal)}</td>
      </tr>`).join('');

    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Arial,sans-serif">
<div style="max-width:520px;margin:32px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,.08)">
  <div style="background:#2D5016;padding:28px 32px;text-align:center">
    <div style="font-size:36px;margin-bottom:6px">🌿</div>
    <h1 style="color:#D8F3DC;margin:0;font-size:20px">Commande confirmée !</h1>
  </div>
  <div style="padding:24px 32px">
    <p style="font-size:15px">Bonjour <strong>${cmd.client.prenom}</strong> 👋</p>
    <p style="font-size:14px;color:#555;line-height:1.6">Votre commande a bien été reçue. Votre créneau de récupération :</p>
    <div style="background:#F5EDD8;border-radius:8px;padding:14px 20px;margin:16px 0;text-align:center">
      <div style="font-size:22px;margin-bottom:4px">📅</div>
      <strong style="color:#6B4226;font-size:15px">${cmd.creneau}</strong>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin:16px 0">
      <thead><tr style="background:#f8f8f8">
        <th style="padding:7px 10px;text-align:left;font-size:11px;color:#888;text-transform:uppercase">Produit</th>
        <th style="padding:7px 10px;text-align:center;font-size:11px;color:#888;text-transform:uppercase">Qté</th>
        <th style="padding:7px 10px;text-align:right;font-size:11px;color:#888;text-transform:uppercase">Prix</th>
      </tr></thead>
      <tbody>${lignesHTML}</tbody>
    </table>
    <div style="text-align:right;padding:10px 0;border-top:2px solid #2D5016;margin-bottom:20px">
      <span style="font-size:12px;color:#888;margin-right:10px">TOTAL</span>
      <span style="font-size:20px;font-weight:700;color:#6B4226">${Utils.prix(cmd.total)}</span>
    </div>
    <p style="font-size:13px;color:#555">Mode de paiement : <strong>${Utils.libPaiement(cmd.paiement)}</strong></p>
    ${CONFIG.TELEPHONE ? `<p style="font-size:13px;color:#777;margin-top:14px">Questions ? Contactez Adham : <strong>${CONFIG.TELEPHONE}</strong></p>` : ''}
  </div>
  <div style="background:#f8f8f8;padding:14px 32px;text-align:center;border-top:1px solid #eee">
    <p style="margin:0;font-size:11px;color:#bbb">${CONFIG.NOM} · Merci de votre confiance 🌱</p>
  </div>
</div></body></html>`;

    return this._envoyer({
      from:    CONFIG.EMAIL_EXPEDITEUR,
      to:      [cmd.client.email],
      subject: `✅ Votre commande — ${CONFIG.NOM}`,
      html,
    });
  },

  // ── Email facture pro ──────────────────────────────
  async factureProClient(facture) {
    if (!facture.client?.email) return;
    const lignesHTML = (facture.lignes || []).filter(l => !l._entete).map(l => `
      <tr>
        <td style="padding:7px 12px;border-bottom:1px solid #eee;font-size:13px">${l.nom}</td>
        <td style="padding:7px 12px;border-bottom:1px solid #eee;font-size:13px;text-align:center">${l.option}</td>
        <td style="padding:7px 12px;border-bottom:1px solid #eee;font-size:13px;text-align:right;font-weight:700">${Utils.prix(l.sousTotal)}</td>
      </tr>`).join('');

    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Arial,sans-serif">
<div style="max-width:580px;margin:32px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,.08)">
  <div style="background:#6B4226;padding:28px 32px;display:flex;align-items:center;justify-content:space-between">
    <div>
      <div style="font-size:13px;color:rgba(255,255,255,.7);margin-bottom:4px">FACTURE</div>
      <div style="font-size:24px;font-weight:700;color:#fff">${facture.numero}</div>
      <div style="font-size:12px;color:rgba(255,255,255,.6);margin-top:4px">Émise le ${Utils.dateHumaine(facture.date_emission)}</div>
    </div>
    <div style="text-align:right;color:rgba(255,255,255,.8);font-size:12px">
      <div style="font-weight:700;color:#fff;font-size:14px">${CONFIG.NOM}</div>
      <div>${CONFIG.ADRESSE}</div>
      <div>${CONFIG.CODE_POSTAL} ${CONFIG.VILLE}</div>
      <div>SIRET : ${CONFIG.SIRET}</div>
    </div>
  </div>
  <div style="padding:24px 32px">
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin:16px 0">
      <thead><tr style="background:#f0ebe3">
        <th style="padding:8px 12px;text-align:left;font-size:11px;color:#888;text-transform:uppercase">Produit</th>
        <th style="padding:8px 12px;text-align:center;font-size:11px;color:#888;text-transform:uppercase">Conditionnement</th>
        <th style="padding:8px 12px;text-align:right;font-size:11px;color:#888;text-transform:uppercase">Montant</th>
      </tr></thead>
      <tbody>${lignesHTML}</tbody>
    </table>
    <div style="border-top:2px solid #6B4226;margin-top:4px;padding:12px 12px 0;text-align:right">
      <div style="font-size:12px;color:#888;margin-bottom:4px">TVA non applicable — Art. 293B du CGI</div>
      <div>
        <span style="font-size:13px;color:#888;margin-right:12px">TOTAL TTC</span>
        <span style="font-size:26px;font-weight:700;color:#6B4226">${Utils.prix(facture.total_ttc)}</span>
      </div>
    </div>
  </div>
  <div style="background:#f8f8f8;padding:14px 32px;text-align:center;border-top:1px solid #eee;font-size:11px;color:#bbb">
    ${CONFIG.NOM} · SIRET ${CONFIG.SIRET} · ${CONFIG.VILLE} (${CONFIG.CODE_POSTAL}) · TVA non applicable art. 293B CGI
  </div>
</div></body></html>`;

    return this._envoyer({
      from:    CONFIG.EMAIL_EXPEDITEUR,
      to:      [facture.client.email],
      subject: `🧾 Facture ${facture.numero} — ${CONFIG.NOM}`,
      html,
    });
  },
};
