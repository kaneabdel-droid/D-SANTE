import Link from 'next/link'
import { DownloadOrdonnanceButton } from '@/components/DownloadOrdonnanceButton'
import { PrendreRdvModal } from './PrendreRdvModal'
import { MesRendezVousClient } from './MesRendezVousClient'
import {
  getSpecialistesDisponibles,
  rechercherRendezVousPatient,
  SpecialisteInfo,
} from './actions'
import {
  HeartPulse,
  Search,
  Pill,
  Calendar,
  Clock,
  ShieldCheck,
  FileText,
  ArrowRight,
  Stethoscope,
  Sparkles,
  Users,
  Award,
  CheckCircle2,
  CalendarCheck,
  Phone,
  Filter,
} from 'lucide-react'

export default async function EspacePatientPage(props: {
  searchParams: Promise<{
    tab?: string
    specialite?: string
    q?: string
    ipp?: string
    tel?: string
  }>
}) {
  const searchParams = await props.searchParams
  const activeTab = searchParams.tab || 'specialistes'
  const specialiteFiltre = searchParams.specialite || 'tous'
  const ippRecherche = searchParams.ipp || ''
  const searchQ = searchParams.q || searchParams.tel || ''

  // Données chargées en parallèle selon l'onglet actif
  const [specialistes, rdvTrouves] = await Promise.all([
    getSpecialistesDisponibles(specialiteFiltre),
    searchQ ? rechercherRendezVousPatient(searchQ) : Promise.resolve([]),
  ])

  // Résultat démo d'ordonnance si recherche IPP renseignée
  const ordonnanceTrouvee =
    ippRecherche.trim().length > 0
      ? {
          ipp: ippRecherche,
          patientNom: 'Diallo Aminata',
          medecin: 'Dr. Cheikh Anta Diop',
          date: '30 Octobre 2026',
          numeroOrdonnance: 'ORD-2610-0012',
          medicaments: [
            {
              nom: 'Artéméther / Luméfantrine 20/120mg',
              posologie: '4 comprimés par jour pendant 3 jours au cours des repas',
            },
            {
              nom: 'Paracétamol 1000mg comprimé',
              posologie: '1 comprimé toutes les 6 heures en cas de fièvre > 38.5°C',
            },
          ],
          instructions:
            'Repos strict, boire abondamment de l’eau. Revenir en consultation si persistance de la fièvre après 72h.',
        }
      : null

  const categoriesSpecialites = [
    { id: 'tous', label: 'Toutes les Spécialités' },
    { id: 'chirurgie', label: 'Chirurgie' },
    { id: 'pédiatrie', label: 'Pédiatrie' },
    { id: 'gynécologie', label: 'Gynécologie' },
    { id: 'cardiologie', label: 'Cardiologie' },
    { id: 'médecine générale', label: 'Médecine Générale' },
    { id: 'ophtalmologie', label: 'Ophtalmologie' },
    { id: 'dermatologie', label: 'Dermatologie' },
    { id: 'maternité', label: 'Maternité' },
  ]

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Header Portail */}
      <header className="bg-surface border-b border-surface-border sticky top-0 z-30 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-white shadow-xs">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div>
              <span className="font-black font-heading text-foreground">D-SANTÉ</span>
              <span className="text-[10px] text-primary font-bold ml-1.5 uppercase">Espace Patient</span>
            </div>
          </Link>

          {/* Navigation Rapide Onglets */}
          <nav className="hidden md:flex items-center gap-1 bg-background p-1 rounded-2xl border border-surface-border">
            <Link
              href="/espace-patient?tab=specialistes"
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'specialistes'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-foreground-muted hover:text-foreground'
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>Spécialistes & RDV</span>
            </Link>

            <Link
              href="/espace-patient?tab=mes-rdv"
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'mes-rdv'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-foreground-muted hover:text-foreground'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Mes Rendez-vous</span>
            </Link>

            <Link
              href="/espace-patient?tab=ordonnances"
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'ordonnances'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-foreground-muted hover:text-foreground'
              }`}
            >
              <Pill className="w-3.5 h-3.5" />
              <span>Mes Ordonnances</span>
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <PrendreRdvModal buttonText="Prendre RDV" variant="emerald" />

            <Link
              href="/login"
              className="text-xs font-bold text-foreground-muted hover:text-foreground px-3 py-1.5 rounded-xl border border-surface-border transition-colors hidden sm:inline-flex"
            >
              Accès Professionnel
            </Link>
          </div>
        </div>

        {/* Navigation Mobile Onglets */}
        <div className="md:hidden flex items-center justify-around border-t border-surface-border bg-surface px-2 py-1.5 text-xs">
          <Link
            href="/espace-patient?tab=specialistes"
            className={`flex-1 text-center py-2 rounded-xl font-bold flex flex-col items-center gap-1 ${
              activeTab === 'specialistes' ? 'bg-primary/10 text-primary' : 'text-foreground-muted'
            }`}
          >
            <Stethoscope className="w-4 h-4" />
            <span className="text-[10px]">Spécialistes</span>
          </Link>
          <Link
            href="/espace-patient?tab=mes-rdv"
            className={`flex-1 text-center py-2 rounded-xl font-bold flex flex-col items-center gap-1 ${
              activeTab === 'mes-rdv' ? 'bg-primary/10 text-primary' : 'text-foreground-muted'
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            <span className="text-[10px]">Mes RDV</span>
          </Link>
          <Link
            href="/espace-patient?tab=ordonnances"
            className={`flex-1 text-center py-2 rounded-xl font-bold flex flex-col items-center gap-1 ${
              activeTab === 'ordonnances' ? 'bg-primary/10 text-primary' : 'text-foreground-muted'
            }`}
          >
            <Pill className="w-4 h-4" />
            <span className="text-[10px]">Ordonnances</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl w-full mx-auto px-4 py-8 sm:py-10 space-y-8 flex-1">
        {/* ===================== ONGLET 1 : SPÉCIALISTES & PRISE DE RDV ===================== */}
        {activeTab === 'specialistes' && (
          <div className="space-y-8 animate-in fade-in">
            {/* Bannière d'accueil */}
            <div className="relative rounded-3xl bg-gradient-to-br from-primary/15 via-primary/5 to-surface p-6 sm:p-10 border border-primary/20 overflow-hidden shadow-xs">
              <div className="max-w-2xl space-y-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  Prise de Rendez-vous en Ligne Sans Attente
                </div>
                <h1 className="text-2xl sm:text-4xl font-black font-heading text-foreground">
                  Consultez nos Spécialistes Médicaux
                </h1>
                <p className="text-xs sm:text-sm text-foreground-muted leading-relaxed">
                  Vérifiez les jours et horaires de consultation de nos médecins, chirurgiens et pédiatres.
                  Réservez instantanément votre créneau avec confirmation par billet officiel.
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-4 text-xs font-semibold text-foreground-muted">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Paiement direct, IPM ou CMU
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Billet officiel imprimable
                  </span>
                </div>
              </div>
            </div>

            {/* Filtres par spécialité */}
            <div className="bg-surface p-4 rounded-3xl border border-surface-border shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground-muted flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-primary" />
                  Filtrer par discipline médicale :
                </span>
                <span className="text-xs text-foreground-muted">
                  {specialistes.length} spécialiste{specialistes.length > 1 ? 's' : ''} disponible{specialistes.length > 1 ? 's' : ''}
                </span>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
                {categoriesSpecialites.map((cat) => {
                  const isActive = specialiteFiltre === cat.id
                  return (
                    <Link
                      key={cat.id}
                      href={`/espace-patient?tab=specialistes&specialite=${cat.id}`}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                        isActive
                          ? 'bg-primary text-white shadow-xs'
                          : 'bg-background hover:bg-surface-hover text-foreground-muted hover:text-foreground border border-surface-border'
                      }`}
                    >
                      {cat.label}
                    </Link>
                  )
                })}
              </div>
            </div>

            {/* Grille des spécialistes disponibles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {specialistes.map((spec) => (
                <div
                  key={spec.id}
                  className="bg-surface rounded-3xl border border-surface-border p-6 shadow-xs hover:border-primary/40 hover:shadow-md transition-all flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-4">
                    {/* Entête spécialiste */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold text-base font-heading shrink-0">
                          <Stethoscope className="w-6 h-6" />
                        </div>
                        <div>
                          <h3 className="font-bold text-foreground text-base sm:text-lg">{spec.nom}</h3>
                          <p className="text-xs font-semibold text-primary">{spec.specialite}</p>
                        </div>
                      </div>

                      {/* Badge disponibilité */}
                      <span
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 uppercase tracking-wider ${
                          spec.enGardeAujourdhui
                            ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                            : 'bg-primary/10 text-primary border border-primary/20'
                        }`}
                      >
                        {spec.badge || (spec.enGardeAujourdhui ? 'En Garde' : 'Sur RDV')}
                      </span>
                    </div>

                    {/* Description */}
                    {spec.description && (
                      <p className="text-xs text-foreground-muted leading-relaxed line-clamp-2">
                        {spec.description}
                      </p>
                    )}

                    {/* Jours & Heures de consultation */}
                    <div className="p-3.5 rounded-2xl bg-background border border-surface-border/60 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-foreground-muted flex items-center gap-1.5 font-medium">
                          <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                          Jours de consultation :
                        </span>
                        <span className="font-bold text-foreground">
                          {spec.joursConsultation.join(', ')}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-foreground-muted flex items-center gap-1.5 font-medium">
                          <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                          Horaires :
                        </span>
                        <span className="font-bold text-emerald-600">{spec.horaires}</span>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-surface-border/50">
                        <span className="text-foreground-muted font-medium">Tarif indicatif :</span>
                        <span className="font-mono font-bold text-foreground">
                          {spec.tarifIndicatif.toLocaleString('fr-FR')} FCFA
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bouton de réservation directe */}
                  <div className="pt-2">
                    <PrendreRdvModal
                      specialisteInitial={spec}
                      buttonText={`Prendre RDV avec ${spec.nom.split(' ')[1] || spec.nom}`}
                      variant="primary"
                      buttonClassName="w-full py-3 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-md shadow-primary/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Bannière de RDV Express sans préférence de praticien */}
            <div className="rounded-3xl bg-surface p-6 sm:p-8 border border-surface-border shadow-xs flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="space-y-1.5 text-center sm:text-left">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 text-[10px] font-bold uppercase">
                  Sans Préférence de Praticien
                </span>
                <h3 className="text-lg font-bold text-foreground">
                  Besoin d&apos;une consultation médicale rapide ?
                </h3>
                <p className="text-xs text-foreground-muted max-w-lg">
                  Prenez un rendez-vous généraliste ou urgent. Notre accueil médical vous attribuera le premier praticien disponible.
                </p>
              </div>

              <PrendreRdvModal
                buttonText="Prendre RDV Rapide"
                variant="emerald"
                buttonClassName="px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-600/20 transition-all shrink-0 flex items-center gap-2 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* ===================== ONGLET 2 : MES RENDEZ-VOUS ===================== */}
        {activeTab === 'mes-rdv' && (
          <div className="space-y-8 animate-in fade-in">
            <div className="text-center space-y-2 max-w-xl mx-auto">
              <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider">
                Suivi de vos réservations
              </span>
              <h1 className="text-2xl sm:text-4xl font-black font-heading text-foreground">
                Consultez vos Rendez-vous
              </h1>
              <p className="text-xs sm:text-sm text-foreground-muted">
                Retrouvez votre convocation médicale, imprimez votre billet de passage et visualisez le statut de votre consultation.
              </p>
            </div>

            <MesRendezVousClient initialRdv={rdvTrouves} initialQuery={searchQ} />
          </div>
        )}

        {/* ===================== ONGLET 3 : MES ORDONNANCES ===================== */}
        {activeTab === 'ordonnances' && (
          <div className="space-y-8 animate-in fade-in max-w-3xl mx-auto">
            {/* Titre & Introduction */}
            <div className="text-center space-y-2">
              <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider">
                Portail Santé Patient Sécurisé
              </span>
              <h1 className="text-2xl sm:text-4xl font-black font-heading text-foreground">
                Consultez vos Ordonnances Médicales
              </h1>
              <p className="text-xs sm:text-sm text-foreground-muted max-w-lg mx-auto">
                Accédez à vos prescriptions médicales en saisissant votre Identifiant Permanent de Patient (IPP).
              </p>
            </div>

            {/* Formulaire de recherche d'ordonnance */}
            <div className="bg-surface p-6 rounded-3xl border border-surface-border shadow-xs">
              <form method="get" className="space-y-4">
                <input type="hidden" name="tab" value="ordonnances" />
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    Votre Identifiant Patient Unique (IPP)
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
                    <input
                      type="text"
                      name="ipp"
                      defaultValue={ippRecherche}
                      required
                      placeholder="ex: PAT-2610-001"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-surface-border bg-background text-sm font-mono text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                  <span className="text-[11px] text-foreground-muted mt-1 block">
                    Votre numéro IPP figure sur votre ticket de caisse, carnet de santé ou ordonnance papier.
                  </span>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-primary text-white font-bold text-xs sm:text-sm hover:bg-primary-hover shadow-md shadow-primary/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Accéder à mes Ordonnances</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>

            {/* Affichage de l'ordonnance si trouvée */}
            {ordonnanceTrouvee && (
              <div className="bg-surface rounded-3xl p-6 sm:p-8 border-2 border-primary/30 shadow-lg space-y-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-surface-border pb-4">
                  <div>
                    <span className="text-[11px] font-mono text-primary font-bold">
                      {ordonnanceTrouvee.numeroOrdonnance}
                    </span>
                    <h3 className="text-lg font-bold text-foreground">
                      Ordonnance de {ordonnanceTrouvee.patientNom}
                    </h3>
                    <p className="text-xs text-foreground-muted">
                      Prescrite le {ordonnanceTrouvee.date} par {ordonnanceTrouvee.medecin}
                    </p>
                  </div>

                  <DownloadOrdonnanceButton
                    variant="primary"
                    size="md"
                    data={{
                      structureNom: 'D-Santé Médical',
                      medecinNom: ordonnanceTrouvee.medecin,
                      patientNom: ordonnanceTrouvee.patientNom,
                      patientPrenom: '',
                      patientIpp: ordonnanceTrouvee.ipp,
                      datePrescription: ordonnanceTrouvee.date,
                      lignes: ordonnanceTrouvee.medicaments.map((m) => ({
                        medicamentNom: m.nom,
                        posologie: m.posologie,
                        dureeJours: 5,
                      })),
                      notes: ordonnanceTrouvee.instructions,
                    }}
                  />
                </div>

                {/* Médicaments */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground-muted flex items-center gap-1.5">
                    <Pill className="w-4 h-4 text-primary" />
                    Prescriptions Médicamenteuses :
                  </h4>

                  <div className="space-y-2">
                    {ordonnanceTrouvee.medicaments.map((m, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-2xl bg-background border border-surface-border/60 text-xs space-y-1"
                      >
                        <span className="font-bold text-foreground text-sm block">
                          {idx + 1}. {m.nom}
                        </span>
                        <span className="text-foreground-muted font-medium">
                          Posologie : {m.posologie}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Consignes */}
                <div className="p-4 rounded-2xl bg-primary/5 border border-primary/20 text-xs space-y-1">
                  <span className="font-bold text-primary block">Conseils du Praticien :</span>
                  <p className="text-foreground-muted leading-relaxed">
                    {ordonnanceTrouvee.instructions}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="py-6 border-t border-surface-border bg-surface text-center text-xs text-foreground-muted">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} Demba Solution • D-SANTÉ. Espace Patient & Prise de RDV.</p>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-foreground transition-colors">Accueil</Link>
            <Link href="/espace-patient?tab=specialistes" className="hover:text-foreground transition-colors">Spécialistes</Link>
            <Link href="/espace-patient?tab=mes-rdv" className="hover:text-foreground transition-colors">Mes Rendez-vous</Link>
            <Link href="/login" className="hover:text-foreground transition-colors">Espace Praticien</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
