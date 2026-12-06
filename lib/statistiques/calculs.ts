/**
 * Moteur de calcul des états statistiques officiels D-SANTÉ.
 * Fonctions pures : données brutes Supabase → rapports normalisés (KPI + tableaux)
 * directement affichables, imprimables et exportables (PDF / CSV).
 */
import {
  MALADIES_MDO, MEDICAMENTS_TRACEURS, LIBELLES_CIM10, TRANCHES_AGE_SNIS, TRANCHES_MORBIDITE,
  LIBELLES_TYPE_CONSULTATION, LIBELLES_MODE_SORTIE, LIBELLES_MOYEN_PAIEMENT, LIBELLES_ORGANISME,
  LIBELLES_ROLE_PERSONNEL, LIBELLES_ETAT_MATERIEL, LIBELLES_TYPE_SOIN, MOIS_FR,
  correspondMdo, normaliserCim10, normaliserTexte, trancheAgeSnis, trancheMorbidite,
  semaineIso, debutSemaineIso, dateUtc, isoDate, type Periode,
} from './referentiels'

// ─────────────────────────────────────────────────────────────────────────────
// Types publics
// ─────────────────────────────────────────────────────────────────────────────
export type Cellule = string | number
export type Ton = 'primary' | 'success' | 'warning' | 'danger' | 'info'

export type TableStat = {
  id: string
  titre: string
  note?: string
  colonnes: string[]
  lignes: Cellule[][]
  totaux?: Cellule[]
}

export type KpiStat = { label: string; valeur: string; detail?: string; ton?: Ton }

export type RapportStat = {
  id: string
  code: string
  titre: string
  description: string
  destinataire: string
  frequence: string
  kpis: KpiStat[]
  tables: TableStat[]
  alertes: string[]
  saisieManuelle?: boolean
}

type PatientBrut = { sexe?: string | null; date_naissance?: string | null; created_at?: string | null } | null

export type ConsultationBrute = {
  date_consultation?: string | null
  created_at?: string | null
  type_consultation?: string | null
  motif?: string | null
  diagnostic_principal?: string | null
  code_cim10?: string | null
  diagnostics_associes?: string | null
  statut?: string | null
  service?: string | null
  patient: PatientBrut
}

export type HospitalisationBrute = {
  date_entree?: string | null
  date_sortie_reelle?: string | null
  mode_sortie?: string | null
  motif_admission?: string | null
  resume_sortie?: string | null
  statut?: string | null
  service?: string | null
  patient: PatientBrut
}

export type FactureBrute = {
  date_facture?: string | null
  montant_total?: number
  montant_regle_patient?: number
  part_patient?: number
  part_assurance?: number
  moyen_paiement?: string | null
  statut_paiement_patient?: string | null
  statut_paiement_assurance?: string | null
  organisme_type?: string | null
}

export type StockBrut = {
  dci?: string | null
  nom_commercial?: string | null
  forme?: string | null
  dosage?: string | null
  quantite_en_stock?: number | null
  seuil_alerte?: number | null
  prix_achat?: number | null
  prix_vente?: number | null
  numero_lot?: string | null
  date_peremption?: string | null
}

export type DonneesStatistiques = {
  consultations: ConsultationBrute[]
  hospitalisations: HospitalisationBrute[]
  factures: FactureBrute[]
  stocks: StockBrut[]
  personnel: { role?: string | null; actif?: boolean | null }[]
  lits: { statut?: string | null; categorie?: string | null; service?: string | null }[]
  materiel: { nom?: string | null; etat?: string | null; service?: string | null }[]
  soins: { type_soin?: string | null; statut?: string | null }[]
  triages: { niveau_triage?: string | null }[]
  saisies: Record<string, number>
}

// ─────────────────────────────────────────────────────────────────────────────
// Utilitaires
// ─────────────────────────────────────────────────────────────────────────────
const JOUR_MS = 86_400_000
const n0 = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)
const fmt = (n: number, dec = 0) => n.toLocaleString('fr-FR', { maximumFractionDigits: dec, minimumFractionDigits: 0 })
const fcfa = (n: number) => `${fmt(Math.round(n))} FCFA`
const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0)
const fpct = (a: number, b: number, dec = 1) => (b > 0 ? `${fmt(pct(a, b), dec)} %` : '—')

function ageAns(naissance: string | null | undefined, ref: string | null | undefined): number | null {
  if (!naissance || !ref) return null
  const n = new Date(naissance).getTime()
  const r = new Date(ref).getTime()
  if (Number.isNaN(n) || Number.isNaN(r)) return null
  return (r - n) / (365.25 * JOUR_MS)
}

function sexeNorm(s: string | null | undefined): 'M' | 'F' | '?' {
  const v = (s || '').toUpperCase()
  return v === 'M' ? 'M' : v === 'F' ? 'F' : '?'
}

function compter<T>(liste: T[], cle: (x: T) => string): Map<string, number> {
  const m = new Map<string, number>()
  for (const x of liste) {
    const k = cle(x)
    m.set(k, (m.get(k) || 0) + 1)
  }
  return m
}

/** Tableau croisé tranche d'âge × sexe */
function tableAgeSexe(id: string, titre: string, items: { age: number | null; sexe: 'M' | 'F' | '?' }[]): TableStat {
  const lignes: Cellule[][] = []
  let tm = 0, tf = 0
  for (const tranche of TRANCHES_AGE_SNIS) {
    const sous = items.filter((i) => trancheAgeSnis(i.age) === tranche)
    if (tranche === 'Âge non renseigné' && sous.length === 0) continue
    const m = sous.filter((i) => i.sexe === 'M').length
    const f = sous.filter((i) => i.sexe === 'F').length
    tm += m; tf += f
    lignes.push([tranche, m, f, sous.length, fpct(sous.length, items.length)])
  }
  return {
    id, titre,
    colonnes: ['Tranche d\'âge', 'Masculin', 'Féminin', 'Total', '%'],
    lignes,
    totaux: ['TOTAL', tm, tf, items.length, items.length ? '100 %' : '—'],
  }
}

type ConsultationPrep = {
  date: string
  type: string
  service: string
  sexe: 'M' | 'F' | '?'
  age: number | null
  nouveau: boolean
  code: string
  diagnostic: string
  texte: string
}

type HospPrep = {
  entree: Date
  sortie: Date | null
  mode: string
  service: string
  sexe: 'M' | 'F' | '?'
  age: number | null
  texte: string
}

// ─────────────────────────────────────────────────────────────────────────────
// Point d'entrée
// ─────────────────────────────────────────────────────────────────────────────
export function construireRapports(d: DonneesStatistiques, p: Periode): RapportStat[] {
  const debutTs = dateUtc(p.debut).getTime()
  const finExclTs = dateUtc(p.fin).getTime() + JOUR_MS

  const consultations: ConsultationPrep[] = d.consultations
    .filter((c) => c.statut !== 'annulee')
    .map((c) => {
      const date = (c.date_consultation || c.created_at || p.debut).slice(0, 10)
      const creePatient = c.patient?.created_at ? new Date(c.patient.created_at).getTime() : null
      return {
        date,
        type: c.type_consultation || 'generale',
        service: c.service || 'Non affecté',
        sexe: sexeNorm(c.patient?.sexe),
        age: ageAns(c.patient?.date_naissance, date),
        nouveau: creePatient === null ? true : creePatient >= debutTs,
        code: normaliserCim10(c.code_cim10),
        diagnostic: (c.diagnostic_principal || '').trim(),
        texte: normaliserTexte([c.diagnostic_principal, c.diagnostics_associes, c.motif].filter(Boolean).join(' | ')),
      }
    })

  const hosps: HospPrep[] = d.hospitalisations
    .filter((h) => h.statut !== 'annulee' && h.date_entree)
    .map((h) => ({
      entree: new Date(h.date_entree as string),
      sortie: h.date_sortie_reelle ? new Date(h.date_sortie_reelle) : null,
      mode: h.mode_sortie || (h.date_sortie_reelle ? 'non_renseigne' : ''),
      service: h.service || 'Non affecté',
      sexe: sexeNorm(h.patient?.sexe),
      age: ageAns(h.patient?.date_naissance, h.date_entree),
      texte: normaliserTexte([h.motif_admission, h.resume_sortie].filter(Boolean).join(' | ')),
    }))

  return [
    rapportRma(consultations, hosps, d, p, debutTs, finExclTs),
    rapportMorbidite(consultations),
    rapportMdo(consultations, hosps, p, debutTs, finExclTs),
    rapportHospitalisation(hosps, d, p, debutTs, finExclTs),
    rapportSanteReproduction(consultations, d),
    rapportPharmacie(d),
    rapportFinances(d, p),
    rapportRessources(d),
  ]
}

// ─────────────────────────────────────────────────────────────────────────────
// Indicateurs hospitaliers partagés
// ─────────────────────────────────────────────────────────────────────────────
function indicateursHosp(hosps: HospPrep[], nbLits: number, p: Periode, debutTs: number, finExclTs: number) {
  const borneFin = Math.min(finExclTs, Date.now())
  const admissions = hosps.filter((h) => h.entree.getTime() >= debutTs && h.entree.getTime() < finExclTs)
  const sorties = hosps.filter((h) => h.sortie && h.sortie.getTime() >= debutTs && h.sortie.getTime() < finExclTs)
  const presentsDebut = hosps.filter((h) => h.entree.getTime() < debutTs && (!h.sortie || h.sortie.getTime() >= debutTs))
  const presentsFin = hosps.filter((h) => h.entree.getTime() < finExclTs && (!h.sortie || h.sortie.getTime() >= finExclTs))

  let journees = 0
  for (const h of hosps) {
    const a = Math.max(h.entree.getTime(), debutTs)
    const b = Math.min(h.sortie ? h.sortie.getTime() : borneFin, borneFin)
    if (b > a) journees += (b - a) / JOUR_MS
  }
  journees = Math.round(journees)

  const dureesSorties = sorties.map((h) => Math.max(1, Math.round(((h.sortie as Date).getTime() - h.entree.getTime()) / JOUR_MS)))
  const totalDureesSorties = dureesSorties.reduce((s, x) => s + x, 0)
  const deces = sorties.filter((h) => h.mode === 'deces')
  const deces48 = deces.filter((h) => (h.sortie as Date).getTime() - h.entree.getTime() < 2 * JOUR_MS)
  const journeesPossibles = nbLits * p.nbJoursEcoules

  return {
    admissions, sorties, presentsDebut, presentsFin, journees, deces, deces48,
    dms: sorties.length ? totalDureesSorties / sorties.length : 0,
    tol: journeesPossibles > 0 ? Math.min(100, (journees / journeesPossibles) * 100) : 0,
    rotation: nbLits > 0 ? sorties.length / nbLits : 0,
    intervalleRotation: sorties.length > 0 ? Math.max(0, (journeesPossibles - journees) / sorties.length) : 0,
    journeesPossibles,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. RMA — Rapport Mensuel d'Activités (SNIS / DHIS2)
// ─────────────────────────────────────────────────────────────────────────────
function rapportRma(cs: ConsultationPrep[], hosps: HospPrep[], d: DonneesStatistiques, p: Periode, debutTs: number, finExclTs: number): RapportStat {
  const total = cs.length
  const nouveaux = cs.filter((c) => c.nouveau).length
  const parType = compter(cs, (c) => c.type)
  const h = indicateursHosp(hosps, d.lits.length, p, debutTs, finExclTs)
  const soinsEffectues = d.soins.filter((s) => s.statut !== 'annule' && s.statut !== 'planifie')
  const triage = compter(d.triages, (t) => t.niveau_triage || 'vert')
  const moinsDe5 = cs.filter((c) => c.age !== null && c.age < 5).length

  const activites: Cellule[][] = [
    ['Consultations totales (toutes catégories)', total],
    ['  dont nouveaux consultants (nouveaux cas)', nouveaux],
    ['  dont anciens consultants (revisites)', total - nouveaux],
    ['  dont enfants de moins de 5 ans', moinsDe5],
    ['Moyenne de consultations par jour', fmt(total / p.nbJoursEcoules, 1)],
    ...Object.keys(LIBELLES_TYPE_CONSULTATION).map((k) => [LIBELLES_TYPE_CONSULTATION[k], parType.get(k) || 0] as Cellule[]),
    ['Patients triés aux urgences (code rouge)', triage.get('rouge') || 0],
    ['Patients triés (code orange)', triage.get('orange') || 0],
    ['Patients triés (codes jaune / vert)', (triage.get('jaune') || 0) + (triage.get('vert') || 0)],
    ['Admissions en hospitalisation', h.admissions.length],
    ['Sorties d\'hospitalisation', h.sorties.length],
    ['Décès hospitaliers', h.deces.length],
    ['Références / évacuations (transferts)', h.sorties.filter((x) => x.mode === 'transfert').length],
    ['Soins infirmiers réalisés', soinsEffectues.length],
  ]

  const soinsParType = compter(soinsEffectues, (s) => s.type_soin || 'autre')
  const parService = compter(cs, (c) => c.service)

  return {
    id: 'rma',
    code: 'RMA',
    titre: 'Rapport Mensuel d\'Activités (RMA)',
    description: 'Synthèse des activités curatives, préventives et d\'hospitalisation, au format du Système National d\'Information Sanitaire (SNIS / DHIS2).',
    destinataire: 'District sanitaire → Région médicale → DSISS / Ministère de la Santé',
    frequence: 'Mensuelle (avant le 5 du mois suivant)',
    alertes: [],
    kpis: [
      { label: 'Consultations', valeur: fmt(total), detail: `${fmt(total / p.nbJoursEcoules, 1)} / jour`, ton: 'primary' },
      { label: 'Nouveaux consultants', valeur: fmt(nouveaux), detail: fpct(nouveaux, total), ton: 'info' },
      { label: 'Urgences', valeur: fmt(parType.get('urgence') || 0), detail: `${triage.get('rouge') || 0} code rouge`, ton: 'danger' },
      { label: 'Admissions', valeur: fmt(h.admissions.length), detail: `${h.sorties.length} sorties`, ton: 'primary' },
      { label: 'Décès hospitaliers', valeur: fmt(h.deces.length), detail: `Mortalité ${fpct(h.deces.length, h.sorties.length)}`, ton: h.deces.length ? 'danger' : 'success' },
      { label: 'Taux d\'occupation lits', valeur: d.lits.length ? `${fmt(h.tol, 1)} %` : '—', detail: `${d.lits.length} lits`, ton: h.tol > 85 ? 'warning' : 'success' },
    ],
    tables: [
      { id: 'rma-activites', titre: 'A. Activités de la structure', colonnes: ['Indicateur', 'Valeur'], lignes: activites },
      tableAgeSexe('rma-age-sexe', 'B. Consultations par tranche d\'âge et sexe', cs),
      {
        id: 'rma-type-sexe',
        titre: 'C. Consultations par type et sexe',
        colonnes: ['Type de consultation', 'Masculin', 'Féminin', 'Nouveaux', 'Total'],
        lignes: Object.keys(LIBELLES_TYPE_CONSULTATION).map((k) => {
          const sous = cs.filter((c) => c.type === k)
          return [LIBELLES_TYPE_CONSULTATION[k], sous.filter((c) => c.sexe === 'M').length, sous.filter((c) => c.sexe === 'F').length, sous.filter((c) => c.nouveau).length, sous.length]
        }),
        totaux: ['TOTAL', cs.filter((c) => c.sexe === 'M').length, cs.filter((c) => c.sexe === 'F').length, nouveaux, total],
      },
      {
        id: 'rma-services',
        titre: 'D. Consultations par service',
        colonnes: ['Service', 'Consultations', '%'],
        lignes: [...parService.entries()].sort((a, b) => b[1] - a[1]).map(([s, n]) => [s, n, fpct(n, total)]),
        totaux: ['TOTAL', total, total ? '100 %' : '—'],
      },
      {
        id: 'rma-soins',
        titre: 'E. Soins infirmiers réalisés',
        colonnes: ['Type de soin', 'Nombre'],
        lignes: Object.keys(LIBELLES_TYPE_SOIN).map((k) => [LIBELLES_TYPE_SOIN[k], soinsParType.get(k) || 0]),
        totaux: ['TOTAL', soinsEffectues.length],
      },
    ],
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Morbidité — principales causes de consultation (CIM-10)
// ─────────────────────────────────────────────────────────────────────────────
function rapportMorbidite(cs: ConsultationPrep[]): RapportStat {
  const avecDiag = cs.filter((c) => c.code || c.diagnostic)
  const codees = cs.filter((c) => c.code)

  type Groupe = { code: string; libelles: Map<string, number>; items: ConsultationPrep[] }
  const groupes = new Map<string, Groupe>()
  for (const c of avecDiag) {
    const code3 = c.code ? c.code.slice(0, 3) : ''
    const cle = code3 || `TXT:${normaliserTexte(c.diagnostic)}`
    const g = groupes.get(cle) || { code: code3, libelles: new Map<string, number>(), items: [] }
    if (c.diagnostic) g.libelles.set(c.diagnostic, (g.libelles.get(c.diagnostic) || 0) + 1)
    g.items.push(c)
    groupes.set(cle, g)
  }

  const classement = [...groupes.values()].sort((a, b) => b.items.length - a.items.length)
  const top = classement.slice(0, 20)
  const libelleGroupe = (g: Groupe) => {
    if (g.code && LIBELLES_CIM10[g.code]) return LIBELLES_CIM10[g.code]
    const best = [...g.libelles.entries()].sort((a, b) => b[1] - a[1])[0]
    return best ? best[0] : g.code || 'Non précisé'
  }

  const completude = pct(avecDiag.length, cs.length)
  const alertes: string[] = []
  if (cs.length > 0 && completude < 80) {
    alertes.push(`Complétude des diagnostics insuffisante (${fmt(completude, 1)} %) : l'administration exige au moins 80 % de consultations avec diagnostic renseigné.`)
  }
  if (avecDiag.length > 0 && pct(codees.length, avecDiag.length) < 50) {
    alertes.push('Moins de la moitié des diagnostics sont codés en CIM-10 : renseignez le code CIM-10 dans les consultations pour fiabiliser les rapports DHIS2.')
  }

  const lignesTop: Cellule[][] = top.map((g, i) => {
    const parTranche = TRANCHES_MORBIDITE.map((t) => g.items.filter((c) => trancheMorbidite(c.age) === t).length)
    return [
      i + 1,
      g.code || '—',
      libelleGroupe(g),
      ...parTranche,
      g.items.filter((c) => c.sexe === 'M').length,
      g.items.filter((c) => c.sexe === 'F').length,
      g.items.length,
      fpct(g.items.length, avecDiag.length),
    ]
  })

  // Morbidité spécifique des moins de 5 ans (PCIME)
  const moins5 = avecDiag.filter((c) => c.age !== null && c.age < 5)
  const g5 = new Map<string, { lib: string; n: number }>()
  for (const c of moins5) {
    const code3 = c.code ? c.code.slice(0, 3) : ''
    const cle = code3 || normaliserTexte(c.diagnostic)
    const lib = (code3 && LIBELLES_CIM10[code3]) || c.diagnostic || code3
    const cur = g5.get(cle) || { lib, n: 0 }
    cur.n++
    g5.set(cle, cur)
  }

  return {
    id: 'morbidite',
    code: 'MORB',
    titre: 'Morbidité — Principales causes de consultation',
    description: 'Classement des 20 premières affections diagnostiquées (regroupées par code CIM-10 à 3 caractères), par tranche d\'âge et sexe.',
    destinataire: 'District sanitaire / DSISS — Annuaire statistique',
    frequence: 'Mensuelle, trimestrielle et annuelle',
    alertes,
    kpis: [
      { label: 'Consultations analysées', valeur: fmt(cs.length), ton: 'primary' },
      { label: 'Diagnostics renseignés', valeur: fmt(avecDiag.length), detail: `Complétude ${fpct(avecDiag.length, cs.length)}`, ton: completude >= 80 ? 'success' : 'warning' },
      { label: 'Codés CIM-10', valeur: fmt(codees.length), detail: fpct(codees.length, avecDiag.length), ton: 'info' },
      { label: 'Affections distinctes', valeur: fmt(groupes.size), ton: 'primary' },
    ],
    tables: [
      {
        id: 'morb-top20',
        titre: 'A. Les 20 premières causes de consultation',
        colonnes: ['Rang', 'CIM-10', 'Affection', ...TRANCHES_MORBIDITE, 'M', 'F', 'Total', '%'],
        lignes: lignesTop,
      },
      {
        id: 'morb-moins5',
        titre: 'B. Principales affections chez les enfants de moins de 5 ans (PCIME)',
        colonnes: ['Affection', 'Cas', '%'],
        lignes: [...g5.values()].sort((a, b) => b.n - a.n).slice(0, 10).map((x) => [x.lib, x.n, fpct(x.n, moins5.length)]),
        totaux: ['TOTAL < 5 ans', moins5.length, moins5.length ? '100 %' : '—'],
      },
    ],
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Surveillance épidémiologique — MDO (SIMR / IDSR)
// ─────────────────────────────────────────────────────────────────────────────
function rapportMdo(cs: ConsultationPrep[], hosps: HospPrep[], p: Periode, debutTs: number, finExclTs: number): RapportStat {
  const decesPeriode = hosps.filter((h) => h.mode === 'deces' && h.sortie && h.sortie.getTime() >= debutTs && h.sortie.getTime() < finExclTs)

  const resultats = MALADIES_MDO.map((m) => {
    const cas = cs.filter((c) => correspondMdo(m, c.code, c.texte))
    const deces = decesPeriode.filter((h) => correspondMdo(m, '', h.texte)).length
    return {
      m,
      cas,
      moins5: cas.filter((c) => c.age !== null && c.age < 5).length,
      plus5: cas.filter((c) => c.age === null || c.age >= 5).length,
      deces,
    }
  })

  const alertes: string[] = []
  for (const r of resultats) {
    if (r.m.notificationImmediate && r.cas.length > 0) {
      alertes.push(`${r.cas.length} cas suspect(s) de ${r.m.nom} : NOTIFICATION IMMÉDIATE (≤ 24 h) au district sanitaire et prélèvement d'échantillon requis.`)
    }
  }
  const palu = resultats.find((r) => r.m.code === 'PALU')
  if (palu && cs.length > 0 && pct(palu.cas.length, cs.length) > 40) {
    alertes.push(`Le paludisme représente ${fmt(pct(palu.cas.length, cs.length), 1)} % des consultations : vérifier le seuil épidémique du district.`)
  }

  // Ventilation par semaine épidémiologique
  const semaines: { cle: string; libelle: string }[] = []
  const vues = new Set<string>()
  for (let t = debutTs; t < finExclTs; t += JOUR_MS) {
    const s = semaineIso(new Date(t))
    const cle = `${s.annee}-${s.semaine}`
    if (!vues.has(cle)) {
      vues.add(cle)
      const deb = debutSemaineIso(s.annee, s.semaine)
      const fin = new Date(deb.getTime() + 6 * JOUR_MS)
      const f = (x: Date) => `${String(x.getUTCDate()).padStart(2, '0')}/${String(x.getUTCMonth() + 1).padStart(2, '0')}`
      semaines.push({ cle, libelle: `S${String(s.semaine).padStart(2, '0')}-${s.annee} (${f(deb)}–${f(fin)})` })
    }
  }
  const avecCas = resultats.filter((r) => r.cas.length > 0).sort((a, b) => b.cas.length - a.cas.length).slice(0, 7)
  const semaineDe = (date: string) => {
    const s = semaineIso(dateUtc(date))
    return `${s.annee}-${s.semaine}`
  }
  const lignesSemaines: Cellule[][] = semaines.map((s) => {
    const vals = avecCas.map((r) => r.cas.filter((c) => semaineDe(c.date) === s.cle).length)
    return [s.libelle, ...vals, vals.reduce((a, b) => a + b, 0)]
  })

  const totalCas = resultats.reduce((s, r) => s + r.cas.length, 0)
  const totalDeces = resultats.reduce((s, r) => s + r.deces, 0)
  const immediates = resultats.filter((r) => r.m.notificationImmediate && r.cas.length > 0).length

  return {
    id: 'mdo',
    code: 'SIMR',
    titre: 'Surveillance épidémiologique — Maladies à déclaration obligatoire',
    description: 'Notification des maladies prioritaires de la Surveillance Intégrée de la Maladie et Riposte (SIMR / IDSR, OMS-AFRO). Le rapport « zéro cas » est obligatoire : toutes les maladies sont listées même sans cas.',
    destinataire: 'Point focal surveillance du district → Région → Direction de la Prévention / COUS',
    frequence: 'Hebdomadaire (lundi) — Immédiate pour les maladies à potentiel épidémique',
    alertes,
    kpis: [
      { label: 'Cas MDO notifiés', valeur: fmt(totalCas), ton: totalCas ? 'warning' : 'success' },
      { label: 'Maladies à notification immédiate', valeur: fmt(immediates), detail: immediates ? 'Action requise' : 'Aucune', ton: immediates ? 'danger' : 'success' },
      { label: 'Décès liés aux MDO', valeur: fmt(totalDeces), ton: totalDeces ? 'danger' : 'success' },
      { label: 'Semaines épidémiologiques', valeur: fmt(semaines.length), detail: p.libelle, ton: 'info' },
    ],
    tables: [
      {
        id: 'mdo-notification',
        titre: 'A. Tableau de notification (cas suspects / confirmés et décès)',
        note: 'Détection automatique à partir des codes CIM-10 et des diagnostics/motifs saisis en consultation. Les décès proviennent des sorties d\'hospitalisation.',
        colonnes: ['Maladie', 'Cas < 5 ans', 'Cas ≥ 5 ans', 'Total cas', 'Décès', 'Létalité', 'Notification'],
        lignes: resultats.map((r) => [
          r.m.nom, r.moins5, r.plus5, r.cas.length, r.deces, fpct(r.deces, r.cas.length),
          r.m.notificationImmediate ? (r.cas.length ? '⚠ IMMÉDIATE' : 'Immédiate') : 'Hebdomadaire',
        ]),
        totaux: ['TOTAL', resultats.reduce((s, r) => s + r.moins5, 0), resultats.reduce((s, r) => s + r.plus5, 0), totalCas, totalDeces, fpct(totalDeces, totalCas), ''],
      },
      {
        id: 'mdo-semaines',
        titre: 'B. Évolution par semaine épidémiologique',
        colonnes: ['Semaine', ...avecCas.map((r) => r.m.nom), 'Total'],
        lignes: lignesSemaines,
        note: avecCas.length === 0 ? 'Aucun cas de maladie sous surveillance sur la période (rapport zéro cas).' : undefined,
      },
    ],
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Hospitalisation — indicateurs d'activité hospitalière
// ─────────────────────────────────────────────────────────────────────────────
function rapportHospitalisation(hosps: HospPrep[], d: DonneesStatistiques, p: Periode, debutTs: number, finExclTs: number): RapportStat {
  const nbLits = d.lits.length
  const h = indicateursHosp(hosps, nbLits, p, debutTs, finExclTs)
  const modes = compter(h.sorties, (x) => x.mode || 'non_renseigne')

  const services = new Set<string>([...hosps.map((x) => x.service), ...d.lits.map((l) => l.service || 'Non affecté')])
  const lignesServices: Cellule[][] = [...services].sort().map((s) => {
    const hs = hosps.filter((x) => x.service === s)
    const litsS = d.lits.filter((l) => (l.service || 'Non affecté') === s).length
    const ind = indicateursHosp(hs, litsS, p, debutTs, finExclTs)
    return [s, litsS, ind.presentsDebut.length, ind.admissions.length, ind.sorties.length, ind.deces.length, ind.journees, ind.sorties.length ? fmt(ind.dms, 1) : '—', litsS ? `${fmt(ind.tol, 1)} %` : '—']
  })

  const alertes: string[] = []
  if (nbLits > 0 && h.tol > 90) alertes.push(`Taux d'occupation de ${fmt(h.tol, 1)} % : saturation des capacités litières (norme OMS 80-85 %).`)
  if (h.deces48.length > 0) alertes.push(`${h.deces48.length} décès survenu(s) dans les 48 h suivant l'admission : revue de décès / audit recommandé.`)

  return {
    id: 'hospitalisation',
    code: 'HOSP',
    titre: 'Activités d\'hospitalisation',
    description: 'Mouvement des malades et indicateurs de performance hospitalière (DMS, TOL, rotation, mortalité) exigés dans les rapports d\'activité et l\'annuaire statistique.',
    destinataire: 'Direction des Établissements de Santé / Région médicale',
    frequence: 'Mensuelle, trimestrielle et annuelle',
    alertes,
    kpis: [
      { label: 'Admissions', valeur: fmt(h.admissions.length), ton: 'primary' },
      { label: 'Journées d\'hospitalisation', valeur: fmt(h.journees), ton: 'info' },
      { label: 'Durée moyenne de séjour', valeur: h.sorties.length ? `${fmt(h.dms, 1)} j` : '—', ton: 'primary' },
      { label: 'Taux d\'occupation (TOL)', valeur: nbLits ? `${fmt(h.tol, 1)} %` : '—', ton: h.tol > 85 ? 'warning' : 'success' },
      { label: 'Taux de mortalité', valeur: fpct(h.deces.length, h.sorties.length), detail: `${h.deces.length} décès`, ton: h.deces.length ? 'danger' : 'success' },
      { label: 'Patients présents (fin)', valeur: fmt(h.presentsFin.length), ton: 'info' },
    ],
    tables: [
      {
        id: 'hosp-indicateurs',
        titre: 'A. Indicateurs hospitaliers',
        colonnes: ['Indicateur', 'Valeur', 'Mode de calcul'],
        lignes: [
          ['Lits installés', nbLits, 'Inventaire des lits'],
          ['Patients présents en début de période', h.presentsDebut.length, 'Entrés avant, non sortis'],
          ['Admissions (entrées)', h.admissions.length, 'Entrées sur la période'],
          ['Sorties (tous modes)', h.sorties.length, 'Sorties sur la période'],
          ['Patients présents en fin de période', h.presentsFin.length, 'Non sortis à la fin'],
          ['Journées d\'hospitalisation réalisées', h.journees, 'Σ jours de présence sur la période'],
          ['Journées lits disponibles', h.journeesPossibles, 'Lits × jours de la période'],
          ['Durée moyenne de séjour (DMS)', h.sorties.length ? `${fmt(h.dms, 1)} jours` : '—', 'Σ durées des sortis / sorties'],
          ['Taux d\'occupation des lits (TOL)', nbLits ? `${fmt(h.tol, 1)} %` : '—', 'Journées réalisées / journées lits × 100'],
          ['Taux de rotation des lits', nbLits ? fmt(h.rotation, 2) : '—', 'Sorties / lits'],
          ['Intervalle de rotation', h.sorties.length ? `${fmt(h.intervalleRotation, 1)} jours` : '—', '(Journées lits − réalisées) / sorties'],
          ['Décès', h.deces.length, 'Sorties par décès'],
          ['  dont décès < 48 h', h.deces48.length, 'Décès moins de 48 h après admission'],
          ['Taux de mortalité brute', fpct(h.deces.length, h.sorties.length), 'Décès / sorties × 100'],
          ['Taux de mortalité nette (> 48 h)', fpct(h.deces.length - h.deces48.length, h.sorties.length), '(Décès − décès < 48 h) / sorties × 100'],
          ['Transferts / évacuations', modes.get('transfert') || 0, 'Mode de sortie « transfert »'],
          ['Sorties contre avis médical', modes.get('contre_avis') || 0, 'Mode de sortie « contre avis »'],
        ],
      },
      {
        id: 'hosp-services',
        titre: 'B. Mouvement des malades par service',
        colonnes: ['Service', 'Lits', 'Présents début', 'Admissions', 'Sorties', 'Décès', 'Journées', 'DMS (j)', 'TOL'],
        lignes: lignesServices,
        totaux: ['TOTAL', nbLits, h.presentsDebut.length, h.admissions.length, h.sorties.length, h.deces.length, h.journees, h.sorties.length ? fmt(h.dms, 1) : '—', nbLits ? `${fmt(h.tol, 1)} %` : '—'],
      },
      {
        id: 'hosp-modes',
        titre: 'C. Répartition des sorties par mode',
        colonnes: ['Mode de sortie', 'Nombre', '%'],
        lignes: Object.keys(LIBELLES_MODE_SORTIE).map((k) => [LIBELLES_MODE_SORTIE[k], modes.get(k) || 0, fpct(modes.get(k) || 0, h.sorties.length)]),
        totaux: ['TOTAL', h.sorties.length, h.sorties.length ? '100 %' : '—'],
      },
      tableAgeSexe('hosp-age-sexe', 'D. Admissions par tranche d\'âge et sexe', h.admissions),
    ],
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. Santé de la reproduction, PEV, nutrition, programmes prioritaires
// ─────────────────────────────────────────────────────────────────────────────
function rapportSanteReproduction(cs: ConsultationPrep[], d: DonneesStatistiques): RapportStat {
  const s = (k: string) => n0(d.saisies[k])
  const cpnConsult = cs.filter((c) => c.type === 'prenatale').length
  const cponConsult = cs.filter((c) => c.type === 'postnatale').length
  const cpn1 = s('sr_cpn1')
  const cpn4 = s('sr_cpn4')
  const acc = s('sr_accouchements')
  const ces = s('sr_cesariennes')
  const nv = s('sr_naissances_vivantes')
  const mn = s('sr_mort_nes')
  const dm = s('sr_deces_maternels')
  const p1 = s('pev_penta1')
  const p3 = s('pev_penta3')
  const rr1 = s('pev_rr1')
  const rr2 = s('pev_rr2')
  const tdr = s('palu_tdr_realises')
  const tdrPos = s('palu_tdr_positifs')
  const vihT = s('vih_tests')
  const vihP = s('vih_positifs')
  const paluCons = cs.filter((c) => correspondMdo(MALADIES_MDO.find((m) => m.code === 'PALU')!, c.code, c.texte)).length

  const alertes: string[] = []
  if (dm > 0) alertes.push(`${dm} décès maternel(s) : notification obligatoire dans les 24 h et audit de décès maternel (SDMPR) dans les 7 jours.`)
  if (p1 > 0 && pct(p1 - p3, p1) > 10) alertes.push(`Taux d'abandon Penta1–Penta3 de ${fmt(pct(p1 - p3, p1), 1)} % (seuil d'alerte PEV : 10 %). Renforcer la recherche active des perdus de vue.`)
  if (Object.keys(d.saisies).length === 0) alertes.push('Aucune donnée mensuelle saisie pour cette période : utilisez « Saisie mensuelle » pour compléter accouchements, PEV, PF, nutrition et programmes.')

  const ligne = (lib: string, v: number | string, source = 'Saisie mensuelle'): Cellule[] => [lib, v, source]

  return {
    id: 'sante-reproduction',
    code: 'SR-PEV',
    titre: 'Santé de la reproduction, vaccination & programmes prioritaires',
    description: 'Indicateurs SR/PF, PEV, nutrition, paludisme, VIH et tuberculose demandés par les programmes nationaux. Combine les consultations enregistrées et la saisie mensuelle agrégée.',
    destinataire: 'DSME, PEV, PNLP, CNLS, PNT, CLM — via le district sanitaire',
    frequence: 'Mensuelle',
    saisieManuelle: true,
    alertes,
    kpis: [
      { label: 'CPN enregistrées', valeur: fmt(Math.max(cpnConsult, cpn1 + cpn4)), detail: `${cpnConsult} via consultations`, ton: 'primary' },
      { label: 'Accouchements assistés', valeur: fmt(acc), detail: `Césariennes ${fpct(ces, acc)}`, ton: 'info' },
      { label: 'Naissances vivantes', valeur: fmt(nv), detail: `${mn} mort-nés`, ton: 'success' },
      { label: 'Décès maternels', valeur: fmt(dm), ton: dm ? 'danger' : 'success' },
      { label: 'Penta 3', valeur: fmt(p3), detail: `Abandon P1-P3 ${fpct(p1 - p3, p1)}`, ton: 'primary' },
      { label: 'Positivité TDR palu', valeur: fpct(tdrPos, tdr), detail: `${tdr} tests`, ton: 'warning' },
    ],
    tables: [
      {
        id: 'sr-maternelle',
        titre: 'A. Santé maternelle et néonatale',
        colonnes: ['Indicateur', 'Valeur', 'Source'],
        lignes: [
          ligne('Consultations prénatales (toutes)', cpnConsult, 'Consultations'),
          ligne('CPN1', cpn1),
          ligne('CPN4 et +', cpn4),
          ligne('Taux d\'achèvement CPN4 / CPN1', fpct(cpn4, cpn1), 'Calculé'),
          ligne('Femmes enceintes sous TPI3', s('sr_tpi3')),
          ligne('Accouchements assistés', acc),
          ligne('Césariennes', ces),
          ligne('Taux de césarienne', fpct(ces, acc), 'Calculé (norme OMS 5-15 %)'),
          ligne('Naissances vivantes', nv),
          ligne('Mort-nés', mn),
          ligne('Taux de mortinatalité (‰ naissances)', nv + mn > 0 ? `${fmt((mn / (nv + mn)) * 1000, 1)} ‰` : '—', 'Calculé'),
          ligne('Nouveau-nés de faible poids (< 2 500 g)', s('sr_faible_poids')),
          ligne('Proportion de faible poids de naissance', fpct(s('sr_faible_poids'), nv), 'Calculé'),
          ligne('Décès maternels', dm),
          ligne('Décès néonatals (0-28 j)', s('sr_deces_neonatals')),
          ligne('Consultations postnatales (CPoN)', Math.max(cponConsult, s('sr_cpon')), cponConsult >= s('sr_cpon') ? 'Consultations' : 'Saisie mensuelle'),
        ],
      },
      {
        id: 'sr-pf',
        titre: 'B. Planification familiale',
        colonnes: ['Indicateur', 'Valeur', 'Source'],
        lignes: [
          ligne('Nouvelles acceptantes', s('pf_nouvelles')),
          ligne('Utilisatrices régulières', s('pf_utilisatrices')),
          ligne('Doses d\'injectables délivrées', s('pf_injectables')),
          ligne('Implants posés', s('pf_implants')),
          ligne('DIU posés', s('pf_diu')),
        ],
      },
      {
        id: 'sr-pev',
        titre: 'C. Programme Élargi de Vaccination (PEV) — doses administrées',
        colonnes: ['Antigène', 'Doses', 'Source'],
        lignes: [
          ligne('BCG', s('pev_bcg')),
          ligne('VPO 0', s('pev_vpo0')),
          ligne('Penta 1', p1),
          ligne('Penta 3', p3),
          ligne('VPO 3', s('pev_vpo3')),
          ligne('VPI', s('pev_vpi')),
          ligne('Pneumo 3 (PCV13)', s('pev_pcv3')),
          ligne('Rotavirus 2', s('pev_rota2')),
          ligne('RR1', rr1),
          ligne('RR2', rr2),
          ligne('VAA (fièvre jaune)', s('pev_vaa')),
          ligne('Td2+ femmes enceintes', s('pev_td2')),
          ligne('HPV', s('pev_hpv')),
          ligne('Taux d\'abandon Penta1 – Penta3', fpct(p1 - p3, p1), 'Calculé (seuil 10 %)'),
          ligne('Taux d\'abandon RR1 – RR2', fpct(rr1 - rr2, rr1), 'Calculé'),
        ],
      },
      {
        id: 'sr-nutrition',
        titre: 'D. Nutrition',
        colonnes: ['Indicateur', 'Valeur', 'Source'],
        lignes: [
          ligne('Enfants 6-59 mois dépistés', s('nut_depistes')),
          ligne('Admissions MAS', s('nut_mas')),
          ligne('Admissions MAM', s('nut_mam')),
          ligne('Supplémentation en vitamine A', s('nut_vita')),
          ligne('Déparasitage', s('nut_deparasites')),
        ],
      },
      {
        id: 'sr-programmes',
        titre: 'E. Paludisme, VIH et tuberculose',
        colonnes: ['Indicateur', 'Valeur', 'Source'],
        lignes: [
          ligne('Cas de paludisme diagnostiqués en consultation', paluCons, 'Consultations'),
          ligne('TDR / GE réalisés', tdr),
          ligne('TDR / GE positifs', tdrPos),
          ligne('Taux de positivité', fpct(tdrPos, tdr), 'Calculé'),
          ligne('MILDA distribuées', s('palu_milda')),
          ligne('Personnes testées VIH', vihT),
          ligne('Tests VIH positifs', vihP),
          ligne('Taux de séropositivité', fpct(vihP, vihT), 'Calculé'),
          ligne('Femmes enceintes testées (PTME)', s('vih_ptme_testees')),
          ligne('Patients sous ARV', s('vih_arv')),
          ligne('Nouveaux cas TB notifiés', s('tb_nouveaux')),
          ligne('Patients TB guéris / traitement terminé', s('tb_guerris')),
        ],
      },
    ],
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. Pharmacie — disponibilité des médicaments traceurs (SIGL)
// ─────────────────────────────────────────────────────────────────────────────
function rapportPharmacie(d: DonneesStatistiques): RapportStat {
  const aujourdhui = Date.now()
  const stocks = d.stocks.map((s) => ({
    ...s,
    qte: n0(s.quantite_en_stock),
    seuil: n0(s.seuil_alerte),
    pa: n0(s.prix_achat),
    pv: n0(s.prix_vente),
    texte: normaliserTexte(`${s.dci || ''} ${s.nom_commercial || ''}`),
    jours: s.date_peremption ? Math.floor((new Date(s.date_peremption).getTime() - aujourdhui) / JOUR_MS) : null,
  }))
  const designation = (s: (typeof stocks)[number]) => [s.dci, s.dosage, s.forme].filter(Boolean).join(' ')

  const ruptures = stocks.filter((s) => s.qte <= 0)
  const sousSeuil = stocks.filter((s) => s.qte > 0 && s.qte <= s.seuil)
  const perimes = stocks.filter((s) => s.jours !== null && s.jours < 0 && s.qte > 0)
  const bientot = stocks.filter((s) => s.jours !== null && s.jours >= 0 && s.jours <= 90 && s.qte > 0)
  const valeurAchat = stocks.reduce((t, s) => t + s.qte * s.pa, 0)
  const valeurPerimes = perimes.reduce((t, s) => t + s.qte * (s.pa || s.pv), 0)

  const traceurs = MEDICAMENTS_TRACEURS.map((t) => {
    const produits = stocks.filter((s) => t.motsCles.some((k) => s.texte.includes(k)))
    const qte = produits.reduce((a, s) => a + s.qte, 0)
    const seuil = produits.reduce((a, s) => a + s.seuil, 0)
    const statut = produits.length === 0 ? 'Non référencé' : qte <= 0 ? 'RUPTURE' : qte <= seuil ? 'Sous le seuil' : 'Disponible'
    return { t, produits, qte, statut }
  })
  const referencés = traceurs.filter((x) => x.produits.length > 0)
  const disponibles = traceurs.filter((x) => x.statut === 'Disponible' || x.statut === 'Sous le seuil')

  const alertes: string[] = []
  const rupturesTraceurs = traceurs.filter((x) => x.statut === 'RUPTURE')
  if (rupturesTraceurs.length) alertes.push(`Rupture de ${rupturesTraceurs.length} médicament(s) traceur(s) : ${rupturesTraceurs.map((x) => x.t.nom).join(', ')}. Commande urgente auprès du dépôt / PRA.`)
  if (perimes.length) alertes.push(`${perimes.length} lot(s) périmé(s) encore en stock (${fcfa(valeurPerimes)}) : retrait et procès-verbal de destruction requis.`)

  return {
    id: 'pharmacie',
    code: 'SIGL',
    titre: 'Médicaments essentiels & traceurs (SIGL)',
    description: 'État de disponibilité des médicaments traceurs, ruptures, sur/sous-stocks et péremptions, au format du Système d\'Information de Gestion Logistique.',
    destinataire: 'Pharmacie régionale d\'approvisionnement (PRA) / PNA / District',
    frequence: 'Mensuelle (rapport de gestion des stocks)',
    alertes,
    kpis: [
      { label: 'Références actives', valeur: fmt(stocks.length), ton: 'primary' },
      { label: 'Disponibilité traceurs', valeur: fpct(disponibles.length, referencés.length, 0), detail: `${disponibles.length}/${referencés.length} référencés`, ton: pct(disponibles.length, referencés.length) >= 80 ? 'success' : 'warning' },
      { label: 'Ruptures', valeur: fmt(ruptures.length), ton: ruptures.length ? 'danger' : 'success' },
      { label: 'Sous le seuil', valeur: fmt(sousSeuil.length), ton: sousSeuil.length ? 'warning' : 'success' },
      { label: 'Péremption ≤ 90 j', valeur: fmt(bientot.length), detail: `${perimes.length} périmés`, ton: perimes.length ? 'danger' : 'warning' },
      { label: 'Valeur du stock (achat)', valeur: fcfa(valeurAchat), ton: 'info' },
    ],
    tables: [
      {
        id: 'pha-traceurs',
        titre: 'A. Disponibilité des médicaments traceurs',
        colonnes: ['Médicament traceur', 'Produits en stock', 'Quantité', 'Statut'],
        lignes: traceurs.map((x) => [x.t.nom, x.produits.length ? x.produits.map(designation).join(' ; ') : '—', x.qte, x.statut]),
      },
      {
        id: 'pha-ruptures',
        titre: 'B. Produits en rupture ou sous le seuil d\'alerte',
        colonnes: ['Produit', 'Lot', 'Stock', 'Seuil', 'Statut'],
        lignes: [...ruptures, ...sousSeuil].map((s) => [designation(s), s.numero_lot || '—', s.qte, s.seuil, s.qte <= 0 ? 'RUPTURE' : 'Sous seuil']),
        note: ruptures.length + sousSeuil.length === 0 ? 'Aucun produit en rupture ni sous le seuil.' : undefined,
      },
      {
        id: 'pha-peremption',
        titre: 'C. Produits périmés ou à péremption ≤ 90 jours',
        colonnes: ['Produit', 'Lot', 'Péremption', 'Jours restants', 'Quantité', 'Valeur (FCFA)'],
        lignes: [...perimes, ...bientot]
          .sort((a, b) => (a.jours ?? 0) - (b.jours ?? 0))
          .map((s) => [designation(s), s.numero_lot || '—', (s.date_peremption || '').split('-').reverse().join('/'), (s.jours ?? 0) < 0 ? 'PÉRIMÉ' : (s.jours as number), s.qte, Math.round(s.qte * (s.pa || s.pv))]),
        note: perimes.length + bientot.length === 0 ? 'Aucun produit périmé ou proche de péremption.' : undefined,
      },
    ],
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. Finances — recettes, tiers-payant, gratuités
// ─────────────────────────────────────────────────────────────────────────────
function rapportFinances(d: DonneesStatistiques, p: Periode): RapportStat {
  const fs = d.factures.map((f) => ({
    ...f,
    total: n0(f.montant_total),
    encaisse: n0(f.montant_regle_patient),
    partPatient: n0(f.part_patient),
    partAss: n0(f.part_assurance),
    moyen: f.moyen_paiement || 'non_renseigne',
    org: f.organisme_type || (n0(f.part_assurance) > 0 ? 'societe' : 'aucun'),
  }))
  const totalFacture = fs.reduce((s, f) => s + f.total, 0)
  const totalEncaisse = fs.reduce((s, f) => s + f.encaisse, 0)
  const totalAss = fs.reduce((s, f) => s + f.partAss, 0)
  const totalPartPatient = fs.reduce((s, f) => s + (f.partPatient || Math.max(0, f.total - f.partAss)), 0)
  const exoneres = fs.filter((f) => f.statut_paiement_patient === 'exonere')
  const montantExonere = exoneres.reduce((s, f) => s + (f.partPatient || f.total), 0)
  const creancesPatients = Math.max(0, totalPartPatient - totalEncaisse - montantExonere)
  const assRembourse = fs.filter((f) => f.statut_paiement_assurance === 'rembourse').reduce((s, f) => s + f.partAss, 0)
  const assRejete = fs.filter((f) => f.statut_paiement_assurance === 'rejete').reduce((s, f) => s + f.partAss, 0)

  const parMoyen = new Map<string, { n: number; m: number }>()
  for (const f of fs) {
    const cur = parMoyen.get(f.moyen) || { n: 0, m: 0 }
    cur.n++; cur.m += f.encaisse
    parMoyen.set(f.moyen, cur)
  }

  const orgs = Object.keys(LIBELLES_ORGANISME)
  const lignesOrg: Cellule[][] = orgs.map((o) => {
    const sous = fs.filter((f) => f.org === o)
    const ass = sous.reduce((s, f) => s + f.partAss, 0)
    const remb = sous.filter((f) => f.statut_paiement_assurance === 'rembourse').reduce((s, f) => s + f.partAss, 0)
    const rej = sous.filter((f) => f.statut_paiement_assurance === 'rejete').reduce((s, f) => s + f.partAss, 0)
    return [LIBELLES_ORGANISME[o], sous.length, Math.round(sous.reduce((s, f) => s + f.total, 0)), Math.round(ass), Math.round(remb), Math.round(rej), Math.round(Math.max(0, ass - remb - rej))]
  })

  const lignesMois: Cellule[][] = p.mois.map((m) => {
    const sous = fs.filter((f) => (f.date_facture || '').slice(0, 7) === m)
    const [a, mm] = m.split('-')
    return [`${MOIS_FR[parseInt(mm, 10) - 1]} ${a}`, sous.length, Math.round(sous.reduce((s, f) => s + f.total, 0)), Math.round(sous.reduce((s, f) => s + f.encaisse, 0)), Math.round(sous.reduce((s, f) => s + f.partAss, 0))]
  })

  const alertes: string[] = []
  if (totalAss > 0 && pct(assRejete, totalAss) > 10) alertes.push(`${fmt(pct(assRejete, totalAss), 1)} % de la part tiers-payant a été rejetée : vérifier la conformité des bordereaux et prises en charge.`)

  return {
    id: 'finances',
    code: 'FIN',
    titre: 'Recettes, tiers-payant & gratuités',
    description: 'Situation financière de la période : recettes par mode de paiement, créances des organismes (IPM, CMU, mutuelles, assurances) et initiatives de gratuité (exonérations).',
    destinataire: 'Comité de gestion / Conseil d\'administration / Agence CMU / DAGE',
    frequence: 'Mensuelle et trimestrielle',
    alertes,
    kpis: [
      { label: 'Montant facturé', valeur: fcfa(totalFacture), detail: `${fs.length} factures`, ton: 'primary' },
      { label: 'Encaissé (patients)', valeur: fcfa(totalEncaisse), detail: `Recouvrement ${fpct(totalEncaisse, totalPartPatient - montantExonere)}`, ton: 'success' },
      { label: 'Part tiers-payant', valeur: fcfa(totalAss), detail: `${fcfa(assRembourse)} remboursés`, ton: 'info' },
      { label: 'Créances patients', valeur: fcfa(creancesPatients), ton: creancesPatients > 0 ? 'warning' : 'success' },
      { label: 'Gratuités / exonérations', valeur: fmt(exoneres.length), detail: fcfa(montantExonere), ton: 'info' },
    ],
    tables: [
      {
        id: 'fin-moyens',
        titre: 'A. Recettes encaissées par mode de paiement',
        colonnes: ['Mode de paiement', 'Factures', 'Montant encaissé (FCFA)', '%'],
        lignes: Object.keys(LIBELLES_MOYEN_PAIEMENT)
          .filter((k) => parMoyen.has(k))
          .map((k) => {
            const v = parMoyen.get(k) as { n: number; m: number }
            return [LIBELLES_MOYEN_PAIEMENT[k], v.n, Math.round(v.m), fpct(v.m, totalEncaisse)]
          }),
        totaux: ['TOTAL', fs.length, Math.round(totalEncaisse), totalEncaisse ? '100 %' : '—'],
      },
      {
        id: 'fin-organismes',
        titre: 'B. Tiers-payant par type d\'organisme',
        colonnes: ['Organisme', 'Factures', 'Facturé (FCFA)', 'Part organisme', 'Remboursé', 'Rejeté', 'En attente'],
        lignes: lignesOrg,
        totaux: ['TOTAL', fs.length, Math.round(totalFacture), Math.round(totalAss), Math.round(assRembourse), Math.round(assRejete), Math.round(Math.max(0, totalAss - assRembourse - assRejete))],
      },
      {
        id: 'fin-mois',
        titre: 'C. Évolution mensuelle',
        colonnes: ['Mois', 'Factures', 'Facturé (FCFA)', 'Encaissé (FCFA)', 'Tiers-payant (FCFA)'],
        lignes: lignesMois,
      },
    ],
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. Ressources — personnel, lits, équipements
// ─────────────────────────────────────────────────────────────────────────────
function rapportRessources(d: DonneesStatistiques): RapportStat {
  const actifs = d.personnel.filter((x) => x.actif !== false)
  const parRole = compter(actifs, (x) => x.role || 'administrateur')
  const etats = compter(d.materiel, (m) => m.etat || 'operationnel')
  const fonctionnels = etats.get('operationnel') || 0
  const services = compter(d.lits, (l) => l.service || 'Non affecté')
  const categories = compter(d.lits, (l) => l.categorie || 'standard')
  const medecins = parRole.get('medecin') || 0
  const paramedicaux = (parRole.get('infirmier') || 0) + (parRole.get('sage_femme') || 0)

  const alertes: string[] = []
  const enPanne = d.materiel.filter((m) => m.etat === 'en_panne' || m.etat === 'hors_service')
  if (enPanne.length) alertes.push(`${enPanne.length} équipement(s) biomédical(aux) en panne ou hors service : signalement à la maintenance régionale.`)

  return {
    id: 'ressources',
    code: 'RESS',
    titre: 'Ressources humaines & infrastructures',
    description: 'Effectifs du personnel par catégorie professionnelle, capacité litière et état du plateau technique — données demandées pour la carte sanitaire et l\'annuaire statistique.',
    destinataire: 'DRH du Ministère / Carte sanitaire / Région médicale',
    frequence: 'Annuelle (mise à jour trimestrielle)',
    alertes,
    kpis: [
      { label: 'Personnel actif', valeur: fmt(actifs.length), ton: 'primary' },
      { label: 'Médecins', valeur: fmt(medecins), ton: 'info' },
      { label: 'Infirmiers & sages-femmes', valeur: fmt(paramedicaux), ton: 'info' },
      { label: 'Lits installés', valeur: fmt(d.lits.length), ton: 'primary' },
      { label: 'Équipements fonctionnels', valeur: fpct(fonctionnels, d.materiel.length, 0), detail: `${fonctionnels}/${d.materiel.length}`, ton: pct(fonctionnels, d.materiel.length) >= 80 ? 'success' : 'warning' },
    ],
    tables: [
      {
        id: 'res-personnel',
        titre: 'A. Personnel par catégorie professionnelle',
        colonnes: ['Catégorie', 'Effectif actif', '%'],
        lignes: Object.keys(LIBELLES_ROLE_PERSONNEL).map((k) => [LIBELLES_ROLE_PERSONNEL[k], parRole.get(k) || 0, fpct(parRole.get(k) || 0, actifs.length)]),
        totaux: ['TOTAL', actifs.length, actifs.length ? '100 %' : '—'],
      },
      {
        id: 'res-lits',
        titre: 'B. Capacité litière par service',
        colonnes: ['Service', 'Lits', 'Occupés', 'Libres', 'Indisponibles'],
        lignes: [...services.keys()].sort().map((s) => {
          const ls = d.lits.filter((l) => (l.service || 'Non affecté') === s)
          return [s, ls.length, ls.filter((l) => l.statut === 'occupe').length, ls.filter((l) => !l.statut || l.statut === 'libre').length, ls.filter((l) => l.statut === 'nettoyage' || l.statut === 'maintenance').length]
        }),
        totaux: ['TOTAL', d.lits.length, d.lits.filter((l) => l.statut === 'occupe').length, d.lits.filter((l) => !l.statut || l.statut === 'libre').length, d.lits.filter((l) => l.statut === 'nettoyage' || l.statut === 'maintenance').length],
      },
      {
        id: 'res-lits-cat',
        titre: 'C. Lits par catégorie',
        colonnes: ['Catégorie', 'Lits'],
        lignes: [...categories.entries()].map(([c, n]) => [c.replace('_', ' '), n]),
      },
      {
        id: 'res-materiel',
        titre: 'D. Plateau technique — état des équipements biomédicaux',
        colonnes: ['État', 'Nombre', '%'],
        lignes: Object.keys(LIBELLES_ETAT_MATERIEL).map((k) => [LIBELLES_ETAT_MATERIEL[k], etats.get(k) || 0, fpct(etats.get(k) || 0, d.materiel.length)]),
        totaux: ['TOTAL', d.materiel.length, d.materiel.length ? '100 %' : '—'],
      },
      {
        id: 'res-pannes',
        titre: 'E. Équipements en panne ou hors service',
        colonnes: ['Équipement', 'Service', 'État'],
        lignes: enPanne.map((m) => [m.nom || '—', m.service || '—', LIBELLES_ETAT_MATERIEL[m.etat || ''] || m.etat || '—']),
        note: enPanne.length === 0 ? 'Aucun équipement en panne.' : undefined,
      },
    ],
  }
}

export { isoDate }
