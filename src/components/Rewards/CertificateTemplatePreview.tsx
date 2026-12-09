import React from 'react';
import logoUrl from '../../assets/2D PSA LOGO.png';
import { CertificateTemplate } from '../../utils/certificateTemplate';

interface CertificateTemplatePreviewProps {
  template: CertificateTemplate;
  title: string;
  recipientName: string;
  nim: string;
  description: string;
  issuedDate: string;
  certificateNumber: string;
  issuerName: string;
}

const formatPreviewDate = (value: string) => {
  const date = new Date(`${value}T00:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
};

export const CertificateTemplatePreview: React.FC<CertificateTemplatePreviewProps> = ({
  template,
  title,
  recipientName,
  nim,
  description,
  issuedDate,
  certificateNumber,
  issuerName,
}) => {
  const fontFamily = template.font === 'times'
    ? 'Georgia, "Times New Roman", serif'
    : '"Helvetica Neue", Arial, sans-serif';
  const isModern = template.frame === 'modern';
  const isMinimal = template.frame === 'minimal';
  const inset = isModern ? '5%' : '4%';

  return (
    <div className="overflow-hidden rounded-xl border border-[#DCE4EA] shadow-sm">
      <div style={{ containerType: 'inline-size' }}>
        <div
          style={{
            position: 'relative',
            width: '100%',
            paddingBottom: '70.7%',
            background: template.background,
            fontFamily,
            color: template.text,
          }}
        >
          {isModern && (
            <>
              <div style={{ position: 'absolute', inset: 0, width: '3.1%', background: template.primary }} />
              <div style={{ position: 'absolute', left: '3.5%', top: 0, bottom: 0, width: '0.55%', background: template.accent }} />
            </>
          )}
          <div
            style={{
              position: 'absolute',
              inset,
              border: `${isMinimal ? '0.18cqw' : '0.34cqw'} solid ${template.primary}`,
              borderRadius: isMinimal ? '0.3cqw' : '0.6cqw',
            }}
          >
            {!isMinimal && (
              <div
                style={{
                  position: 'absolute',
                  inset: '1.4%',
                  border: `0.12cqw solid ${template.accent}`,
                  borderRadius: '0.3cqw',
                }}
              />
            )}
          </div>

          <div
            style={{
              position: 'absolute',
              inset: isModern ? '4% 5% 4% 7.5%' : isMinimal ? '5% 6%' : '4.5% 6%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
            }}
          >
            <img src={logoUrl} alt="Logo PSA" style={{ height: '8.5cqw', objectFit: 'contain' }} />

            <div
              style={{
                marginTop: '1.2cqw',
                fontSize: '1.55cqw',
                fontWeight: 700,
                letterSpacing: '0.18em',
                color: template.primary,
              }}
            >
              PUNYA SKILL ACADEMY
            </div>

            <div
              style={{
                marginTop: '0.9cqw',
                fontSize: '5.1cqw',
                fontWeight: 700,
                letterSpacing: '0.12em',
                lineHeight: 1,
                color: template.primary,
              }}
            >
              SERTIFIKAT
            </div>

            <div
              style={{
                marginTop: '0.7cqw',
                fontSize: '1.7cqw',
                fontWeight: 700,
                letterSpacing: '0.05em',
                color: template.text,
              }}
            >
              {certificateNumber || 'PSA/MAG/001/12/2026'}
            </div>

            <div
              style={{
                marginTop: '0.7cqw',
                fontSize: '1.65cqw',
                color: template.muted,
                textTransform: 'uppercase',
                maxWidth: '82%',
              }}
            >
              {title || 'Sertifikat Kelulusan Magang'}
            </div>

            <div style={{ marginTop: '2.2cqw', fontSize: '1.5cqw', color: template.muted }}>
              Diberikan dengan bangga kepada
            </div>

            <div
              style={{
                marginTop: '1.1cqw',
                fontSize: '4.3cqw',
                fontWeight: 700,
                lineHeight: 1.1,
                color: template.text,
                maxWidth: '88%',
                overflow: 'hidden',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
              }}
            >
              {recipientName || 'Nama Peserta'}
            </div>

            <div
              style={{
                marginTop: '1.1cqw',
                width: '42%',
                borderTop: `0.18cqw solid ${template.accent}`,
              }}
            />

            <div style={{ marginTop: '0.9cqw', fontSize: '1.4cqw', color: template.muted }}>
              {nim ? `NIM ${nim}` : 'NIM peserta'}
            </div>

            <div
              style={{
                marginTop: '1.3cqw',
                fontSize: '1.35cqw',
                lineHeight: 1.5,
                color: template.muted,
                maxWidth: '84%',
                overflow: 'hidden',
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
              }}
            >
              {description || 'Deskripsi atau catatan portofolio peserta akan tampil di sini.'}
            </div>

            <div
              style={{
                marginTop: 'auto',
                width: '100%',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                gap: '2%',
              }}
            >
              <div style={{ width: '30%' }}>
                <div
                  style={{
                    width: '8.5cqw',
                    height: '8.5cqw',
                    border: `0.2cqw dashed ${template.muted}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.1cqw',
                    color: template.muted,
                    borderRadius: '0.4cqw',
                  }}
                >
                  QR
                </div>
                <div style={{ marginTop: '0.5cqw', fontSize: '0.95cqw', color: template.muted }}>
                  Pindai untuk verifikasi
                </div>
              </div>

              <div style={{ width: '30%', textAlign: 'center' }}>
                <div style={{ fontSize: '1.6cqw', fontWeight: 700, color: template.text }}>
                  {formatPreviewDate(issuedDate)}
                </div>
                <div style={{ fontSize: '1.05cqw', color: template.muted }}>Tanggal terbit</div>
              </div>

              <div style={{ width: '30%' }}>
                <div style={{ borderTop: `0.15cqw solid ${template.primary}`, marginBottom: '0.5cqw' }} />
                <div style={{ fontSize: '1.45cqw', fontWeight: 700, color: template.text }}>
                  {issuerName || 'Nama penerbit'}
                </div>
                <div style={{ fontSize: '1.05cqw', color: template.muted }}>Mentor</div>
              </div>
            </div>

            <div style={{ marginTop: '1.2cqw', fontSize: '0.95cqw', color: template.muted }}>
              Dokumen ini diterbitkan secara digital melalui sistem absensi Punya Skill Academy.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
