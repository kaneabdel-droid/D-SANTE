'use client'

import { useState } from 'react'
import {
  Calendar,
  Clock,
  User,
  Phone,
  ShieldCheck,
  Search,
  Printer,
  XCircle,
  CheckCircle2,
  AlertCircle,
  FileText,
  Building,
  CreditCard,
  X,
  Stethoscope,
} from 'lucide-react'
import { RendezVousItem, annulerRendezVous, rechercherRendezVousPatient } from './actions'

interface MesRendezVousClientProps {
  initialRdv: RendezVousItem[]
  initialQuery?: string
}

export function MesRendezVousClient({ initialRdv, initialQuery = '' }: MesRendezVousClientProps) {
  const [query, setQuery] = useState(initialQuery)
  const [rdvList, setRdvList] = useState<RendezVousItem[]>(initialRdv)
  const [searching, setSearching] = useState(false)
  const [selectedTicket, setSelectedTicket] = useState<RendezVousItem | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; msg: string } | null>(null)

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return

    setSearching(true)
    setNotification(null)
    try {
      const results = await rechercherRendezVousPatient(query)
      setRdvList(results)
      if (results.length === 0) {
        setNotification({
          type: 'error',
          msg: `Aucun rendez-vous trouvé pour "${query}". Vérifiez votre numéro de téléphone ou référence de ticket (ex: RDV-2611-XXXX).`,
        })
      }
    } catch {
      setNotification({
        type: 'error',
        msg: 'Erreur lors de la recherche des rendez-vous.',
      })
    } finally {
      setSearching(false)
    }
  }

  const handleAnnuler = async (rdvId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir annuler ce rendez-vous médical ?')) {
      return
    }

    setActionLoading(rdvId)
    setNotification(null)
    const res = await annulerRendezVous(rdvId)
    setActionLoading(null)

    if (res.error) {
      setNotification({ type: 'error', msg: res.error })
    } else {
      setNotification({
        type: 'success',
        msg: 'Votre rendez-vous a bien été annulé.',
      })
      setRdvList((prev) =>
        prev.map((r) => (r.id === rdvId || r.numero_rdv === rdvId ? { ...r, statut: 'annule' } : r))
      )
      if (selectedTicket && (selectedTicket.id === rdvId || selectedTicket.numero_rdv === rdvId)) {
        setSelectedTicket((prev) => (prev ? { ...prev, statut: 'annule' } : null))
      }
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const statutBadge = (statut: RendezVousItem['statut']) => {
    switch (statut) {
      case 'confirme':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Confirmé
          </span>
        )
      case 'en_attente':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20">
            <Clock className="w-3.5 h-3.5" />
            En attente de validation
          </span>
        )
      case 'honore':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Consultation Effectuée
          </span>
        )
      case 'annule':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20">
            <XCircle className="w-3.5 h-3.5" />
            Annulé
          </span>
        )
    }
  }

  return (
    <div className="space-y-6">
      {/* Barre de recherche de RDV */}
      <div className="bg-surface p-6 rounded-3xl border border-surface-border shadow-xs">
        <form onSubmit={handleSearch} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">
              Rechercher vos rendez-vous (Téléphone ou Référence de Ticket)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                required
                placeholder="ex: +221 77 123 45 67 ou RDV-2611-8421"
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-surface-border bg-background text-sm text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <span className="text-[11px] text-foreground-muted mt-1.5 block">
              Saisissez le numéro de téléphone utilisé lors de votre réservation ou la référence reçue sur votre billet.
            </span>
          </div>

          <button
            type="submit"
            disabled={searching}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-primary text-white font-bold text-xs sm:text-sm hover:bg-primary-hover shadow-md shadow-primary/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Search className="w-4 h-4" />
            <span>{searching ? 'Recherche en cours...' : 'Consulter mes Rendez-vous'}</span>
          </button>
        </form>
      </div>

      {notification && (
        <div
          className={`p-4 rounded-2xl text-xs flex items-center gap-2 border ${
            notification.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20'
              : 'bg-rose-500/10 text-rose-700 border-rose-500/20'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          )}
          <span>{notification.msg}</span>
        </div>
      )}

      {/* Liste des Rendez-vous trouvés */}
      {rdvList.length > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">
              {rdvList.length} Rendez-vous trouvé{rdvList.length > 1 ? 's' : ''}
            </h3>
            <span className="text-xs text-foreground-muted">Présentez ce billet à l&apos;accueil du centre</span>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {rdvList.map((rdv) => (
              <div
                key={rdv.id}
                className="bg-surface rounded-3xl border border-surface-border p-5 sm:p-6 shadow-xs hover:border-primary/40 transition-all space-y-4"
              >
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-surface-border/60">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-black text-primary bg-primary/10 px-2.5 py-0.5 rounded-md">
                        {rdv.numero_rdv}
                      </span>
                      {statutBadge(rdv.statut)}
                    </div>
                    <h4 className="text-base font-bold text-foreground">{rdv.nom_patient}</h4>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setSelectedTicket(rdv)}
                      className="px-3 py-1.5 rounded-xl border border-primary text-primary hover:bg-primary hover:text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Voir le Billet</span>
                    </button>

                    {rdv.statut !== 'annule' && rdv.statut !== 'honore' && (
                      <button
                        type="button"
                        onClick={() => handleAnnuler(rdv.id)}
                        disabled={actionLoading === rdv.id}
                        className="px-3 py-1.5 rounded-xl border border-rose-500/30 text-rose-600 hover:bg-rose-500/10 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                      >
                        {actionLoading === rdv.id ? 'Annulation...' : 'Annuler'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-2xl bg-background border border-surface-border/60 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-foreground-muted flex items-center gap-1">
                      <Stethoscope className="w-3.5 h-3.5 text-primary" />
                      Spécialité & Médecin
                    </span>
                    <p className="font-bold text-foreground">{rdv.specialite}</p>
                    <p className="text-foreground-muted">{rdv.praticien_nom || 'Praticien du service'}</p>
                  </div>

                  <div className="p-3 rounded-2xl bg-background border border-surface-border/60 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-foreground-muted flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-primary" />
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
                    <p className="text-foreground-muted flex items-center gap-1">
                      <Clock className="w-3 h-3 text-primary" />
                      {rdv.creneau_horaire}
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-background border border-surface-border/60 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-foreground-muted flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                      Prise en Charge
                    </span>
                    <p className="font-bold text-foreground capitalize">
                      {rdv.type_couverture === 'direct'
                        ? 'Paiement Direct (Caisse)'
                        : rdv.type_couverture === 'ipm'
                        ? `IPM : ${rdv.nom_assurance || 'Régime Tiers'}`
                        : rdv.type_couverture === 'cmu'
                        ? 'CMU Sénégal (Agence Nationale)'
                        : `Assurance : ${rdv.nom_assurance || 'Complémentaire'}`}
                    </p>
                    <p className="text-foreground-muted">Tél : {rdv.telephone}</p>
                  </div>
                </div>

                {rdv.motif && (
                  <div className="p-3 rounded-2xl bg-primary/5 border border-primary/10 text-xs">
                    <span className="font-bold text-primary mr-1.5">Motif mentionné :</span>
                    <span className="text-foreground">{rdv.motif}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : query && !searching ? (
        <div className="bg-surface rounded-3xl p-8 border border-surface-border text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-background flex items-center justify-center text-foreground-muted">
            <Calendar className="w-6 h-6" />
          </div>
          <h4 className="text-sm font-bold text-foreground">Aucun rendez-vous trouvé</h4>
          <p className="text-xs text-foreground-muted max-w-sm mx-auto">
            Nous n&apos;avons trouvé aucun rendez-vous associé à vos critères de recherche.
          </p>
        </div>
      ) : null}

      {/* Modal d'affichage et impression du billet */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <div className="relative w-full max-w-lg bg-surface rounded-3xl border border-surface-border shadow-2xl p-6 sm:p-8 max-h-[92vh] overflow-y-auto my-auto text-left">
            <button
              onClick={() => setSelectedTicket(null)}
              className="absolute top-5 right-5 p-2 rounded-xl text-foreground-muted hover:text-foreground hover:bg-black/5 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Billet imprimable */}
            <div id="billet-rdv-print" className="space-y-6">
              <div className="flex items-center justify-between border-b border-surface-border pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center font-bold">
                    <Stethoscope className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-foreground font-heading">D-SANTÉ MÉDICAL</h3>
                    <p className="text-[10px] text-foreground-muted">Billet Officiel de Rendez-vous</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xs font-bold text-primary block">{selectedTicket.numero_rdv}</span>
                  {statutBadge(selectedTicket.statut)}
                </div>
              </div>

              <div className="bg-background rounded-2xl p-4 border border-surface-border space-y-3 text-xs">
                <div className="flex justify-between py-1 border-b border-surface-border/50">
                  <span className="text-foreground-muted">Nom du Patient :</span>
                  <span className="font-bold text-foreground">{selectedTicket.nom_patient}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-surface-border/50">
                  <span className="text-foreground-muted">Téléphone de Contact :</span>
                  <span className="font-bold text-foreground">{selectedTicket.telephone}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-surface-border/50">
                  <span className="text-foreground-muted">Spécialité :</span>
                  <span className="font-bold text-primary">{selectedTicket.specialite}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-surface-border/50">
                  <span className="text-foreground-muted">Médecin Référent :</span>
                  <span className="font-bold text-foreground">
                    {selectedTicket.praticien_nom || 'Médecin de garde'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-surface-border/50">
                  <span className="text-foreground-muted">Date de Consultation :</span>
                  <span className="font-bold text-foreground">
                    {new Date(selectedTicket.date_rdv).toLocaleDateString('fr-FR', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-surface-border/50">
                  <span className="text-foreground-muted">Créneau / Heure :</span>
                  <span className="font-bold text-emerald-600">{selectedTicket.creneau_horaire}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-foreground-muted">Mode de Prise en Charge :</span>
                  <span className="font-bold text-foreground uppercase">{selectedTicket.type_couverture}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                <p className="font-bold">Instructions importantes pour votre consultation :</p>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                  <li>Veuillez vous présenter à l&apos;accueil 15 minutes avant votre créneau horaire.</li>
                  <li>Munissez-vous de votre pièce d&apos;identité, carnet de santé et carte IPM / CMU.</li>
                  <li>En cas d&apos;empêchement, vous pouvez annuler votre rendez-vous via ce même portail.</li>
                </ul>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="w-full sm:flex-1 py-3 rounded-xl bg-primary hover:bg-primary-hover text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-primary/20 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimer ce Billet de RDV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="w-full sm:w-auto px-5 py-3 rounded-xl border border-surface-border text-foreground font-bold text-xs hover:bg-background cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

