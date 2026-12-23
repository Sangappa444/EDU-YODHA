import { google } from 'googleapis';

const DEFAULT_GOOGLE_SIGNIN_CLIENT_ID =
  '713345187824-eivr9lt95h49hgaod3557hmuhndrdq17.apps.googleusercontent.com';

export function getGoogleSignInClientId(): string {
  return (
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    process.env.GOOGLE_SIGNIN_CLIENT_ID ||
    DEFAULT_GOOGLE_SIGNIN_CLIENT_ID
  );
}

export function getAllowedGoogleClientIds(): string[] {
  const candidates = [
    process.env.GOOGLE_SIGNIN_CLIENT_ID,
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_ID,
    DEFAULT_GOOGLE_SIGNIN_CLIENT_ID,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean);

  return Array.from(new Set(candidates));
}

export interface VerifiedGoogleProfile {
  googleId: string;
  email: string;
  name: string;
  picture: string;
}

export async function verifyGoogleIdToken(credential: string): Promise<VerifiedGoogleProfile> {
  const audiences = getAllowedGoogleClientIds();
  const oauthClient = new google.auth.OAuth2();

  const ticket = await oauthClient.verifyIdToken({
    idToken: credential,
    audience: audiences,
  });

  const payload = ticket.getPayload();
  if (!payload || !payload.email) {
    throw new Error('Google account has no email address.');
  }
  if (!payload.email_verified) {
    throw new Error('Google account email is not verified.');
  }

  const email = payload.email.trim().toLowerCase();
  return {
    googleId: payload.sub,
    email,
    name: (payload.name || email.split('@')[0] || 'Student').trim(),
    picture: (payload.picture || '').trim(),
  };
}
