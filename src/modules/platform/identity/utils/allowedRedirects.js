// src/modules/platform/identity/utils/allowedRedirects.js

export const VALID_CLIENTS = [
  'kxtill',
  'kxtill-pharmacy',
  'kxinvoice',
  'kxcrm',
  'kxsuite',
  'kxwork',
];

export const ALLOWED_REDIRECTS = {
  kxtill: [
    process.env.KXTILL_REDIRECT_URI,
    process.env.KXTILL_MOBILE_REDIRECT_URI,
  ].filter(Boolean),

  'kxtill-pharmacy': [
    process.env.KXTILL_PHARMACY_REDIRECT_URI,
    process.env.KXTILL_PHARMACY_MOBILE_REDIRECT_URI,
  ].filter(Boolean),

  kxinvoice: [
    process.env.KXINVOICE_REDIRECT_URI,
    process.env.KXINVOICE_MOBILE_REDIRECT_URI,
  ].filter(Boolean),

  kxcrm: [
    process.env.KXCRM_REDIRECT_URI,
    process.env.KXCRM_MOBILE_REDIRECT_URI,
  ].filter(Boolean),

  kxsuite: [
    process.env.KXSUITE_REDIRECT_URI,
  ].filter(Boolean),

  kxwork: [
    process.env.KXWORK_REDIRECT_URI,
    process.env.KXWORK_MOBILE_REDIRECT_URI,
  ].filter(Boolean),
};

export function isValidClient(clientId) {
  return VALID_CLIENTS.includes(clientId);
}

export function isAllowedRedirect(clientId, redirectUri) {
  const list = ALLOWED_REDIRECTS[clientId];
  if (!Array.isArray(list) || !redirectUri) return false;
  return list.includes(redirectUri);
}