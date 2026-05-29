-- =============================================
-- LA FERME DES GARRATES — Schéma Supabase
-- =============================================
-- Copiez-collez ce script dans :
-- Supabase → votre projet → SQL Editor → New query
-- Puis cliquez sur "Run"
-- =============================================

-- ──────────────────────────────────────────
-- 1. TABLE PRODUITS
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS produits (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom           TEXT NOT NULL,
  categorie     TEXT NOT NULL DEFAULT 'légumes',
  image         TEXT,           -- base64 ou URL
  prix_unitaire DECIMAL(10,2) NOT NULL DEFAULT 0,
  unite_vente   TEXT NOT NULL DEFAULT 'kg',
  options       JSONB NOT NULL DEFAULT '[]',   -- ex: ["0.5 kg", "1 kg", "2 kg"]
  actif         BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Données de départ (exemples)
INSERT INTO produits (nom, categorie, prix_unitaire, unite_vente, options, actif) VALUES
  ('Tomates cerises',  'légumes', 3.50, 'kg',    '["0.5 kg","1 kg","2 kg"]',        true),
  ('Courgettes',       'légumes', 2.80, 'kg',    '["0.5 kg","1 kg","2 kg","5 kg"]', true),
  ('Salades (laitue)', 'légumes', 1.50, 'unité', '["1 pièce","2 pièces","4 pièces"]', true),
  ('Aubergines',       'légumes', 3.00, 'kg',    '["0.5 kg","1 kg","2 kg"]',        true),
  ('Pastèque',         'fruits',  1.20, 'kg',    '["1 kg","2 kg","pièce entière (~5kg)"]', true),
  ('Melons',           'fruits',  2.00, 'unité', '["1 pièce","2 pièces","3 pièces"]', true);


-- ──────────────────────────────────────────
-- 2. TABLE COMMANDES
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS commandes (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client        JSONB NOT NULL,   -- { prenom, nom, telephone, email, commentaire }
  lignes        JSONB NOT NULL,   -- [{ nom, option, prixUnitaire, uniteVente, sousTotal }]
  creneau       TEXT NOT NULL,
  paiement      TEXT NOT NULL DEFAULT 'espece',
  total         DECIMAL(10,2) NOT NULL DEFAULT 0,
  newsletter    BOOLEAN DEFAULT false,
  statut        TEXT NOT NULL DEFAULT 'nouvelle',
  archive       BOOLEAN NOT NULL DEFAULT false,
  date_archive  TIMESTAMPTZ,
  date_commande TIMESTAMPTZ DEFAULT NOW(),
  created_at    TIMESTAMPTZ DEFAULT NOW()
);


-- ──────────────────────────────────────────
-- 3. TABLE CLIENTS
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS clients (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prenom              TEXT NOT NULL,
  nom                 TEXT NOT NULL,
  telephone           TEXT,
  email               TEXT NOT NULL UNIQUE,
  mot_de_passe_hash   TEXT NOT NULL,
  actif               BOOLEAN NOT NULL DEFAULT true,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);


-- ──────────────────────────────────────────
-- 4. TABLE CRÉNEAUX
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS creneaux (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label     TEXT NOT NULL,
  actif     BOOLEAN NOT NULL DEFAULT true,
  position  INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO creneaux (label, actif, position) VALUES
  ('Vendredi 16h–19h – Sussargues (ferme)',    true,  1),
  ('Samedi 9h–12h – Sussargues (ferme)',        true,  2),
  ('Samedi 10h–12h – Marché de Montpellier',   false, 3);


-- ──────────────────────────────────────────
-- 5. TABLE NEWS
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS news (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titre      TEXT NOT NULL,
  categorie  TEXT DEFAULT 'Actualité',
  date       DATE NOT NULL DEFAULT CURRENT_DATE,
  resume     TEXT,
  contenu    TEXT,
  image      TEXT,
  publie     BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO news (titre, categorie, date, resume, contenu, publie) VALUES
  (
    'Ouverture de la saison estivale 🌞',
    'Saison',
    CURRENT_DATE,
    'La saison estivale est lancée ! Découvrez nos premières tomates, courgettes et melons de la ferme.',
    'La saison estivale est lancée avec enthousiasme à la Ferme des Garrates ! Adham et son équipe ont travaillé d''arrache-pied depuis le printemps pour vous proposer les meilleures variétés estivales.',
    true
  );


-- ──────────────────────────────────────────
-- 6. TABLE CONFIG (clé/valeur)
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS config (
  cle       TEXT PRIMARY KEY,
  valeur    TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO config (cle, valeur) VALUES
  ('texte_commande', 'Bonjour à tous 🌱
Les paniers sont disponibles chaque semaine ! Passez votre commande avant le jeudi soir pour une récupération le vendredi ou le samedi.
Paiement possible en espèces sur place ou par carte en ligne. Merci de votre fidélité !');


-- ──────────────────────────────────────────
-- 7. SÉCURITÉ — Row Level Security (RLS)
-- ──────────────────────────────────────────
-- Active la protection sur chaque table.
-- La clé "anon" (publique) peut lire les produits, news, créneaux.
-- Elle peut insérer des commandes et des clients.
-- Elle ne peut PAS modifier les commandes ou voir les autres clients.

ALTER TABLE produits  ENABLE ROW LEVEL SECURITY;
ALTER TABLE commandes ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients   ENABLE ROW LEVEL SECURITY;
ALTER TABLE creneaux  ENABLE ROW LEVEL SECURITY;
ALTER TABLE news      ENABLE ROW LEVEL SECURITY;
ALTER TABLE config    ENABLE ROW LEVEL SECURITY;

-- Produits : lecture publique
CREATE POLICY "produits_lecture_publique" ON produits FOR SELECT USING (true);
-- Produits : écriture via service_role uniquement (admin)
CREATE POLICY "produits_ecriture_admin" ON produits FOR ALL USING (auth.role() = 'service_role');

-- Créneaux : lecture publique
CREATE POLICY "creneaux_lecture_publique" ON creneaux FOR SELECT USING (true);
CREATE POLICY "creneaux_ecriture_admin" ON creneaux FOR ALL USING (auth.role() = 'service_role');

-- News : lecture publique (publiées seulement)
CREATE POLICY "news_lecture_publique" ON news FOR SELECT USING (publie = true OR auth.role() = 'service_role');
CREATE POLICY "news_ecriture_admin" ON news FOR ALL USING (auth.role() = 'service_role');

-- Config : lecture publique
CREATE POLICY "config_lecture_publique" ON config FOR SELECT USING (true);
CREATE POLICY "config_ecriture_admin" ON config FOR ALL USING (auth.role() = 'service_role');

-- Commandes : insertion publique (pour passer commande), lecture admin seulement
CREATE POLICY "commandes_insertion_publique" ON commandes FOR INSERT WITH CHECK (true);
CREATE POLICY "commandes_lecture_admin" ON commandes FOR SELECT USING (auth.role() = 'service_role');
CREATE POLICY "commandes_modification_admin" ON commandes FOR UPDATE USING (auth.role() = 'service_role');
CREATE POLICY "commandes_suppression_admin" ON commandes FOR DELETE USING (auth.role() = 'service_role');

-- Clients : insertion publique (inscription), lecture/modif limitée
CREATE POLICY "clients_insertion_publique" ON clients FOR INSERT WITH CHECK (true);
CREATE POLICY "clients_lecture_admin" ON clients FOR SELECT USING (auth.role() = 'service_role');
CREATE POLICY "clients_modif_admin" ON clients FOR UPDATE USING (auth.role() = 'service_role');
CREATE POLICY "clients_suppression_admin" ON clients FOR DELETE USING (auth.role() = 'service_role');


-- ──────────────────────────────────────────
-- 8. REALTIME — Activer les notifications live
-- ──────────────────────────────────────────
-- Dans Supabase → Database → Replication
-- Activez "commandes" dans la liste des tables

-- Ou via SQL :
ALTER PUBLICATION supabase_realtime ADD TABLE commandes;


-- ──────────────────────────────────────────
-- FIN DU SCRIPT
-- ──────────────────────────────────────────
-- Vérifiez que toutes les tables sont créées dans
-- Supabase → Table Editor avant de passer en mode cloud.
