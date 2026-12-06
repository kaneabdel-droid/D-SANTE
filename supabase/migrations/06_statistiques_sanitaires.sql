-- ==============================================================================
-- MIGRATION 06 : STATISTIQUES SANITAIRES OFFICIELLES (SNIS / DHIS2 / SIMR)
-- Saisies mensuelles agrégées des indicateurs non capturés par les modules
-- cliniques (accouchements, PEV, planification familiale, nutrition, VIH/TB...).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS stats_saisies_manuelles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  structure_id UUID NOT NULL REFERENCES structures_sante(id) ON DELETE CASCADE,
  periode DATE NOT NULL, -- 1er jour du mois concerné
  code_indicateur TEXT NOT NULL,
  valeur NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (valeur >= 0),
  saisi_par UUID,
  updated_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT uq_stats_saisie UNIQUE (structure_id, periode, code_indicateur)
);

CREATE INDEX IF NOT EXISTS idx_stats_saisies_structure_periode
  ON stats_saisies_manuelles(structure_id, periode);

-- Index utiles aux agrégations statistiques sur les tables cliniques
CREATE INDEX IF NOT EXISTS idx_hosp_structure_entree ON hospitalisations(structure_id, date_entree);
CREATE INDEX IF NOT EXISTS idx_factures_structure_date ON factures_sante(structure_id, date_facture);

-- Cloisonnement multi-tenant : chaque structure ne voit que ses propres saisies
ALTER TABLE stats_saisies_manuelles ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF to_regclass('public.utilisateurs') IS NOT NULL THEN
    DROP POLICY IF EXISTS stats_saisies_tenant_select ON stats_saisies_manuelles;
    CREATE POLICY stats_saisies_tenant_select ON stats_saisies_manuelles
      FOR SELECT USING (
        structure_id IN (SELECT COALESCE(u.structure_id, u.gie_id) FROM utilisateurs u WHERE u.id = auth.uid())
      );

    DROP POLICY IF EXISTS stats_saisies_tenant_write ON stats_saisies_manuelles;
    CREATE POLICY stats_saisies_tenant_write ON stats_saisies_manuelles
      FOR ALL USING (
        structure_id IN (SELECT COALESCE(u.structure_id, u.gie_id) FROM utilisateurs u WHERE u.id = auth.uid())
      ) WITH CHECK (
        structure_id IN (SELECT COALESCE(u.structure_id, u.gie_id) FROM utilisateurs u WHERE u.id = auth.uid())
      );
  ELSE
    DROP POLICY IF EXISTS stats_saisies_auth_all ON stats_saisies_manuelles;
    CREATE POLICY stats_saisies_auth_all ON stats_saisies_manuelles
      FOR ALL USING (auth.role() = 'authenticated')
      WITH CHECK (auth.role() = 'authenticated');
  END IF;
END $$;
