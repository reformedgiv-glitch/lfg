/**
 * LA FERME DES GARRATES — Couche de données
 * ==========================================
 * Abstraction localStorage ↔ Supabase.
 * Tout le reste du code passe uniquement par DB.xxx()
 */

'use strict';

// ── Données par défaut (mode local) ─────────────────
const DEFAUTS = {
  produits: [
    { id: 'p1', nom: 'Tomates cerises',  categorie: 'legumes', image: null, prix: 3.50, unite: 'kg',    options: ['0.5 kg', '1 kg', '2 kg'],              actif: true },
    { id: 'p2', nom: 'Courgettes',       categorie: 'legumes', image: null, prix: 2.80, unite: 'kg',    options: ['0.5 kg', '1 kg', '2 kg', '5 kg'],      actif: true },
    { id: 'p3', nom: 'Salades',          categorie: 'legumes', image: null, prix: 1.50, unite: 'unité', options: ['1 pièce', '2 pièces', '4 pièces'],      actif: true },
    { id: 'p4', nom: 'Aubergines',       categorie: 'legumes', image: null, prix: 3.00, unite: 'kg',    options: ['0.5 kg', '1 kg', '2 kg'],              actif: true },
    { id: 'p5', nom: 'Pastèque',         categorie: 'fruits',  image: null, prix: 1.20, unite: 'kg',    options: ['1 kg', '2 kg', 'pièce (~5 kg)'],       actif: true },
    { id: 'p6', nom: 'Melons',           categorie: 'fruits',  image: null, prix: 2.00, unite: 'unité', options: ['1 pièce', '2 pièces', '3 pièces'],      actif: true },
  ],
  produitsPro: [
    { id: 'pro1', nom: 'Tomates cerises — Colis', categorie: 'legumes', image: null, prix: 2.80, unite: 'kg',    options: ['5 kg', '10 kg', '20 kg'],           actif: true },
    { id: 'pro2', nom: 'Courgettes — Colis',      categorie: 'legumes', image: null, prix: 2.20, unite: 'kg',    options: ['5 kg', '10 kg', '20 kg'],           actif: true },
    { id: 'pro3', nom: 'Aubergines — Colis',      categorie: 'legumes', image: null, prix: 2.50, unite: 'kg',    options: ['5 kg', '10 kg'],                    actif: true },
    { id: 'pro4', nom: 'Pastèque — Palette',      categorie: 'fruits',  image: null, prix: 0.90, unite: 'kg',    options: ['10 kg', '20 kg', '50 kg'],          actif: true },
    { id: 'pro5', nom: 'Melons — Colis',          categorie: 'fruits',  image: null, prix: 1.60, unite: 'unité', options: ['6 pièces', '12 pièces', '24 pièces'], actif: true },
  ],
  creneaux: [
    { id: 'c1', label: 'Vendredi 16h–19h — Sussargues (ferme)',  actif: true,  position: 1 },
    { id: 'c2', label: 'Samedi 9h–12h — Sussargues (ferme)',     actif: true,  position: 2 },
    { id: 'c3', label: 'Samedi 10h–12h — Marché de Montpellier', actif: false, position: 3 },
  ],
  news: [
    {
      id: 'n1',
      titre:    'Ouverture de la saison estivale 🌞',
      categorie: 'Saison',
      date:     new Date().toISOString().slice(0, 10),
      resume:   'La saison estivale est lancée ! Découvrez nos premières tomates, courgettes et melons.',
      contenu:  'La saison estivale est lancée avec enthousiasme à la Ferme des Garrates ! Adham et son équipe ont travaillé d\'arrache-pied depuis le printemps pour vous proposer les meilleures variétés estivales.',
      image:    null,
      publie:   true,
    },
  ],
  commandes:   [],
  clients:     [],
  factures:    [],
  facturesSeq: {},
  config: {
    texte_commande: 'Bonjour à tous 🌱\nLes paniers sont disponibles chaque semaine ! Passez votre commande avant le jeudi soir pour une récupération du mardi au vendredi de 13h à 20h.\nPaiement possible en espèces sur place (clients enregistrés) ou par carte en ligne. Merci de votre fidélité !',
  },
};

// ── Stockage local ───────────────────────────────────
const Local = {
  KEY: 'fdg_data_v4',

  init() {
    if (!localStorage.getItem(this.KEY)) {
      localStorage.setItem(this.KEY, JSON.stringify(DEFAUTS));
    }
  },

  get() {
    try   { return JSON.parse(localStorage.getItem(this.KEY)) || DEFAUTS; }
    catch { return DEFAUTS; }
  },

  set(data) {
    localStorage.setItem(this.KEY, JSON.stringify(data));
  },

  uid(prefix = '') {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  },
};

// ── Client Supabase (chargé à la demande) ────────────
const Cloud = {
  _sb: null,

  async connect() {
    if (this._sb) return this._sb;
    if (!window.supabase) {
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src     = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
        s.onload  = res;
        s.onerror = rej;
        document.head.appendChild(s);
      });
    }
    this._sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
    return this._sb;
  },

  async table(nom) {
    const sb = await this.connect();
    return sb.from(nom);
  },
};

// ── Normaliseurs Supabase → format interne ───────────
const Norm = {
  commande(row) {
    return {
      id:               row.id,
      client:           typeof row.client === 'string' ? JSON.parse(row.client) : row.client,
      lignes:           typeof row.lignes  === 'string' ? JSON.parse(row.lignes)  : row.lignes,
      creneau:          row.creneau,
      paiement:         row.paiement,
      total:            parseFloat(row.total),
      newsletter:       row.newsletter || false,
      statut:           row.statut,
      archive:          row.archive || false,
      paiementConfirme: row.paiement_confirme || false,
      typeCatalogue:    row.type_catalogue || 'standard',
      dateCommande:     row.date_commande || row.created_at,
      dateArchive:      row.date_archive  || null,
    };
  },

  client(row) {
    return {
      id:                         row.id,
      prenom:                     row.prenom,
      nom:                        row.nom,
      telephone:                  row.telephone,
      email:                      row.email,
      hash:                       row.hash,
      actif:                      row.actif !== false,
      compteProDemande:           !!row.compte_pro_demande,
      comptePro:                  !!row.compte_pro,
      paiementEnLigneObligatoire: row.paiement_en_ligne_obligatoire !== false,
      paiementMensuel:            !!row.paiement_mensuel,
      dateInscription:            row.created_at,
    };
  },
};

// ── API publique ─────────────────────────────────────
const DB = {

  async init() {
    if (CONFIG.MODE === 'local') {
      Local.init();
    } else {
      try {
        await Cloud.connect();
      } catch (e) {
        console.error('Supabase indisponible, mode local activé.', e);
        CONFIG.MODE = 'local';
        Local.init();
      }
    }
  },

  // ── Produits ──────────────────────────────────────
  async getProduits(actifsUniquement = false) {
    if (CONFIG.MODE === 'local') {
      const p = Local.get().produits || [];
      return actifsUniquement ? p.filter(x => x.actif) : p;
    }
    let req = (await Cloud.table('produits')).select('*').order('nom');
    if (actifsUniquement) req = req.eq('actif', true);
    const { data, error } = await req;
    if (error) throw error;
    return data;
  },

  async sauvegarderProduit(produit) {
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      const idx  = data.produits.findIndex(p => p.id === produit.id);
      if (idx >= 0) data.produits[idx] = produit;
      else { produit.id = Local.uid('p'); data.produits.push(produit); }
      Local.set(data);
      return produit;
    }
    const row = {
      nom: produit.nom, categorie: produit.categorie, image: produit.image,
      prix: produit.prix, unite: produit.unite, options: produit.options, actif: produit.actif,
    };
    const tbl = await Cloud.table('produits');
    if (produit.id && !produit.id.startsWith('p')) {
      const { data, error } = await tbl.update(row).eq('id', produit.id).select().single();
      if (error) throw error;
      return data;
    }
    const { data, error } = await tbl.insert(row).select().single();
    if (error) throw error;
    return data;
  },

  async supprimerProduit(id) {
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      data.produits = data.produits.filter(p => p.id !== id);
      Local.set(data);
      return;
    }
    const { error } = await (await Cloud.table('produits')).delete().eq('id', id);
    if (error) throw error;
  },

  // ── Produits Pro ──────────────────────────────────
  async getProduitsPro(actifsUniquement = false) {
    if (CONFIG.MODE === 'local') {
      const p = Local.get().produitsPro || [];
      return actifsUniquement ? p.filter(x => x.actif) : p;
    }
    let req = (await Cloud.table('produits_pro')).select('*').order('nom');
    if (actifsUniquement) req = req.eq('actif', true);
    const { data, error } = await req;
    if (error) throw error;
    return data;
  },

  async sauvegarderProduitPro(produit) {
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      data.produitsPro = data.produitsPro || [];
      const idx = data.produitsPro.findIndex(p => p.id === produit.id);
      if (idx >= 0) data.produitsPro[idx] = produit;
      else { produit.id = Local.uid('pro'); data.produitsPro.push(produit); }
      Local.set(data);
      return produit;
    }
    const row = {
      nom: produit.nom, categorie: produit.categorie, image: produit.image,
      prix: produit.prix, unite: produit.unite, options: produit.options, actif: produit.actif,
    };
    const tbl = await Cloud.table('produits_pro');
    if (produit.id && !produit.id.startsWith('pro')) {
      const { data, error } = await tbl.update(row).eq('id', produit.id).select().single();
      if (error) throw error;
      return data;
    }
    const { data, error } = await tbl.insert(row).select().single();
    if (error) throw error;
    return data;
  },

  async supprimerProduitPro(id) {
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      data.produitsPro = (data.produitsPro || []).filter(p => p.id !== id);
      Local.set(data);
      return;
    }
    const { error } = await (await Cloud.table('produits_pro')).delete().eq('id', id);
    if (error) throw error;
  },

  // ── Commandes ─────────────────────────────────────
  async getCommandes({ archivees } = {}) {
    if (CONFIG.MODE === 'local') {
      const all = Local.get().commandes || [];
      if (archivees === true)  return all.filter(c =>  c.archive);
      if (archivees === false) return all.filter(c => !c.archive);
      return all;
    }
    let req = (await Cloud.table('commandes')).select('*').order('date_commande', { ascending: false });
    if (archivees === true)  req = req.eq('archive', true);
    if (archivees === false) req = req.eq('archive', false);
    const { data, error } = await req;
    if (error) throw error;
    return data.map(Norm.commande);
  },

  async ajouterCommande(commande) {
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      const cmd  = {
        ...commande,
        id:              Local.uid('CMD-'),
        statut:          'nouvelle',
        archive:         false,
        paiementConfirme: commande.paiement === 'espece',
        dateCommande:    new Date().toISOString(),
      };
      data.commandes.unshift(cmd);
      Local.set(data);
      await Notif.nouvelleCommande(cmd);
      return cmd.id;
    }
    const { data, error } = await (await Cloud.table('commandes')).insert({
      client:            commande.client,
      lignes:            commande.lignes,
      creneau:           commande.creneau,
      paiement:          commande.paiement,
      total:             commande.total,
      newsletter:        commande.newsletter || false,
      statut:            'nouvelle',
      archive:           false,
      type_catalogue:    commande.typeCatalogue || 'standard',
      paiement_confirme: commande.paiement === 'espece',
      date_commande:     new Date().toISOString(),
    }).select().single();
    if (error) throw error;
    const cmd = Norm.commande(data);
    await Notif.nouvelleCommande(cmd);
    return cmd.id;
  },

  async majCommande(id, champs) {
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      const cmd  = data.commandes.find(c => c.id === id);
      if (cmd) Object.assign(cmd, champs);
      Local.set(data);
      return;
    }
    // Mapping camelCase → snake_case
    const MAP = {
      statut:           'statut',
      archive:          'archive',
      dateArchive:      'date_archive',
      paiementConfirme: 'paiement_confirme',
    };
    const mapped = {};
    Object.entries(champs).forEach(([k, v]) => { mapped[MAP[k] || k] = v; });
    const { error } = await (await Cloud.table('commandes')).update(mapped).eq('id', id);
    if (error) throw error;
  },

  async supprimerCommande(id) {
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      data.commandes = data.commandes.filter(c => c.id !== id);
      Local.set(data);
      return;
    }
    const { error } = await (await Cloud.table('commandes')).delete().eq('id', id);
    if (error) throw error;
  },

  async archiverLivrees() {
    const now = new Date().toISOString();
    if (CONFIG.MODE === 'local') {
      const data  = Local.get();
      let   count = 0;
      data.commandes.forEach(c => {
        if (!c.archive && ['livree', 'annulee'].includes(c.statut)) {
          c.archive = true; c.dateArchive = now; count++;
        }
      });
      Local.set(data);
      return count;
    }
    const { data, error } = await (await Cloud.table('commandes'))
      .update({ archive: true, date_archive: now })
      .in('statut', ['livree', 'annulee'])
      .eq('archive', false)
      .select('id');
    if (error) throw error;
    return data?.length || 0;
  },

  // ── Créneaux ──────────────────────────────────────
  async getCreneaux(actifsUniquement = false) {
    if (CONFIG.MODE === 'local') {
      const c = Local.get().creneaux || [];
      return actifsUniquement ? c.filter(x => x.actif) : c;
    }
    let req = (await Cloud.table('creneaux')).select('*').order('position');
    if (actifsUniquement) req = req.eq('actif', true);
    const { data, error } = await req;
    if (error) throw error;
    return data;
  },

  async sauvegarderCreneau(creneau) {
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      const idx  = (data.creneaux || []).findIndex(c => c.id === creneau.id);
      if (idx >= 0) data.creneaux[idx] = creneau;
      else { creneau.id = Local.uid('c'); (data.creneaux = data.creneaux || []).push(creneau); }
      Local.set(data);
      return creneau;
    }
    const { data, error } = await (await Cloud.table('creneaux')).upsert(creneau).select().single();
    if (error) throw error;
    return data;
  },

  async supprimerCreneau(id) {
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      data.creneaux = (data.creneaux || []).filter(c => c.id !== id);
      Local.set(data);
      return;
    }
    const { error } = await (await Cloud.table('creneaux')).delete().eq('id', id);
    if (error) throw error;
  },

  // ── News ──────────────────────────────────────────
  async getNews(publieesSeulement = false) {
    if (CONFIG.MODE === 'local') {
      const n      = Local.get().news || [];
      const sorted = [...n].sort((a, b) => new Date(b.date) - new Date(a.date));
      return publieesSeulement ? sorted.filter(x => x.publie) : sorted;
    }
    let req = (await Cloud.table('news')).select('*').order('date', { ascending: false });
    if (publieesSeulement) req = req.eq('publie', true);
    const { data, error } = await req;
    if (error) throw error;
    return data;
  },

  async sauvegarderNews(news) {
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      const idx  = (data.news || []).findIndex(n => n.id === news.id);
      if (idx >= 0) data.news[idx] = news;
      else { news.id = Local.uid('n'); (data.news = data.news || []).push(news); }
      Local.set(data);
      return news;
    }
    const { data, error } = await (await Cloud.table('news')).upsert(news).select().single();
    if (error) throw error;
    return data;
  },

  async supprimerNews(id) {
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      data.news = (data.news || []).filter(n => n.id !== id);
      Local.set(data);
      return;
    }
    const { error } = await (await Cloud.table('news')).delete().eq('id', id);
    if (error) throw error;
  },

  // ── Config clé/valeur ─────────────────────────────
  async getConfig(cle) {
    if (CONFIG.MODE === 'local') return Local.get().config?.[cle] ?? '';
    const { data } = await (await Cloud.table('config')).select('valeur').eq('cle', cle).single();
    return data?.valeur ?? '';
  },

  async setConfig(cle, valeur) {
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      data.config = data.config || {};
      data.config[cle] = valeur;
      Local.set(data);
      return;
    }
    await (await Cloud.table('config')).upsert({ cle, valeur, updated_at: new Date().toISOString() });
  },

  // ── Clients ───────────────────────────────────────
  async getClients() {
    if (CONFIG.MODE === 'local') return Local.get().clients || [];
    const { data, error } = await (await Cloud.table('clients'))
      .select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return data.map(Norm.client);
  },

  async getCommandesClient(email) {
    const all = await this.getCommandes();
    return all.filter(c => c.client?.email?.toLowerCase() === email.toLowerCase());
  },

  async inscrireClient({ prenom, nom, telephone, email, motDePasse, compteProDemande = false }) {
    const clients = await this.getClients();
    if (clients.find(c => c.email.toLowerCase() === email.toLowerCase())) {
      return { ok: false, erreur: 'Cette adresse email est déjà utilisée.' };
    }
    const hash   = btoa(motDePasse + CONFIG.SALT_CLIENT);
    const client = {
      prenom, nom, telephone,
      email:                      email.toLowerCase(),
      hash,
      actif:                      true,
      compteProDemande:           compteProDemande || false,
      comptePro:                  false,
      paiementEnLigneObligatoire: true,
    };
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      client.id = Local.uid('cli_');
      client.dateInscription = new Date().toISOString();
      (data.clients = data.clients || []).push(client);
      Local.set(data);
    } else {
      const { data, error } = await (await Cloud.table('clients'))
        .insert({ prenom, nom, telephone, email: email.toLowerCase(), hash, actif: true })
        .select().single();
      if (error) return { ok: false, erreur: 'Erreur lors de la création du compte.' };
      Object.assign(client, data);
    }
    return { ok: true, client };
  },

  async connecterClient(email, motDePasse) {
    const clients = await this.getClients();
    const client  = clients.find(c => c.email.toLowerCase() === email.toLowerCase());
    if (!client)       return { ok: false, erreur: 'Aucun compte trouvé avec cet email.' };
    if (!client.actif) return { ok: false, erreur: 'Ce compte a été désactivé.' };
    if (client.hash !== btoa(motDePasse + CONFIG.SALT_CLIENT)) {
      return { ok: false, erreur: 'Mot de passe incorrect.' };
    }
    const nc = CONFIG.MODE === 'local' ? client : Norm.client(client);
    Utils.setSession({
      id:                         nc.id,
      prenom:                     nc.prenom,
      nom:                        nc.nom,
      email:                      nc.email,
      telephone:                  nc.telephone,
      comptePro:                  nc.comptePro,
      paiementEnLigneObligatoire: nc.paiementEnLigneObligatoire,
      paiementMensuel:            nc.paiementMensuel,
    });
    return { ok: true, client };
  },

  async majClient(id, champs) {
    if (CONFIG.MODE === 'local') {
      const data   = Local.get();
      const client = (data.clients || []).find(c => c.id === id);
      if (client) Object.assign(client, champs);
      Local.set(data);
      return true;
    }
    const MAP = {
      prenom:                     'prenom',
      nom:                        'nom',
      telephone:                  'telephone',
      actif:                      'actif',
      hash:                       'hash',
      comptePro:                  'compte_pro',
      compteProDemande:           'compte_pro_demande',
      paiementEnLigneObligatoire: 'paiement_en_ligne_obligatoire',
      paiementMensuel:            'paiement_mensuel',
    };
    const mapped = {};
    Object.entries(champs).forEach(([k, v]) => { mapped[MAP[k] || k] = v; });
    const { error } = await (await Cloud.table('clients')).update(mapped).eq('id', id);
    return !error;
  },

  async changerMotDePasse(id, ancien, nouveau) {
    const clients = await this.getClients();
    const client  = clients.find(c => c.id === id);
    if (!client) return { ok: false, erreur: 'Client introuvable.' };
    if (client.hash !== btoa(ancien + CONFIG.SALT_CLIENT)) {
      return { ok: false, erreur: 'Mot de passe actuel incorrect.' };
    }
    await this.majClient(id, { hash: btoa(nouveau + CONFIG.SALT_CLIENT) });
    return { ok: true };
  },

  async supprimerClient(id) {
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      data.clients = (data.clients || []).filter(c => c.id !== id);
      Local.set(data);
      return;
    }
    await (await Cloud.table('clients')).delete().eq('id', id);
  },

  // ── Realtime ──────────────────────────────────────
  async ecouterCommandes(callback) {
    if (CONFIG.MODE !== 'cloud') return;
    const sb = await Cloud.connect();
    sb.channel('fdg-commandes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'commandes' },
          payload => callback(Norm.commande(payload.new)))
      .subscribe();
  },
};

// ── Facturation Pro ──────────────────────────────────
const Factures = {

  async _nextNumero() {
    const annee = new Date().getFullYear();
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      data.facturesSeq = data.facturesSeq || {};
      data.facturesSeq[annee] = (data.facturesSeq[annee] || 0) + 1;
      Local.set(data);
      return 'FAC-' + annee + '-' + String(data.facturesSeq[annee]).padStart(3, '0');
    }
    const { data: cur } = await (await Cloud.table('factures_seq'))
      .select('dernier').eq('annee', annee).maybeSingle();
    if (cur) {
      const num = cur.dernier + 1;
      await (await Cloud.table('factures_seq')).update({ dernier: num }).eq('annee', annee);
      return 'FAC-' + annee + '-' + String(num).padStart(3, '0');
    }
    await (await Cloud.table('factures_seq')).insert({ annee, dernier: 1 });
    return 'FAC-' + annee + '-001';
  },

  async creer(commande) {
    const numero  = await this._nextNumero();
    const total   = parseFloat(commande.total);
    const facture = {
      numero,
      annee:         new Date().getFullYear(),
      commande_id:   commande.id,
      client:        commande.client,
      lignes:        commande.lignes,
      total_ht:      total,
      tva_taux:      0,
      total_ttc:     total,
      statut:        'emise',
      date_emission: new Date().toISOString(),
    };
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      data.factures = data.factures || [];
      facture.id = Local.uid('FAC-');
      data.factures.unshift(facture);
      Local.set(data);
      return facture;
    }
    const { data, error } = await (await Cloud.table('factures')).insert({
      numero:        facture.numero,
      annee:         facture.annee,
      commande_id:   String(facture.commande_id),
      client:        facture.client,
      lignes:        facture.lignes,
      total_ht:      facture.total_ht,
      tva_taux:      facture.tva_taux,
      total_ttc:     facture.total_ttc,
      statut:        facture.statut,
      date_emission: facture.date_emission,
    }).select().single();
    if (error) throw new Error(error.message);
    return data;
  },

  async ajouterOuMettreAJourMensuelle(commande) {
    const now      = new Date();
    const mois     = now.getMonth() + 1;
    const annee    = now.getFullYear();
    const email    = (commande.client?.email || '').toLowerCase();
    if (!email) return null;

    const toutes   = await this.getAll();
    const prefixe  = `FAC-MENS-${annee}-${String(mois).padStart(2, '0')}-`;
    const existante = toutes.find(f =>
      f.numero?.startsWith(prefixe) &&
      f.client?.email?.toLowerCase() === email &&
      f.statut !== 'annulee'
    );

    const entete = {
      nom: `── Commande ${commande.id} du ${new Date(commande.dateCommande).toLocaleDateString('fr-FR')} ──`,
      option: '', prixUnitaire: 0, unite: '', sousTotal: 0, _entete: true,
    };
    const nouvellesLignes = [entete, ...(commande.lignes || [])];
    const totalCmd        = parseFloat(commande.total);

    if (existante) {
      const lignesMAJ    = [...(existante.lignes || []), ...nouvellesLignes];
      const totalMAJ     = parseFloat(existante.total_ttc) + totalCmd;
      const commandesIds = [...(existante.commandes_ids || [existante.commande_id]), commande.id];

      if (CONFIG.MODE === 'local') {
        const data = Local.get();
        const idx  = (data.factures || []).findIndex(f => f.id === existante.id);
        if (idx >= 0) {
          Object.assign(data.factures[idx], {
            lignes: lignesMAJ, total_ht: totalMAJ, total_ttc: totalMAJ, commandes_ids: commandesIds,
          });
          Local.set(data);
          return data.factures[idx];
        }
      }
      const { data, error } = await (await Cloud.table('factures'))
        .update({ lignes: lignesMAJ, total_ht: totalMAJ, total_ttc: totalMAJ, commandes_ids: commandesIds })
        .eq('id', existante.id).select().single();
      if (error) throw error;
      return { ...existante, lignes: lignesMAJ, total_ttc: totalMAJ };
    }

    const moisStr = String(mois).padStart(2, '0');
    const numero  = `FAC-MENS-${annee}-${moisStr}-${email.split('@')[0].slice(0, 8).toUpperCase()}`;
    const facture = {
      numero, annee,
      commande_id:      commande.id,
      commandes_ids:    [commande.id],
      client:           commande.client,
      lignes:           nouvellesLignes,
      total_ht:         totalCmd,
      tva_taux:         0,
      total_ttc:        totalCmd,
      statut:           'emise',
      type_facturation: 'mensuelle',
      date_emission:    new Date().toISOString(),
    };
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      data.factures = data.factures || [];
      facture.id = Local.uid('FAC-');
      data.factures.unshift(facture);
      Local.set(data);
      return facture;
    }
    const { data, error } = await (await Cloud.table('factures')).insert({
      numero:        facture.numero,
      annee:         facture.annee,
      commande_id:   String(facture.commande_id),
      client:        facture.client,
      lignes:        facture.lignes,
      total_ht:      facture.total_ht,
      tva_taux:      facture.tva_taux,
      total_ttc:     facture.total_ttc,
      statut:        facture.statut,
      date_emission: facture.date_emission,
    }).select().single();
    if (error) throw new Error(error.message);
    return { ...data, lignes: facture.lignes, total_ttc: facture.total_ttc };
  },

  async getAll() {
    if (CONFIG.MODE === 'local') return Local.get().factures || [];
    const { data, error } = await (await Cloud.table('factures'))
      .select('*').order('date_emission', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(r => ({
      ...r,
      client:    typeof r.client === 'string' ? JSON.parse(r.client) : (r.client || {}),
      lignes:    typeof r.lignes === 'string' ? JSON.parse(r.lignes) : (r.lignes || []),
      total_ht:  parseFloat(r.total_ht  || 0),
      total_ttc: parseFloat(r.total_ttc || 0),
    }));
  },

  async getByClient(email) {
    const all = await this.getAll();
    return all.filter(f => f.client?.email?.toLowerCase() === email.toLowerCase());
  },

  async majStatut(id, statut) {
    const champs = { statut };
    if (statut === 'payee') champs.date_paiement = new Date().toISOString();
    if (CONFIG.MODE === 'local') {
      const data = Local.get();
      const idx  = (data.factures || []).findIndex(f => f.id === id);
      if (idx >= 0) Object.assign(data.factures[idx], champs);
      Local.set(data);
      return;
    }
    await (await Cloud.table('factures')).update(champs).eq('id', id);
  },
};

// Note : DB.init() est appelé manuellement par chaque page (Admin.init, page-accueil, etc.)
// Ne pas l'appeler ici pour éviter les collisions avec d'autres DOMContentLoaded.
