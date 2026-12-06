'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { getTenantContext } from '@/utils/supabase/tenant'
import { hasPermission } from '@/lib/permissions'
import { CODES_SAISIE_VALIDES, parserPeriode, type Periode } from '@/lib/statistiques/referentiels'
import type { DonneesStatistiques } from '@/lib/statistiques/calculs'

export type StructureMeta = {
  nom: string
  type_structure: string
  region: string | null
  departement: string | null
  directeur_nom: string | null
}

export async function getStatistiquesStructure(periodeCode?: string): Promise<{
  periode: Periode
  structure: StructureMeta
  donnees: DonneesStatistiques
  saisiesParMois: Record<string, Record<string, number>>
  estDemoFallback: boolean
}> {
  const periode = parserPeriode(periodeCode)
  const supabase = await createClient()
  const tenant = await getTenantContext()
  const structureId = tenant?.structureId

  let structure: StructureMeta = {
    nom: tenant?.structureName || 'Structure Médicale',
    type_structure: tenant?.structureType || 'clinique',
    region: null,
    departement: null,
    directeur_nom: null,
  }

  const vide: DonneesStatistiques = {
    consultations: [],
    hospitalisations: [],
    factures: [],
    stocks: [],
    personnel: [],
    lits: [],
    materiel: [],
    soins: [],
    triages: [],
    saisies: {},
  }
  const saisiesParMois: Record<string, Record<string, number>> = {}

  if (!structureId) {
    return {
      periode,
      structure,
      donnees: genererDonneesDemo(periode),
      saisiesParMois: { [periode.mois[0]]: genererDonneesDemo(periode).saisies },
      estDemoFallback: true,
    }
  }

  const moisDates = periode.mois.map((m) => `${m}-01`)
  const debutTs = `${periode.debut}T00:00:00.000Z`
  const finTs = `${periode.fin}T23:59:59.999Z`

  try {
    const [
      { data: structRow },
      { data: consults },
      { data: hosps },
      { data: facs },
      { data: stocks },
      { data: pers },
      { data: lits },
      { data: mat },
      { data: soins },
      { data: triages },
      { data: saisiesRows },
    ] = await Promise.all([
      supabase
        .from('structures_sante')
        .select('nom, type_structure, region, departement, directeur_nom')
        .eq('id', structureId)
        .maybeSingle(),
      supabase
        .from('consultations')
        .select('date_consultation, created_at, type_consultation, motif, diagnostic_principal, code_cim10, diagnostics_associes, statut, patients(sexe, date_naissance, created_at), services_medicaux(nom)')
        .eq('structure_id', structureId)
        .gte('date_consultation', periode.debut)
        .lte('date_consultation', periode.fin),
      supabase
        .from('hospitalisations')
        .select('date_entree, date_sortie_reelle, mode_sortie, motif_admission, resume_sortie, statut, patients(sexe, date_naissance, created_at), services_medicaux(nom)')
        .eq('structure_id', structureId)
        .lte('date_entree', finTs)
        .or(`date_sortie_reelle.is.null,date_sortie_reelle.gte.${debutTs}`),
      supabase
        .from('factures_sante')
        .select('date_facture, montant_total_brut, montant_regle_patient, part_patient, part_assurance, moyen_paiement, statut_paiement_patient, statut_paiement_assurance, organismes_assurances(type_organisme)')
        .eq('structure_id', structureId)
        .gte('date_facture', periode.debut)
        .lte('date_facture', periode.fin),
      supabase
        .from('pharmacie_stocks')
        .select('dci, nom_commercial, forme, dosage, quantite_en_stock, seuil_alerte, prix_achat, prix_vente, numero_lot, date_peremption')
        .eq('structure_id', structureId)
        .eq('actif', true),
      supabase
        .from('personnel_soignant')
        .select('role, actif')
        .eq('structure_id', structureId),
      supabase
        .from('lits')
        .select('statut, categorie, services_medicaux(nom)')
        .eq('structure_id', structureId),
      supabase
        .from('materiel_biomedical')
        .select('nom, etat, services_medicaux(nom)')
        .eq('structure_id', structureId),
      supabase
        .from('soins_infirmiers')
        .select('type_soin, statut, date_soin')
        .eq('structure_id', structureId)
        .gte('date_soin', debutTs)
        .lte('date_soin', finTs),
      supabase
        .from('constantes_vitales')
        .select('niveau_triage, created_at')
        .eq('structure_id', structureId)
        .gte('created_at', debutTs)
        .lte('created_at', finTs),
      supabase
        .from('stats_saisies_manuelles')
        .select('periode, code_indicateur, valeur')
        .eq('structure_id', structureId)
        .in('periode', moisDates),
    ])

    if (structRow) {
      structure = {
        nom: structRow.nom || structure.nom,
        type_structure: structRow.type_structure || structure.type_structure,
        region: structRow.region || null,
        departement: structRow.departement || null,
        directeur_nom: structRow.directeur_nom || null,
      }
    }

    const first = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null)

    const saisiesAgregees: Record<string, number> = {}
    for (const r of saisiesRows || []) {
      const mois = String(r.periode).slice(0, 7)
      saisiesParMois[mois] = saisiesParMois[mois] || {}
      saisiesParMois[mois][r.code_indicateur] = Number(r.valeur || 0)
      saisiesAgregees[r.code_indicateur] = (saisiesAgregees[r.code_indicateur] || 0) + Number(r.valeur || 0)
    }

    const donnees: DonneesStatistiques = {
      consultations: (consults || []).map((c: any) => ({
        date_consultation: c.date_consultation,
        created_at: c.created_at,
        type_consultation: c.type_consultation,
        motif: c.motif,
        diagnostic_principal: c.diagnostic_principal,
        code_cim10: c.code_cim10,
        diagnostics_associes: c.diagnostics_associes,
        statut: c.statut,
        service: first<{ nom?: string }>(c.services_medicaux)?.nom || null,
        patient: first(c.patients),
      })),
      hospitalisations: (hosps || []).map((h: any) => ({
        date_entree: h.date_entree,
        date_sortie_reelle: h.date_sortie_reelle,
        mode_sortie: h.mode_sortie,
        motif_admission: h.motif_admission,
        resume_sortie: h.resume_sortie,
        statut: h.statut,
        service: first<{ nom?: string }>(h.services_medicaux)?.nom || null,
        patient: first(h.patients),
      })),
      factures: (facs || []).map((f: any) => ({
        date_facture: f.date_facture,
        montant_total: Number(f.montant_total_brut || 0),
        montant_regle_patient: Number(f.montant_regle_patient || 0),
        part_patient: Number(f.part_patient || 0),
        part_assurance: Number(f.part_assurance || 0),
        moyen_paiement: f.moyen_paiement,
        statut_paiement_patient: f.statut_paiement_patient,
        statut_paiement_assurance: f.statut_paiement_assurance,
        organisme_type: first<{ type_organisme?: string }>(f.organismes_assurances)?.type_organisme || null,
      })),
      stocks: stocks || [],
      personnel: pers || [],
      lits: (lits || []).map((l: any) => ({
        statut: l.statut,
        categorie: l.categorie,
        service: first<{ nom?: string }>(l.services_medicaux)?.nom || null,
      })),
      materiel: (mat || []).map((m: any) => ({
        nom: m.nom,
        etat: m.etat,
        service: first<{ nom?: string }>(m.services_medicaux)?.nom || null,
      })),
      soins: soins || [],
      triages: triages || [],
      saisies: saisiesAgregees,
    }

    const estVide =
      donnees.consultations.length === 0 &&
      donnees.hospitalisations.length === 0 &&
      donnees.factures.length === 0 &&
      donnees.stocks.length === 0

    if (tenant?.isDemo && estVide) {
      const demo = genererDonneesDemo(periode)
      return {
        periode,
        structure,
        donnees: demo,
        saisiesParMois: { [periode.mois[0]]: demo.saisies },
        estDemoFallback: true,
      }
    }

    return { periode, structure, donnees, saisiesParMois, estDemoFallback: false }
  } catch (err) {
    console.warn('Erreur chargement statistiques sanitaires:', err)
    return { periode, structure, donnees: vide, saisiesParMois, estDemoFallback: false }
  }
}

export async function enregistrerSaisiesMensuelles(mois: string, valeurs: Record<string, number>) {
  if (!/^\d{4}-\d{2}$/.test(mois)) {
    return { error: 'Format de mois invalide (attendu AAAA-MM).' }
  }

  const supabase = await createClient()
  const tenant = await getTenantContext()
  if (!tenant?.structureId) {
    return { error: 'Mode démonstration : créez un compte structure pour enregistrer des saisies officielles.' }
  }

  if (!hasPermission(tenant.role, tenant.permissions, 'statistiques', 'create')) {
    return { error: 'Vous ne disposez pas des droits pour modifier les saisies statistiques.' }
  }

  const periodeDate = `${mois}-01`
  const lignes = Object.entries(valeurs)
    .filter(([code, val]) => CODES_SAISIE_VALIDES.has(code) && Number.isFinite(Number(val)) && Number(val) >= 0)
    .map(([code_indicateur, val]) => ({
      structure_id: tenant.structureId,
      periode: periodeDate,
      code_indicateur,
      valeur: Number(val),
      saisi_par: tenant.userId,
      updated_at: new Date().toISOString(),
    }))

  if (lignes.length === 0) {
    return { error: 'Aucune valeur valide à enregistrer.' }
  }

  const { error } = await supabase
    .from('stats_saisies_manuelles')
    .upsert(lignes, { onConflict: 'structure_id,periode,code_indicateur' })

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/statistiques')
  return { success: true }
}

/** Jeu de données réaliste pour le mode démonstration lorsque la base est vierge */
function genererDonneesDemo(p: Periode): DonneesStatistiques {
  const d1 = p.debut
  const d2 = p.fin < p.debut ? p.debut : p.fin
  const mkPatient = (ageAns: number, sexe: 'M' | 'F') => {
    const an = new Date(d1).getUTCFullYear() - ageAns
    return { sexe, date_naissance: `${an}-05-15`, created_at: `${d1}T08:00:00Z` }
  }

  return {
    consultations: [
      { date_consultation: d1, type_consultation: 'generale', diagnostic_principal: 'Paludisme simple à P. falciparum', code_cim10: 'B50.9', service: 'Médecine Générale', patient: mkPatient(3, 'M') },
      { date_consultation: d1, type_consultation: 'pediatrique', diagnostic_principal: 'Paludisme à P. falciparum', code_cim10: 'B50.0', service: 'Pédiatrie', patient: mkPatient(2, 'F') },
      { date_consultation: d1, type_consultation: 'generale', diagnostic_principal: 'Infection respiratoire aiguë haute', code_cim10: 'J06.9', service: 'Médecine Générale', patient: mkPatient(28, 'F') },
      { date_consultation: d2, type_consultation: 'pediatrique', diagnostic_principal: 'Diarrhée aiguë sans déshydratation', code_cim10: 'A09', service: 'Pédiatrie', patient: mkPatient(1, 'M') },
      { date_consultation: d2, type_consultation: 'generale', diagnostic_principal: 'Hypertension artérielle essentielle', code_cim10: 'I10', service: 'Médecine Générale', patient: mkPatient(56, 'F') },
      { date_consultation: d2, type_consultation: 'urgence', diagnostic_principal: 'Suspicion de rougeole', code_cim10: 'B05.9', service: 'Urgences', patient: mkPatient(4, 'M') },
      { date_consultation: d1, type_consultation: 'prenatale', diagnostic_principal: 'Surveillance grossesse normale (CPN)', code_cim10: 'Z34.0', service: 'Maternité', patient: mkPatient(26, 'F') },
      { date_consultation: d2, type_consultation: 'generale', diagnostic_principal: 'Pneumonie non précisée', code_cim10: 'J18.9', service: 'Médecine Générale', patient: mkPatient(62, 'M') },
    ],
    hospitalisations: [
      { date_entree: `${d1}T09:00:00Z`, date_sortie_reelle: `${d2}T10:00:00Z`, mode_sortie: 'guerison', motif_admission: 'Paludisme grave', service: 'Médecine Générale', patient: mkPatient(4, 'M') },
      { date_entree: `${d1}T14:00:00Z`, date_sortie_reelle: null, mode_sortie: null, motif_admission: 'Accouchement dystocique', service: 'Maternité', patient: mkPatient(25, 'F') },
    ],
    factures: [
      { date_facture: d1, montant_total: 45000, montant_regle_patient: 9000, part_patient: 9000, part_assurance: 36000, moyen_paiement: 'wave', statut_paiement_patient: 'paye', statut_paiement_assurance: 'depose', organisme_type: 'ipm' },
      { date_facture: d2, montant_total: 15000, montant_regle_patient: 15000, part_patient: 15000, part_assurance: 0, moyen_paiement: 'especes', statut_paiement_patient: 'paye', statut_paiement_assurance: 'en_attente', organisme_type: null },
      { date_facture: d2, montant_total: 25000, montant_regle_patient: 0, part_patient: 25000, part_assurance: 0, moyen_paiement: 'prise_en_charge', statut_paiement_patient: 'exonere', statut_paiement_assurance: 'en_attente', organisme_type: 'cmu' },
    ],
    stocks: [
      { dci: 'Artéméther + Luméfantrine', dosage: '20/120mg', forme: 'comprimé', quantite_en_stock: 140, seuil_alerte: 40, prix_achat: 450, prix_vente: 750, numero_lot: 'LOT-AL26', date_peremption: '2027-08-30' },
      { dci: 'Amoxicilline', dosage: '500mg', forme: 'gélule', quantite_en_stock: 18, seuil_alerte: 30, prix_achat: 600, prix_vente: 1000, numero_lot: 'LOT-AM25', date_peremption: '2026-12-20' },
      { dci: 'Ocytocine', dosage: '10 UI', forme: 'ampoule', quantite_en_stock: 0, seuil_alerte: 20, prix_achat: 300, prix_vente: 500, numero_lot: 'LOT-OC24', date_peremption: '2027-03-15' },
      { dci: 'Paracétamol', dosage: '500mg', forme: 'comprimé', quantite_en_stock: 420, seuil_alerte: 100, prix_achat: 150, prix_vente: 300, numero_lot: 'LOT-PA26', date_peremption: '2028-01-10' },
    ],
    personnel: [
      { role: 'medecin', actif: true },
      { role: 'medecin', actif: true },
      { role: 'infirmier', actif: true },
      { role: 'infirmier', actif: true },
      { role: 'sage_femme', actif: true },
      { role: 'pharmacien', actif: true },
      { role: 'laborantin', actif: true },
    ],
    lits: [
      { statut: 'occupe', categorie: 'standard', service: 'Maternité' },
      { statut: 'libre', categorie: 'standard', service: 'Maternité' },
      { statut: 'libre', categorie: 'standard', service: 'Médecine Générale' },
      { statut: 'libre', categorie: 'vip', service: 'Médecine Générale' },
      { statut: 'nettoyage', categorie: 'standard', service: 'Pédiatrie' },
    ],
    materiel: [
      { nom: 'Échographe Doppler', etat: 'operationnel', service: 'Maternité' },
      { nom: 'Analyseur hématologie', etat: 'operationnel', service: 'Laboratoire' },
      { nom: 'Concentrateur oxygène 10L', etat: 'en_panne', service: 'Urgences' },
    ],
    soins: [
      { type_soin: 'injection', statut: 'effectue' },
      { type_soin: 'perfusion', statut: 'effectue' },
      { type_soin: 'pansement', statut: 'effectue' },
    ],
    triages: [
      { niveau_triage: 'rouge' },
      { niveau_triage: 'orange' },
      { niveau_triage: 'vert' },
      { niveau_triage: 'vert' },
    ],
    saisies: {
      sr_cpn1: 42, sr_cpn4: 29, sr_tpi3: 31, sr_accouchements: 28, sr_cesariennes: 3,
      sr_naissances_vivantes: 27, sr_mort_nes: 1, sr_faible_poids: 2, sr_deces_maternels: 0,
      pev_bcg: 34, pev_penta1: 38, pev_penta3: 33, pev_rr1: 31, pev_rr2: 26,
      palu_tdr_realises: 86, palu_tdr_positifs: 34, vih_tests: 45, vih_positifs: 1,
    },
  }
}
