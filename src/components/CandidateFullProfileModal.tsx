import { useEffect, useMemo, useRef, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import {
  Award,
  Briefcase,
  CalendarPlus,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  GraduationCap,
  Mail,
  MapPin,
  Maximize2,
  MessageSquare,
  Minimize2,
  Phone,
  Printer,
  RefreshCw,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { resolveResumeDataUrl, triggerDownloadDataUrl } from './CandidateDocsAndPrefs';
import { CandidateAvatarHoverZoom, CandidatePhotoLightbox } from './CandidatePhotoZoom';
import { ResumePreviewModal, type PreviewTarget } from './ResumePreviewModal';
import { WhatsAppIcon } from './SocialLinks';
import {
  APPLICATION_STATUS_LABELS,
  RESUME_MAX_COUNT,
  calcCandidateProfileStrength,
  formatChatTimestampId,
  formatFileSizeId,
  formatMonthYearRangeId,
  formatTimestampId,
  getInitials,
  isSafeCandidatePhotoUrl,
  parseCareerHistoryJson,
  parseCertificationsJson,
  parseEducationsJson,
  parseLanguagesJson,
  parseSkillsListJson,
  parseStringTagsJson,
  type CandidateProfileRecord,
  type CandidateResumeRecord,
  type JobApplicationRecord,
} from '../types/karierku';

type ModalTab = 'profil' | 'preferensi' | 'dokumen';

interface CandidateFullProfileModalProps {
  open: boolean;
  application: JobApplicationRecord;
  profile: CandidateProfileRecord | null;
  profileLoading: boolean;
  canWrite: boolean;
  waHref: string;
  onClose: () => void;
  onRefresh: () => void;
  onOpenChat: () => void;
  onScheduleInterview: () => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function nl2brEscaped(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, '<br />');
}

export function CandidateFullProfileModal({
  open,
  application,
  profile,
  profileLoading,
  canWrite,
  waHref,
  onClose,
  onRefresh,
  onOpenChat,
  onScheduleInterview,
}: CandidateFullProfileModalProps) {
  const [tab, setTab] = useState<ModalTab>('profil');
  const [isMaximized, setIsMaximized] = useState(false);
  const [photoLightboxOpen, setPhotoLightboxOpen] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab('profil');
    setIsMaximized(false);
    setPhotoLightboxOpen(false);
    setPreviewTarget(null);
    if (scrollBodyRef.current) scrollBodyRef.current.scrollTop = 0;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open, application.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !photoLightboxOpen && !previewTarget) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, photoLightboxOpen, previewTarget]);

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [tab]);

  const parsed = useMemo(() => {
    const photoUrl = profile?.photoUrl && isSafeCandidatePhotoUrl(profile.photoUrl)
      ? profile.photoUrl
      : '';
    const fullName = profile?.fullName || application.fullName;
    const headline = profile?.headline || `${application.jobTitle} · ${application.companyName}`;
    const city = profile?.city || application.city;
    const email = profile?.email || application.email;
    const rawPhone = profile?.phone || application.phone;
    const phoneDisplay = rawPhone
      ? rawPhone.startsWith('+')
        ? rawPhone
        : profile?.phoneCountryCode
          ? `${profile.phoneCountryCode} ${rawPhone}`
          : rawPhone
      : '—';

    const bio = profile?.bio?.trim() || '';
    const coverNote = application.coverNote?.trim() || '';
    const careers = parseCareerHistoryJson(profile?.careerHistoryJson);
    const educations = parseEducationsJson(
      profile?.educationsJson,
      profile ?? {
        educationLevel: application.educationLevel,
        institution: application.institution,
        major: application.major,
        graduationYear: application.graduationYear,
        gpa: application.gpa,
      },
    );
    const certifications = parseCertificationsJson(profile?.certificationsJson);
    const skills = parseSkillsListJson(profile?.skillsListJson, profile?.skills || application.skills);
    const languages = parseLanguagesJson(profile?.languagesJson);
    const desiredRoles = parseStringTagsJson(profile?.desiredRolesJson, profile?.desiredRole);
    const desiredLocations = parseStringTagsJson(
      profile?.desiredLocationsJson,
      profile?.desiredLocation,
    );
    const strength = profile ? calcCandidateProfileStrength(profile) : null;

    return {
      photoUrl,
      fullName,
      headline,
      city,
      email,
      phoneDisplay,
      bio,
      coverNote,
      careers,
      educations,
      certifications,
      skills,
      languages,
      desiredRoles,
      desiredLocations,
      strength,
    };
  }, [application, profile]);

  const [resumes, setResumes] = useState<CandidateResumeRecord[]>([]);
  const [resumesLoading, setResumesLoading] = useState(false);
  const [downloadingResumeId, setDownloadingResumeId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const resumeOwnerUid = profile?.uid || application.candidateUid || '';

  useEffect(() => {
    if (!open || !resumeOwnerUid) {
      setResumes([]);
      return;
    }
    let active = true;
    setResumesLoading(true);
    void getDocs(
      query(
        collection(db, 'candidateProfiles', resumeOwnerUid, 'resumes'),
        orderBy('createdAt', 'desc'),
        limit(RESUME_MAX_COUNT),
      ),
    )
      .then((snap) => {
        if (!active) return;
        const list: CandidateResumeRecord[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<CandidateResumeRecord, 'id'>),
          id: d.id,
        }));
        setResumes(list);
      })
      .catch(() => {
        if (active) setResumes([]);
      })
      .finally(() => {
        if (active) setResumesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, resumeOwnerUid]);

  if (!open) return null;

  const cvUrl = profile?.cvUrl || application.cvUrl || '';
  const portfolioUrl = profile?.portfolioUrl || application.portfolioUrl || '';
  const linkedinUrl = profile?.linkedinUrl || '';
  const instagramUrl = profile?.instagramUrl || '';
  const facebookUrl = profile?.facebookUrl || '';
  const otherSocialUrl = profile?.otherSocialUrl || '';

  const downloadResume = async (cv: CandidateResumeRecord) => {
    if (!resumeOwnerUid) return;
    setDownloadError(null);
    setDownloadingResumeId(cv.id);
    try {
      const resolvedUrl = await resolveResumeDataUrl(resumeOwnerUid, cv);
      triggerDownloadDataUrl(resolvedUrl, cv.fileName, cv.mimeType);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Gagal mengunduh file CV. Silakan coba lagi.',
      );
    } finally {
      setDownloadingResumeId(null);
    }
  };

  const handlePrintProfile = () => {
    const safeName = escapeHtml(parsed.fullName);
    const safeHeadline = escapeHtml(parsed.headline);
    const safeStatus = escapeHtml(APPLICATION_STATUS_LABELS[application.status]);
    const safeAppNo = escapeHtml(application.applicationNumber);
    const safeCity = escapeHtml(parsed.city || '—');
    const safeEmail = escapeHtml(parsed.email);
    const safePhone = escapeHtml(parsed.phoneDisplay);
    const safeJob = escapeHtml(`${application.jobTitle} · ${application.companyName}`);
    const safeAppliedDate = escapeHtml(formatTimestampId(application.createdAt));
    const safeExpYears = escapeHtml(`${profile?.experienceYears ?? application.experienceYears} tahun`);
    const safeSource = escapeHtml(application.source);
    const printedAt = escapeHtml(
      new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date()),
    );

    const avatarHtml = parsed.photoUrl
      ? `<img src="${escapeHtml(parsed.photoUrl)}" alt="${safeName}" style="width:76px;height:76px;border-radius:12px;object-fit:cover;border:2px solid #fff;flex-shrink:0;" />`
      : `<div style="width:76px;height:76px;border-radius:12px;background:#062E54;color:#fff;font-size:24px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid rgba(255,255,255,0.8);flex-shrink:0;">${escapeHtml(getInitials(parsed.fullName))}</div>`;

    const bioHtml = parsed.bio
      ? `<p class="body-text">${nl2brEscaped(parsed.bio)}</p>`
      : parsed.coverNote
        ? `<p class="muted-label">Catatan / Motivasi Lamaran:</p><p class="body-text">${nl2brEscaped(parsed.coverNote)}</p>`
        : `<p class="empty-text">Belum diisi oleh pelamar.</p>`;

    const motivationExtraHtml =
      parsed.bio && parsed.coverNote
        ? `<div class="note-box"><strong>Motivasi saat melamar:</strong> ${nl2brEscaped(parsed.coverNote)}</div>`
        : '';

    const careersHtml =
      parsed.careers.length > 0
        ? parsed.careers
            .map((car) => {
              const { rangeText, durationText } = formatMonthYearRangeId(
                car.startMonth,
                car.startYear,
                car.endMonth,
                car.endYear,
                car.isCurrent,
              );
              const meta = [rangeText, durationText ? `(${durationText})` : '']
                .filter(Boolean)
                .join(' ');
              return `<div class="card">
                <div class="card-title">${escapeHtml(car.title)}</div>
                <div class="card-sub">${escapeHtml(car.company)}</div>
                ${meta ? `<div class="card-meta">${escapeHtml(meta)}</div>` : ''}
                ${car.description ? `<p class="card-desc">${nl2brEscaped(car.description)}</p>` : ''}
              </div>`;
            })
            .join('')
        : profile?.experienceSummary?.trim()
          ? `<div class="card"><p class="card-desc">${nl2brEscaped(profile.experienceSummary)}</p></div>`
          : `<p class="empty-text">Belum ada riwayat karier yang ditambahkan.</p>`;

    const educationsHtml =
      parsed.educations.length > 0
        ? parsed.educations
            .map((edu) => {
              const statusText = edu.isCompleted
                ? edu.completionYear
                  ? `Selesai ${edu.completionYear}`
                  : 'Kualifikasi selesai'
                : 'Sedang menempuh';
              return `<div class="card">
                <div class="card-title">${escapeHtml(edu.qualification)}</div>
                <div class="card-sub">${escapeHtml(edu.institution)}</div>
                <div class="card-meta">${escapeHtml(statusText)}</div>
                ${edu.highlights ? `<p class="card-desc">${nl2brEscaped(edu.highlights)}</p>` : ''}
              </div>`;
            })
            .join('')
        : `<p class="empty-text">Belum ada informasi pendidikan.</p>`;

    const certificationsHtml =
      parsed.certifications.length > 0
        ? parsed.certifications
            .map((cert) => {
              const { rangeText } = formatMonthYearRangeId(
                cert.issueMonth,
                cert.issueYear,
                cert.expiryMonth,
                cert.expiryYear,
                cert.noExpiry,
              );
              return `<div class="card">
                <div class="card-title">${escapeHtml(cert.name)} <span class="badge">${escapeHtml(cert.kind)}</span></div>
                ${cert.issuer ? `<div class="card-sub">${escapeHtml(cert.issuer)}</div>` : ''}
                ${rangeText ? `<div class="card-meta">${escapeHtml(rangeText)}</div>` : ''}
                ${cert.description ? `<p class="card-desc">${nl2brEscaped(cert.description)}</p>` : ''}
              </div>`;
            })
            .join('')
        : profile?.certifications?.trim()
          ? `<div class="card"><p class="card-desc">${nl2brEscaped(profile.certifications)}</p></div>`
          : `<p class="empty-text">Belum ada lisensi, sertifikasi, seminar, atau pelatihan.</p>`;

    const skillsHtml =
      parsed.skills.length > 0
        ? `<div class="chips">${parsed.skills.map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join('')}</div>`
        : `<p class="empty-text">Belum ada keahlian ditambahkan.</p>`;

    const languagesHtml =
      parsed.languages.length > 0
        ? `<div class="lang-grid">${parsed.languages
            .map(
              (lang) =>
                `<div class="lang-item"><strong>${escapeHtml(lang.name)}</strong><span>${escapeHtml(lang.proficiency)}</span></div>`,
            )
            .join('')}</div>`
        : `<p class="empty-text">Belum ada bahasa yang ditambahkan.</p>`;

    const safeLinkRow = (label: string, url: string) => {
      const value = url.trim().startsWith('https://')
        ? `<a href="${escapeHtml(url)}" style="color:#083F70;text-decoration:underline;word-break:break-all;">${escapeHtml(url)}</a>`
        : `<span class="empty-text">Tidak tersedia</span>`;
      return `<div class="kv"><div class="kv-label">${escapeHtml(label)}</div><div class="kv-val">${value}</div></div>`;
    };

    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Profil Kandidat - ${safeName}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; background: #fff; font-size: 12px; line-height: 1.5; }
    @page { size: A4; margin: 12mm; }
    .header { background: #083F70; color: #fff; padding: 20px 24px; border-bottom: 4px solid #F5A600; display: flex; gap: 16px; align-items: flex-start; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .header-meta { font-size: 10.5px; color: #F5A600; font-weight: 700; margin-bottom: 4px; }
    .header-meta span { color: rgba(255,255,255,0.85); font-weight: 500; }
    .header h1 { margin: 0; font-size: 21px; line-height: 1.2; }
    .header-sub { margin: 4px 0 8px; font-size: 12px; color: rgba(255,255,255,0.9); }
    .contacts { display: flex; flex-wrap: wrap; gap: 12px; font-size: 11px; color: rgba(255,255,255,0.92); }
    .content { padding: 18px 24px; }
    .metrics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; padding-bottom: 14px; border-bottom: 1px solid #e2e8f0; margin-bottom: 16px; }
    .metric-label { font-size: 10px; color: #64748b; }
    .metric-val { font-size: 11.5px; font-weight: 700; color: #0f172a; margin-top: 2px; }
    section { margin-bottom: 16px; page-break-inside: avoid; }
    h2 { font-size: 13px; color: #083F70; margin: 0 0 8px; padding-bottom: 4px; border-bottom: 1px solid #e2e8f0; }
    .body-text { margin: 0; font-size: 11.5px; color: #334155; }
    .muted-label { margin: 0 0 2px; font-size: 10.5px; color: #64748b; font-weight: 600; }
    .empty-text { margin: 0; font-size: 11px; color: #64748b; font-style: italic; }
    .note-box { margin-top: 8px; padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; font-size: 11px; color: #334155; }
    .card { padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 8px; page-break-inside: avoid; }
    .card-title { font-size: 12px; font-weight: 700; color: #0f172a; }
    .card-sub { font-size: 11px; font-weight: 600; color: #334155; margin-top: 1px; }
    .card-meta { font-size: 10px; color: #64748b; margin-top: 2px; }
    .card-desc { margin: 6px 0 0; font-size: 11px; color: #334155; }
    .badge { display: inline-block; font-size: 9.5px; font-weight: 600; padding: 1px 6px; background: #fff; border: 1px solid #cbd5e1; border-radius: 4px; color: #334155; margin-left: 4px; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { padding: 3px 9px; font-size: 11px; font-weight: 500; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; color: #0f172a; }
    .lang-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    .lang-item { padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; display: flex; justify-content: space-between; font-size: 11px; }
    .lang-item span { color: #083F70; font-weight: 600; }
    .kv-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    .kv { padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; }
    .kv-label { font-size: 10px; color: #64748b; }
    .kv-val { font-size: 11px; font-weight: 600; color: #0f172a; margin-top: 2px; }
    .footer { margin-top: 18px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 10px; color: #64748b; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    ${avatarHtml}
    <div style="min-width:0;flex:1;">
      <div class="header-meta">${safeStatus} <span>· ${safeAppNo}${parsed.strength ? ` · Profil Portal ${parsed.strength.percent}%` : ''}</span></div>
      <h1>${safeName}</h1>
      <div class="header-sub">${safeHeadline}</div>
      <div class="contacts">
        <span>Kota: ${safeCity}</span>
        <span>Email: ${safeEmail}</span>
        <span>Telp: ${safePhone}</span>
      </div>
    </div>
  </div>
  <div class="content">
    <div class="metrics">
      <div><div class="metric-label">Posisi Dilamar</div><div class="metric-val">${safeJob}</div></div>
      <div><div class="metric-label">Tanggal Melamar</div><div class="metric-val">${safeAppliedDate}</div></div>
      <div><div class="metric-label">Pengalaman</div><div class="metric-val">${safeExpYears}</div></div>
      <div><div class="metric-label">Sumber Lamaran</div><div class="metric-val">${safeSource}</div></div>
    </div>

    <section><h2>1. Ringkasan Pribadi</h2>${bioHtml}${motivationExtraHtml}</section>
    <section><h2>2. Riwayat Karier (${parsed.careers.length})</h2>${careersHtml}</section>
    <section><h2>3. Informasi Pendidikan (${parsed.educations.length})</h2>${educationsHtml}</section>
    <section><h2>4. Lisensi &amp; Sertifikasi — Seminar, Training/Pelatihan (${parsed.certifications.length})</h2>${certificationsHtml}</section>
    <section><h2>5. Keahlian (${parsed.skills.length})</h2>${skillsHtml}</section>
    <section><h2>6. Bahasa (${parsed.languages.length})</h2>${languagesHtml}</section>

    <section>
      <h2>7. Preferensi &amp; Visibilitas</h2>
      <div class="kv-grid">
        <div class="kv"><div class="kv-label">Posisi Diminati</div><div class="kv-val">${escapeHtml(parsed.desiredRoles.length > 0 ? parsed.desiredRoles.join(', ') : profile?.desiredRole || '—')}</div></div>
        <div class="kv"><div class="kv-label">Tipe Pekerjaan</div><div class="kv-val">${escapeHtml(profile?.desiredEmploymentType || '—')}</div></div>
        <div class="kv"><div class="kv-label">Lokasi Kerja Preferensi</div><div class="kv-val">${escapeHtml(parsed.desiredLocations.length > 0 ? parsed.desiredLocations.join(', ') : profile?.desiredLocation || '—')}</div></div>
        <div class="kv"><div class="kv-label">Ekspektasi Gaji Bulanan</div><div class="kv-val">${escapeHtml(profile?.expectedSalary || '—')}</div></div>
        <div class="kv"><div class="kv-label">Ketersediaan Mulai</div><div class="kv-val">${escapeHtml(profile?.availability || '—')}</div></div>
        <div class="kv"><div class="kv-label">Status &amp; Visibilitas</div><div class="kv-val">${escapeHtml(profile ? `${profile.visibility === 'public' ? 'Publik' : 'Privat'} · ${profile.openToWork ? 'Terbuka untuk Kerja' : 'Tidak Aktif Mencari'}` : 'Belum terhubung Portal Pelamar')}</div></div>
      </div>
    </section>

    <section>
      <h2>8. Dokumen &amp; Tautan</h2>
      ${resumes.length > 0 ? `<div class="note-box" style="margin-bottom:8px;"><strong>File CV / Resume Terunggah:</strong> ${resumes.map((r) => `${escapeHtml(r.fileName)} (${escapeHtml(formatFileSizeId(r.sizeBytes))}${r.isDefault ? ', Default' : ''})`).join('; ')}</div>` : ''}
      <div class="kv-grid">
        ${safeLinkRow('Tautan CV Utama', cvUrl)}
        ${safeLinkRow('Portofolio', portfolioUrl)}
        ${safeLinkRow('1. LinkedIn', linkedinUrl)}
        ${safeLinkRow('2. Instagram', instagramUrl)}
        ${safeLinkRow('3. Facebook', facebookUrl)}
        ${safeLinkRow('4. Lainnya', otherSocialUrl)}
      </div>
      ${profile?.referencesText?.trim() ? `<div class="note-box" style="margin-top:8px;"><strong>Referensi Profesional:</strong><br />${nl2brEscaped(profile.referencesText)}</div>` : ''}
    </section>

    <div class="footer">
      <span>Dicetak dari Karierku Job Portal &amp; ATS</span>
      <span>${printedAt}</span>
    </div>
  </div>
</body>
</html>`;

    try {
      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const frameWindow = iframe.contentWindow;
      const frameDoc = frameWindow?.document;
      if (!frameWindow || !frameDoc) {
        iframe.remove();
        window.print();
        return;
      }

      frameDoc.open();
      frameDoc.write(html);
      frameDoc.close();

      window.setTimeout(() => {
        try {
          frameWindow.focus();
          frameWindow.print();
        } catch {
          window.print();
        } finally {
          window.setTimeout(() => iframe.remove(), 1200);
        }
      }, 250);
    } catch {
      window.print();
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center ${
        isMaximized ? 'p-0' : 'p-3 sm:p-6'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={`Informasi lengkap ${parsed.fullName}`}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Card: Popup (Minimize) or Full Browser Window (Maximize) */}
      <div
        className={`relative z-10 bg-white shadow-2xl overflow-hidden flex flex-col transition-all duration-150 ${
          isMaximized
            ? 'w-screen h-screen max-w-none max-h-none rounded-none'
            : 'w-full max-w-3xl max-h-[90vh] rounded-2xl'
        }`}
      >
        {/* Navy Header (relative z-20 so avatar auto-zoom popover floats above tabs) */}
        <header className="relative z-20 bg-[#083F70] text-white px-5 sm:px-7 py-5 sm:py-6 shrink-0">
          <div className={`${isMaximized ? 'max-w-5xl mx-auto' : ''} flex items-start justify-between gap-4`}>
            <div className="flex items-start gap-4 min-w-0">
              <CandidateAvatarHoverZoom
                photoUrl={parsed.photoUrl}
                fullName={parsed.fullName}
                onOpenLightbox={() => setPhotoLightboxOpen(true)}
              />

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                  <span className="font-bold text-[#F5A600]">
                    {APPLICATION_STATUS_LABELS[application.status]}
                  </span>
                  <span aria-hidden="true" className="text-white/40">
                    ·
                  </span>
                  <span className="font-mono text-white/85">{application.applicationNumber}</span>
                  {parsed.strength && (
                    <>
                      <span aria-hidden="true" className="text-white/40">
                        ·
                      </span>
                      <span className="text-emerald-300 font-semibold">
                        Profil Portal {parsed.strength.percent}%
                      </span>
                    </>
                  )}
                </div>

                <h2 className="text-xl sm:text-2xl font-bold leading-tight break-words">
                  {parsed.fullName}
                </h2>
                <p className="text-xs sm:text-sm text-white/85 line-clamp-2">{parsed.headline}</p>

                <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-white/80">
                  {parsed.city && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#F5A600]" />
                      {parsed.city}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 break-all">
                    <Mail className="w-3.5 h-3.5 text-[#F5A600]" />
                    {parsed.email}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-[#F5A600]" />
                    {parsed.phoneDisplay}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onRefresh}
                disabled={profileLoading}
                title="Muat ulang profil terbaru dari Portal Pelamar"
                aria-label="Muat ulang profil"
                className="p-2 text-white/75 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <RefreshCw className={`w-4 h-4 ${profileLoading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setIsMaximized(false)}
                disabled={!isMaximized}
                title="Minimize (tampilan popup)"
                aria-label="Minimize ke tampilan popup"
                className={`p-2 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                  !isMaximized
                    ? 'text-[#F5A600] bg-white/15 cursor-default'
                    : 'text-white/80 hover:text-white hover:bg-white/10 cursor-pointer'
                }`}
              >
                <Minimize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsMaximized(true)}
                disabled={isMaximized}
                title="Maximize (tampilan layar penuh)"
                aria-label="Maximize ke tampilan layar penuh"
                className={`p-2 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                  isMaximized
                    ? 'text-[#F5A600] bg-white/15 cursor-default'
                    : 'text-white/80 hover:text-white hover:bg-white/10 cursor-pointer'
                }`}
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                title="Tutup"
                aria-label="Tutup popup"
                className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        {/* Underline Tabs */}
        <nav className="relative z-10 px-5 sm:px-7 border-b border-slate-200 bg-white shrink-0">
          <div
            className={`${isMaximized ? 'max-w-5xl mx-auto' : ''} flex items-center gap-6 text-xs sm:text-sm overflow-x-auto`}
          >
            {(
              [
                { id: 'profil', label: 'Profil Lengkap' },
                { id: 'preferensi', label: 'Preferensi & Visibilitas' },
                { id: 'dokumen', label: 'Dokumen & Tautan' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-3.5 font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer focus:outline-none focus-visible:text-[#083F70] ${
                  tab === item.id
                    ? 'border-[#083F70] text-[#083F70]'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </nav>

        {/* Scrollable Body */}
        <div
          ref={scrollBodyRef}
          className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-7 py-5 sm:py-6 bg-white"
        >
          <div className={`${isMaximized ? 'max-w-5xl mx-auto' : ''} space-y-6`}>
          {profileLoading && !profile && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
              Memuat data terbaru dari Portal Pelamar...
            </div>
          )}

          {!profileLoading && !profile && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
              <UserCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <p className="leading-relaxed">
                Kandidat ini belum melengkapi akun di <strong>Portal Pelamar</strong>. Data di bawah
                ditampilkan dari formulir lamaran awal ({application.source}).
              </p>
            </div>
          )}

          {tab === 'profil' && (
            <div className="space-y-6">
              {/* Highlight Metrics Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-5 border-b border-slate-100">
                <div>
                  <p className="text-[11px] text-slate-500">Posisi Dilamar</p>
                  <p className="text-xs font-bold text-slate-900 mt-0.5 leading-snug">
                    {application.jobTitle}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Tanggal Melamar</p>
                  <p className="text-xs font-bold text-slate-900 mt-0.5">
                    {formatTimestampId(application.createdAt)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Pengalaman</p>
                  <p className="text-xs font-bold text-slate-900 mt-0.5 tabular-nums">
                    {profile?.experienceYears ?? application.experienceYears} tahun
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Sumber Lamaran</p>
                  <p className="text-xs font-bold text-slate-900 mt-0.5">{application.source}</p>
                </div>
              </div>

              {/* 1. Ringkasan Pribadi */}
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900">1. Ringkasan Pribadi</h3>
                {parsed.bio ? (
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {parsed.bio}
                  </p>
                ) : parsed.coverNote ? (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-slate-500">
                      Catatan / Motivasi Lamaran:
                    </p>
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {parsed.coverNote}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Belum diisi oleh pelamar.</p>
                )}
                {parsed.bio && parsed.coverNote && (
                  <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700">
                    <span className="font-semibold text-slate-800">Motivasi saat melamar: </span>
                    {parsed.coverNote}
                  </div>
                )}
              </section>

              {/* 2. Riwayat Karier */}
              <section className="space-y-3 pt-4 border-t border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-[#083F70]" />
                  <span>2. Riwayat Karier ({parsed.careers.length})</span>
                </h3>
                {parsed.careers.length > 0 ? (
                  <div className="space-y-3">
                    {parsed.careers.map((car) => {
                      const { rangeText, durationText } = formatMonthYearRangeId(
                        car.startMonth,
                        car.startYear,
                        car.endMonth,
                        car.endYear,
                        car.isCurrent,
                      );
                      return (
                        <div
                          key={car.id}
                          className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1"
                        >
                          <p className="text-sm font-bold text-slate-900">{car.title}</p>
                          <p className="text-xs font-semibold text-slate-700">{car.company}</p>
                          {(rangeText || durationText) && (
                            <p className="text-[11px] text-slate-500">
                              {rangeText}
                              {rangeText && durationText ? ' ' : ''}
                              {durationText ? `(${durationText})` : ''}
                            </p>
                          )}
                          {car.description && (
                            <p className="pt-2 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                              {car.description}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : profile?.experienceSummary?.trim() ? (
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line p-4 bg-slate-50 border border-slate-200 rounded-xl">
                    {profile.experienceSummary}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">Belum ada riwayat karier yang ditambahkan.</p>
                )}
              </section>

              {/* 3. Informasi Pendidikan */}
              <section className="space-y-3 pt-4 border-t border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-[#083F70]" />
                  <span>3. Informasi Pendidikan ({parsed.educations.length})</span>
                </h3>
                {parsed.educations.length > 0 ? (
                  <div className="space-y-3">
                    {parsed.educations.map((edu) => (
                      <div
                        key={edu.id}
                        className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1"
                      >
                        <p className="text-sm font-bold text-slate-900">{edu.qualification}</p>
                        <p className="text-xs font-semibold text-slate-700">{edu.institution}</p>
                        <p className="text-[11px] text-slate-500">
                          {edu.isCompleted
                            ? edu.completionYear
                              ? `Selesai ${edu.completionYear}`
                              : 'Kualifikasi selesai'
                            : 'Sedang menempuh'}
                        </p>
                        {edu.highlights && (
                          <p className="pt-1.5 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                            {edu.highlights}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Belum ada informasi pendidikan.</p>
                )}
              </section>

              {/* 4. Lisensi & Sertifikasi */}
              <section className="space-y-3 pt-4 border-t border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#083F70]" />
                  <span>
                    4. Lisensi &amp; Sertifikasi — Seminar, Training/Pelatihan (
                    {parsed.certifications.length})
                  </span>
                </h3>
                {parsed.certifications.length > 0 ? (
                  <div className="space-y-3">
                    {parsed.certifications.map((cert) => {
                      const { rangeText } = formatMonthYearRangeId(
                        cert.issueMonth,
                        cert.issueYear,
                        cert.expiryMonth,
                        cert.expiryYear,
                        cert.noExpiry,
                      );
                      return (
                        <div
                          key={cert.id}
                          className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-slate-900">{cert.name}</p>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                              {cert.kind}
                            </span>
                          </div>
                          {cert.issuer && (
                            <p className="text-xs font-semibold text-slate-700">{cert.issuer}</p>
                          )}
                          {rangeText && <p className="text-[11px] text-slate-500">{rangeText}</p>}
                          {cert.description && (
                            <p className="pt-1.5 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                              {cert.description}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : profile?.certifications?.trim() ? (
                  <p className="text-xs text-slate-700 p-4 bg-slate-50 border border-slate-200 rounded-xl whitespace-pre-line">
                    {profile.certifications}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">
                    Belum ada lisensi, sertifikasi, seminar, atau pelatihan.
                  </p>
                )}
              </section>

              {/* 5. Keahlian */}
              <section className="space-y-2.5 pt-4 border-t border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#083F70]" />
                  <span>5. Keahlian ({parsed.skills.length})</span>
                </h3>
                {parsed.skills.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {parsed.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-3 py-1 text-xs font-medium text-slate-800 bg-slate-100 border border-slate-200 rounded-lg"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Belum ada keahlian ditambahkan.</p>
                )}
              </section>

              {/* 6. Bahasa */}
              <section className="space-y-2.5 pt-4 border-t border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-[#083F70]" />
                  <span>6. Bahasa ({parsed.languages.length})</span>
                </h3>
                {parsed.languages.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {parsed.languages.map((lang) => (
                      <div
                        key={lang.id}
                        className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2"
                      >
                        <span className="text-xs font-bold text-slate-900">{lang.name}</span>
                        <span className="text-[11px] font-medium text-[#083F70]">
                          {lang.proficiency}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Belum ada bahasa yang ditambahkan.</p>
                )}
              </section>
            </div>
          )}

          {tab === 'preferensi' && (
            <div className="space-y-5">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <p className="text-[11px] font-semibold text-slate-500">
                  Posisi / Peran yang Diminati
                </p>
                {parsed.desiredRoles.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {parsed.desiredRoles.map((role) => (
                      <span
                        key={role}
                        className="px-3 py-1 text-xs font-semibold text-[#083F70] bg-white border border-[#083F70]/25 rounded-lg"
                      >
                        {role}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm font-bold text-slate-900">—</p>
                )}
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <p className="text-[11px] font-semibold text-slate-500">
                  Lokasi Kerja Preferensi
                </p>
                {parsed.desiredLocations.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {parsed.desiredLocations.map((loc) => (
                      <span
                        key={loc}
                        className="px-3 py-1 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg"
                      >
                        {loc}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm font-bold text-slate-900">—</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                  <p className="text-[11px] text-slate-500">Tipe Pekerjaan Pilihan</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">
                    {profile?.desiredEmploymentType || '—'}
                  </p>
                </div>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                  <p className="text-[11px] text-slate-500">Ketersediaan Mulai Kerja</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">
                    {profile?.availability || '—'}
                  </p>
                </div>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                  <p className="text-[11px] text-slate-500">Ekspektasi Gaji Bulanan</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">
                    {profile?.expectedSalary || '—'}
                  </p>
                </div>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                  <p className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" />
                    Status &amp; Visibilitas Akun
                  </p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">
                    {profile
                      ? `${profile.visibility === 'public' ? 'Publik (Terlihat HR)' : 'Privat (Hanya Lamar)'} · ${
                          profile.openToWork ? 'Terbuka untuk Kerja' : 'Tidak Aktif Mencari'
                        }`
                      : 'Belum terhubung Portal Pelamar'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === 'dokumen' && (
            <div className="space-y-4">
              {/* Uploaded Resumes from Computer */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#083F70]" />
                  File CV / Resume Terunggah ({resumes.length})
                </p>
                {resumesLoading ? (
                  <p className="text-xs text-slate-500 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    Memuat dokumen CV...
                  </p>
                ) : resumes.length > 0 ? (
                  <div className="space-y-2">
                    {resumes.map((cv) => (
                      <div
                        key={cv.id}
                        className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {cv.fileName}
                            </p>
                            {cv.isDefault && (
                              <span className="text-[10px] font-bold text-[#083F70] bg-white border border-slate-300 px-1.5 py-0.5 rounded shrink-0">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {formatFileSizeId(cv.sizeBytes)} · {formatChatTimestampId(cv.createdAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewTarget({
                                kind: 'resume',
                                title: cv.fileName,
                                resume: cv,
                                ownerUid: resumeOwnerUid,
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-[#083F70] bg-white border border-[#083F70]/35 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Preview
                          </button>
                          <button
                            type="button"
                            disabled={downloadingResumeId === cv.id}
                            onClick={() => void downloadResume(cv)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {downloadingResumeId === cv.id ? 'Mengunduh...' : 'Unduh'}
                          </button>
                        </div>
                      </div>
                    ))}
                    {downloadError && (
                      <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-700">
                        {downloadError}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    Belum ada file CV yang diunggah dari perangkat.
                  </p>
                )}
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <p className="text-xs font-bold text-slate-800">Tautan CV Utama (Google Drive / HTTPS)</p>
                {cvUrl.startsWith('https://') ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={cvUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#083F70] hover:underline break-all min-w-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      {cvUrl}
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewTarget({
                          kind: 'external',
                          title: `CV Utama — ${parsed.fullName}`,
                          externalUrl: cvUrl,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#083F70] bg-white border border-[#083F70]/35 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
                    >
                      <Eye className="w-3 h-3" />
                      Preview
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Pelamar belum menyertakan tautan CV.</p>
                )}
              </div>

              {/* Social Media Links */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { label: '1. LinkedIn', url: linkedinUrl },
                  { label: '2. Instagram', url: instagramUrl },
                  { label: '3. Facebook', url: facebookUrl },
                  { label: '4. Lainnya', url: otherSocialUrl },
                ].map((soc) => (
                  <div
                    key={soc.label}
                    className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1"
                  >
                    <p className="text-[11px] font-bold text-slate-700">{soc.label}</p>
                    {soc.url.startsWith('https://') ? (
                      <a
                        href={soc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#083F70] hover:underline break-all"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        {soc.url}
                      </a>
                    ) : (
                      <p className="text-xs text-slate-400">Tidak diisi</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <p className="text-xs font-bold text-slate-800">Tautan Portofolio</p>
                {portfolioUrl.startsWith('https://') ? (
                  <a
                    href={portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#083F70] hover:underline break-all"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    {portfolioUrl}
                  </a>
                ) : (
                  <p className="text-xs text-slate-500">Tidak ada tautan portofolio.</p>
                )}
              </div>

              {profile?.referencesText?.trim() && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <p className="text-xs font-bold text-slate-800">Referensi Profesional</p>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                    {profile.referencesText}
                  </p>
                </div>
              )}
            </div>
          )}
          </div>
        </div>

        {/* Footer */}
        <footer className="px-5 sm:px-7 py-4 border-t border-slate-200 bg-slate-50 shrink-0">
          <div className={`${isMaximized ? 'max-w-5xl mx-auto' : ''} flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex flex-wrap items-center gap-2">
            {canWrite && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onScheduleInterview();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  Jadwalkan Meet
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChat();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Chat Kandidat
                </button>
              </>
            )}
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-700 bg-white border border-emerald-200 rounded-lg hover:bg-emerald-50"
            >
              <WhatsAppIcon className="w-3.5 h-3.5" />
              WhatsApp
            </a>
            <button
              type="button"
              onClick={handlePrintProfile}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg cursor-pointer"
          >
            Tutup
          </button>
          </div>
        </footer>
      </div>

      {/* Product-style Photo Zoom Lightbox */}
      <CandidatePhotoLightbox
        open={photoLightboxOpen}
        photoUrl={parsed.photoUrl}
        fullName={parsed.fullName}
        onClose={() => setPhotoLightboxOpen(false)}
      />

      {/* In-app CV / Resume Preview Modal */}
      <ResumePreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
}
