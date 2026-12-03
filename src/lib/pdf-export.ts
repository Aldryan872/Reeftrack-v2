'use client';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface PdfBatchRow {
  batchCode: string;
  title: string;
  profileKey: string;
  status: string;
  latestMixScore: number;
  latestSuitability: string;
  totalUnits: number;
  deployedUnits: number;
  mixSummaryText: string;
}

export interface PdfDeploymentRow {
  siteName: string;
  municipality: string;
  latitude: number;
  longitude: number;
  unitsDeployed: number;
  deploymentDate: string;
  batch: { batchCode: string };
}

export function exportReefTrackPdf(params: {
  reportTitle: string;
  preparedBy: string;
  roleLabel: string;
  batches: PdfBatchRow[];
  deployments?: PdfDeploymentRow[];
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Editorial Maritime Header Banner
  doc.setFillColor(19, 43, 58); // #132B3A Deep Ocean Navy
  doc.rect(0, 0, pageWidth, 74, 'F');
  doc.setFillColor(223, 88, 59); // #DF583B Terracotta accent strip
  doc.rect(0, 74, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('REEFTRACK V2 — DOrSU ARTIFICIAL CLAY REEFS PRODUCTION FACILITY', 36, 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(184, 220, 227);
  doc.text(
    `${params.reportTitle}  |  Prepared by: ${params.preparedBy} (${params.roleLabel})  |  Generated: ${new Date().toLocaleString('en-PH')}`,
    36,
    56
  );

  // KPI Summary Line
  const avgScore = params.batches.length
    ? Math.round(
        params.batches.reduce((a, b) => a + b.latestMixScore, 0) / params.batches.length
      )
    : 0;
  const totalProduced = params.batches.reduce((a, b) => a + b.totalUnits, 0);
  const totalDeployed = params.batches.reduce((a, b) => a + b.deployedUnits, 0);

  doc.setTextColor(19, 43, 58);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    `Batches: ${params.batches.length}    |    Avg Mix Score: ${avgScore}/100    |    Units Produced: ${totalProduced}    |    Units Deployed: ${totalDeployed}`,
    36,
    102
  );

  autoTable(doc, {
    startY: 116,
    head: [
      [
        'Batch Code',
        'Title',
        'Profile',
        'Score',
        'Suitability',
        'Status',
        'Units',
        'Composition',
      ],
    ],
    body: params.batches.map((b) => [
      b.batchCode,
      b.title,
      b.profileKey === 'TERRACOTTA_KILN' ? 'Terracotta Kiln' : 'Stabilized Clay',
      `${b.latestMixScore}/100`,
      b.latestSuitability,
      b.status,
      `${b.deployedUnits}/${b.totalUnits}`,
      b.mixSummaryText,
    ]),
    styles: { fontSize: 8.5, cellPadding: 5, textColor: [19, 43, 58] },
    headStyles: { fillColor: [29, 111, 130], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [243, 247, 249] },
  });

  if (params.deployments && params.deployments.length > 0) {
    const nextY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY ?? 300;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(19, 43, 58);
    doc.text('GPS Deployment Site Registry (Davao Oriental / Pujada Bay)', 36, nextY + 26);

    autoTable(doc, {
      startY: nextY + 36,
      head: [['Batch Code', 'Deployment Site', 'Municipality', 'Latitude', 'Longitude', 'Units', 'Date']],
      body: params.deployments.map((d) => [
        d.batch.batchCode,
        d.siteName,
        d.municipality,
        d.latitude.toFixed(5),
        d.longitude.toFixed(5),
        String(d.unitsDeployed),
        d.deploymentDate.slice(0, 10),
      ]),
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [223, 88, 59], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [253, 243, 240] },
    });
  }

  doc.save(`ReefTrack-DOrSU-Report-${new Date().toISOString().slice(0, 10)}.pdf`);
}
