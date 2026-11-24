import { getConsultations, getServicesMedicaux, getRendezVousClinique } from './actions'
import { getPatients } from '../patients/actions'
import { getTenantContext } from '@/utils/supabase/tenant'
import NouvelleConsultationModal from './NouvelleConsultationModal'
import ConsultationRowActions from './ConsultationRowActions'
import { RdvCliniqueActions } from './RdvCliniqueActions'
import Link from 'next/link'
import {
  Stethoscope, Search, Pill, FileText, Calendar,
  User, CheckCircle2, AlertCircle, Filter, Sparkles,
  CalendarCheck, Clock, Phone, ShieldCheck, ArrowRight
} from 'lucide-react'

export default async function ConsultationsPage(props: {
  searchParams: Promise<{ type?: string; patient_id?: string; view?: string }>
}) {
  const searchParams = await props.searchParams
  const selectedType = searchParams.type || 'tous'
  const patientId = searchParams.patient_id
  const activeView = searchParams.view || 'consultations'

  const [
    { consultations, error },
    { services },
    { patients },
    { rendezVous, error: rdvError },
    tenant
  ] = await Promise.all([
    getConsultations(selectedType, patientId),
    getServicesMedicaux(),
    getPatients(),
    getRendezVousClinique(),
    getTenantContext(),
  ])

  const userRole = tenant?.role || 'medecin'
  const aDesConsultationsReelles = Boolean(consultations && consultations.length > 0)
  const isDemoMode = Boolean(tenant?.isDemo)

  const aDesRdvReels = Boolean(rendezVous && rendezVous.length > 0)
  const rdvAffiches = aDesRdvReels
    ? rendezVous
    : [
      {
        id: 'demo-rdv-1',
        numero_rdv: 'RDV-2611-1042',
        nom_patient: 'Fall Ibrahima',
        telephone: '+221 77 512 34 56',
        specialite: 'Chirurgie Générale & Viscérale',
        praticien_nom: 'Dr. Cheikh Anta Diop',
        date_rdv: '2026-11-25',
        creneau_horaire: '09:00 - 12:00 (Matinée)',
        type_couverture: 'direct',
        motif: 'Douleur abdominale en fosse iliaque droite suspecte',
        statut: 'confirme',
        created_at: '2026-11-24T08:30:00Z',
      },
      {
        id: 'demo-rdv-2',
        numero_rdv: 'RDV-2611-1043',
        nom_patient: 'Diallo Aïda (Mère: Aminata Diallo)',
        telephone: '+221 70 889 01 23',
        specialite: 'Pédiatrie & Néonatalogie',
        praticien_nom: 'Dr. Mariama Bâ',
        date_rdv: '2026-11-25',
        creneau_horaire: '10:00 - 13:00 (Matinée)',
        type_couverture: 'ipm',
        nom_assurance: 'IPM Sonatel',
        numero_assure: 'IPM-8890-SN',
        motif: 'Suivi vaccinal du 9ème mois et poussée dentaire fébrile',
        statut: 'confirme',
        created_at: '2026-11-24T09:15:00Z',
      },
      {
        id: 'demo-rdv-3',
        numero_rdv: 'RDV-2611-1044',
        nom_patient: 'Ndiaye Aminata',
        telephone: '+221 76 230 45 67',
        specialite: 'Gynécologie & Obstétrique',
        praticien_nom: 'Dr. Awa Fall',
        date_rdv: '2026-11-26',
        creneau_horaire: '14:00 - 17:00 (Après-midi)',
        type_couverture: 'cmu',
        nom_assurance: 'CMU Agence Nationale',
        numero_assure: 'CMU-2026-DK',
        motif: 'Échographie du second trimestre et bilan prénatal',
        statut: 'en_attente',
        created_at: '2026-11-24T10:00:00Z',
      },
      {
        id: 'demo-rdv-4',
        numero_rdv: 'RDV-2611-1045',
        nom_patient: 'Kane Mamadou',
        telephone: '+221 78 400 99 88',
        specialite: 'Cardiologie & Hypertension',
        praticien_nom: 'Dr. Ousmane Sow',
        date_rdv: '2026-11-27',
        creneau_horaire: '15:00 - 18:00 (Après-midi)',
        type_couverture: 'assurance',
        nom_assurance: 'Sanlam Assurance',
        numero_assure: 'SAN-66712',
        motif: 'Bilan de contrôle annuel cardiologique et ECG',
        statut: 'confirme',
        created_at: '2026-11-24T10:45:00Z',
      },
    ]

  // En mode démo : ensemble riche multi-spécialités. Si base neuve : 2 modèles en filigrane
  const consultationsAffichees = aDesConsultationsReelles
    ? consultations
    : isDemoMode
      ? [
        {
          id: 'demo-cs-1',
          numero_consultation: 'CS-EX-0012',
          date_consultation: '2026-10-30',
          type_consultation: 'generale',
          motif: 'Fièvre, céphalées, courbatures depuis 48h',
          diagnostic_principal: 'Accès palustre simple',
          code_cim10: 'B54',
          conduite_a_tenir: 'CTA 3 jours, paracétamol si fièvre > 38.5°C',
          patients: {
            nom: 'Diallo',
            prenom: 'Oumar',
            ipp: 'PAT-2610-001',
            sexe: 'M',
            date_naissance: '1990-06-12',
          },
          prescriptions: [
            {
              id: 'ord-1',
              numero_ordonnance: 'ORD-EX-0012',
              lignes_prescriptions: [
                { id: 'l1', designation: 'Artéméther/Luméfantrine 20/120mg', posologie: '4 cp/j pendant 3j' },
                { id: 'l2', designation: 'Paracétamol 1g comprimé', posologie: '1 cp toutes les 6h en cas de douleur/fièvre' },
              ],
            },
          ],
        },
        {
          id: 'demo-cs-2',
          numero_consultation: 'CS-EX-0013',
          date_consultation: '2026-10-29',
          type_consultation: 'prenatale',
          motif: 'Consultation prénatale du 3ème trimestre',
          diagnostic_principal: 'Grossesse évolutive de 32 SA sans complication',
          code_cim10: 'Z34.8',
          conduite_a_tenir: 'Continuer fer/folates, repos, RDV échographie du T3',
          patients: {
            nom: 'Ba',
            prenom: 'Aïssatou',
            ipp: 'PAT-2610-003',
            sexe: 'F',
            date_naissance: '2001-08-05',
          },
          prescriptions: [
            {
              id: 'ord-2',
              numero_ordonnance: 'ORD-EX-0013',
              lignes_prescriptions: [
                { id: 'l3', designation: 'Fer + Acide Folique', posologie: '1 comprimé par jour' },
              ],
            },
          ],
        },
        {
          id: 'demo-cs-3',
          numero_consultation: 'CS-EX-0014',
          date_consultation: '2026-10-28',
          type_consultation: 'specialiste',
          motif: 'Bilan de suivi annuel hypertension & diabète de type 2',
          diagnostic_principal: 'Hypertension artérielle essentielle grade 1 équilibrée',
          code_cim10: 'I10',
          conduite_a_tenir: 'Renouvellement Amlodipine 10mg, régime hyposodé, bilan lipidique dans 6 mois',
          patients: {
            nom: 'Ndiaye',
            prenom: 'Cheikh',
            ipp: 'PAT-2610-004',
            sexe: 'M',
            date_naissance: '1974-11-20',
          },
          prescriptions: [
            {
              id: 'ord-3',
              numero_ordonnance: 'ORD-EX-0014',
              lignes_prescriptions: [
                { id: 'l4', designation: 'Amlodipine 10mg', posologie: '1 comprimé le matin' },
                { id: 'l5', designation: 'Metformine 1000mg', posologie: '1 comprimé midi et soir au milieu des repas' },
              ],
            },
          ],
        },
        {
          id: 'demo-cs-4',
          numero_consultation: 'CS-EX-0015',
          date_consultation: '2026-10-28',
          type_consultation: 'pediatrique',
          motif: 'Toux quinteuse nocturne et rhinorrhée claire chez enfant de 5 ans',
          diagnostic_principal: 'Rhinopharyngite virale aiguë non compliquée',
          code_cim10: 'J00',
          conduite_a_tenir: 'Lavages de nez au sérum physiologique 4x/j, hydratation abondante',
          patients: {
            nom: 'Sow',
            prenom: 'Fatoumata',
            ipp: 'PAT-2610-002',
            sexe: 'F',
            date_naissance: '2021-03-14',
          },
          prescriptions: [
            {
              id: 'ord-4',
              numero_ordonnance: 'ORD-EX-0015',
              lignes_prescriptions: [
                { id: 'l6', designation: 'Sérum Physiologique unidoses', posologie: '1 dosette par narine 3 à 4 fois par jour' },
                { id: 'l7', designation: 'Paracétamol sirop 2.4%', posologie: '1 dose-poids toutes les 6 heures si T° > 38.5°C' },
              ],
            },
          ],
        },
      ]
      : [
        {
          id: 'demo-cs-1',
          numero_consultation: 'CS-EX-0012',
          date_consultation: '2026-10-30',
          type_consultation: 'generale',
          motif: 'Fièvre, céphalées, courbatures depuis 48h',
          diagnostic_principal: 'Accès palustre simple',
          code_cim10: 'B54',
          conduite_a_tenir: 'CTA 3 jours, paracétamol si fièvre > 38.5°C',
          patients: {
            nom: 'Diallo',
            prenom: 'Aminata',
            ipp: 'PAT-EX-001',
            sexe: 'F',
            date_naissance: '1992-04-15',
          },
          prescriptions: [
            {
              id: 'ord-1',
              numero_ordonnance: 'ORD-EX-0012',
              lignes_prescriptions: [
                { id: 'l1', designation: 'Artéméther/Luméfantrine 20/120mg', posologie: '4 cp/j pendant 3j' },
                { id: 'l2', designation: 'Paracétamol 1g comprimé', posologie: '1 cp toutes les 6h en cas de douleur/fièvre' },
              ],
            },
          ],
        },
        {
          id: 'demo-cs-2',
          numero_consultation: 'CS-EX-0013',
          date_consultation: '2026-10-29',
          type_consultation: 'prenatale',
          motif: 'Consultation prénatale du 3ème trimestre',
          diagnostic_principal: 'Grossesse évolutive de 32 SA sans complication',
          code_cim10: 'Z34.8',
          conduite_a_tenir: 'Continuer fer/folates, repos, RDV échographie du T3',
          patients: {
            nom: 'Ba',
            prenom: 'Aïssatou',
            ipp: 'PAT-EX-003',
            sexe: 'F',
            date_naissance: '2001-08-05',
          },
          prescriptions: [
            {
              id: 'ord-2',
              numero_ordonnance: 'ORD-EX-0013',
              lignes_prescriptions: [
                { id: 'l3', designation: 'Fer + Acide Folique', posologie: '1 comprimé par jour' },
              ],
            },
          ],
        },
      ]

  const typeLabels: Record<string, string> = {
    generale: 'Médecine Générale',
    urgence: 'Urgence',
    prenatale: 'CPN / Prénatale',
    pediatrique: 'Pédiatrie',
    specialiste: 'Spécialiste',
  }

  return (
    <div className="space-y-6">
      {/* Entête */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black font-heading text-foreground">
            {activeView === 'rdv' ? 'Rendez-vous Espace Patient' : 'Consultations Médicales & Ordonnances'}
          </h2>
          <p className="text-xs text-foreground-muted">
            {activeView === 'rdv'
              ? 'Gestion des créneaux de consultation pris en ligne par les patients et suivi des convocations.'
              : 'Diagnostics cliniques (CIM-10), examens médicaux et génération d’ordonnances.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeView === 'rdv' ? (
            <Link
              href="/espace-patient"
              target="_blank"
              className="px-4 py-2 rounded-xl border border-primary text-primary hover:bg-primary hover:text-white text-xs font-bold transition-all flex items-center gap-1.5"
            >
              <span>Voir le Portail Patient</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <NouvelleConsultationModal patients={patients || []} services={services || []} />
          )}
        </div>
      </div>

      {/* Sélecteur de vue : Consultations Réalisées vs Rendez-vous en Ligne */}
      <div className="flex items-center gap-2 border-b border-surface-border pb-3 flex-wrap">
        <Link
          href={`/consultations?view=consultations${selectedType !== 'tous' ? `&type=${selectedType}` : ''}`}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${activeView !== 'rdv'
              ? 'bg-primary text-white shadow-xs'
              : 'text-foreground-muted hover:text-foreground bg-surface border border-surface-border'
            }`}
        >
          <Stethoscope className="w-4 h-4" />
          <span>Consultations Médicales ({consultationsAffichees.length})</span>
        </Link>

        <Link
          href={`/consultations?view=rdv`}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${activeView === 'rdv'
              ? 'bg-primary text-white shadow-xs'
              : 'text-foreground-muted hover:text-foreground bg-surface border border-surface-border'
            }`}
        >
          <CalendarCheck className="w-4 h-4" />
          <span>Rendez-vous Espace Patient ({rdvAffiches.length})</span>
        </Link>
      </div>

      {/* ================= VUE RENDEZ-VOUS ================= */}
      {activeView === 'rdv' ? (
        <div className="space-y-4">
          {!aDesRdvReels && (
            <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 rounded-2xl text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  <strong>Exemples en filigrane :</strong> Les réservations ci-dessous illustrent le flux patient en ligne. Dès qu’un patient prend RDV sur l’Espace Patient, son billet apparaîtra directement ici en temps réel.
                </span>
              </div>
            </div>
          )}

          <div className="space-y-4">
            {rdvAffiches.map((rdv: any) => {
              const statut = rdv.statut || 'confirme'
              return (
                <div
                  key={rdv.id}
                  className={`rounded-3xl border border-surface-border p-4 sm:p-5 shadow-xs transition-all ${!aDesRdvReels
                      ? 'opacity-85 bg-amber-500/5 hover:bg-amber-500/10'
                      : 'bg-surface hover:border-primary/40'
                    }`}
                >
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-surface-border/60">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                        <CalendarCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">
                            {rdv.numero_rdv}
                          </span>
                          <h4 className="font-bold text-foreground text-sm sm:text-base">
                            {rdv.nom_patient}
                          </h4>
                          {!aDesRdvReels && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                              Exemple
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-foreground-muted flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3 text-primary" />
                            {rdv.telephone}
                          </span>
                          <span>•</span>
                          <span className="font-medium text-foreground">
                            {rdv.specialite}
                          </span>
                          {rdv.praticien_nom && (
                            <>
                              <span>•</span>
                              <span className="text-primary font-semibold">{rdv.praticien_nom}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <RdvCliniqueActions
                        rdvId={rdv.id}
                        statutActuel={statut}
                        isExempleFiligrane={!aDesRdvReels}
                      />
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-2.5 rounded-xl bg-background/60 border border-surface-border/40 space-y-0.5">
                      <span className="text-[10px] uppercase font-bold text-foreground-muted flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-primary" />
                        Date & Créneau
                      </span>
                      <p className="font-bold text-foreground">
                        {new Date(rdv.date_rdv).toLocaleDateString('fr-FR', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </p>
                      <p className="text-foreground-muted flex items-center gap-1 text-[11px]">
                        <Clock className="w-3 h-3 text-primary" />
                        {rdv.creneau_horaire}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-xl bg-background/60 border border-surface-border/40 space-y-0.5">
                      <span className="text-[10px] uppercase font-bold text-foreground-muted flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-primary" />
                        Couverture & Prise en Charge
                      </span>
                      <p className="font-bold text-foreground capitalize">
                        {rdv.type_couverture === 'direct'
                          ? 'Paiement Direct (Caisse)'
                          : rdv.type_couverture === 'ipm'
                            ? `IPM : ${rdv.nom_assurance || 'Régime Tiers'}`
                            : rdv.type_couverture === 'cmu'
                              ? 'CMU Sénégal'
                              : `Assurance : ${rdv.nom_assurance || 'Privée'}`}
                      </p>
                      {rdv.numero_assure && (
                        <p className="text-foreground-muted text-[11px] font-mono">
                          N° Assuré : {rdv.numero_assure}
                        </p>
                      )}
                    </div>

                    <div className="p-2.5 rounded-xl bg-background/60 border border-surface-border/40 space-y-0.5">
                      <span className="text-[10px] uppercase font-bold text-foreground-muted flex items-center gap-1">
                        <FileText className="w-3 h-3 text-primary" />
                        Motif Déclaré
                      </span>
                      <p className="text-foreground font-medium line-clamp-2">
                        {rdv.motif || 'Aucun motif renseigné par le patient.'}
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        /* ================= VUE CONSULTATIONS MÉDICALES ================= */
        <>
          {/* Bannière filigrane sans impact */}
          {!aDesConsultationsReelles && (
            <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 rounded-2xl text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  <strong>Exemples en filigrane :</strong> Votre établissement ne compte aucune consultation pour le moment. Les données ci-dessous sont présentées à titre indicatif et sans impact. Cliquez sur « Nouvelle Consultation » pour enregistrer votre premier diagnostic réel.
                </span>
              </div>
            </div>
          )}

          {/* Barre de filtres */}
          <div className="bg-surface p-4 rounded-2xl border border-surface-border shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-foreground-muted flex items-center gap-1.5 mr-1">
                <Filter className="w-3.5 h-3.5" />
                Types :
              </span>
              {['tous', 'generale', 'urgence', 'prenatale', 'pediatrique'].map((t) => (
                <Link
                  key={t}
                  href={`/consultations?type=${t}${patientId ? `&patient_id=${patientId}` : ''}`}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${selectedType === t
                      ? 'bg-primary text-white shadow-xs'
                      : 'bg-surface-border/40 text-foreground-muted hover:bg-surface-border hover:text-foreground'
                    }`}
                >
                  {t === 'tous' ? 'Toutes' : typeLabels[t] || t}
                </Link>
              ))}
            </div>

            {patientId && (
              <Link
                href="/consultations"
                className="text-xs text-primary font-bold hover:underline self-center"
              >
                ✕ Réinitialiser le filtre patient
              </Link>
            )}
          </div>

          {error && (
            <div className="p-4 bg-danger/10 border border-danger/20 text-danger rounded-2xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Liste des Consultations */}
          <div className="space-y-4">
            {consultationsAffichees.map((c: any) => {
              const pat = c.patients
              const ord = c.prescriptions?.[0]
              const lignes = ord?.lignes_prescriptions || []

              return (
                <div
                  key={c.id}
                  className={`rounded-3xl border border-surface-border p-4 sm:p-5 shadow-xs transition-all ${!aDesConsultationsReelles
                      ? 'opacity-70 bg-amber-500/5 hover:bg-amber-500/10'
                      : 'bg-surface hover:border-primary/40'
                    }`}
                >
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-surface-border/60">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold font-mono text-xs shrink-0">
                        <Stethoscope className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-foreground text-sm sm:text-base">
                            {pat ? `${pat.nom} ${pat.prenom}` : 'Patient non rattaché'}
                          </h4>
                          {pat?.ipp && (
                            <span className="font-mono text-xs text-primary font-bold bg-primary/5 px-2 py-0.5 rounded-md">
                              {pat.ipp}
                            </span>
                          )}
                          {!aDesConsultationsReelles && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                              Exemple
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-foreground-muted flex items-center gap-2 mt-0.5">
                          <Calendar className="w-3.5 h-3.5" />
                          {new Date(c.date_consultation || c.created_at).toLocaleDateString('fr-FR', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                          })}
                          <span>•</span>
                          <span className="capitalize font-medium text-foreground">
                            {typeLabels[c.type_consultation] || c.type_consultation}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <ConsultationRowActions
                        consultation={c}
                        isExempleFiligrane={!aDesConsultationsReelles}
                        role={userRole}
                      />
                    </div>
                  </div>

                  {/* Contenu Diagnostic & Motif */}
                  <div className="mt-3.5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-foreground-muted uppercase tracking-wider">
                        Motif de Consultation
                      </p>
                      <p className="text-foreground font-medium bg-background/50 p-2.5 rounded-xl border border-surface-border/40">
                        {c.motif}
                      </p>

                      {c.diagnostic_principal && (
                        <div className="pt-1 flex items-center gap-2">
                          <span className="font-bold text-foreground">Diagnostic :</span>
                          <span className="font-semibold text-primary">{c.diagnostic_principal}</span>
                          {c.code_cim10 && (
                            <span className="font-mono text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                              CIM-10 : {c.code_cim10}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-foreground-muted uppercase tracking-wider">
                        Conduite à Tenir & Prescription
                      </p>
                      <p className="text-foreground-muted bg-background/50 p-2.5 rounded-xl border border-surface-border/40">
                        {c.conduite_a_tenir || 'Aucune consigne spécifique renseignée.'}
                      </p>

                      {lignes.length > 0 && (
                        <div className="pt-1 text-[11px] text-foreground flex items-center gap-1.5 flex-wrap">
                          <Pill className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span className="font-bold">Prescription :</span>
                          {lignes.map((l: any, idx: number) => (
                            <span key={l.id || idx} className="bg-surface-border/50 px-2 py-0.5 rounded text-[10px]">
                              {l.designation} {l.posologie ? `(${l.posologie})` : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
