export interface SendMailResult {
    sent: boolean;
    reason?: string;
}
/**
 * Mengirim email berisi kode OTP 6 digit untuk reset password.
 * Jika konfigurasi SMTP belum diisi, tidak melempar error agar endpoint tetap aman.
 */
export declare function sendPasswordResetEmail(toEmail: string, userName: string, otpCode: string): Promise<SendMailResult>;
//# sourceMappingURL=mailer.d.ts.map