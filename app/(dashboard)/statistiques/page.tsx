import { construireRapports } from '@/lib/statistiques/calculs'
import { getStatistiquesStructure } from './actions'
import StatistiquesClient from './StatistiquesClient'

export const dynamic = 'force-dynamic'

export default async function StatistiquesPage({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string; onglet?: string }>
}) {
  const params = await searchParams
  const { periode, structure, donnees, saisiesParMois, estDemoFallback } =
    await getStatistiquesStructure(params?.periode)

  const rapports = construireRapports(donnees, periode)

  return (
    <StatistiquesClient
      rapports={rapports}
      periode={periode}
      structure={structure}
      saisiesParMois={saisiesParMois}
      ongletInitial={params?.onglet}
      estDemoFallback={estDemoFallback}
    />
  )
}
