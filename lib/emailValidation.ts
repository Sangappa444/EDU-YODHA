/**
 * Shared email normalization, typo detection, and Google-account guard
 * used by checkout UI, create-order API, my-orders email correction, and cron retries.
 */

const GMAIL_TYPO_DOMAINS = new Set([
  'gmial.com',
  'gmal.com',
  'gamil.com',
  'gnail.com',
  'gmaill.com',
  'gmail.co',
  'gmail.con',
  'gmail.cm',
  'gmail.om',
  'gmai.com',
  'gmil.com',
  'gmeil.com',
  'gimail.com',
  'gemail.com',
  'gmsil.com',
]);

const NON_GOOGLE_CONSUMER_DOMAINS = new Set([
  'yahoo.com',
  'yahoo.co.in',
  'yahoo.in',
  'ymail.com',
  'rocketmail.com',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'msn.com',
  'rediffmail.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
]);

export function normalizeEmail(email: string): string {
  return (email || '').trim().toLowerCase();
}

export function isBasicEmailValid(email: string): boolean {
  const clean = normalizeEmail(email);
  if (!clean || clean.length > 254) return false;
  if (clean.includes('*') || clean.includes('..') || /\s/.test(clean)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

export interface EmailCheckResult {
  valid: boolean;
  normalized: string;
  suggestion?: string;
  error?: string;
  isNonGoogleConsumer?: boolean;
}

/**
 * Validate an email address, catching common Gmail typos and non-Google domains
 * when `requireGoogle` is enabled.
 */
export function checkEmail(
  rawEmail: string,
  options: { requireGoogle?: boolean; allowNonGoogleConsumer?: boolean } = {}
): EmailCheckResult {
  const { requireGoogle = false, allowNonGoogleConsumer = false } = options;
  const normalized = normalizeEmail(rawEmail);

  if (!isBasicEmailValid(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Please enter a valid email address without spaces or "*" characters.',
    };
  }

  const [localPart, domain] = normalized.split('@');
  if (!localPart || !domain) {
    return { valid: false, normalized, error: 'Invalid email address.' };
  }

  if (GMAIL_TYPO_DOMAINS.has(domain)) {
    const suggestion = `${localPart}@gmail.com`;
    return {
      valid: false,
      normalized,
      suggestion,
      error: `Looks like a typo ("@${domain}"). Did you mean ${suggestion}?`,
    };
  }

  if (domain === 'yaho.com') {
    const suggestion = `${localPart}@yahoo.com`;
    return {
      valid: false,
      normalized,
      suggestion,
      error: `Looks like a typo ("@${domain}"). Did you mean ${suggestion}?`,
    };
  }

  if (requireGoogle && NON_GOOGLE_CONSUMER_DOMAINS.has(domain)) {
    return {
      valid: allowNonGoogleConsumer,
      normalized,
      isNonGoogleConsumer: true,
      error: allowNonGoogleConsumer
        ? undefined
        : `Google Drive requires a Google/@gmail.com account — "@${domain}" addresses cannot open shared folders directly. Please enter your @gmail.com email.`,
    };
  }

  return { valid: true, normalized };
}

/**
 * Check whether an email stored on a legacy order cannot possibly work with Google Drive
 * (e.g. masked asterisks or known consumer non-Google provider), so cron won't loop endlessly on it.
 */
export function isUnfixableGoogleEmail(email: string): boolean {
  const res = checkEmail(email, { requireGoogle: true });
  return !res.valid;
}
