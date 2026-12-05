export interface GoogleUserProfile {
    googleId: string;
    email: string;
    emailVerified: boolean;
    name: string;
}
export declare class GoogleAuthError extends Error {
    statusCode: number;
    constructor(message: string, statusCode?: number);
}
/**
 * Memverifikasi Google ID token secara langsung di server menggunakan google-auth-library.
 * Memastikan audience = GOOGLE_CLIENT_ID, token belum kedaluwarsa, dan email_verified = true.
 */
export declare function verifyGoogleIdToken(idToken: string): Promise<GoogleUserProfile>;
//# sourceMappingURL=google-auth.d.ts.map