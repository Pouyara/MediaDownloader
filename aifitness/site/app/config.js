// AI Fitness settings. Everything in this file is safe to be public.
// NEVER put a Stripe secret key or the Supabase service_role key here.
window.SETWISE_CONFIG = {
  // Supabase > Project Settings > API
  supabaseUrl: 'https://mpdahgurdfhwuvnyfqaz.supabase.co',          // e.g. 'https://abcdefgh.supabase.co'
  supabaseAnonKey: 'sb_publishable_3AxaZRYXNLvVx1iwyDehjg_DbP1xmt0',      // the long "anon public" key

  // Prices shown on the site (the real charge is whatever you set in Stripe; keep them the same)
  currency: 'CAD',
  priceMonthly: 14.99,
  priceYearly: 119,
  // Fallback free-trial length. The real number is set on your manager dashboard.
  // Set the SAME number of days on both Stripe Payment Links ("Include a free trial").
  trialDays: 10,

  // Sign-in buttons. Turn on only after the provider is set up in Supabase > Authentication > Sign In / Providers.
  googleSignIn: false,
  appleSignIn: false,   // needs a paid Apple Developer account

  // Stripe > Payment Links (one for each plan). After-payment redirect: https://myaifit.ca/app/?paid=1
  paymentLinkMonthly: '',   // e.g. 'https://buy.stripe.com/xxxx'
  paymentLinkYearly: '',
  // Stripe > Settings > Billing > Customer portal > "Login link"
  billingPortalUrl: '',     // e.g. 'https://billing.stripe.com/p/login/xxxx'
  // Shown on your dashboard as a shortcut
  stripeDashboardUrl: 'https://dashboard.stripe.com'
};
