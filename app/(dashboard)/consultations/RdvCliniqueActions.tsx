'use client'

import { useState } from 'react'
import { Check, X, Clock, CheckCircle2 } from 'lucide-react'
import { changerStatutRendezVous } from './actions'

interface RdvCliniqueActionsProps {
  rdvId: string
  statutActuel: string
  isExempleFiligrane?: boolean
}

export function RdvCliniqueActions({
  rdvId,
  statutActuel,
  isExempleFiligrane,
}: RdvCliniqueActionsProps) {
  const [loading, setLoading] = useState(false)
  const [statut, setStatut] = useState(statutActuel)

  const handleUpdate = async (nouveauStatut: 'confirme' | 'honore' | 'annule') => {
    if (isExempleFiligrane) {
      setStatut(nouveauStatut)
      return
    }

    setLoading(true)
    const res = await changerStatutRendezVous(rdvId, nouveauStatut)
    setLoading(false)

    if (res.success) {
      setStatut(nouveauStatut)
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      {statut !== 'honore' && statut !== 'annule' && (
        <button
          type="button"
          onClick={() => handleUpdate('honore')}
          disabled={loading}
          className="px-2.5 py-1 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
          title="Marquer la consultation comme effectuée"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Honoré</span>
        </button>
      )}

      {statut === 'en_attente' && (
        <button
          type="button"
          onClick={() => handleUpdate('confirme')}
          disabled={loading}
          className="px-2.5 py-1 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
          title="Confirmer la prise en charge"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Valider</span>
        </button>
      )}

      {statut !== 'annule' && (
        <button
          type="button"
          onClick={() => handleUpdate('annule')}
          disabled={loading}
          className="px-2.5 py-1 rounded-xl border border-rose-500/30 hover:bg-rose-500/10 text-rose-600 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
          title="Annuler le rendez-vous"
        >
          <X className="w-3.5 h-3.5" />
          <span>Annuler</span>
        </button>
      )}
    </div>
  )
}

