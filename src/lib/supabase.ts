"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const credentials = url && anon && !url.includes("YOUR-PROJECT") ? { url, anon } : null;

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return credentials !== null;
}

/** Browser Supabase client, or null when Supabase isn't configured (dev mode). */
export function supabase(): SupabaseClient | null {
  if (!credentials) return null;
  client ??= createClient(credentials.url, credentials.anon, { auth: { persistSession: true, autoRefreshToken: true } });
  return client;
}
