export interface SendMailResult {
    sent: boolean;
    reason?: string;
}
/**
 * Mengirim email berisi kode OTP 6 digit untuk reset password.
 */
export declare function sendPasswordResetEmail(toEmail: string, userName: string, otpCode: string): Promise<SendMailResult>;
/**
 * Mengirim email berisi kode OTP 6 digit untuk verifikasi pendaftaran akun baru.
 */
export declare function sendRegisterVerificationEmail(toEmail: string, otpCode: string, userName?: string): Promise<SendMailResult>;
/**
 * Alias kompatibel untuk alur verifikasi registrasi yang sudah ada.
 */
export declare function sendRegistrationOtpEmail(toEmail: string, userName: string, otpCode: string): Promise<SendMailResult>;
//# sourceMappingURL=mailer.d.ts.map