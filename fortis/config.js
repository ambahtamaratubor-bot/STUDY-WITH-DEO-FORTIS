// Fortis uses your existing Supabase project only to introduce people to each other.
// Video and sound then travel directly between their devices.
// This is the publishable key, which is meant to be visible in a website.
window.FORTIS_CONFIG = {
  supabaseUrl: 'https://yygjkqkzbdjnyyrrhdku.supabase.co',
  supabaseKey: 'sb_publishable_b83FyTbx9QbFYiJQNQE2Cg_ZnWFoN9F',
  // Free address lookup so two devices can find each other across the internet.
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
  maxPeople: 7
};
