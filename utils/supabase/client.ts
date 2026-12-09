import type { SupabaseClient } from '@supabase/supabase-js'
import { createLocalSupabaseBrowserClient } from '@/lib/local-engine/client-proxy'
// Polyfill global WebSocket si absent dans l'environnement (évite le crash @supabase/realtime-js)
if (typeof globalThis !== 'undefined' && typeof (globalThis as any).WebSocket === 'undefined') {
  (globalThis as any).WebSocket = class MockWebSocket {}
}

import { createBrowserClient } from '@supabase/ssr'

export function createClient(): SupabaseClient<any, 'public', any> {
  if (process.env.NEXT_PUBLIC_DEMBA_LOCAL_MODE === '1') {
    return createLocalSupabaseBrowserClient() as unknown as SupabaseClient<any, 'public', any>
  }
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
