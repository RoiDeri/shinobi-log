// Supabase config. Fill these to enable the login screen + cloud sync.
// The anon key is public-safe (protected by row-level security). Leave BOTH empty to
// keep the app fully local — no login screen, no network, identical to offline-first.
// Addresses that Google sign-in and emailed links may return to (they must also be in Supabase's
// Redirect URLs). Anywhere else, including a downloaded copy opened as a file, people sign in by
// pasting the emailed link into the app instead.
export const AUTH_RETURN_URLS = ['https://roideri.github.io/shinobi-log/', 'http://localhost:8080/'];
export const SUPABASE_URL = 'https://qspsywyemvgecpmwkfyz.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFzcHN5d3llbXZnZWNwbXdrZnl6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxODg4OTgsImV4cCI6MjExMjc2NDg5OH0.2Qq3R02MF6QtU8twOegHeZomfgch_1qHgNyOuAHrUbY';
