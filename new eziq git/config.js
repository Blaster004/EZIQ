/* EZIQ runtime configuration.
 * Leave blank to run fully offline (data stays in this browser).
 * To go live, fill these in and follow README.md → "Going live with Supabase".
 */
window.EZ_CONFIG = {
  SUPABASE_URL: 'https://qbwdbijdxdglxvbgzjtw.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFid2RiaWpkeGRnbHh2Ymd6anR3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyMDE3MzksImV4cCI6MjExMTc3NzczOX0.JZUGdh5JkGbtXNz9mY889zPXTgnB2oq62a0JjNoSANM', // public anon key — safe in the browser (never put a service-role key here)
  AI_ENDPOINT: 'https://qbwdbijdxdglxvbgzjtw.supabase.co/functions/v1/eziq-ai',  // Supabase Edge Function (needs ANTHROPIC_API_KEY or GEMINI_API_KEY secret — see README)
  GOOGLE_CLIENT_ID: ''     // optional: enables the "Continue with Google" button once backend is connected
};
