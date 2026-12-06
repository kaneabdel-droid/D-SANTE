/**
 * Référentiels des statistiques sanitaires officielles
 * (SNIS / DHIS2, SIMR-IDSR de l'OMS-AFRO, SIGL médicaments traceurs).
 * Utilisables côté serveur comme côté client (aucune dépendance).
 */

// ─────────────────────────────────────────────────────────────────────────────
// Normalisation de texte (accents, casse) pour la détection par mots-clés
// ─────────────────────────────────────────────────────────────────────────────
export function normaliserTexte(s: string | null | undefined): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function normaliserCim10(code: string | null | undefined): string {
  return (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/** Génère les préfixes CIM-10 d'une plage, ex. plage('B50','B54') → B50..B54 */
function plage(debut: string, fin: string): string[] {
  const lettre = debut[0]
  const a = parseInt(debut.slice(1), 10)
  const b = parseInt(fin.slice(1), 10)
  const res: string[] = []
  for (let i = a; i <= b; i++) res.push(`${lettre}${String(i).padStart(2, '0')}`)
  return res
}

// ─────────────────────────────────────────────────────────────────────────────
// Tranches d'âge standard SNIS / DHIS2
// ─────────────────────────────────────────────────────────────────────────────
export const TRANCHES_AGE_SNIS = [
  '0-11 mois',
  '1-4 ans',
  '5-9 ans',
  '10-14 ans',
  '15-19 ans',
  '20-24 ans',
  '25-49 ans',
  '50-59 ans',
  '60 ans et +',
  'Âge non renseigné',
] as const

export function trancheAgeSnis(ageAns: number | null): string {
  if (ageAns === null || Number.isNaN(ageAns) || ageAns < 0) return 'Âge non renseigné'
  if (ageAns < 1) return '0-11 mois'
  if (ageAns < 5) return '1-4 ans'
  if (ageAns < 10) return '5-9 ans'
  if (ageAns < 15) return '10-14 ans'
  if (ageAns < 20) return '15-19 ans'
  if (ageAns < 25) return '20-24 ans'
  if (ageAns < 50) return '25-49 ans'
  if (ageAns < 60) return '50-59 ans'
  return '60 ans et +'
}

/** Tranches simplifiées utilisées dans les tableaux de morbidité */
export const TRANCHES_MORBIDITE = ['< 1 an', '1-4 ans', '5-14 ans', '15-49 ans', '50 ans +'] as const

export function trancheMorbidite(ageAns: number | null): string | null {
  if (ageAns === null || Number.isNaN(ageAns) || ageAns < 0) return null
  if (ageAns < 1) return '< 1 an'
  if (ageAns < 5) return '1-4 ans'
  if (ageAns < 15) return '5-14 ans'
  if (ageAns < 50) return '15-49 ans'
  return '50 ans +'
}

// ─────────────────────────────────────────────────────────────────────────────
// Maladies à Déclaration Obligatoire — Surveillance Intégrée (SIMR / IDSR)
// ─────────────────────────────────────────────────────────────────────────────
export type MaladieMDO = {
  code: string
  nom: string
  cim10: string[]
  motsCles: string[]
  exclure?: string[]
  /** Notification immédiate (≤ 24h) au district sanitaire */
  notificationImmediate: boolean
}

export const MALADIES_MDO: MaladieMDO[] = [
  { code: 'CHOL', nom: 'Choléra', cim10: ['A00'], motsCles: ['cholera'], notificationImmediate: true },
  { code: 'ROUG', nom: 'Rougeole', cim10: ['B05'], motsCles: ['rougeole', 'measles'], notificationImmediate: true },
  { code: 'MENI', nom: 'Méningite', cim10: ['A39', 'G00', 'G01', 'G02', 'G03'], motsCles: ['meningit'], notificationImmediate: true },
  { code: 'FJ', nom: 'Fièvre jaune', cim10: ['A95'], motsCles: ['fievre jaune', 'amaril'], notificationImmediate: true },
  { code: 'PFA', nom: 'Paralysie flasque aiguë (Polio)', cim10: ['A80'], motsCles: ['paralysie flasque', 'pfa', 'poliomyelite', 'polio'], notificationImmediate: true },
  { code: 'TNN', nom: 'Tétanos néonatal', cim10: ['A33'], motsCles: ['tetanos neonatal'], notificationImmediate: true },
  { code: 'FHV', nom: 'Fièvres hémorragiques virales (Ebola, Marburg, Lassa, CCHF)', cim10: ['A984', 'A983', 'A962', 'A980', 'A99'], motsCles: ['ebola', 'marburg', 'lassa', 'crimee-congo', 'crimee congo', 'fievre hemorragique'], notificationImmediate: true },
  { code: 'DENG', nom: 'Dengue', cim10: ['A90', 'A91'], motsCles: ['dengue'], notificationImmediate: true },
  { code: 'PEST', nom: 'Peste', cim10: ['A20'], motsCles: ['peste'], exclure: ['peste porcine'], notificationImmediate: true },
  { code: 'RAGE', nom: 'Rage humaine', cim10: ['A82'], motsCles: ['rage'], exclure: ['orage', 'garage'], notificationImmediate: true },
  { code: 'MPOX', nom: 'Mpox (variole simienne)', cim10: ['B04'], motsCles: ['mpox', 'monkeypox', 'variole du singe', 'variole simienne'], notificationImmediate: true },
  { code: 'COVID', nom: 'COVID-19', cim10: ['U071', 'U072'], motsCles: ['covid', 'sars-cov'], notificationImmediate: true },
  { code: 'GRIP', nom: 'Grippe humaine (nouveau sous-type / IRAS)', cim10: ['J09', 'J10', 'J11'], motsCles: ['grippe', 'influenza', 'iras'], notificationImmediate: false },
  { code: 'DRAC', nom: 'Dracunculose (ver de Guinée)', cim10: ['B72'], motsCles: ['dracuncul', 'ver de guinee'], notificationImmediate: true },
  { code: 'CHAR', nom: 'Charbon humain', cim10: ['A22'], motsCles: ['charbon', 'anthrax'], exclure: ['charbon actif'], notificationImmediate: true },
  { code: 'DIPH', nom: 'Diphtérie', cim10: ['A36'], motsCles: ['diphterie'], notificationImmediate: true },
  { code: 'COQU', nom: 'Coqueluche', cim10: ['A37'], motsCles: ['coqueluche'], notificationImmediate: false },
  { code: 'PALU', nom: 'Paludisme (confirmé / suspect)', cim10: plage('B50', 'B54'), motsCles: ['palu', 'malaria'], notificationImmediate: false },
  { code: 'DIAS', nom: 'Diarrhée sanglante (Shigellose)', cim10: ['A03', 'A06'], motsCles: ['diarrhee sanglante', 'dysenter', 'shigell'], notificationImmediate: false },
  { code: 'DIAR', nom: 'Diarrhée aiguë (< 5 ans surtout)', cim10: ['A09', 'A08', 'K521', 'K528', 'K529'], motsCles: ['diarrhee', 'gastro-enterite', 'gastroenterite'], exclure: ['sanglant', 'cholera', 'dysenter'], notificationImmediate: false },
  { code: 'TYPH', nom: 'Fièvre typhoïde', cim10: ['A01'], motsCles: ['typhoid', 'typhoide', 'salmonellose'], notificationImmediate: false },
  { code: 'TB', nom: 'Tuberculose', cim10: plage('A15', 'A19'), motsCles: ['tubercul'], notificationImmediate: false },
  { code: 'TETA', nom: 'Tétanos (hors néonatal)', cim10: ['A34', 'A35'], motsCles: ['tetanos'], exclure: ['neonatal', 'vaccin', 'vat'], notificationImmediate: false },
  { code: 'HEPV', nom: 'Hépatites virales', cim10: plage('B15', 'B19'), motsCles: ['hepatite'], notificationImmediate: false },
  { code: 'CHIK', nom: 'Chikungunya', cim10: ['A920'], motsCles: ['chikungunya'], notificationImmediate: false },
  { code: 'MAL', nom: 'Malnutrition aiguë', cim10: plage('E40', 'E46'), motsCles: ['malnutrition', 'kwashiorkor', 'marasme'], notificationImmediate: false },
  { code: 'IRA', nom: 'Pneumonie / IRA basse (< 5 ans)', cim10: ['J12', 'J13', 'J14', 'J15', 'J16', 'J18', 'J20', 'J21', 'J22'], motsCles: ['pneumonie', 'pneumopathie', 'bronchiolite', 'ira basse'], notificationImmediate: false },
  { code: 'BILH', nom: 'Bilharziose (schistosomiase)', cim10: ['B65'], motsCles: ['bilharz', 'schistosom'], notificationImmediate: false },
  { code: 'LEPR', nom: 'Lèpre', cim10: ['A30'], motsCles: ['lepre'], notificationImmediate: false },
  { code: 'TRYP', nom: 'Trypanosomiase humaine africaine', cim10: ['B56'], motsCles: ['trypanosom', 'maladie du sommeil'], notificationImmediate: false },
]

/** Teste si un texte/code correspond à une MDO */
export function correspondMdo(m: MaladieMDO, codeNorm: string, texteNorm: string): boolean {
  if (codeNorm && m.cim10.some((p) => codeNorm.startsWith(p))) return true
  if (!texteNorm) return false
  if (m.exclure && m.exclure.some((e) => texteNorm.includes(e))) return false
  return m.motsCles.some((k) => {
    if (k.length <= 4) {
      // Mots courts (pfa, rage, palu…) : on exige une frontière de mot en début
      return new RegExp(`(^|[^a-z])${k.replace(/[-]/g, '\\-')}`).test(texteNorm)
    }
    return texteNorm.includes(k)
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Libellés CIM-10 (chapitres / codes à 3 caractères fréquents en soins primaires)
// ─────────────────────────────────────────────────────────────────────────────
export const LIBELLES_CIM10: Record<string, string> = {
  A00: 'Choléra', A01: 'Fièvre typhoïde', A03: 'Shigellose', A06: 'Amibiase', A09: 'Diarrhée et gastro-entérite infectieuse',
  A15: 'Tuberculose respiratoire', A30: 'Lèpre', A33: 'Tétanos néonatal', A39: 'Infection à méningocoque',
  B05: 'Rougeole', B15: 'Hépatite A', B16: 'Hépatite B aiguë', B18: 'Hépatite virale chronique', B20: 'Infection VIH',
  B50: 'Paludisme à P. falciparum', B54: 'Paludisme sans précision', B65: 'Schistosomiase', B82: 'Parasitose intestinale',
  D50: 'Anémie ferriprive', D64: 'Anémie', D57: 'Drépanocytose', E11: 'Diabète de type 2', E14: 'Diabète sucré', E44: 'Malnutrition protéino-énergétique',
  H10: 'Conjonctivite', H66: 'Otite moyenne', I10: 'Hypertension artérielle', I50: 'Insuffisance cardiaque', I64: 'Accident vasculaire cérébral',
  J00: 'Rhinopharyngite', J02: 'Pharyngite', J03: 'Amygdalite', J06: 'Infection respiratoire aiguë haute', J18: 'Pneumonie',
  J20: 'Bronchite aiguë', J45: 'Asthme', K29: 'Gastrite / duodénite', K30: 'Dyspepsie', K35: 'Appendicite aiguë',
  L02: 'Abcès cutané', L08: 'Infection cutanée', L30: 'Dermatite', M54: 'Dorsalgie / lombalgie', N39: 'Infection urinaire',
  N76: 'Vaginite', O80: 'Accouchement normal', O82: 'Accouchement par césarienne', O14: 'Pré-éclampsie', O15: 'Éclampsie',
  R50: 'Fièvre d\'origine inconnue', R51: 'Céphalées', S00: 'Traumatisme superficiel de la tête', T14: 'Traumatisme non précisé',
  U07: 'COVID-19', Z00: 'Examen médical systématique', Z34: 'Surveillance de grossesse normale', Z39: 'Soins post-partum',
}

// ─────────────────────────────────────────────────────────────────────────────
// Médicaments traceurs (SIGL / LMIS) — liste OMS/PNA usuelle
// ─────────────────────────────────────────────────────────────────────────────
export const MEDICAMENTS_TRACEURS: { nom: string; motsCles: string[] }[] = [
  { nom: 'Amoxicilline', motsCles: ['amoxicil'] },
  { nom: 'Paracétamol', motsCles: ['paracetamol'] },
  { nom: 'Artéméther-Luméfantrine (CTA)', motsCles: ['artemether', 'lumefantrine', 'coartem', 'asaq', 'amodiaquine'] },
  { nom: 'Artésunate injectable', motsCles: ['artesunate'] },
  { nom: 'TDR Paludisme', motsCles: ['tdr', 'test de diagnostic rapide'] },
  { nom: 'Sulfadoxine-Pyriméthamine (TPI)', motsCles: ['sulfadoxine', 'fansidar'] },
  { nom: 'SRO (sels de réhydratation orale)', motsCles: ['sro', 'rehydratation'] },
  { nom: 'Zinc', motsCles: ['zinc'] },
  { nom: 'Cotrimoxazole', motsCles: ['cotrimox', 'sulfamethox', 'bactrim'] },
  { nom: 'Ocytocine', motsCles: ['ocytocin', 'oxytocin'] },
  { nom: 'Sulfate de magnésium', motsCles: ['magnesium'] },
  { nom: 'Misoprostol', motsCles: ['misoprost'] },
  { nom: 'Fer + Acide folique', motsCles: ['folique', 'ferreux', 'fumarate de fer', 'sulfate de fer'] },
  { nom: 'Ceftriaxone', motsCles: ['ceftriax'] },
  { nom: 'Métronidazole', motsCles: ['metronidaz', 'flagyl'] },
  { nom: 'Gentamicine', motsCles: ['gentamic'] },
  { nom: 'Diazépam', motsCles: ['diazepam', 'valium'] },
  { nom: 'Ringer lactate / Sérum salé', motsCles: ['ringer', 'serum sale', 'chlorure de sodium', 'nacl'] },
  { nom: 'Albendazole / Mébendazole', motsCles: ['albendazol', 'mebendazol'] },
  { nom: 'Médroxyprogestérone (contraception)', motsCles: ['medroxyprogest', 'depo-provera', 'sayana'] },
  { nom: 'Vitamine A', motsCles: ['vitamine a', 'retinol'] },
]

// ─────────────────────────────────────────────────────────────────────────────
// Indicateurs saisis mensuellement (agrégés) — non capturés par les modules
// ─────────────────────────────────────────────────────────────────────────────
export type IndicateurSaisie = { code: string; libelle: string }
export type GroupeSaisie = { groupe: string; items: IndicateurSaisie[] }

export const INDICATEURS_SAISIE: GroupeSaisie[] = [
  {
    groupe: 'Santé maternelle & néonatale',
    items: [
      { code: 'sr_cpn1', libelle: 'CPN1 (1ère consultation prénatale)' },
      { code: 'sr_cpn4', libelle: 'CPN4 (4e consultation prénatale et +)' },
      { code: 'sr_tpi3', libelle: 'Femmes enceintes ayant reçu TPI3' },
      { code: 'sr_accouchements', libelle: 'Accouchements assistés par personnel qualifié' },
      { code: 'sr_cesariennes', libelle: 'Césariennes réalisées' },
      { code: 'sr_naissances_vivantes', libelle: 'Naissances vivantes' },
      { code: 'sr_mort_nes', libelle: 'Mort-nés (frais + macérés)' },
      { code: 'sr_faible_poids', libelle: 'Nouveau-nés < 2 500 g' },
      { code: 'sr_deces_maternels', libelle: 'Décès maternels' },
      { code: 'sr_deces_neonatals', libelle: 'Décès néonatals (0-28 jours)' },
      { code: 'sr_cpon', libelle: 'Consultations postnatales (CPoN)' },
    ],
  },
  {
    groupe: 'Planification familiale',
    items: [
      { code: 'pf_nouvelles', libelle: 'Nouvelles acceptantes PF' },
      { code: 'pf_utilisatrices', libelle: 'Utilisatrices régulières PF' },
      { code: 'pf_injectables', libelle: 'Doses d\'injectables délivrées' },
      { code: 'pf_implants', libelle: 'Implants posés' },
      { code: 'pf_diu', libelle: 'DIU posés' },
    ],
  },
  {
    groupe: 'Vaccination (PEV)',
    items: [
      { code: 'pev_bcg', libelle: 'BCG' },
      { code: 'pev_vpo0', libelle: 'VPO 0 (naissance)' },
      { code: 'pev_penta1', libelle: 'Penta 1 (DTC-HepB-Hib)' },
      { code: 'pev_penta3', libelle: 'Penta 3' },
      { code: 'pev_vpo3', libelle: 'VPO 3' },
      { code: 'pev_vpi', libelle: 'VPI' },
      { code: 'pev_pcv3', libelle: 'Pneumo 3 (PCV13)' },
      { code: 'pev_rota2', libelle: 'Rotavirus 2' },
      { code: 'pev_rr1', libelle: 'RR1 (Rougeole-Rubéole 1)' },
      { code: 'pev_rr2', libelle: 'RR2' },
      { code: 'pev_vaa', libelle: 'VAA (Fièvre jaune)' },
      { code: 'pev_td2', libelle: 'Td2+ femmes enceintes' },
      { code: 'pev_hpv', libelle: 'HPV (filles 9-14 ans)' },
    ],
  },
  {
    groupe: 'Nutrition',
    items: [
      { code: 'nut_depistes', libelle: 'Enfants 6-59 mois dépistés (PB)' },
      { code: 'nut_mas', libelle: 'Admissions MAS (malnutrition aiguë sévère)' },
      { code: 'nut_mam', libelle: 'Admissions MAM (malnutrition aiguë modérée)' },
      { code: 'nut_vita', libelle: 'Enfants supplémentés en vitamine A' },
      { code: 'nut_deparasites', libelle: 'Enfants déparasités' },
    ],
  },
  {
    groupe: 'Paludisme, VIH & Tuberculose',
    items: [
      { code: 'palu_tdr_realises', libelle: 'TDR / GE paludisme réalisés' },
      { code: 'palu_tdr_positifs', libelle: 'TDR / GE paludisme positifs' },
      { code: 'palu_milda', libelle: 'MILDA distribuées' },
      { code: 'vih_tests', libelle: 'Personnes testées VIH' },
      { code: 'vih_positifs', libelle: 'Tests VIH positifs' },
      { code: 'vih_ptme_testees', libelle: 'Femmes enceintes testées (PTME)' },
      { code: 'vih_arv', libelle: 'Patients sous ARV (file active)' },
      { code: 'tb_nouveaux', libelle: 'Nouveaux cas de tuberculose notifiés' },
      { code: 'tb_guerris', libelle: 'Patients TB guéris / traitement terminé' },
    ],
  },
]

export const CODES_SAISIE_VALIDES = new Set(INDICATEURS_SAISIE.flatMap((g) => g.items.map((i) => i.code)))

// ─────────────────────────────────────────────────────────────────────────────
// Libellés métiers
// ─────────────────────────────────────────────────────────────────────────────
export const LIBELLES_TYPE_CONSULTATION: Record<string, string> = {
  generale: 'Consultation générale (curative)',
  urgence: 'Urgences',
  prenatale: 'Consultation prénatale (CPN)',
  postnatale: 'Consultation postnatale (CPoN)',
  pediatrique: 'Consultation pédiatrique',
  specialiste: 'Consultation spécialisée',
}

export const LIBELLES_MODE_SORTIE: Record<string, string> = {
  guerison: 'Guérison',
  amelioration: 'Amélioration / Exeat',
  transfert: 'Transfert / Évacuation',
  deces: 'Décès',
  contre_avis: 'Sortie contre avis médical',
  non_renseigne: 'Non renseigné',
}

export const LIBELLES_MOYEN_PAIEMENT: Record<string, string> = {
  especes: 'Espèces',
  wave: 'Wave',
  orange_money: 'Orange Money',
  cheque: 'Chèque',
  carte: 'Carte bancaire',
  prise_en_charge: 'Prise en charge (tiers-payant)',
  non_renseigne: 'Non renseigné',
}

export const LIBELLES_ORGANISME: Record<string, string> = {
  ipm: 'IPM (Institutions de prévoyance maladie)',
  cmu: 'CMU / Couverture maladie universelle',
  assurance_privee: 'Assurances privées',
  mutuelle_communautaire: 'Mutuelles de santé communautaires',
  societe: 'Sociétés conventionnées',
  aucun: 'Sans tiers-payant (patients payants)',
}

export const LIBELLES_ROLE_PERSONNEL: Record<string, string> = {
  medecin: 'Médecins',
  infirmier: 'Infirmiers(ères) d\'État / brevetés',
  sage_femme: 'Sages-femmes',
  pharmacien: 'Pharmaciens',
  laborantin: 'Techniciens de laboratoire',
  aide_soignant: 'Aides-soignants / Matrones',
  caissier: 'Personnel de caisse',
  administrateur: 'Personnel administratif',
}

export const LIBELLES_ETAT_MATERIEL: Record<string, string> = {
  operationnel: 'Opérationnel',
  maintenance: 'En maintenance',
  en_panne: 'En panne',
  hors_service: 'Hors service (à réformer)',
}

export const LIBELLES_TYPE_SOIN: Record<string, string> = {
  injection: 'Injections',
  perfusion: 'Perfusions',
  pansement: 'Pansements',
  nebulisation: 'Nébulisations',
  sondage: 'Sondages',
  prelevement: 'Prélèvements',
  autre: 'Autres soins',
}

// ─────────────────────────────────────────────────────────────────────────────
// Périodes de rapportage (mois, trimestre, semestre, année, semaine épi.)
// ─────────────────────────────────────────────────────────────────────────────
export const MOIS_FR = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']

export type TypePeriode = 'mois' | 'trimestre' | 'semestre' | 'annee' | 'semaine' | 'perso'

export type Periode = {
  code: string
  type: TypePeriode
  debut: string // YYYY-MM-DD inclus
  fin: string // YYYY-MM-DD inclus
  libelle: string
  nbJours: number
  /** Jours écoulés (période en cours plafonnée à aujourd'hui) */
  nbJoursEcoules: number
  /** Liste des mois couverts au format YYYY-MM */
  mois: string[]
}

const JOUR_MS = 86_400_000

export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function dateUtc(s: string): Date {
  return new Date(`${s.slice(0, 10)}T00:00:00Z`)
}

/** Semaine épidémiologique ISO-8601 (lundi → dimanche), standard OMS-AFRO */
export function semaineIso(d: Date): { annee: number; semaine: number } {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  const jour = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - jour)
  const debutAnnee = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  const semaine = Math.ceil(((t.getTime() - debutAnnee.getTime()) / JOUR_MS + 1) / 7)
  return { annee: t.getUTCFullYear(), semaine }
}

export function debutSemaineIso(annee: number, semaine: number): Date {
  const simple = new Date(Date.UTC(annee, 0, 1 + (semaine - 1) * 7))
  const jour = simple.getUTCDay() || 7
  simple.setUTCDate(simple.getUTCDate() - jour + 1)
  if (jour > 4) simple.setUTCDate(simple.getUTCDate() + 7)
  return simple
}

function construire(type: TypePeriode, code: string, debut: Date, fin: Date, libelle: string): Periode {
  const aujourdhui = dateUtc(isoDate(new Date()))
  const nbJours = Math.round((fin.getTime() - debut.getTime()) / JOUR_MS) + 1
  const finEcoulee = fin < aujourdhui ? fin : aujourdhui
  const nbJoursEcoules = Math.max(1, Math.min(nbJours, Math.round((finEcoulee.getTime() - debut.getTime()) / JOUR_MS) + 1))
  const mois: string[] = []
  const curseur = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth(), 1))
  while (curseur <= fin) {
    mois.push(isoDate(curseur).slice(0, 7))
    curseur.setUTCMonth(curseur.getUTCMonth() + 1)
  }
  return { code, type, debut: isoDate(debut), fin: isoDate(fin), libelle, nbJours, nbJoursEcoules, mois }
}

/**
 * Codes acceptés : M-2026-11 · T-2026-4 · S-2026-2 · A-2026 · W-2026-47 · P-2026-01-01_2026-03-31
 * Par défaut : le mois en cours.
 */
export function parserPeriode(code?: string | null): Periode {
  const now = new Date()
  const anneeCourante = now.getUTCFullYear()
  const parts = (code || '').split('-')
  const prefixe = parts[0]
  const an = (v: string | undefined) => {
    const n = parseInt(v || '', 10)
    return n >= 2000 && n <= 2100 ? n : anneeCourante
  }

  try {
    if (prefixe === 'T') {
      const a = an(parts[1])
      const t = Math.min(4, Math.max(1, parseInt(parts[2], 10) || 1))
      return construire('trimestre', `T-${a}-${t}`, new Date(Date.UTC(a, (t - 1) * 3, 1)), new Date(Date.UTC(a, t * 3, 0)), `${t === 1 ? '1er' : `${t}e`} trimestre ${a}`)
    }
    if (prefixe === 'S') {
      const a = an(parts[1])
      const s = parseInt(parts[2], 10) === 2 ? 2 : 1
      return construire('semestre', `S-${a}-${s}`, new Date(Date.UTC(a, (s - 1) * 6, 1)), new Date(Date.UTC(a, s * 6, 0)), `${s === 1 ? '1er' : '2e'} semestre ${a}`)
    }
    if (prefixe === 'A') {
      const a = an(parts[1])
      return construire('annee', `A-${a}`, new Date(Date.UTC(a, 0, 1)), new Date(Date.UTC(a, 11, 31)), `Année ${a}`)
    }
    if (prefixe === 'W') {
      const a = an(parts[1])
      const w = Math.min(53, Math.max(1, parseInt(parts[2], 10) || 1))
      const d = debutSemaineIso(a, w)
      const f = new Date(d.getTime() + 6 * JOUR_MS)
      const fmt = (x: Date) => `${String(x.getUTCDate()).padStart(2, '0')}/${String(x.getUTCMonth() + 1).padStart(2, '0')}`
      return construire('semaine', `W-${a}-${w}`, d, f, `Semaine épidémiologique S${String(w).padStart(2, '0')}-${a} (du ${fmt(d)} au ${fmt(f)})`)
    }
    if (prefixe === 'P' && code) {
      const [d1, d2] = code.slice(2).split('_')
      const debut = dateUtc(d1)
      const fin = dateUtc(d2)
      if (!Number.isNaN(debut.getTime()) && !Number.isNaN(fin.getTime()) && debut <= fin) {
        const fmt = (x: string) => x.split('-').reverse().join('/')
        return construire('perso', `P-${d1}_${d2}`, debut, fin, `Du ${fmt(d1)} au ${fmt(d2)}`)
      }
    }
    if (prefixe === 'M') {
      const a = an(parts[1])
      const m = Math.min(12, Math.max(1, parseInt(parts[2], 10) || 1))
      return construire('mois', `M-${a}-${m}`, new Date(Date.UTC(a, m - 1, 1)), new Date(Date.UTC(a, m, 0)), `${MOIS_FR[m - 1]} ${a}`)
    }
  } catch {
    // on retombe sur le mois en cours
  }

  const m = now.getUTCMonth() + 1
  return construire('mois', `M-${anneeCourante}-${m}`, new Date(Date.UTC(anneeCourante, m - 1, 1)), new Date(Date.UTC(anneeCourante, m, 0)), `${MOIS_FR[m - 1]} ${anneeCourante}`)
}
