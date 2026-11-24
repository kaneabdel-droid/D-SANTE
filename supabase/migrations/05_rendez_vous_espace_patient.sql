-- ==============================================================================
-- MIGRATION 05 : RENDEZ-VOUS EN LIGNE & DISPONIBILITÉ DES SPÉCIALISTES (ESPACE PATIENT)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS rendez_vous (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  structure_id UUID REFERENCES structures_sante(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients(id) ON DELETE SET NULL,
  praticien_id UUID REFERENCES personnel_soignant(id) ON DELETE SET NULL,
  numero_rdv TEXT NOT NULL,
  nom_patient TEXT NOT NULL,
  telephone TEXT NOT NULL,
  email TEXT,
  specialite TEXT NOT NULL,
  praticien_nom TEXT,
  date_rdv DATE NOT NULL,
  creneau_horaire TEXT NOT NULL,
  heure_rdv TEXT,
  type_couverture TEXT DEFAULT 'direct' CHECK (type_couverture IN ('direct', 'ipm', 'cmu', 'assurance')),
  nom_assurance TEXT,
  numero_assure TEXT,
  motif TEXT,
  statut TEXT DEFAULT 'confirme' CHECK (statut IN ('en_attente', 'confirme', 'honore', 'annule')),
  notes_praticien TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rdv_structure_date ON rendez_vous(structure_id, date_rdv);
CREATE INDEX IF NOT EXISTS idx_rdv_telephone ON rendez_vous(telephone);
CREATE INDEX IF NOT EXISTS idx_rdv_numero ON rendez_vous(numero_rdv);
CREATE INDEX IF NOT EXISTS idx_rdv_praticien ON rendez_vous(praticien_id, date_rdv);

