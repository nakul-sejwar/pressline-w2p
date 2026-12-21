import { PDFDocument } from 'pdf-lib';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import Papa from 'papaparse';
import JSZip from 'jszip';
import { CanvasData } from '@/types';
import { renderCanvasToSvg } from './svg-renderer';

const MM_TO_PT = 2.83464567;

export interface GeneratedOutputFile {
  fileName: string;
  fileType: 'PDF' | 'PNG' | 'ZIP_CSV_BATCH';
  mimeType: string;
  buffer: Buffer;
}

/**
 * Generates high-resolution 300 DPI PNG and physical-dimension Print-Ready PDF
 * with bleed & trim marks, plus optional CSV variable-data merge batch ZIP.
 * Naming convention (§07): OrderID_ProductType_Date_Output
 */
export async function generatePrintOutputs(params: {
  orderNumber: string;
  productSlug: string;
  widthMm: number;
  heightMm: number;
  bleedMm: number;
  dpi: number;
  canvasData: CanvasData;
  csvText?: string | null;
}): Promise<GeneratedOutputFile[]> {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const baseFolder = `${params.orderNumber}_${params.productSlug}_${dateStr}_Output`;
  const results: GeneratedOutputFile[] = [];

  const singleArtifacts = await renderSingleArtwork({
    canvasData: params.canvasData,
    widthMm: params.widthMm,
    heightMm: params.heightMm,
    bleedMm: params.bleedMm,
    dpi: params.dpi,
  });

  results.push({
    fileName: `${baseFolder}/${baseFolder}.pdf`,
    fileType: 'PDF',
    mimeType: 'application/pdf',
    buffer: singleArtifacts.pdfBuffer,
  });

  results.push({
    fileName: `${baseFolder}/${baseFolder}.png`,
    fileType: 'PNG',
    mimeType: 'image/png',
    buffer: singleArtifacts.pngBuffer,
  });

  if (params.csvText && params.csvText.trim().length > 0) {
    const parsed = Papa.parse<Record<string, string>>(params.csvText.trim(), {
      header: true,
      skipEmptyLines: true,
    });

    if (parsed.data.length > 0) {
      const zip = new JSZip();
      const folder = zip.folder(baseFolder)!;
      const csvFolder = folder.folder('csv_batch')!;

      // Cap batch at 200 rows in synchronous serverless call for safety
      const rows = parsed.data.slice(0, 200);
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const rowArtifacts = await renderSingleArtwork({
          canvasData: params.canvasData,
          widthMm: params.widthMm,
          heightMm: params.heightMm,
          bleedMm: params.bleedMm,
          dpi: params.dpi,
          rowVariables: row,
        });

        const rowLabel = String(i + 1).padStart(3, '0');
        const bibSuffix = row.number ? `_${String(row.number).replace(/[^a-zA-Z0-9_-]/g, '')}` : '';
        csvFolder.file(
          `${params.orderNumber}_row-${rowLabel}${bibSuffix}.pdf`,
          rowArtifacts.pdfBuffer
        );
        csvFolder.file(
          `${params.orderNumber}_row-${rowLabel}${bibSuffix}.png`,
          rowArtifacts.pngBuffer
        );
      }

      const zipBuffer = await zip.generateAsync({ type: 'nodebuffer' });
      results.push({
        fileName: `${baseFolder}_CSV_Batch.zip`,
        fileType: 'ZIP_CSV_BATCH',
        mimeType: 'application/zip',
        buffer: zipBuffer,
      });
    }
  }

  return results;
}

async function renderSingleArtwork(opts: {
  canvasData: CanvasData;
  widthMm: number;
  heightMm: number;
  bleedMm: number;
  dpi: number;
  rowVariables?: Record<string, string>;
}): Promise<{ pngBuffer: Buffer; pdfBuffer: Buffer }> {
  const totalW = opts.widthMm + opts.bleedMm * 2;
  const totalH = opts.heightMm + opts.bleedMm * 2;
  const targetPxW = Math.max(300, Math.round((totalW / 25.4) * opts.dpi));

  const svg = renderCanvasToSvg(opts.canvasData, {
    widthMm: opts.widthMm,
    heightMm: opts.heightMm,
    bleedMm: opts.bleedMm,
    rowVariables: opts.rowVariables,
    includeTrimMarks: true,
  });

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: targetPxW },
  });
  const rawPng = resvg.render().asPng();

  const pngBuffer = await sharp(rawPng)
    .withMetadata({ density: opts.dpi })
    .png({ compressionLevel: 6 })
    .toBuffer();

  const pdfDoc = await PDFDocument.create();
  const pageW = totalW * MM_TO_PT;
  const pageH = totalH * MM_TO_PT;
  const page = pdfDoc.addPage([pageW, pageH]);
  const embeddedPng = await pdfDoc.embedPng(pngBuffer);
  page.drawImage(embeddedPng, {
    x: 0,
    y: 0,
    width: pageW,
    height: pageH,
  });
  pdfDoc.setTitle('Pressline Production Print File');
  pdfDoc.setCreator('Pressline W2P Print Engine');

  const pdfBytes = await pdfDoc.save();
  return {
    pngBuffer,
    pdfBuffer: Buffer.from(pdfBytes),
  };
}

