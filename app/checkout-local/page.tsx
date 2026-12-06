import LocalCheckoutClient from './LocalCheckoutClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Commander D-SANTÉ Local — Demba Solution' }

export default async function LocalCheckoutPage({ searchParams }: { searchParams?: Promise<{ plan?: string }> }) {
  const params = await searchParams
  return <LocalCheckoutClient initialPlan={params?.plan || 'clinique'} hasMaketou={Boolean(process.env.MAKETOU_API_KEY)} />
}

