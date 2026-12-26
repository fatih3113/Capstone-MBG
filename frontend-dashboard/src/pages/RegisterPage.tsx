import { useEffect, useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, UserPlus, Truck, MessageSquare, BarChart3, CheckCircle2, ArrowRight, ArrowLeft } from 'lucide-react';
import { authApi } from '@/api/endpoints';
import RegionCombobox from '@/components/ui/RegionCombobox';
import { useIndonesiaRegions } from '@/hooks/useIndonesiaRegions';
import type { RegisterSppgPayload } from '@/types/api.types';
import '@/styles/brand.css';
import '@/styles/sppg-access.css';

interface FormState {
  name: string; email: string; password: string; confirmPassword: string;
  sppgNama: string; provinsi: string; kabupatenKota: string; kecamatan: string;
  kelurahanDesa: string; alamat: string; penanggungJawab: string; kontak: string;
  kapasitasPorsi: string;
}

const INITIAL: FormState = {
  name: '', email: '', password: '', confirmPassword: '',
  sppgNama: '', provinsi: '', kabupatenKota: '', kecamatan: '',
  kelurahanDesa: '', alamat: '', penanggungJawab: '', kontak: '',
  kapasitasPorsi: '',
};

/** Validasi langkah 1 (Akun Admin). Mengembalikan pesan error atau ''. */
function validateStep1(f: FormState, verifiedToken: string): string {
  if (f.name.trim().length < 3) return 'Nama minimal 3 karakter.';
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return 'Format email tidak valid.';
  if (!verifiedToken) return 'Silakan verifikasi email dengan kode OTP terlebih dahulu.';
  if (f.password.length < 8) return 'Password minimal 8 karakter.';
  if (!/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) {
    return 'Password harus mengandung huruf dan angka.';
  }
  if (f.password !== f.confirmPassword) return 'Konfirmasi password tidak sama.';
  return '';
}

/** Validasi langkah 2 (Data SPPG). Mengembalikan pesan error atau ''. */
function validateStep2(f: FormState): string {
  if (f.sppgNama.trim().length < 3) return 'Nama SPPG minimal 3 karakter.';
  if (!f.provinsi.trim() || !f.kabupatenKota.trim() || !f.kecamatan.trim() || !f.kelurahanDesa.trim()) {
    return 'Provinsi, kabupaten/kota, kecamatan, dan kelurahan/desa wajib diisi.';
  }
  if (f.penanggungJawab.trim().length < 3) return 'Nama penanggung jawab minimal 3 karakter.';
  if (!/^[0-9+\-\s]{8,20}$/.test(f.kontak.trim())) return 'Kontak harus berupa nomor telepon yang valid.';
  if (f.kapasitasPorsi && (!/^\d+$/.test(f.kapasitasPorsi) || +f.kapasitasPorsi < 1)) {
    return 'Kapasitas porsi harus berupa bilangan bulat positif.';
  }
  return '';
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState<FormState>(INITIAL);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const [otpToken, setOtpToken] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [verifiedToken, setVerifiedToken] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpInfo, setOtpInfo] = useState('');
  const [otpError, setOtpError] = useState('');

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = setTimeout(() => setOtpCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  const {
    provinces, regencies, districts, villages,
    loadingProv, loadingKab, loadingKec, loadingKel, apiFailed,
  } = useIndonesiaRegions(form.provinsi, form.kabupatenKota, form.kecamatan);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleEmailChange = (val: string) => {
    set('email', val);
    setOtpToken('');
    setOtpCode('');
    setVerifiedToken('');
    setOtpInfo('');
    setOtpError('');
  };

  const handleSendOtp = async () => {
    const email = form.email.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setOtpError('Masukkan format email yang valid terlebih dahulu.');
      return;
    }
    setOtpError('');
    setOtpInfo('');
    setSendingOtp(true);
    try {
      const res = await authApi.sendRegisterOtp(email);
      setOtpToken(res.data.data.otp_token);
      setOtpCooldown(60);
      setOtpInfo(`Kode OTP telah dikirim ke ${res.data.data.email}. Periksa kotak masuk/spam Anda.`);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Gagal mengirim kode OTP.';
      setOtpError(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setOtpError('Masukkan 6 digit kode OTP yang dikirim ke email.');
      return;
    }
    setOtpError('');
    setVerifyingOtp(true);
    try {
      const res = await authApi.verifyRegisterOtp(
        form.email.trim(),
        otpCode.trim(),
        otpToken,
      );
      setVerifiedToken(res.data.data.verified_token);
      setOtpInfo('Email berhasil diverifikasi.');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Kode OTP tidak valid.';
      setOtpError(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleNextStep = () => {
    setError('');
    const problem = validateStep1(form, verifiedToken);
    if (problem) { setError(problem); return; }
    setStep(2);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const problem1 = validateStep1(form, verifiedToken);
    if (problem1) { setStep(1); setError(problem1); return; }
    const problem2 = validateStep2(form);
    if (problem2) { setError(problem2); return; }

    const payload: RegisterSppgPayload = {
      name: form.name.trim(),
      email: form.email.trim(),
      verifiedToken,
      password: form.password,
      sppgNama: form.sppgNama.trim(),
      provinsi: form.provinsi.trim(),
      kabupatenKota: form.kabupatenKota.trim(),
      kecamatan: form.kecamatan.trim(),
      kelurahanDesa: form.kelurahanDesa.trim(),
      penanggungJawab: form.penanggungJawab.trim(),
      kontak: form.kontak.trim(),
      ...(form.alamat.trim() && { alamat: form.alamat.trim() }),
      ...(form.kapasitasPorsi && { kapasitasPorsi: Number(form.kapasitasPorsi) }),
    };

    setIsLoading(true);
    try {
      await authApi.registerSppg(payload);
      navigate('/login', { replace: true, state: { registered: true } });
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setError(
        Array.isArray(msg) ? msg.join('. ')
          : msg ?? 'Pendaftaran gagal. Periksa data Anda lalu coba lagi.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-v2">
      {/* ── Kiri: brand ─────────────────────────────────────── */}
      <section className="login-v2__brand" aria-hidden="true">
        <img className="login-v2__logo" src="/logo-mbg.png" alt="" />
        <div className="login-v2__headline">
          <h2>Daftarkan SPPG Anda ke program Makan Bergizi Gratis</h2>
          <p>
            Setelah pendaftaran diperiksa dan disetujui Super Admin, Anda dapat memantau
            distribusi menu dan tanggapan siswa di wilayah SPPG Anda.
          </p>
        </div>
        <ul className="login-v2__features">
          <li><Truck size={16} /> Distribusi menu</li>
          <li><MessageSquare size={16} /> Feedback siswa</li>
          <li><BarChart3 size={16} /> Laporan gizi</li>
        </ul>
      </section>

      {/* ── Kanan: form ─────────────────────────────────────── */}
      <main className="login-v2__panel">
        <div className="login-v2__card login-v2__card--wide">
          <img className="login-v2__mobile-logo" src="/logo-mbg.png" alt="Logo MBG" />

          <h1 className="login-v2__title">Daftar Admin SPPG</h1>
          <p className="login-v2__subtitle">
            {step === 1
              ? 'Langkah 1 dari 2: Buat akun admin dan verifikasi email Anda.'
              : 'Langkah 2 dari 2: Lengkapi profil dan lokasi SPPG Anda.'}
          </p>

          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <div style={{
              flex: 1, padding: '8px 12px', borderRadius: 10, fontSize: 13, fontWeight: 600,
              textAlign: 'center',
              background: step === 1 ? '#4f46e5' : '#eef2ff',
              color: step === 1 ? '#fff' : '#4338ca',
            }}>
              1. Buat Akun
            </div>
            <div style={{
              flex: 1, padding: '8px 12px', borderRadius: 10, fontSize: 13, fontWeight: 600,
              textAlign: 'center',
              background: step === 2 ? '#4f46e5' : '#f1f5f9',
              color: step === 2 ? '#fff' : '#64748b',
            }}>
              2. Data SPPG
            </div>
          </div>

          <form className="lv2-form" onSubmit={handleSubmit} noValidate>
            {step === 1 && (
            <>
            <p className="reg-section">Akun Admin</p>
            <div className="reg-grid">
              <div className="lv2-field reg-full">
                <label htmlFor="reg-name" className="lv2-label">Nama Lengkap</label>
                <input id="reg-name" className="lv2-input lv2-input--plain" value={form.name}
                  onChange={(e) => set('name', e.target.value)} autoComplete="name" required />
              </div>
              <div className="lv2-field reg-full">
                <label htmlFor="reg-email" className="lv2-label">Email</label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input id="reg-email" type="email" className="lv2-input lv2-input--plain" style={{ flex: 1 }}
                    value={form.email} onChange={(e) => handleEmailChange(e.target.value)}
                    autoComplete="email" required />
                  {verifiedToken ? (
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: 6,
                      padding: '8px 12px', borderRadius: 10, fontSize: 13, fontWeight: 600,
                      background: '#dcfce7', color: '#15803d', whiteSpace: 'nowrap',
                    }}>
                      <CheckCircle2 size={16} /> Terverifikasi
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--primary"
                      style={{ whiteSpace: 'nowrap', height: 42 }}
                      disabled={sendingOtp || otpCooldown > 0 || !form.email.trim()}
                      onClick={handleSendOtp}
                    >
                      {sendingOtp
                        ? 'Mengirim...'
                        : otpCooldown > 0
                          ? `Kirim Ulang (${otpCooldown}s)`
                          : otpToken
                            ? 'Kirim Ulang'
                            : 'Kirim OTP'}
                    </button>
                  )}
                </div>

                {otpToken && !verifiedToken && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center' }}>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className="lv2-input lv2-input--plain"
                      style={{ flex: 1, letterSpacing: 4, fontWeight: 600 }}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Masukkan 6 digit kode OTP"
                    />
                    <button
                      type="button"
                      className="btn btn--primary"
                      style={{ whiteSpace: 'nowrap', height: 42 }}
                      disabled={verifyingOtp || otpCode.length !== 6}
                      onClick={handleVerifyOtp}
                    >
                      {verifyingOtp ? 'Memeriksa...' : 'Verifikasi OTP'}
                    </button>
                  </div>
                )}

                {otpError && (
                  <span className="reg-hint" style={{ color: '#dc2626', display: 'block', marginTop: 4 }}>
                    {otpError}
                  </span>
                )}
                {!otpError && otpInfo && (
                  <span className="reg-hint" style={{ color: '#15803d', display: 'block', marginTop: 4 }}>
                    {otpInfo}
                  </span>
                )}
              </div>
              <div className="lv2-field">
                <label htmlFor="reg-password" className="lv2-label">Password</label>
                <div className="lv2-input-wrap">
                  <input id="reg-password" type={showPassword ? 'text' : 'password'}
                    className="lv2-input lv2-input--plain" value={form.password}
                    onChange={(e) => set('password', e.target.value)} autoComplete="new-password" required />
                  <button type="button" className="lv2-eye" onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}>
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <span className="reg-hint">Minimal 8 karakter, kombinasi huruf dan angka.</span>
              </div>
              <div className="lv2-field">
                <label htmlFor="reg-confirm" className="lv2-label">Konfirmasi Password</label>
                <input id="reg-confirm" type={showPassword ? 'text' : 'password'}
                  className="lv2-input lv2-input--plain" value={form.confirmPassword}
                  onChange={(e) => set('confirmPassword', e.target.value)} autoComplete="new-password" required />
              </div>
            </div>

            {error && <div className="lv2-alert" role="alert">{error}</div>}

            <button type="button" className="lv2-btn" onClick={handleNextStep}>
              Lanjut ke Data SPPG <ArrowRight size={18} />
            </button>
            </>
            )}

            {step === 2 && (
            <>
            <p className="reg-section">Data SPPG</p>
            <div className="reg-grid">
              <div className="lv2-field reg-full">
                <label htmlFor="reg-sppg" className="lv2-label">Nama SPPG</label>
                <input id="reg-sppg" className="lv2-input lv2-input--plain" value={form.sppgNama}
                  onChange={(e) => set('sppgNama', e.target.value)} required />
              </div>
              <div className="lv2-field">
                <label htmlFor="reg-prov" className="lv2-label">Provinsi</label>
                {apiFailed && provinces.length === 0 ? (
                  <input id="reg-prov" className="lv2-input lv2-input--plain" value={form.provinsi}
                    onChange={(e) => set('provinsi', e.target.value)} required />
                ) : (
                  <RegionCombobox
                    id="reg-prov"
                    inputClassName="lv2-input lv2-input--plain"
                    value={form.provinsi}
                    options={provinces.map((p) => p.name)}
                    placeholder={loadingProv ? 'Memuat provinsi...' : 'Ketik / pilih Provinsi'}
                    disabled={loadingProv}
                    required
                    onChange={(val) => setForm((p) => ({ ...p, provinsi: val, kabupatenKota: '', kecamatan: '', kelurahanDesa: '' }))}
                  />
                )}
              </div>
              <div className="lv2-field">
                <label htmlFor="reg-kab" className="lv2-label">Kabupaten / Kota</label>
                {apiFailed && regencies.length === 0 ? (
                  <input id="reg-kab" className="lv2-input lv2-input--plain" value={form.kabupatenKota}
                    onChange={(e) => set('kabupatenKota', e.target.value)} required />
                ) : (
                  <RegionCombobox
                    id="reg-kab"
                    inputClassName="lv2-input lv2-input--plain"
                    value={form.kabupatenKota}
                    options={regencies.map((k) => k.name)}
                    placeholder={
                      !form.provinsi
                        ? 'Pilih Provinsi dahulu'
                        : loadingKab
                          ? 'Memuat kabupaten/kota...'
                          : 'Ketik / pilih Kabupaten / Kota'
                    }
                    disabled={!form.provinsi || loadingKab}
                    required
                    onChange={(val) => setForm((p) => ({ ...p, kabupatenKota: val, kecamatan: '', kelurahanDesa: '' }))}
                  />
                )}
              </div>
              <div className="lv2-field">
                <label htmlFor="reg-kec" className="lv2-label">Kecamatan</label>
                {apiFailed && districts.length === 0 ? (
                  <input id="reg-kec" className="lv2-input lv2-input--plain" value={form.kecamatan}
                    onChange={(e) => set('kecamatan', e.target.value)} required />
                ) : (
                  <RegionCombobox
                    id="reg-kec"
                    inputClassName="lv2-input lv2-input--plain"
                    value={form.kecamatan}
                    options={districts.map((d) => d.name)}
                    placeholder={
                      !form.kabupatenKota
                        ? 'Pilih Kabupaten/Kota dahulu'
                        : loadingKec
                          ? 'Memuat kecamatan...'
                          : 'Ketik / pilih Kecamatan'
                    }
                    disabled={!form.kabupatenKota || loadingKec}
                    required
                    onChange={(val) => setForm((p) => ({ ...p, kecamatan: val, kelurahanDesa: '' }))}
                  />
                )}
              </div>
              <div className="lv2-field">
                <label htmlFor="reg-kel" className="lv2-label">Kelurahan / Desa</label>
                {apiFailed && villages.length === 0 ? (
                  <input id="reg-kel" className="lv2-input lv2-input--plain" value={form.kelurahanDesa}
                    onChange={(e) => set('kelurahanDesa', e.target.value)} placeholder="Isi nama kelurahan / desa" required />
                ) : (
                  <RegionCombobox
                    id="reg-kel"
                    inputClassName="lv2-input lv2-input--plain"
                    value={form.kelurahanDesa}
                    options={villages.map((v) => v.name)}
                    placeholder={
                      !form.kecamatan
                        ? 'Pilih Kecamatan dahulu'
                        : loadingKel
                          ? 'Memuat kelurahan/desa...'
                          : 'Ketik / pilih Kelurahan / Desa'
                    }
                    disabled={!form.kecamatan || loadingKel}
                    required
                    onChange={(val) => set('kelurahanDesa', val)}
                  />
                )}
              </div>
              <div className="lv2-field reg-full">
                <label htmlFor="reg-alamat" className="lv2-label">Alamat Lengkap (opsional)</label>
                <textarea id="reg-alamat" className="lv2-input lv2-input--plain" value={form.alamat}
                  onChange={(e) => set('alamat', e.target.value)} />
              </div>
              <div className="lv2-field">
                <label htmlFor="reg-pj" className="lv2-label">Penanggung Jawab</label>
                <input id="reg-pj" className="lv2-input lv2-input--plain" value={form.penanggungJawab}
                  onChange={(e) => set('penanggungJawab', e.target.value)} required />
              </div>
              <div className="lv2-field">
                <label htmlFor="reg-kontak" className="lv2-label">Kontak (No. Telepon)</label>
                <input id="reg-kontak" type="tel" className="lv2-input lv2-input--plain" value={form.kontak}
                  onChange={(e) => set('kontak', e.target.value)} placeholder="08xxxxxxxxxx" required />
              </div>
              <div className="lv2-field reg-full">
                <label htmlFor="reg-kapasitas" className="lv2-label">Kapasitas Porsi / Hari (opsional)</label>
                <input id="reg-kapasitas" inputMode="numeric" className="lv2-input lv2-input--plain"
                  value={form.kapasitasPorsi}
                  onChange={(e) => set('kapasitasPorsi', e.target.value.replace(/\D/g, ''))} />
              </div>
            </div>

            {error && <div className="lv2-alert" role="alert">{error}</div>}

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn btn--ghost"
                style={{ height: 46, padding: '0 18px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                disabled={isLoading}
                onClick={() => { setError(''); setStep(1); }}
              >
                <ArrowLeft size={18} /> Kembali
              </button>
              <button type="submit" className="lv2-btn" style={{ flex: 1, marginTop: 0 }} disabled={isLoading}>
                {isLoading ? <span className="lv2-spinner" /> : (<><UserPlus size={18} /> Kirim Pendaftaran</>)}
              </button>
            </div>
            </>
            )}
          </form>

          <p className="lv2-switch">
            Sudah punya akun? <Link to="/login">Masuk</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
