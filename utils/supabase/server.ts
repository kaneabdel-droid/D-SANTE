import type { SupabaseClient } from '@supabase/supabase-js'
import { createLocalSupabaseServerClient } from '@/lib/local-engine/query-engine'
// Polyfill global WebSocket si absent dans l'environnement Node.js (évite le crash @supabase/realtime-js)
if (typeof globalThis !== 'undefined' && typeof (globalThis as any).WebSocket === 'undefined') {
  (globalThis as any).WebSocket = class MockWebSocket {}
}

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createClient(): Promise<SupabaseClient<any, 'public', any>> {
  if (process.env.DEMBA_LOCAL_MODE === '1') {
    return createLocalSupabaseServerClient() as unknown as SupabaseClient<any, 'public', any>
  }
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Ignoré si appelé depuis un Server Component pur
          }
        },
      },
    }
  )
}
