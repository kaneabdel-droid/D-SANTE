import type { RapportStat } from './calculs'

export type MetaExport = {
  structureName: string
  structureType: string
  region?: string | null
  departement?: string | null
  directeurNom?: string | null
  periodeLibelle: string
  periodeCode: string
  debut: string
  fin: string
}

/**
 * Exporte un ou plusieurs rapports officiels au format PDF (format A4)
 * prêt pour transmission au District Sanitaire / Région Médicale / Ministère.
 */
export async function telechargerRapportPdf(rapports: RapportStat[], meta: MetaExport, nomFichier?: string) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 14

  const dessinerEntete = (rapport: RapportStat, estPremier: boolean) => {
    if (!estPremier) doc.addPage()

    // Bandeau supérieur
    doc.setFillColor(13, 148, 136) // teal-600
    doc.rect(0, 0, pageWidth, 24, 'F')

    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text('RÉPUBLIQUE — MINISTÈRE DE LA SANTÉ • SYSTÈME D\'INFORMATION SANITAIRE', margin, 9)

    doc.setFontSize(9)
    doc.setFont('helvetica', 'normal')
    const loc = [meta.region, meta.departement].filter(Boolean).join(' / ')
    doc.text(
      `${meta.structureName} (${meta.structureType.replace('_', ' ').toUpperCase()})${loc ? ` • ${loc}` : ''}`,
      margin,
      15
    )
    doc.text(`Période : ${meta.periodeLibelle} (${meta.debut} au ${meta.fin})`, margin, 20)

    // Badge code rapport à droite
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.text(rapport.code, pageWidth - margin, 14, { align: 'right' })

    // Titre du rapport
    let y = 32
    doc.setTextColor(15, 23, 42)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.text(rapport.titre, margin, y)
    y += 5

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(71, 85, 105)
    doc.text(`Destinataire : ${rapport.destinataire}  |  Fréquence : ${rapport.frequence}`, margin, y)
    y += 6

    // Alertes éventuelles
    if (rapport.alertes.length > 0) {
      doc.setFillColor(254, 242, 242)
      doc.setDrawColor(239, 68, 68)
      const alertText = rapport.alertes.map((a) => `• ${a}`).join('\n')
      const lines = doc.splitTextToSize(alertText, pageWidth - margin * 2 - 6)
      const boxH = lines.length * 4 + 5
      doc.roundedRect(margin, y, pageWidth - margin * 2, boxH, 1.5, 1.5, 'FD')
      doc.setTextColor(185, 28, 28)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.text(lines, margin + 3, y + 4.5)
      y += boxH + 4
    }

    // Synthèse KPIs
    if (rapport.kpis.length > 0) {
      const kpiRows = [rapport.kpis.map((k) => `${k.label}\n${k.valeur}${k.detail ? ` (${k.detail})` : ''}`)]
      autoTable(doc, {
        startY: y,
        body: kpiRows,
        theme: 'grid',
        margin: { left: margin, right: margin },
        styles: { fontSize: 7.5, cellPadding: 2.5, halign: 'center', textColor: [15, 23, 42], fillColor: [248, 250, 252] },
      })
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5
    }

    return y
  }

  rapports.forEach((rapport, idx) => {
    let y = dessinerEntete(rapport, idx === 0)

    for (const table of rapport.tables) {
      if (y > pageHeight - 35) {
        doc.addPage()
        y = 18
      }

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9.5)
      doc.setTextColor(15, 23, 42)
      doc.text(table.titre, margin, y)
      y += 2

      const body = table.lignes.map((row) => row.map((c) => String(c)))
      if (table.totaux) {
        body.push(table.totaux.map((c) => String(c)))
      }

      if (body.length === 0) {
        y += 3
        doc.setFont('helvetica', 'italic')
        doc.setFontSize(8)
        doc.setTextColor(100, 116, 139)
        doc.text(table.note || 'Aucune donnée sur la période.', margin, y)
        y += 6
        continue
      }

      autoTable(doc, {
        startY: y + 1,
        head: [table.colonnes],
        body,
        theme: 'striped',
        margin: { left: margin, right: margin },
        headStyles: { fillColor: [15, 118, 110], textColor: 255, fontSize: 7.5, fontStyle: 'bold' },
        styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59] },
        didParseCell: (hookData) => {
          if (table.totaux && hookData.section === 'body' && hookData.row.index === body.length - 1) {
            hookData.cell.styles.fontStyle = 'bold'
            hookData.cell.styles.fillColor = [226, 232, 240]
          }
        },
      })

      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6
    }

    // Bloc visa & signature sur la dernière page du rapport
    if (y > pageHeight - 28) {
      doc.addPage()
      y = 20
    }
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(71, 85, 105)
    const dateEd = new Date().toLocaleDateString('fr-FR')
    doc.text(`Édité le ${dateEd} via D-SANTÉ`, margin, y + 4)
    doc.setFont('helvetica', 'bold')
    doc.text(
      `Visa du Responsable / Médecin-Chef${meta.directeurNom ? ` (${meta.directeurNom})` : ''} : _______________________`,
      pageWidth - margin,
      y + 4,
      { align: 'right' }
    )
  })

  // Numérotation globale des pages
  const totalPages = doc.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    doc.setFontSize(7.5)
    doc.setTextColor(148, 163, 184)
    doc.text(`D-SANTÉ • ${meta.structureName} • Page ${i}/${totalPages}`, pageWidth / 2, pageHeight - 6, { align: 'center' })
  }

  const filename = nomFichier || `statistiques-${rapports.length === 1 ? rapports[0].id : 'liasse-complete'}-${meta.periodeCode}.pdf`
  doc.save(filename)
}

/**
 * Exporte un rapport au format CSV (séparateur point-virgule, UTF-8 avec BOM)
 * directement ouvrable dans Excel / LibreOffice pour saisie DHIS2.
 */
export function telechargerRapportCsv(rapport: RapportStat, meta: MetaExport) {
  const esc = (v: string | number) => {
    const s = String(v ?? '')
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }

  const lignes: string[] = [
    [esc(rapport.titre), esc(meta.structureName), esc(meta.periodeLibelle)].join(';'),
    '',
  ]

  for (const t of rapport.tables) {
    lignes.push(esc(t.titre))
    lignes.push(t.colonnes.map(esc).join(';'))
    for (const row of t.lignes) {
      lignes.push(row.map(esc).join(';'))
    }
    if (t.totaux) {
      lignes.push(t.totaux.map(esc).join(';'))
    }
    lignes.push('')
  }

  const bom = '\uFEFF'
  const blob = new Blob([bom + lignes.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `statistiques-${rapport.id}-${meta.periodeCode}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
