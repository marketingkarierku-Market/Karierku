import { useState, type FormEvent } from 'react';
import { ArrowLeft, Building2, Lock, LogIn, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { validateStrictEmail } from '../../types/karierku';

interface EmployerAuthScreenProps {
  initialMode?: 'login' | 'register';
  onBackHome: () => void;
  onOpenCandidatePortal: () => void;
  onOpenAdmin: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (input: {
    companyName: string;
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
}

function formatEmployerAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk melalui tab Masuk.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/weak-password':
      return 'Password terlalu lemah. Gunakan minimal 6 karakter.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau password tidak sesuai.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.';
    case 'auth/operation-not-allowed':
      return 'Login Email/Password belum diaktifkan oleh administrator di Firebase Console. Sementara silakan gunakan Masuk dengan Google.';
    default:
      return err instanceof Error ? err.message : 'Gagal masuk ke Portal Perusahaan.';
  }
}

export function EmployerAuthScreen({
  initialMode = 'login',
  onBackHome,
  onOpenCandidatePortal,
  onOpenAdmin,
  onLogin,
  onRegister,
  onGoogleSignIn,
}: EmployerAuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [companyName, setCompanyName] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const emailErr = validateStrictEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    if (mode === 'register') {
      if (companyName.trim().length < 2) {
        setError('Nama perusahaan wajib diisi (minimal 2 karakter).');
        return;
      }
      if (fullName.trim().length < 2) {
        setError('Nama lengkap penanggung jawab minimal 2 karakter.');
        return;
      }
      if (password.length < 6) {
        setError('Password minimal 6 karakter.');
        return;
      }
      if (password !== passwordConfirm) {
        setError('Konfirmasi password tidak cocok.');
        return;
      }
      setSubmitting(true);
      try {
        await onRegister({
          companyName: companyName.trim(),
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          password,
        });
      } catch (err) {
        setError(formatEmployerAuthError(err));
      } finally {
        setSubmitting(false);
      }
    } else {
      if (!password) {
        setError('Password wajib diisi.');
        return;
      }
      setSubmitting(true);
      try {
        await onLogin(email.trim().toLowerCase(), password);
      } catch (err) {
        setError(formatEmployerAuthError(err));
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-30 bg-[#083F70] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/aistudio/Logo_Fixed_b71158ef.jpg"
              alt="Karierku"
              referrerPolicy="no-referrer"
              className="h-8 w-auto object-contain rounded-sm shrink-0"
            />
            <span className="text-sm font-semibold text-white truncate">
              Karierku <span className="text-[#F5A600] font-normal">perusahaan</span>
            </span>
          </div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white border border-white/25 rounded-lg hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Website
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <aside className="lg:col-span-5 bg-[#062E54] text-white p-6 sm:p-8 flex flex-col justify-between gap-8">
            <div>
              <p className="text-xs font-semibold text-[#F5A600] tracking-wide uppercase">
                Portal Rekrutmen Mitra
              </p>
              <h1 className="mt-2 text-2xl font-bold leading-tight">
                Kelola Lowongan Kerja &amp; Kandidat Perusahaan Anda
              </h1>
              <p className="mt-3 text-xs text-white/80 leading-relaxed">
                Ruang kerja khusus Perusahaan untuk memasang iklan lowongan kerja, meninjau CV
                pelamar secara aman &amp; terisolasi, melakukan Talent Search, serta memantau 7
                laporan rekrutmen lengkap.
              </p>

              <ul className="mt-6 space-y-3 text-xs text-white/85">
                <li className="flex items-start gap-2.5">
                  <Building2 className="w-4 h-4 text-[#F5A600] shrink-0 mt-0.5" />
                  <span>Data lowongan &amp; CV pelamar terisolasi per akun perusahaan Anda.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Users className="w-4 h-4 text-[#F5A600] shrink-0 mt-0.5" />
                  <span>Logo &amp; merk perusahaan langsung tampil pada kartu lowongan website utama.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#F5A600] shrink-0 mt-0.5" />
                  <span>Informasi penagihan &amp; NPWP tersimpan privat hanya untuk admin perusahaan.</span>
                </li>
              </ul>
            </div>

            <div className="pt-5 border-t border-white/15 text-xs space-y-2">
              <p className="text-white/70">Akses peran lainnya:</p>
              <button
                type="button"
                onClick={onOpenCandidatePortal}
                className="block font-semibold text-white hover:text-[#F5A600] cursor-pointer text-left"
              >
                → Masuk sebagai Pelamar (Lamar Online)
              </button>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="block font-semibold text-[#F5A600] hover:underline cursor-pointer text-left"
              >
                → Masuk sebagai Super Admin Karierku CMS
              </button>
            </div>
          </aside>

          <section className="lg:col-span-7 p-6 sm:p-8">
            <div className="flex border-b border-slate-200 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 pb-3 text-sm font-semibold border-b-2 inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'login'
                    ? 'border-[#083F70] text-[#083F70]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <LogIn className="w-4 h-4" />
                Masuk Perusahaan
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 pb-3 text-sm font-semibold border-b-2 inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'register'
                    ? 'border-[#083F70] text-[#083F70]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                Daftar Perusahaan
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 leading-relaxed">
                {error}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label htmlFor="emp-company" className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Resmi Perusahaan *
                    </label>
                    <input
                      id="emp-company"
                      type="text"
                      required
                      maxLength={140}
                      placeholder="PT Contoh Sejahtera Indonesia"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="emp-name" className="block text-xs font-semibold text-slate-700 mb-1">
                        Nama Penanggung Jawab *
                      </label>
                      <input
                        id="emp-name"
                        type="text"
                        required
                        maxLength={120}
                        placeholder="HR / Rekruter Utama"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                      />
                    </div>
                    <div>
                      <label htmlFor="emp-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                        Nomor Telepon / WA
                      </label>
                      <input
                        id="emp-phone"
                        type="tel"
                        maxLength={32}
                        placeholder="0812xxxxxxxx"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="emp-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Kerja Aktif *
                </label>
                <input
                  id="emp-email"
                  type="email"
                  required
                  maxLength={160}
                  placeholder="hrd@perusahaan.co.id"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                />
              </div>

              <div className={mode === 'register' ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : ''}>
                <div>
                  <label htmlFor="emp-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                    Password *
                  </label>
                  <input
                    id="emp-pass"
                    type="password"
                    required
                    minLength={mode === 'register' ? 6 : undefined}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimal 6 karakter' : 'Masukkan password'}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                  />
                </div>
                {mode === 'register' && (
                  <div>
                    <label htmlFor="emp-pass2" className="block text-xs font-semibold text-slate-700 mb-1">
                      Konfirmasi Password *
                    </label>
                    <input
                      id="emp-pass2"
                      type="password"
                      required
                      minLength={6}
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                      placeholder="Ulangi password"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
              >
                {submitting
                  ? 'Memproses...'
                  : mode === 'register'
                    ? 'Daftarkan Perusahaan & Mulai'
                    : 'Masuk ke Karierku Perusahaan'}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-slate-200" />
              <span className="text-[11px] text-slate-400 font-medium">atau masuk cepat dengan</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            <button
              type="button"
              onClick={() => void onGoogleSignIn()}
              className="w-full py-2.5 px-4 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4 text-[#083F70]" />
              Lanjutkan dengan Akun Google
            </button>
          </section>
        </div>
      </main>
    </div>
  );
}
