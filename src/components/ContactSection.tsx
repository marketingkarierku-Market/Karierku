import { useState, type FormEvent } from 'react';
import { ArrowUpRight, CheckCircle2, Mail, Send } from 'lucide-react';
import { validateInquiryInput, type InquiryFormInput } from '../types/karierku';
import {
  KARIERKU_EMAIL,
  KARIERKU_SOCIAL_LINKS,
  KARIERKU_WA_DISPLAY,
  WhatsAppIcon,
  buildWhatsAppUrl,
} from './SocialLinks';

interface ContactSectionProps {
  onSubmitInquiry: (data: InquiryFormInput) => Promise<void>;
}

export function ContactSection({ onSubmitInquiry }: ContactSectionProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState(false);

  const composedWaMessage = [
    'Halo tim Karierku,',
    name.trim() ? `Saya ${name.trim()}.` : '',
    message.trim() || 'Saya ingin menghubungi tim Karierku terkait informasi pelatihan/seminar/event 2027.',
    email.trim() ? `Email: ${email.trim()}` : '',
    phone.trim() ? `Telp/WA: ${phone.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSuccessMsg(false);

    const payload: InquiryFormInput = {
      fullName: name.trim(),
      organization: 'Pesan Kontak Website',
      email: email.trim(),
      phone: phone.trim(),
      interestType: 'kemitraan',
      preferredQuarter: 'fleksibel',
      message: message.trim(),
    };

    const validationError = validateInquiryInput(payload);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setErrorMsg(null);
    setIsSending(true);
    try {
      await onSubmitInquiry(payload);
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
      setSuccessMsg(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim pesan kontak.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <section id="kontak" className="py-16 lg:py-20 bg-slate-50 border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Column: Direct WA + Email + Official Socials */}
          <div className="lg:col-span-5 space-y-8">
            <div>
              <p className="text-sm font-medium text-[#083F70]">Hubungi Kami</p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Terhubung langsung dengan tim Karierku
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Ada pertanyaan seputar jadwal pelatihan, sertifikasi BNSP, seminar, webinar, atau
                layanan konsultasi? Hubungi kami lewat WhatsApp, email, atau kanal media sosial
                resmi di bawah.
              </p>
            </div>

            {/* Direct WhatsApp Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">WhatsApp Admin Resmi</p>
                  <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                    {KARIERKU_WA_DISPLAY}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <WhatsAppIcon className="w-6 h-6" />
                </div>
              </div>

              <a
                href={buildWhatsAppUrl('Halo Karierku, saya ingin menanyakan informasi program dan event 2027.')}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                <WhatsAppIcon className="w-4 h-4" />
                Chat WhatsApp Sekarang
                <ArrowUpRight className="w-4 h-4" />
              </a>

              <div className="pt-3 border-t border-slate-100 flex items-center gap-2.5 text-sm text-slate-700">
                <Mail className="w-4 h-4 text-[#083F70] shrink-0" />
                <a
                  href={`mailto:${KARIERKU_EMAIL}`}
                  className="hover:text-[#083F70] transition-colors break-all"
                >
                  {KARIERKU_EMAIL}
                </a>
              </div>
            </div>

            {/* Media Sosial Resmi */}
            <div>
              <h3 className="text-sm font-bold text-slate-900">Media Sosial Resmi Karierku</h3>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {KARIERKU_SOCIAL_LINKS.map((social) => {
                  const Icon = social.icon;
                  return (
                    <a
                      key={social.id}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 p-3 bg-white border border-slate-200 rounded-xl hover:border-[#083F70]/40 hover:bg-slate-50/70 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-[#083F70]/[0.06] text-[#083F70] flex items-center justify-center shrink-0 group-hover:bg-[#083F70] group-hover:text-white transition-colors">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 leading-tight">
                            {social.name}
                          </p>
                          <p className="text-xs text-slate-500 truncate">{social.handle}</p>
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#083F70] shrink-0 transition-colors" />
                    </a>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Quick Contact Form */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
            <h3 className="text-xl font-bold text-slate-900">Form Kontak Kami</h3>
            <p className="mt-1 text-sm text-slate-600">
              Kirim pesan langsung ke kotak masuk admin Karierku, atau lanjutkan pesan yang sama ke
              WhatsApp dalam satu klik.
            </p>

            {successMsg && (
              <div className="mt-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-sm text-emerald-800">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Pesan Anda berhasil dikirim</p>
                  <p className="mt-0.5 text-emerald-700">
                    Terima kasih telah menghubungi Karierku. Tim admin akan segera merespons pesan
                    Anda.
                  </p>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="ct-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nama Lengkap *
                </label>
                <input
                  id="ct-name"
                  type="text"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama Anda"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="ct-email"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Alamat Email *
                  </label>
                  <input
                    id="ct-email"
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ct-phone"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Nomor WhatsApp
                  </label>
                  <input
                    id="ct-phone"
                    type="tel"
                    maxLength={32}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="ct-message"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Pesan / Pertanyaan *
                </label>
                <textarea
                  id="ct-message"
                  required
                  rows={5}
                  minLength={10}
                  maxLength={1000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tuliskan pertanyaan Anda seputar pelatihan, sertifikasi BNSP, seminar, webinar, atau layanan Karierku..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                />
                <p className="mt-1 text-right text-xs text-slate-400 font-mono tabular-nums">
                  {message.length}/1000
                </p>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
                <a
                  href={buildWhatsAppUrl(composedWaMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors whitespace-nowrap"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                  Kirim via WhatsApp
                </a>

                <button
                  type="submit"
                  disabled={isSending}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Send className="w-4 h-4" />
                  {isSending ? 'Mengirim...' : 'Kirim Pesan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
