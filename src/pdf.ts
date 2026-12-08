import { jsPDF } from 'jspdf';
import { ClinicSettings, VisitRecord } from './types';

function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function formatDisplayTime(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function formatSignedTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
  });
}

function sanitizeFilename(input: string): string {
  return input
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

export function buildVisitPdf(record: VisitRecord, settings: ClinicSettings): { blob: Blob; filename: string } {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 48;
  const contentWidth = pageWidth - margin * 2;
  let y = 52;

  // Header Accent Bar
  doc.setFillColor(15, 118, 110); // #0f766e
  doc.rect(0, 0, pageWidth, 12, 'F');

  // Clinic Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text(settings.clinicName || 'Clinic Visit Record', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  if (settings.clinicSubtitle) {
    y += 16;
    doc.text(settings.clinicSubtitle, margin, y);
  }
  const contactLine = [settings.clinicAddress, settings.clinicPhone].filter(Boolean).join('  •  ');
  if (contactLine) {
    y += 14;
    doc.text(contactLine, margin, y);
  }

  // Document Title Badge on Right
  doc.setFillColor(240, 253, 250);
  doc.setDrawColor(153, 246, 228);
  doc.roundedRect(pageWidth - margin - 185, 34, 185, 42, 6, 6, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 118, 110);
  doc.text('VISIT VERIFICATION', pageWidth - margin - 92.5, 51, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Ref: ${record.verificationCode}`, pageWidth - margin - 92.5, 65, { align: 'center' });

  y = Math.max(y + 24, 96);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(1);
  doc.line(margin, y, pageWidth - margin, y);
  y += 24;

  // Section: Visit Details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 118, 110);
  doc.text('VISIT DETAILS', margin, y);
  y += 14;

  const boxHeight = record.notes ? 170 : 138;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, boxHeight, 8, 8, 'FD');

  const col1X = margin + 16;
  const col2X = margin + contentWidth / 2 + 12;
  let rowY = y + 24;

  const drawField = (label: string, value: string, x: number, curY: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(label.toUpperCase(), x, curY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(value || '—', x, curY + 15);
  };

  drawField('Client Name', record.clientName, col1X, rowY);
  const clientMeta = [
    record.clientDob ? `DOB: ${record.clientDob}` : '',
    record.clientId ? `ID: ${record.clientId}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  drawField('Client DOB / ID', clientMeta || 'Not specified', col2X, rowY);

  rowY += 42;
  drawField('Visit Date', formatDisplayDate(record.visitDate), col1X, rowY);
  drawField(
    'Start Time & Duration',
    `${formatDisplayTime(record.visitTime)}  (${record.durationMinutes} min)`,
    col2X,
    rowY
  );

  rowY += 42;
  drawField('Service / Discipline', `${record.serviceType} (${record.location})`, col1X, rowY);
  drawField('Clinician / Provider', record.clinicianName, col2X, rowY);

  if (record.notes) {
    rowY += 42;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('SESSION NOTES', col1X, rowY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    const wrappedNotes = doc.splitTextToSize(record.notes, contentWidth - 32);
    doc.text(wrappedNotes.slice(0, 2), col1X, rowY + 13);
  }

  y += boxHeight + 28;

  // Section: Attestation
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 118, 110);
  doc.text('CLIENT / GUARDIAN ATTESTATION', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);
  const attestationLines = doc.splitTextToSize(record.attestationText, contentWidth);
  doc.text(attestationLines, margin, y);
  y += attestationLines.length * 15 + 20;

  // Section: Signature Box
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 118, 110);
  doc.text('SIGNATURE RECORD', margin, y);
  y += 12;

  const sigBoxHeight = 160;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(1);
  doc.roundedRect(margin, y, contentWidth, sigBoxHeight, 8, 8, 'FD');

  try {
    doc.addImage(record.signatureDataUrl, 'PNG', margin + 16, y + 10, contentWidth - 32, sigBoxHeight - 36, undefined, 'FAST');
  } catch {
    doc.setFontSize(10);
    doc.setTextColor(185, 28, 28);
    doc.text('[Signature image could not be rendered]', margin + 20, y + 70);
  }

  // Baseline inside signature box
  doc.setDrawColor(203, 213, 225);
  doc.line(margin + 24, y + sigBoxHeight - 22, pageWidth - margin - 24, y + sigBoxHeight - 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Electronic Signature Captured On-Device', margin + 24, y + sigBoxHeight - 10);

  y += sigBoxHeight + 22;

  // Signer Details Row
  drawField('Signed By (Printed Name)', record.signerName, margin, y);
  drawField('Relationship to Client', record.signerRelationship, margin + contentWidth * 0.45, y);

  y += 44;
  drawField('Date & Time Signed', formatSignedTimestamp(record.signedAtIso), margin, y);
  drawField(
    'Capture Method',
    record.inputMethod === 'pencil'
      ? 'Apple Pencil / Stylus'
      : record.inputMethod === 'touch'
        ? 'Touchscreen'
        : record.inputMethod === 'mixed'
          ? 'Stylus / Touch'
          : 'Pointer',
    margin + contentWidth * 0.45,
    y
  );

  // Footer
  const footerY = doc.internal.pageSize.getHeight() - 36;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, footerY - 12, pageWidth - margin, footerY - 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Record ID: ${record.id}  •  Verification Code: ${record.verificationCode}  •  Generated locally on iPad`,
    margin,
    footerY
  );

  const blob = doc.output('blob');
  const safeClient = sanitizeFilename(record.clientName) || 'Client';
  const filename = `Visit_Signature_${record.visitDate}_${safeClient}_${record.verificationCode}.pdf`;
  return { blob, filename };
}

export async function shareOrDownloadPdf(
  record: VisitRecord,
  settings: ClinicSettings
): Promise<'shared' | 'downloaded'> {
  const { blob, filename } = buildVisitPdf(record, settings);
  const file = new File([blob], filename, { type: 'application/pdf' });

  // Prefer native iPadOS / iOS Share Sheet so clinician can tap Files, Google Drive, AirDrop, or SimplePractice
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `Visit Signature — ${record.clientName}`,
        text: `Signed visit verification for ${record.clientName} on ${record.visitDate}`,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      // If user dismissed share sheet, rethrow AbortError so caller knows not to show an error
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      // Otherwise fall through to download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

export function exportVisitsCsv(records: VisitRecord[]): void {
  const headers = [
    'Verification Code',
    'Visit Date',
    'Visit Time',
    'Duration (min)',
    'Client Name',
    'Client DOB',
    'Client ID',
    'Service Type',
    'Location',
    'Clinician',
    'Signer Name',
    'Signer Relationship',
    'Signed At (ISO)',
    'Input Method',
    'Notes',
  ];

  const escapeCsv = (val: string | number | undefined) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = records.map((r) =>
    [
      r.verificationCode,
      r.visitDate,
      r.visitTime,
      r.durationMinutes,
      r.clientName,
      r.clientDob ?? '',
      r.clientId ?? '',
      r.serviceType,
      r.location,
      r.clinicianName,
      r.signerName,
      r.signerRelationship,
      r.signedAtIso,
      r.inputMethod,
      r.notes ?? '',
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csv = [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const today = new Date().toISOString().slice(0, 10);
  a.download = `Visit_Signatures_Log_${today}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
