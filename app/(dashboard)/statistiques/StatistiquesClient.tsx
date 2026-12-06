'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  ChartColumn, Printer, FileDown, FileSpreadsheet, ClipboardList,
  TriangleAlert, Info, CalendarRange, Save, X, CheckCircle2,
  LoaderCircle, Building2, Siren, Activity, BedDouble, Baby,
  Pill, Landmark, Users, Settings2
} from 'lucide-react'
import type { RapportStat, Ton } from '@/lib/statistiques/calculs'
import {
  INDICATEURS_SAISIE, MOIS_FR, semaineIso, type Periode, type TypePeriode
} from '@/lib/statistiques/referentiels'
import { telechargerRapportCsv, telechargerRapportPdf, type MetaExport } from '@/lib/statistiques/export'
import { enregistrerSaisiesMensuelles, type StructureMeta } from './actions'

const ICONES_RAPPORTS: Record<string, typeof ChartColumn> = {
  rma: ClipboardList,
  morbidite: Activity,
  mdo: Siren,
  hospitalisation: BedDouble,
  'sante-reproduction': Baby,
  pharmacie: Pill,
  finances: Landmark,
  ressources: Users,
}

const TONS_KPI: Record<Ton, string> = {
  primary: 'border-primary/25 bg-primary/5 text-primary',
  success: 'border-emerald-500/25 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400',
  warning: 'border-amber-500/25 bg-amber-500/5 text-amber-600 dark:text-amber-400',
  danger: 'border-danger/25 bg-danger/5 text-danger',
  info: 'border-sky-500/25 bg-sky-500/5 text-sky-600 dark:text-sky-400',
}

export default function StatistiquesClient({
  rapports,
  periode,
  structure,
  saisiesParMois,
  ongletInitial,
  estDemoFallback,
}: {
  rapports: RapportStat[]
  periode: Periode
  structure: StructureMeta
  saisiesParMois: Record<string, Record<string, number>>
  ongletInitial?: string
  estDemoFallback?: boolean
}) {
  const router = useRouter()
  const [ongletActif, setOngletActif] = useState<string>(
    rapports.some((r) => r.id === ongletInitial) ? (ongletInitial as string) : rapports[0].id
  )
  const [typePeriode, setTypePeriode] = useState<TypePeriode>(periode.type)

  // États du sélecteur de période
  const now = new Date()
  const anneeInit = parseInt(periode.debut.slice(0, 4), 10) || now.getUTCFullYear()
  const moisInit = parseInt(periode.debut.slice(5, 7), 10) || now.getUTCMonth() + 1
  const [annee, setAnnee] = useState(anneeInit)
  const [mois, setMois] = useState(moisInit)
  const [trimestre, setTrimestre] = useState(Math.ceil(moisInit / 3))
  const [semestre, setSemestre] = useState(moisInit <= 6 ? 1 : 2)
  const [semaine, setSemaine] = useState(() => {
    if (periode.type === 'semaine') return parseInt(periode.code.split('-')[2] || '1', 10)
    return semaineIso(now).semaine
  })
  const [dateDebut, setDateDebut] = useState(periode.debut)
  const [dateFin, setDateFin] = useState(periode.fin)

  // Modal saisie mensuelle
  const [modalSaisie, setModalSaisie] = useState(false)
  const [moisSaisie, setMoisSaisie] = useState(periode.mois[0] || `${anneeInit}-${String(moisInit).padStart(2, '0')}`)
  const [valeursSaisie, setValeursSaisie] = useState<Record<string, number>>(
    () => saisiesParMois[periode.mois[0]] || {}
  )
  const [msgSaisie, setMsgSaisie] = useState<{ type: 'ok' | 'err'; texte: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const [exportEnCours, setExportEnCours] = useState(false)

  const rapportActif = rapports.find((r) => r.id === ongletActif) || rapports[0]

  const metaExport: MetaExport = {
    structureName: structure.nom,
    structureType: structure.type_structure,
    region: structure.region,
    departement: structure.departement,
    directeurNom: structure.directeur_nom,
    periodeLibelle: periode.libelle,
    periodeCode: periode.code,
    debut: periode.debut,
    fin: periode.fin,
  }

  const naviguerPeriode = (code: string) => {
    router.push(`/statistiques?periode=${encodeURIComponent(code)}&onglet=${encodeURIComponent(ongletActif)}`)
  }

  const appliquerPeriode = () => {
    if (typePeriode === 'mois') return naviguerPeriode(`M-${annee}-${mois}`)
    if (typePeriode === 'trimestre') return naviguerPeriode(`T-${annee}-${trimestre}`)
    if (typePeriode === 'semestre') return naviguerPeriode(`S-${annee}-${semestre}`)
    if (typePeriode === 'annee') return naviguerPeriode(`A-${annee}`)
    if (typePeriode === 'semaine') return naviguerPeriode(`W-${annee}-${semaine}`)
    if (typePeriode === 'perso' && dateDebut && dateFin) return naviguerPeriode(`P-${dateDebut}_${dateFin}`)
  }

  const ouvrirModalSaisie = () => {
    const m = periode.mois[0] || `${anneeInit}-${String(moisInit).padStart(2, '0')}`
    setMoisSaisie(m)
    setValeursSaisie({ ...(saisiesParMois[m] || {}) })
    setMsgSaisie(null)
    setModalSaisie(true)
  }

  const changerMoisSaisie = (nouveauMois: string) => {
    setMoisSaisie(nouveauMois)
    setValeursSaisie({ ...(saisiesParMois[nouveauMois] || {}) })
    setMsgSaisie(null)
  }

  const sauvegarderSaisie = () => {
    setMsgSaisie(null)
    startTransition(async () => {
      const res = await enregistrerSaisiesMensuelles(moisSaisie, valeursSaisie)
      if (res.error) {
        setMsgSaisie({ type: 'err', texte: res.error })
      } else {
        setMsgSaisie({ type: 'ok', texte: 'Saisie mensuelle enregistrée et rapports actualisés.' })
        router.refresh()
      }
    })
  }

  const exporterPdf = async (tous: boolean) => {
    setExportEnCours(true)
    try {
      await telechargerRapportPdf(tous ? rapports : [rapportActif], metaExport)
    } finally {
      setExportEnCours(false)
    }
  }

  const anneesDispo = Array.from({ length: 6 }, (_, i) => now.getUTCFullYear() - 4 + i)

  return (
    <div className="space-y-6">
      {/* ── EN-TÊTE OFFICIEL ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold mb-2">
            <ChartColumn className="w-3.5 h-3.5" />
            <span>SNIS / DHIS2 • SIMR-IDSR • SIGL</span>
          </div>
          <h1 className="text-2xl font-bold font-heading text-foreground">
            États &amp; Statistiques Sanitaires Officielles
          </h1>
          <p className="text-sm text-foreground-muted flex flex-wrap items-center gap-2 mt-0.5">
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Building2 className="w-3.5 h-3.5 text-primary" />
              {structure.nom}
            </span>
            {(structure.region || structure.departement) && (
              <span>• {[structure.region, structure.departement].filter(Boolean).join(' / ')}</span>
            )}
            <span>• Période : <strong className="text-foreground">{periode.libelle}</strong></span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={ouvrirModalSaisie}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-primary/30 bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20 transition-colors cursor-pointer"
          >
            <Settings2 className="w-4 h-4" />
            <span>Saisie mensuelle (SR / PEV)</span>
          </button>

          <button
            type="button"
            onClick={() => telechargerRapportCsv(rapportActif, metaExport)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-surface-border bg-surface text-foreground text-xs font-semibold hover:bg-background transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>CSV ({rapportActif.code})</span>
          </button>

          <button
            type="button"
            disabled={exportEnCours}
            onClick={() => exporterPdf(false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-surface-border bg-surface text-foreground text-xs font-semibold hover:bg-background transition-colors cursor-pointer disabled:opacity-50"
          >
            <FileDown className="w-4 h-4 text-primary" />
            <span>PDF ({rapportActif.code})</span>
          </button>

          <button
            type="button"
            disabled={exportEnCours}
            onClick={() => exporterPdf(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-hover shadow-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            {exportEnCours ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
            <span>Liasse PDF Complète</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-surface-border bg-surface text-foreground text-xs font-semibold hover:bg-background transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimer</span>
          </button>
        </div>
      </div>

      {/* Bandeau démo */}
      {estDemoFallback && (
        <div className="p-3.5 rounded-xl bg-primary/10 border border-primary/25 text-xs text-foreground flex items-center gap-2.5 no-print">
          <Info className="w-4 h-4 text-primary shrink-0" />
          <span>
            <strong>Mode Démonstration :</strong> les états ci-dessous illustrent le format officiel avec un jeu de données indicatif. En production, chaque tableau est calculé en temps réel sur les dossiers de votre structure.
          </span>
        </div>
      )}

      {/* ── SÉLECTEUR DE PÉRIODE ── */}
      <div className="rounded-xl bg-surface border border-surface-border p-4 shadow-sm no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-foreground-muted flex items-center gap-1.5 me-2">
              <CalendarRange className="w-4 h-4 text-primary" />
              Périodicité :
            </span>
            {(
              [
                ['mois', 'Mensuel'],
                ['semaine', 'Semaine épi. (SIMR)'],
                ['trimestre', 'Trimestriel'],
                ['semestre', 'Semestriel'],
                ['annee', 'Annuel'],
                ['perso', 'Personnalisée'],
              ] as [TypePeriode, string][]
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypePeriode(t)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  typePeriode === t
                    ? 'bg-primary text-white shadow-xs'
                    : 'bg-background text-foreground-muted hover:text-foreground border border-surface-border'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {typePeriode === 'mois' && (
              <select
                value={mois}
                onChange={(e) => setMois(Number(e.target.value))}
                className="px-3 py-1.5 rounded-lg border border-surface-border bg-background text-xs font-medium text-foreground"
              >
                {MOIS_FR.map((m, idx) => (
                  <option key={m} value={idx + 1}>{m}</option>
                ))}
              </select>
            )}

            {typePeriode === 'trimestre' && (
              <select
                value={trimestre}
                onChange={(e) => setTrimestre(Number(e.target.value))}
                className="px-3 py-1.5 rounded-lg border border-surface-border bg-background text-xs font-medium text-foreground"
              >
                <option value={1}>1er trimestre (Jan–Mar)</option>
                <option value={2}>2e trimestre (Avr–Juin)</option>
                <option value={3}>3e trimestre (Juil–Sep)</option>
                <option value={4}>4e trimestre (Oct–Déc)</option>
              </select>
            )}

            {typePeriode === 'semestre' && (
              <select
                value={semestre}
                onChange={(e) => setSemestre(Number(e.target.value))}
                className="px-3 py-1.5 rounded-lg border border-surface-border bg-background text-xs font-medium text-foreground"
              >
                <option value={1}>1er semestre (Jan–Juin)</option>
                <option value={2}>2e semestre (Juil–Déc)</option>
              </select>
            )}

            {typePeriode === 'semaine' && (
              <select
                value={semaine}
                onChange={(e) => setSemaine(Number(e.target.value))}
                className="px-3 py-1.5 rounded-lg border border-surface-border bg-background text-xs font-medium text-foreground"
              >
                {Array.from({ length: 53 }, (_, i) => i + 1).map((w) => (
                  <option key={w} value={w}>Semaine S{String(w).padStart(2, '0')}</option>
                ))}
              </select>
            )}

            {typePeriode !== 'perso' ? (
              <select
                value={annee}
                onChange={(e) => setAnnee(Number(e.target.value))}
                className="px-3 py-1.5 rounded-lg border border-surface-border bg-background text-xs font-medium text-foreground"
              >
                {anneesDispo.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <input
                  type="date"
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-surface-border bg-background text-foreground"
                />
                <span className="text-foreground-muted">au</span>
                <input
                  type="date"
                  value={dateFin}
                  onChange={(e) => setDateFin(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-surface-border bg-background text-foreground"
                />
              </div>
            )}

            <button
              type="button"
              onClick={appliquerPeriode}
              className="px-3.5 py-1.5 rounded-lg bg-primary text-white text-xs font-bold hover:bg-primary-hover transition-colors cursor-pointer"
            >
              Actualiser
            </button>
          </div>
        </div>
      </div>

      {/* ── ONGLETS DES 8 ÉTATS OFFICIELS ── */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-print">
        {rapports.map((r) => {
          const Icon = ICONES_RAPPORTS[r.id] || ChartColumn
          const actif = r.id === rapportActif.id
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setOngletActif(r.id)}
              className={`shrink-0 flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                actif
                  ? 'bg-primary text-white border-primary shadow-sm'
                  : 'bg-surface text-foreground-muted border-surface-border hover:text-foreground hover:bg-background'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{r.code}</span>
              {r.alertes.length > 0 && (
                <span className={`w-2 h-2 rounded-full ${actif ? 'bg-amber-300' : 'bg-danger'}`} title={`${r.alertes.length} alerte(s)`} />
              )}
            </button>
          )
        })}
      </div>

      {/* ── EN-TÊTE IMPRESSION SEULEMENT ── */}
      <div className="hidden print-only border-b-2 border-slate-800 pb-3 mb-4">
        <p className="text-xs font-bold uppercase tracking-wider">Ministère de la Santé • Système d&apos;Information Sanitaire</p>
        <h2 className="text-lg font-bold">{structure.nom} — {rapportActif.titre}</h2>
        <p className="text-xs">Période : {periode.libelle} ({periode.debut} au {periode.fin}) • Destinataire : {rapportActif.destinataire}</p>
      </div>

      {/* ── CONTENU DU RAPPORT ACTIF ── */}
      <div className="space-y-5 print-target">
        {/* Fiche signalétique du rapport */}
        <div className="rounded-xl bg-surface border border-surface-border p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold font-heading text-foreground">{rapportActif.titre}</h2>
              <p className="text-xs text-foreground-muted mt-1">{rapportActif.description}</p>
            </div>
            <div className="text-xs text-foreground-muted sm:text-right shrink-0 space-y-0.5">
              <div><strong className="text-foreground">Destinataire :</strong> {rapportActif.destinataire}</div>
              <div><strong className="text-foreground">Fréquence :</strong> {rapportActif.frequence}</div>
            </div>
          </div>

          {/* Alertes réglementaires */}
          {rapportActif.alertes.length > 0 && (
            <div className="mt-4 space-y-2">
              {rapportActif.alertes.map((a, i) => (
                <div key={i} className="p-3 rounded-lg bg-danger/10 border border-danger/25 text-danger text-xs font-medium flex items-start gap-2">
                  <TriangleAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{a}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {rapportActif.kpis.map((k, idx) => (
            <div
              key={idx}
              className={`rounded-xl border p-3.5 ${TONS_KPI[k.ton || 'primary']}`}
            >
              <span className="text-[11px] font-semibold uppercase tracking-wide opacity-85 block truncate" title={k.label}>
                {k.label}
              </span>
              <span className="text-lg font-extrabold font-heading text-foreground block mt-1 truncate">
                {k.valeur}
              </span>
              {k.detail && (
                <span className="text-[11px] text-foreground-muted block mt-0.5 truncate">{k.detail}</span>
              )}
            </div>
          ))}
        </div>

        {/* Tableaux du rapport */}
        <div className="space-y-5">
          {rapportActif.tables.map((t) => (
            <div key={t.id} className="rounded-xl bg-surface border border-surface-border shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-surface-border bg-background/50">
                <h3 className="text-sm font-bold text-foreground">{t.titre}</h3>
                {t.note && <p className="text-xs text-foreground-muted mt-0.5">{t.note}</p>}
              </div>

              {t.lignes.length === 0 ? (
                <div className="p-6 text-center text-xs text-foreground-muted">
                  {t.note || 'Aucune donnée enregistrée pour cette période.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-background text-foreground-muted uppercase text-[11px] border-b border-surface-border">
                      <tr>
                        {t.colonnes.map((col, ci) => (
                          <th
                            key={ci}
                            className={`px-4 py-2.5 font-semibold ${ci > 0 && typeof t.lignes[0]?.[ci] === 'number' ? 'text-right' : ''}`}
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border/60">
                      {t.lignes.map((row, ri) => (
                        <tr key={ri} className="hover:bg-background/60 transition-colors">
                          {row.map((cell, ci) => {
                            const estNum = typeof cell === 'number'
                            const estAlerte = typeof cell === 'string' && (cell.includes('RUPTURE') || cell.includes('PÉRIMÉ') || cell.includes('IMMÉDIATE'))
                            return (
                              <td
                                key={ci}
                                className={`px-4 py-2.5 ${estNum ? 'text-right font-mono tabular-nums' : ''} ${
                                  ci === 0 ? 'font-medium text-foreground' : 'text-foreground-muted'
                                } ${estAlerte ? 'text-danger font-bold' : ''}`}
                              >
                                {estNum ? cell.toLocaleString('fr-FR') : cell}
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                      {t.totaux && (
                        <tr className="bg-background font-bold text-foreground border-t-2 border-surface-border">
                          {t.totaux.map((cell, ci) => (
                            <td
                              key={ci}
                              className={`px-4 py-2.5 ${typeof cell === 'number' ? 'text-right font-mono tabular-nums' : ''}`}
                            >
                              {typeof cell === 'number' ? cell.toLocaleString('fr-FR') : cell}
                            </td>
                          ))}
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ── MODAL SAISIE MENSUELLE AGRÉGÉE (SR / PF / PEV / NUTRITION / VIH-TB) ── */}
      {modalSaisie && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-surface border border-surface-border rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-surface-border flex items-center justify-between bg-background/60">
              <div>
                <h3 className="text-base font-bold text-foreground">Saisie mensuelle des indicateurs agrégés</h3>
                <p className="text-xs text-foreground-muted">
                  Données des registres papier / programmes nationaux (CPN, accouchements, PEV, PF, nutrition, VIH/TB)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalSaisie(false)}
                className="p-1.5 rounded-lg text-foreground-muted hover:text-foreground hover:bg-background cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-3 border-b border-surface-border bg-background/30 flex flex-wrap items-center justify-between gap-3">
              <label className="text-xs font-bold text-foreground flex items-center gap-2">
                <span>Mois concerné :</span>
                <input
                  type="month"
                  value={moisSaisie}
                  onChange={(e) => changerMoisSaisie(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-surface-border bg-surface text-xs font-medium text-foreground"
                />
              </label>

              {msgSaisie && (
                <div className={`text-xs font-semibold flex items-center gap-1.5 ${msgSaisie.type === 'ok' ? 'text-emerald-600' : 'text-danger'}`}>
                  {msgSaisie.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <TriangleAlert className="w-4 h-4" />}
                  <span>{msgSaisie.texte}</span>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {INDICATEURS_SAISIE.map((groupe) => (
                <div key={groupe.groupe} className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-primary border-b border-surface-border pb-1">
                    {groupe.groupe}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {groupe.items.map((item) => (
                      <label key={item.code} className="flex items-center justify-between gap-3 text-xs bg-background/50 p-2.5 rounded-lg border border-surface-border/70">
                        <span className="text-foreground font-medium">{item.libelle}</span>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={valeursSaisie[item.code] ?? ''}
                          placeholder="0"
                          onChange={(e) =>
                            setValeursSaisie((prev) => ({
                              ...prev,
                              [item.code]: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)),
                            }))
                          }
                          className="w-20 px-2.5 py-1 rounded-md border border-surface-border bg-surface text-right font-mono text-foreground"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-6 py-4 border-t border-surface-border bg-background/60 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalSaisie(false)}
                className="px-4 py-2 rounded-xl border border-surface-border bg-surface text-xs font-semibold text-foreground hover:bg-background cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={sauvegarderSaisie}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-hover shadow-sm cursor-pointer disabled:opacity-50"
              >
                {isPending ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Enregistrer la saisie</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
