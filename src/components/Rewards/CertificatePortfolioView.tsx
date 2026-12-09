import React, { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  CalendarDays,
  Download,
  ExternalLink,
  FileText,
  LayoutTemplate,
  LoaderCircle,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { api, resolveAssetUrl } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { InternshipCertificate } from '../../types';
import { buildCertificatePdf, CERTIFICATE_TEMPLATES, getCertificateTemplate } from '../../utils/certificateTemplate';
import { PageHeader } from '../PageHeader';
import { CertificateTemplatePreview } from './CertificateTemplatePreview';

const MAX_CERTIFICATE_BYTES = 2.5 * 1024 * 1024;

const todayInput = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });

const formatCertificateDate = (value: string) => {
  const date = new Date(`${value}T00:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
};

const formatFileSize = (bytes: number) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '-';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const CertificatePortfolioView: React.FC = () => {
  const { currentUser, users } = useApp();
  const isTrainee = currentUser.role === 'trainee';
  const canManage = currentUser.role === 'admin';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloadingCertificateId, setDownloadingCertificateId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [certificates, setCertificates] = useState<InternshipCertificate[]>([]);
  const [certificateFile, setCertificateFile] = useState<File | null>(null);
  const [certMode, setCertMode] = useState<'template' | 'upload'>('template');
  const [templateId, setTemplateId] = useState(CERTIFICATE_TEMPLATES[0].id);
  const [numberAuto, setNumberAuto] = useState(true);
  const [numberRefreshKey, setNumberRefreshKey] = useState(0);
  const certificateInputRef = useRef<HTMLInputElement>(null);
  const [certForm, setCertForm] = useState({
    traineeId: '',
    title: 'Sertifikat Kelulusan Magang',
    certificateNumber: '',
    portfolioUrl: '',
    issuedDate: todayInput(),
    description: '',
  });

  const recipients = users
    .filter(user => user.role === 'trainee' || user.role === 'mentor' || user.role === 'admin')
    .sort((a, b) => a.name.localeCompare(b.name, 'id-ID'));

  const roleLabel = (role: string) =>
    role === 'trainee' ? 'Peserta' : role === 'mentor' ? 'Mentor' : 'Instruktur';

  const selectedRecipient = recipients.find(recipient => recipient.id === certForm.traineeId);
  const activeTemplate = getCertificateTemplate(templateId);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const certRes = await api.getCertificates();
      setCertificates(certRes.certificates);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Gagal memuat sertifikat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  // Nomor sertifikat otomatis mengikuti penerima & tanggal terbit
  // (B03-007/OJT/WEB/PSA/XII/2026).
  useEffect(() => {
    if (!canManage || !numberAuto || !certForm.traineeId) return;
    let cancelled = false;
    const loadNumber = async () => {
      try {
        const result = await api.getNextCertificateNumber(certForm.issuedDate, certForm.traineeId);
        if (!cancelled && result.certificateNumber) {
          setCertForm(previous => ({ ...previous, certificateNumber: result.certificateNumber }));
        }
      } catch {
        // Kegagalan mengambil nomor otomatis tidak menghalangi penerbitan.
      }
    };
    void loadNumber();
    return () => { cancelled = true; };
  }, [canManage, numberAuto, certForm.traineeId, certForm.issuedDate, numberRefreshKey]);

  const issueCertificate = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!canManage) {
      setError('Hanya admin yang dapat menerbitkan sertifikat.');
      return;
    }
    if (!certForm.traineeId) {
      setError('Pilih penerima yang akan menerima sertifikat.');
      return;
    }
    if (certMode === 'upload' && !certificateFile) {
      setError('Unggah berkas sertifikat (PDF atau gambar) terlebih dahulu.');
      return;
    }
    if (certMode === 'upload' && certificateFile) {
      if (certificateFile.size > MAX_CERTIFICATE_BYTES) {
        setError('Ukuran berkas sertifikat maksimal 2,5 MB.');
        return;
      }
      if (!/\.(pdf|jpe?g|png|webp)$/i.test(certificateFile.name)) {
        setError('Berkas sertifikat harus PDF, JPG, PNG, atau WEBP.');
        return;
      }
    }
    if (certForm.portfolioUrl.trim()) {
      try {
        const url = new URL(certForm.portfolioUrl.trim());
        if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('invalid');
      } catch {
        setError('Tautan portofolio harus URL HTTP/HTTPS yang valid.');
        return;
      }
    }

    setSaving(true);
    try {
      let fileToSend = certificateFile;
      if (certMode === 'template') {
        fileToSend = await buildCertificatePdf({
          templateId,
          title: certForm.title.trim(),
          recipientName: selectedRecipient?.name || '',
          nim: selectedRecipient?.nim || '',
          description: certForm.description.trim(),
          issuedDate: certForm.issuedDate,
          certificateNumber: certForm.certificateNumber.trim(),
          portfolioUrl: certForm.portfolioUrl.trim(),
          issuerName: currentUser.name,
          issuerRole: 'Admin',
        });
      }
      if (!fileToSend) {
        setError('Berkas sertifikat belum siap. Coba lagi.');
        return;
      }
      const result = await api.issueCertificate({
        traineeId: certForm.traineeId,
        title: certForm.title.trim(),
        description: certForm.description.trim(),
        certificateNumber: certForm.certificateNumber.trim(),
        portfolioUrl: certForm.portfolioUrl.trim(),
        issuedDate: certForm.issuedDate,
        file: fileToSend,
      });
      setNotice(result.message || 'Sertifikat berhasil diterbitkan dan langsung tersedia di akun penerima.');
      setCertForm({
        traineeId: '',
        title: 'Sertifikat Kelulusan Magang',
        certificateNumber: '',
        portfolioUrl: '',
        issuedDate: todayInput(),
        description: '',
      });
      setCertificateFile(null);
      setNumberAuto(true);
      setNumberRefreshKey(previous => previous + 1);
      if (certificateInputRef.current) certificateInputRef.current.value = '';
      await loadData();
    } catch (issueError) {
      setError(issueError instanceof Error ? issueError.message : 'Gagal menerbitkan sertifikat.');
    } finally {
      setSaving(false);
    }
  };

  const deleteCertificate = async (certificate: InternshipCertificate) => {
    if (!canManage) {
      setError('Hanya admin yang dapat menghapus sertifikat.');
      return;
    }
    if (!window.confirm(`Hapus sertifikat "${certificate.title}" milik ${certificate.traineeName}? Penerima tidak akan dapat mengunduhnya lagi.`)) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api.deleteCertificate(certificate.id);
      setCertificates(previous => previous.filter(item => item.id !== certificate.id));
      setNotice('Sertifikat berhasil dihapus.');
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Gagal menghapus sertifikat.');
    } finally {
      setSaving(false);
    }
  };

  const downloadCertificate = async (certificate: InternshipCertificate) => {
    setDownloadingCertificateId(certificate.id);
    setError('');
    try {
      const token = api.getToken();
      const response = await fetch(`${resolveAssetUrl(certificate.fileUrl)}?download=1`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.ok) {
        throw new Error(response.status === 401
          ? 'Sesi Anda berakhir. Silakan masuk kembali untuk mengunduh sertifikat.'
          : 'Sertifikat gagal diunduh. Coba lagi.');
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = certificate.fileName || `${certificate.title}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : 'Sertifikat gagal diunduh.');
    } finally {
      setDownloadingCertificateId('');
    }
  };

  return (
    <section className="w-full min-w-0 space-y-5">
      <PageHeader
        eyebrow="SERTIFIKAT & PORTOFOLIO"
        title="Sertifikat & Portofolio"
        description={isTrainee
          ? 'Lihat dan unduh sertifikat magang Anda. Tautan portofolio yang diterbitkan juga tersedia di sini.'
          : canManage
            ? 'Terbitkan sertifikat magang, lampirkan catatan pencapaian, dan tambahkan tautan portofolio peserta secara terpisah dari katalog reward.'
            : 'Lihat dan unduh sertifikat. Tautan portofolio yang telah diterbitkan juga tersedia di sini.'}
      />

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{notice}</div>}

      {loading ? (
        <div className="flex items-center justify-center gap-3 rounded-2xl border border-[#E4EAF0] bg-white p-12 text-sm font-semibold text-[#6F7F8D]">
          <LoaderCircle className="h-5 w-5 animate-spin" /> Memuat sertifikat...
        </div>
      ) : (
        <div className="space-y-5">
          {canManage && (
            <form onSubmit={issueCertificate} className="rounded-2xl border border-[#E4EAF0] bg-white p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF2F8] text-[#28618F]">
                  <Award className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-bold text-[#123B59]">Terbitkan Sertifikat / Portofolio</h2>
                  <p className="mt-1 text-xs leading-5 text-[#6F7F8D]">
                    Pilih template, isi nama penerima dan tanggal terbit, lalu Terbitkan. Sertifikat PDF langsung dibuat dari template dan tampil di akun penerima. Anda juga dapat mengunggah berkas sertifikat sendiri.
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs font-bold text-[#6F7F8D]">Penerima sertifikat
                      <select
                        required
                        value={certForm.traineeId}
                        onChange={event => setCertForm({ ...certForm, traineeId: event.target.value })}
                        className="mt-1.5 w-full rounded-xl border border-[#DCE4EA] bg-white px-3 py-2.5 text-sm font-medium text-[#123B59] outline-none focus:border-[#4C83B5]"
                      >
                        <option value="">Pilih penerima</option>
                        {recipients.map(recipient => (
                          <option key={recipient.id} value={recipient.id}>
                            {roleLabel(recipient.role)} · {recipient.name} · Absen {recipient.noAbsen || '—'}{recipient.status !== 'active' ? ' (nonaktif)' : ''}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="text-xs font-bold text-[#6F7F8D]">Judul sertifikat
                      <input
                        required
                        maxLength={150}
                        value={certForm.title}
                        onChange={event => setCertForm({ ...certForm, title: event.target.value })}
                        placeholder="Sertifikat Kelulusan Magang"
                        className="mt-1.5 w-full rounded-xl border border-[#DCE4EA] px-3 py-2.5 text-sm font-medium text-[#123B59] outline-none focus:border-[#4C83B5]"
                      />
                    </label>

                    <label className="text-xs font-bold text-[#6F7F8D]">Nomor sertifikat
                      <span className="mt-1.5 flex gap-2">
                        <input
                          maxLength={100}
                          value={certForm.certificateNumber}
                          onChange={event => {
                            setNumberAuto(false);
                            setCertForm({ ...certForm, certificateNumber: event.target.value });
                          }}
                          placeholder="B03-007/OJT/WEB/PSA/XII/2026"
                          className="min-w-0 flex-1 rounded-xl border border-[#DCE4EA] px-3 py-2.5 text-sm font-medium text-[#123B59] outline-none focus:border-[#4C83B5]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setNumberAuto(true);
                            setNumberRefreshKey(previous => previous + 1);
                          }}
                          className="shrink-0 rounded-xl border border-[#DCE4EA] px-3 text-[11px] font-bold text-[#28618F] transition hover:bg-[#F5FAFE]"
                        >
                          Otomatis
                        </button>
                      </span>
                      <span className="mt-1 block text-[11px] font-medium text-[#6F7F8D]">
                        {numberAuto
                          ? 'Otomatis: batch + nomor urut absen / OJT|MTR|INS / kode jurusan 3 huruf / PSA / bulan romawi / tahun terbit.'
                          : 'Nomor diubah manual. Tekan Otomatis untuk mengambil nomor penerima & tanggal terbit.'}
                      </span>
                    </label>

                    <label className="text-xs font-bold text-[#6F7F8D]">Tanggal terbit
                      <input
                        required
                        type="date"
                        max={todayInput()}
                        value={certForm.issuedDate}
                        onChange={event => setCertForm({ ...certForm, issuedDate: event.target.value })}
                        className="mt-1.5 w-full rounded-xl border border-[#DCE4EA] px-3 py-2.5 text-sm font-medium text-[#123B59] outline-none focus:border-[#4C83B5]"
                      />
                    </label>

                    <label className="text-xs font-bold text-[#6F7F8D]">Tautan portofolio
                      <input
                        type="url"
                        maxLength={2048}
                        value={certForm.portfolioUrl}
                        onChange={event => setCertForm({ ...certForm, portfolioUrl: event.target.value })}
                        placeholder="https://..."
                        className="mt-1.5 w-full rounded-xl border border-[#DCE4EA] px-3 py-2.5 text-sm font-medium text-[#123B59] outline-none focus:border-[#4C83B5]"
                      />
                    </label>

                    {certMode === 'upload' && (
                      <label className="text-xs font-bold text-[#6F7F8D]">Berkas sertifikat
                        <input
                          ref={certificateInputRef}
                          type="file"
                          accept="application/pdf,image/jpeg,image/png,image/webp"
                          onChange={event => setCertificateFile(event.target.files?.[0] || null)}
                          className="mt-1.5 w-full rounded-xl border border-[#DCE4EA] bg-white px-3 py-2 text-sm font-medium text-[#123B59] file:mr-3 file:rounded-lg file:border-0 file:bg-[#EAF2F8] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[#28618F]"
                        />
                        <span className="mt-1 block text-[11px] font-medium text-[#6F7F8D]">
                          {certificateFile ? `${certificateFile.name} · ${formatFileSize(certificateFile.size)}` : 'PDF, JPG, PNG, atau WEBP. Maksimal 2,5 MB.'}
                        </span>
                      </label>
                    )}
                  </div>

                  <label className="text-xs font-bold text-[#6F7F8D]">Deskripsi / catatan portofolio
                    <textarea
                      rows={3}
                      maxLength={5000}
                      value={certForm.description}
                      onChange={event => setCertForm({ ...certForm, description: event.target.value })}
                      placeholder="Ringkasan pencapaian, kompetensi, proyek, atau catatan portofolio peserta"
                      className="mt-1.5 w-full resize-y rounded-xl border border-[#DCE4EA] px-3 py-2.5 text-sm font-medium text-[#123B59] outline-none focus:border-[#4C83B5]"
                    />
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <span className="text-xs font-bold text-[#6F7F8D]">Cara pembuatan berkas</span>
                    <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setCertMode('template')}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          certMode === 'template'
                            ? 'border-[#4C83B5] bg-[#F5FAFE] text-[#123B59] ring-1 ring-[#4C83B5]'
                            : 'border-[#DCE4EA] bg-white text-[#6F7F8D] hover:border-[#C7D3DD]'
                        }`}
                      >
                        <LayoutTemplate className="h-3.5 w-3.5" /> Gunakan template
                      </button>
                      <button
                        type="button"
                        onClick={() => setCertMode('upload')}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          certMode === 'upload'
                            ? 'border-[#4C83B5] bg-[#F5FAFE] text-[#123B59] ring-1 ring-[#4C83B5]'
                            : 'border-[#DCE4EA] bg-white text-[#6F7F8D] hover:border-[#C7D3DD]'
                        }`}
                      >
                        <Upload className="h-3.5 w-3.5" /> Unggah berkas sendiri
                      </button>
                    </div>
                  </div>

                  {certMode === 'template' ? (
                    <>
                      <div>
                        <span className="text-xs font-bold text-[#6F7F8D]">Template sertifikat</span>
                        <div className="mt-1.5 space-y-2">
                          {CERTIFICATE_TEMPLATES.map(template => (
                            <button
                              key={template.id}
                              type="button"
                              onClick={() => setTemplateId(template.id)}
                              className={`flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                                templateId === template.id
                                  ? 'border-[#4C83B5] bg-[#F5FAFE] ring-1 ring-[#4C83B5]'
                                  : 'border-[#DCE4EA] bg-white hover:border-[#C7D3DD]'
                              }`}
                            >
                              <span
                                className="mt-0.5 h-6 w-6 shrink-0 rounded-lg"
                                style={{ background: template.primary, border: `2px solid ${template.accent}` }}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block text-xs font-bold text-[#123B59]">{template.name}</span>
                                <span className="mt-0.5 block text-[11px] leading-4 text-[#6F7F8D]">{template.description}</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <span className="text-xs font-bold text-[#6F7F8D]">Pratinjau sertifikat</span>
                        <div className="mt-1.5">
                          <CertificateTemplatePreview
                            template={activeTemplate}
                            title={certForm.title}
                            recipientName={selectedRecipient?.name || ''}
                            nim={selectedRecipient?.nim || ''}
                            description={certForm.description}
                            issuedDate={certForm.issuedDate}
                            certificateNumber={certForm.certificateNumber}
                            issuerName={currentUser.name}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] leading-4 text-[#6F7F8D]">
                          Pratinjau dibuat otomatis dari nama penerima dan tanggal terbit. Saat Terbitkan, berkas sertifikat PDF akan langsung dibuat dari template ini.
                        </p>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs leading-5 text-[#6F7F8D]">
                      Pilih berkas sertifikat (PDF, JPG, PNG, atau WEBP, maksimal 2,5 MB). Bila Anda tidak punya berkas siap, kembali ke pilihan template agar sertifikat dibuat otomatis.
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-3 border-t border-[#EEF1F4] pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-[#6F7F8D]">Sertifikat dan tautan portofolio akan langsung muncul pada akun penerima.</p>
                <button
                  disabled={saving || recipients.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#123B59] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"
                >
                  {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  {saving ? 'Menerbitkan...' : 'Terbitkan & Kirim'}
                </button>
              </div>
            </form>
          )}

          {certificates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#C7D3DD] bg-white p-12 text-center text-sm text-[#6F7F8D]">
              <Award className="mx-auto mb-3 h-9 w-9 text-[#4C83B5]" />
              {isTrainee
                ? 'Belum ada sertifikat atau portofolio yang diterbitkan untuk akun Anda.'
                : canManage
                  ? 'Belum ada sertifikat yang diterbitkan. Gunakan formulir di atas untuk mengirim sertifikat dan portofolio ke penerima.'
                  : 'Belum ada sertifikat atau portofolio yang diterbitkan.'}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {certificates.map(certificate => (
                <article key={certificate.id} className="flex flex-col rounded-2xl border border-[#E4EAF0] bg-white p-5 shadow-sm">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EAF2F8] to-[#DCEAF5] text-[#28618F]">
                      <Award className="h-6 w-6" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-extrabold leading-5 text-[#123B59]">{certificate.title}</h2>
                      {!isTrainee && (
                        <p className="mt-1 truncate text-xs font-semibold text-[#4C83B5]">
                          {certificate.traineeName} · {certificate.traineeNim}
                        </p>
                      )}
                      {certificate.certificateNumber && (
                        <p className="mt-1 text-[11px] font-medium text-[#6F7F8D]">No. {certificate.certificateNumber}</p>
                      )}
                    </div>
                  </div>

                  {certificate.description && (
                    <p className="mt-3 line-clamp-3 text-sm leading-5 text-[#6F7F8D]">{certificate.description}</p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] font-medium text-[#6F7F8D]">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5" /> {formatCertificateDate(certificate.issuedDate)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" /> {formatFileSize(certificate.fileSize)}
                    </span>
                    <span>Diterbitkan oleh {certificate.issuedByName || '-'}</span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EEF1F4] pt-3">
                    <button
                      type="button"
                      disabled={downloadingCertificateId === certificate.id}
                      onClick={() => void downloadCertificate(certificate)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#123B59] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0D2F47] disabled:opacity-60"
                    >
                      {downloadingCertificateId === certificate.id
                        ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                        : <Download className="h-3.5 w-3.5" />}
                      {downloadingCertificateId === certificate.id ? 'Mengunduh...' : 'Unduh Sertifikat'}
                    </button>
                    {certificate.portfolioUrl && (
                      <a
                        href={certificate.portfolioUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE4EA] px-3 py-2 text-xs font-bold text-[#123B59] hover:bg-[#F4F6F8]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Portofolio
                      </a>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void deleteCertificate(certificate)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Hapus
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
