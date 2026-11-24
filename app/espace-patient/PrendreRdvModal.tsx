'use client'

import { useState } from 'react'
import {
  Calendar,
  Clock,
  CheckCircle2,
  X,
  Stethoscope,
  Phone,
  User,
  ShieldCheck,
  FileText,
  Printer,
  Sparkles,
  AlertCircle,
  Building,
  CreditCard,
  Check,
} from 'lucide-react'
import { creerRendezVous, SpecialisteInfo, RendezVousItem } from './actions'

interface PrendreRdvModalProps {
  specialisteInitial?: SpecialisteInfo | null
  specialiteInitiale?: string
  buttonText?: string
  buttonClassName?: string
  variant?: 'primary' | 'emerald' | 'outline'
  onRdvCree?: (rdv: RendezVousItem) => void
}

export function PrendreRdvModal({
  specialisteInitial,
  specialiteInitiale,
  buttonText = 'Prendre Rendez-vous',
  buttonClassName,
  variant = 'emerald',
  onRdvCree,
}: PrendreRdvModalProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rdvConfirme, setRdvConfirme] = useState<RendezVousItem | null>(null)

  // Form state
  const [nom, setNom] = useState('')
  const [telephone, setTelephone] = useState('')
  const [email, setEmail] = useState('')
  const [specialite, setSpecialite] = useState(specialiteInitiale || specialisteInitial?.specialite || 'Médecine Générale')
  const [praticienNom, setPraticienNom] = useState(specialisteInitial?.nom || '')
  const [praticienId, setPraticienId] = useState(specialisteInitial?.id || '')
  const [couverture, setCouverture] = useState<'direct' | 'ipm' | 'cmu' | 'assurance'>('direct')
  const [nomIpm, setNomIpm] = useState('')
  const [numeroAssure, setNumeroAssure] = useState('')
  const [dateSouhaitee, setDateSouhaitee] = useState('')
  const [creneau, setCreneau] = useState('09:00 - 12:00 (Matinée)')
  const [motif, setMotif] = useState('')
  const [ipp, setIpp] = useState('')

  const handleOpen = () => {
    setIsSuccess(false)
    setError(null)
    setRdvConfirme(null)
    if (specialisteInitial) {
      setSpecialite(specialisteInitial.specialite)
      setPraticienNom(specialisteInitial.nom)
      setPraticienId(specialisteInitial.id)
    } else if (specialiteInitiale) {
      setSpecialite(specialiteInitiale)
    }
    setIsOpen(true)
  }

  const handleClose = () => {
    setIsOpen(false)
    setIsSuccess(false)
    setError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const formData = new FormData()
    formData.set('nom_patient', nom)
    formData.set('telephone', telephone)
    formData.set('email', email)
    formData.set('specialite', specialite)
    formData.set('praticien_nom', praticienNom)
    formData.set('praticien_id', praticienId)
    formData.set('date_rdv', dateSouhaitee)
    formData.set('creneau_horaire', creneau)
    formData.set('type_couverture', couverture)
    formData.set('nom_assurance', nomIpm)
    formData.set('numero_assure', numeroAssure)
    formData.set('motif', motif)
    formData.set('ipp_patient', ipp)

    const res = await creerRendezVous(formData)
    setLoading(false)

    if (res.error) {
      setError(res.error)
      return
    }

    if (res.rdv) {
      setRdvConfirme(res.rdv)
      setIsSuccess(true)
      if (onRdvCree) {
        onRdvCree(res.rdv)
      }
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const btnStyle = buttonClassName || (
    variant === 'emerald'
      ? 'px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all shrink-0 flex items-center gap-2 cursor-pointer'
      : variant === 'outline'
        ? 'px-4 py-2 rounded-xl border border-primary text-primary hover:bg-primary hover:text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer'
        : 'px-5 py-3 rounded-2xl bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-md shadow-primary/20 transition-all shrink-0 flex items-center gap-2 cursor-pointer'
  )

  return (
    <>
      <button type="button" onClick={handleOpen} className={btnStyle}>
        <Calendar className="w-4 h-4" />
        <span>{buttonText}</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <div className="relative w-full max-w-lg bg-surface rounded-3xl border border-surface-border shadow-2xl p-6 sm:p-8 max-h-[92vh] overflow-y-auto my-auto text-left">
            <button
              onClick={handleClose}
              className="absolute top-5 right-5 p-2 rounded-xl text-foreground-muted hover:text-foreground hover:bg-black/5 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {!isSuccess ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 text-[10px] font-bold uppercase">
                    <Sparkles className="w-3 h-3" />
                    <span>Prise de Rendez-vous en Ligne</span>
                  </div>
                  <h3 className="text-xl font-black font-heading text-foreground">
                    Planifier votre consultation
                  </h3>
                  <p className="text-xs text-foreground-muted">
                    Réservez votre créneau avec nos praticiens. Vous recevrez une confirmation immédiate.
                  </p>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-danger/10 border border-danger/20 text-xs font-semibold text-danger flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Spécialiste présélectionné */}
                {praticienNom && (
                  <div className="p-3 rounded-2xl bg-primary/5 border border-primary/20 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center font-bold text-xs shrink-0">
                      Dr
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-bold text-primary uppercase block">Médecin sélectionné</span>
                      <p className="text-xs font-bold text-foreground truncate">{praticienNom}</p>
                      <p className="text-[11px] text-foreground-muted truncate">{specialite}</p>
                    </div>
                  </div>
                )}

                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-foreground mb-1">
                      Nom et Prénom du Patient <span className="text-danger">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
                      <input
                        type="text"
                        required
                        value={nom}
                        onChange={(e) => setNom(e.target.value)}
                        placeholder="ex: Aminata Diallo"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-surface-border bg-background text-xs sm:text-sm text-foreground focus:border-primary focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-foreground mb-1">
                        Téléphone / WhatsApp <span className="text-danger">*</span>
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
                        <input
                          type="tel"
                          required
                          value={telephone}
                          onChange={(e) => setTelephone(e.target.value)}
                          placeholder="ex: +221 77 123 45 67"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-surface-border bg-background text-xs sm:text-sm text-foreground focus:border-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-foreground mb-1">
                        Identifiant IPP (optionnel)
                      </label>
                      <input
                        type="text"
                        value={ipp}
                        onChange={(e) => setIpp(e.target.value)}
                        placeholder="ex: PAT-2611-001"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border bg-background text-xs sm:text-sm text-foreground font-mono focus:border-primary focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-foreground mb-1">
                        Spécialité / Service <span className="text-danger">*</span>
                      </label>
                      <select
                        value={specialite}
                        onChange={(e) => {
                          setSpecialite(e.target.value)
                          // Si l'utilisateur change la spécialité manuellement, vider le praticien pré-sélectionné
                          if (specialisteInitial && e.target.value !== specialisteInitial.specialite) {
                            setPraticienNom('')
                            setPraticienId('')
                          }
                        }}
                        className="w-full px-3 py-2.5 rounded-xl border border-surface-border bg-background text-xs sm:text-sm text-foreground focus:border-primary focus:outline-none"
                      >
                        <option value="Médecine Générale">Médecine Générale</option>
                        <option value="Pédiatrie & Néonatalogie">Pédiatrie & Néonatalogie</option>
                        <option value="Gynécologie & Obstétrique">Gynécologie & Obstétrique</option>
                        <option value="Cardiologie & Hypertension">Cardiologie & Hypertension</option>
                        <option value="Chirurgie Générale & Viscérale">Chirurgie Générale & Viscérale</option>
                        <option value="Ophtalmologie Médicale">Ophtalmologie Médicale</option>
                        <option value="Dermatologie & Vénérologie">Dermatologie & Vénérologie</option>
                        <option value="Maternité & Suivi Prénatal">Maternité & Suivi Prénatal</option>
                        <option value="Soins Infirmiers & Pansements">Soins Infirmiers & Pansements</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-foreground mb-1">
                        Prise en charge
                      </label>
                      <select
                        value={couverture}
                        onChange={(e) => setCouverture(e.target.value as any)}
                        className="w-full px-3 py-2.5 rounded-xl border border-surface-border bg-background text-xs sm:text-sm text-foreground focus:border-primary focus:outline-none"
                      >
                        <option value="direct">Règlement Direct (Caisse / Wave)</option>
                        <option value="ipm">Assurance / IPM (Tiers-Payant)</option>
                        <option value="cmu">Couverture Maladie Universelle (CMU)</option>
                      </select>
                    </div>
                  </div>

                  {couverture !== 'direct' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl bg-surface-hover/70 border border-surface-border">
                      <div>
                        <label className="block text-[11px] font-bold text-foreground mb-1">
                          Organisme / Compagnie
                        </label>
                        <input
                          type="text"
                          required
                          value={nomIpm}
                          onChange={(e) => setNomIpm(e.target.value)}
                          placeholder="ex: IPM Sonatel, ASKIA, AXA..."
                          className="w-full px-3 py-2 rounded-xl border border-surface-border bg-background text-xs text-foreground focus:border-primary focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-foreground mb-1">
                          N° d&apos;assuré / Matricule
                        </label>
                        <input
                          type="text"
                          value={numeroAssure}
                          onChange={(e) => setNumeroAssure(e.target.value)}
                          placeholder="ex: ASS-8840-SN"
                          className="w-full px-3 py-2 rounded-xl border border-surface-border bg-background text-xs text-foreground font-mono focus:border-primary focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-foreground mb-1">
                        Date souhaitée <span className="text-danger">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={dateSouhaitee}
                        onChange={(e) => setDateSouhaitee(e.target.value)}
                        min={new Date().toISOString().split('T')[0]}
                        className="w-full px-3 py-2.5 rounded-xl border border-surface-border bg-background text-xs sm:text-sm text-foreground focus:border-primary focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-foreground mb-1">
                        Créneau horaire
                      </label>
                      <select
                        value={creneau}
                        onChange={(e) => setCreneau(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-surface-border bg-background text-xs sm:text-sm text-foreground focus:border-primary focus:outline-none"
                      >
                        <option value="08:30 - 12:00 (Matinée)">08:30 - 12:00 (Matinée)</option>
                        <option value="14:30 - 17:30 (Après-midi)">14:30 - 17:30 (Après-midi)</option>
                        <option value="18:00 - 20:30 (Soirée)">18:00 - 20:30 (Soirée)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-foreground mb-1">
                      Motif de consultation (optionnel)
                    </label>
                    <textarea
                      rows={2}
                      value={motif}
                      onChange={(e) => setMotif(e.target.value)}
                      placeholder="ex: Fièvre persistante depuis 48h, bilan de santé, suivi pédiatrique..."
                      className="w-full px-3.5 py-2 rounded-xl border border-surface-border bg-background text-xs text-foreground focus:border-primary focus:outline-none resize-none"
                    />
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-end gap-2 border-t border-surface-border">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2.5 rounded-xl border border-surface-border text-xs font-bold text-foreground-muted hover:text-foreground cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? (
                      <span>Confirmation en cours...</span>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Confirmer mon Rendez-vous</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-5 text-center py-2">
                <div className="w-14 h-14 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 className="w-8 h-8" />
                </div>

                <div className="space-y-1">
                  <h3 className="text-xl font-black font-heading text-foreground">
                    Rendez-vous Confirmé avec Succès !
                  </h3>
                  <p className="text-xs text-foreground-muted max-w-sm mx-auto">
                    Votre créneau a été enregistré dans le planning médical. Présentez ce ticket à l&apos;accueil lors de votre arrivée.
                  </p>
                </div>

                {/* Billet de RDV imprimable */}
                <div id="billet-rdv-print" className="p-5 rounded-3xl bg-background border-2 border-emerald-500/30 text-left space-y-3 text-xs shadow-xs">
                  <div className="flex justify-between items-center pb-2.5 border-b border-surface-border">
                    <div>
                      <span className="text-[10px] text-foreground-muted uppercase font-bold tracking-wider block">Numéro de Ticket RDV</span>
                      <span className="font-mono font-black text-emerald-600 text-base">{rdvConfirme?.numero_rdv}</span>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 text-[10px] font-bold uppercase">
                      Confirmé
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                    <div>
                      <span className="text-[10px] text-foreground-muted block">Patient</span>
                      <span className="font-bold text-foreground">{rdvConfirme?.nom_patient}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-foreground-muted block">Téléphone</span>
                      <span className="font-mono text-foreground font-semibold">{rdvConfirme?.telephone}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-foreground-muted block">Spécialité</span>
                      <span className="font-bold text-foreground">{rdvConfirme?.specialite}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-foreground-muted block">Praticien</span>
                      <span className="font-bold text-primary">{rdvConfirme?.praticien_nom || 'Médecin de garde'}</span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-surface border border-surface-border text-xs flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-foreground-muted block">Date & Créneau</span>
                      <span className="font-bold text-foreground">
                        {rdvConfirme?.date_rdv} • {rdvConfirme?.creneau_horaire}
                      </span>
                    </div>
                    <Calendar className="w-5 h-5 text-emerald-600 shrink-0" />
                  </div>

                  <div className="text-[11px] text-foreground-muted pt-1">
                    <span className="font-semibold text-foreground">Prise en charge : </span>
                    {rdvConfirme?.type_couverture === 'ipm' || rdvConfirme?.type_couverture === 'assurance'
                      ? `Tiers-payant (${rdvConfirme?.nom_assurance || 'IPM'})`
                      : rdvConfirme?.type_couverture === 'cmu'
                        ? 'CMU (Couverture Maladie Universelle)'
                        : 'Paiement direct Caisse'}
                  </div>

                  <div className="pt-2 border-t border-surface-border/60 text-[10px] text-foreground-muted leading-relaxed">
                    💡 <strong>Consignes :</strong> Prière de vous présenter à l&apos;accueil de la clinique 15 minutes avant l&apos;horaire muni de votre pièce d&apos;identité et carnet de santé.
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="px-4 py-2.5 rounded-xl border border-surface-border text-xs font-bold text-foreground hover:bg-black/5 flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-primary" />
                    <span>Imprimer le Billet</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-hover shadow-sm cursor-pointer"
                  >
                    Fermer
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
