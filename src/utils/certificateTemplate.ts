import { loadPdfLogo } from './pdfBranding';

export type CertificateTemplateFont = 'times' | 'helvetica';

export interface CertificateTemplate {
  id: string;
  name: string;
  description: string;
  font: CertificateTemplateFont;
  background: string;
  primary: string;
  accent: string;
  text: string;
  muted: string;
  frame: 'classic' | 'modern' | 'minimal';
}

export const CERTIFICATE_TEMPLATES: CertificateTemplate[] = [
  {
    id: 'classic-navy',
    name: 'Klasik Navy',
    description: 'Bingkai ganda navy dengan aksen emas. Cocok untuk sertifikat resmi.',
    font: 'times',
    background: '#FBF8F1',
    primary: '#123B59',
    accent: '#C9A227',
    text: '#123B59',
    muted: '#5C6B78',
    frame: 'classic',
  },
  {
    id: 'modern-teal',
    name: 'Modern Teal',
    description: 'Pita samping teal dan tipografi tegas untuk kesan profesional.',
    font: 'helvetica',
    background: '#FFFFFF',
    primary: '#0F766E',
    accent: '#F59E0B',
    text: '#0F2E2B',
    muted: '#5C7370',
    frame: 'modern',
  },
  {
    id: 'minimal-slate',
    name: 'Minimal Slate',
    description: 'Desain bersih tanpa ornamen berlebih, fokus pada isi sertifikat.',
    font: 'helvetica',
    background: '#FFFFFF',
    primary: '#1F2937',
    accent: '#6B7280',
    text: '#1F2937',
    muted: '#5B6472',
    frame: 'minimal',
  },
];

export const getCertificateTemplate = (templateId: string): CertificateTemplate =>
  CERTIFICATE_TEMPLATES.find(template => template.id === templateId) || CERTIFICATE_TEMPLATES[0];

export interface CertificateTemplateData {
  templateId: string;
  title: string;
  recipientName: string;
  nim: string;
  description: string;
  issuedDate: string;
  certificateNumber: string;
  portfolioUrl: string;
  issuerName: string;
  issuerRole: string;
}

const hexToRgb = (hex: string): [number, number, number] => {
  const value = hex.replace('#', '').trim();
  const normalized = value.length === 3
    ? value.split('').map(char => char + char).join('')
    : value.padEnd(6, '0').slice(0, 6);
  const parsed = Number.parseInt(normalized, 16);
  if (Number.isNaN(parsed)) return [0, 0, 0];
  return [(parsed >> 16) & 255, (parsed >> 8) & 255, parsed & 255];
};

const formatIssuedDate = (value: string) => {
  const date = new Date(`${value}T00:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
};

const slugify = (value: string) => value
  .normalize('NFKD')
  .replace(/[^\w\s-]/g, '')
  .trim()
  .replace(/\s+/g, '-')
  .slice(0, 60) || 'sertifikat';

const drawFrame = (doc: any, template: CertificateTemplate, pageWidth: number, pageHeight: number) => {
  const primary = hexToRgb(template.primary);
  const accent = hexToRgb(template.accent);

  doc.setFillColor(...hexToRgb(template.background));
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  if (template.frame === 'modern') {
    doc.setFillColor(...primary);
    doc.rect(0, 0, 9, pageHeight, 'F');
    doc.setFillColor(...accent);
    doc.rect(9, 0, 1.6, pageHeight, 'F');
    doc.setDrawColor(...primary);
    doc.setLineWidth(0.6);
    doc.rect(15, 10, pageWidth - 25, pageHeight - 20, 'S');
    return;
  }

  if (template.frame === 'minimal') {
    doc.setDrawColor(...primary);
    doc.setLineWidth(0.8);
    doc.rect(12, 12, pageWidth - 24, pageHeight - 24, 'S');
    return;
  }

  doc.setDrawColor(...primary);
  doc.setLineWidth(1.2);
  doc.rect(8, 8, pageWidth - 16, pageHeight - 16, 'S');
  doc.setDrawColor(...accent);
  doc.setLineWidth(0.5);
  doc.rect(12, 12, pageWidth - 24, pageHeight - 24, 'S');

  doc.setFillColor(...accent);
  const corner = 4;
  const corners: Array<[number, number]> = [
    [8, 8],
    [pageWidth - 8 - corner, 8],
    [8, pageHeight - 8 - corner],
    [pageWidth - 8 - corner, pageHeight - 8 - corner],
  ];
  for (const [x, y] of corners) doc.rect(x, y, corner, corner, 'F');
};

const drawLogo = async (doc: any, centerX: number) => {
  const logo = await loadPdfLogo();
  if (!logo) return;
  const height = 18;
  const width = (logo.width / logo.height) * height;
  doc.addImage(logo.dataUrl, 'PNG', centerX - width / 2, 17, width, height, undefined, 'FAST');
};

const drawQrCode = async (doc: any, payload: string, x: number, y: number, size: number) => {
  try {
    const { toDataURL } = await import('qrcode');
    const dataUrl = await toDataURL(payload, { margin: 0, width: 256 });
    doc.addImage(dataUrl, 'PNG', x, y, size, size, undefined, 'FAST');
  } catch {
    // QR gagal dibuat tidak menghalangi penerbitan sertifikat.
  }
};

export async function buildCertificatePdf(data: CertificateTemplateData): Promise<File> {
  const template = getCertificateTemplate(data.templateId);
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });

  const pageWidth = 297;
  const pageHeight = 210;
  const centerX = pageWidth / 2;
  const primary = hexToRgb(template.primary);
  const accent = hexToRgb(template.accent);
  const textColor = hexToRgb(template.text);
  const muted = hexToRgb(template.muted);
  const font = template.font;

  drawFrame(doc, template, pageWidth, pageHeight);
  await drawLogo(doc, centerX);

  doc.setTextColor(...primary);
  doc.setFont(font, 'bold');
  doc.setFontSize(10);
  doc.setCharSpace(1.4);
  doc.text('PUNYA SKILL ACADEMY', centerX, 47, { align: 'center' });
  doc.setCharSpace(0);

  doc.setFontSize(34);
  doc.text('SERTIFIKAT', centerX, 62, { align: 'center' });

  // Nomor sertifikat ditempatkan tepat di bawah kata SERTIFIKAT.
  if (data.certificateNumber) {
    doc.setFont(font, 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...textColor);
    doc.setCharSpace(0.3);
    doc.text(data.certificateNumber, centerX, 70, { align: 'center' });
    doc.setCharSpace(0);
  }

  doc.setFont(font, 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...muted);
  const titleLines = doc.splitTextToSize(String(data.title || 'Sertifikat Kelulusan Magang').toUpperCase(), 220);
  let cursorY = data.certificateNumber ? 78 : 70;
  for (const line of titleLines.slice(0, 2)) {
    doc.text(line, centerX, cursorY, { align: 'center' });
    cursorY += 5.4;
  }

  doc.setFontSize(10);
  doc.setTextColor(...muted);
  doc.text('Diberikan dengan bangga kepada', centerX, 86, { align: 'center' });

  const recipientName = data.recipientName || 'Nama Peserta';
  doc.setFont(font, 'bold');
  doc.setTextColor(...textColor);
  let nameSize = 32;
  doc.setFontSize(nameSize);
  while (doc.getTextWidth(recipientName) > 210 && nameSize > 18) {
    nameSize -= 2;
    doc.setFontSize(nameSize);
  }
  doc.text(recipientName, centerX, 101, { align: 'center' });

  doc.setDrawColor(...accent);
  doc.setLineWidth(0.7);
  doc.line(centerX - 62, 106, centerX + 62, 106);

  doc.setFont(font, 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...muted);
  doc.text(data.nim ? `NIM ${data.nim}` : '', centerX, 114, { align: 'center' });

  const description = String(data.description || '').trim();
  if (description) {
    doc.setFontSize(10);
    doc.setTextColor(...muted);
    const descriptionLines = doc.splitTextToSize(description, 190).slice(0, 3);
    let descriptionY = 124;
    for (const line of descriptionLines) {
      doc.text(line, centerX, descriptionY, { align: 'center' });
      descriptionY += 5;
    }
  }

  const issuedText = formatIssuedDate(data.issuedDate);
  doc.setFont(font, 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...textColor);
  doc.text(issuedText, centerX, 148, { align: 'center' });
  doc.setFont(font, 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...muted);
  doc.text('Tanggal terbit', centerX, 153, { align: 'center' });

  doc.setDrawColor(...primary);
  doc.setLineWidth(0.5);
  doc.line(206, 158, 268, 158);
  doc.setFont(font, 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...textColor);
  doc.text(data.issuerName || 'Mentor', centerX + 90, 164, { align: 'center' });
  doc.setFont(font, 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...muted);
  doc.text(data.issuerRole || 'Mentor', centerX + 90, 169, { align: 'center' });

  const qrPayload = [
    `Sertifikat: ${data.title || 'Sertifikat Kelulusan Magang'}`,
    `Nama: ${recipientName}`,
    data.nim ? `NIM: ${data.nim}` : '',
    `Tanggal: ${issuedText}`,
    data.certificateNumber ? `Nomor: ${data.certificateNumber}` : '',
    data.portfolioUrl ? `Portofolio: ${data.portfolioUrl}` : '',
  ].filter(Boolean).join('\n');
  await drawQrCode(doc, qrPayload, 30, 145, 22);
  doc.setFont(font, 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...muted);
  doc.text('Pindai untuk verifikasi', 41, 171, { align: 'center' });

  doc.setFontSize(7.5);
  doc.setTextColor(...muted);
  doc.text('Dokumen ini diterbitkan secara digital melalui sistem absensi Punya Skill Academy.', centerX, 194, {
    align: 'center',
  });

  const blob = doc.output('blob');
  const fileName = `Sertifikat-${slugify(recipientName)}-${data.issuedDate || 'tanggal'}.pdf`;
  return new File([blob], fileName, { type: 'application/pdf' });
}
