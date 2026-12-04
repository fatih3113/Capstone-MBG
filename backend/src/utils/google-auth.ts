import { OAuth2Client } from 'google-auth-library';

export interface GoogleUserProfile {
  googleId: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

export class GoogleAuthError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = 'GoogleAuthError';
    this.statusCode = statusCode;
  }
}

const oauthClient = new OAuth2Client();

/**
 * Memverifikasi Google ID token secara langsung di server menggunakan google-auth-library.
 * Memastikan audience = GOOGLE_CLIENT_ID, token belum kedaluwarsa, dan email_verified = true.
 */
export async function verifyGoogleIdToken(idToken: string): Promise<GoogleUserProfile> {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    throw new GoogleAuthError('Konfigurasi Google Sign-In di server belum diatur', 500);
  }

  let ticket;
  try {
    ticket = await oauthClient.verifyIdToken({
      idToken,
      audience: clientId,
    });
  } catch {
    throw new GoogleAuthError('Token Google tidak valid atau telah kedaluwarsa', 401);
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email) {
    throw new GoogleAuthError('Token Google tidak memiliki data identitas yang valid', 401);
  }

  if (payload.email_verified !== true) {
    throw new GoogleAuthError('Email akun Google belum terverifikasi', 401);
  }

  if (payload.exp && payload.exp * 1000 <= Date.now()) {
    throw new GoogleAuthError('Token Google telah kedaluwarsa', 401);
  }

  return {
    googleId: payload.sub,
    email: payload.email.trim().toLowerCase(),
    emailVerified: true,
    name: payload.name?.trim() || payload.email.split('@')[0],
  };
}
