import { CanvasData, CanvasElement } from '@/types';
import { computeFittedText } from './fitting';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Renders CanvasData into a clean, dimensionally accurate SVG string.
 * Used for both real-time proofs and server-side 300 DPI PNG/PDF generation.
 */
export function renderCanvasToSvg(
  canvas: CanvasData,
  options: {
    widthMm: number;
    heightMm: number;
    bleedMm?: number;
    rowVariables?: Record<string, string>;
    includeTrimMarks?: boolean;
  }
): string {
  const bleed = options.bleedMm ?? 0;
  const totalW = options.widthMm + bleed * 2;
  const totalH = options.heightMm + bleed * 2;
  // Use 10px per mm internal coordinate space for crisp precision
  const scale = 10;
  const svgW = totalW * scale;
  const svgH = totalH * scale;
  const trimX = bleed * scale;
  const trimY = bleed * scale;
  const trimW = options.widthMm * scale;
  const trimH = options.heightMm * scale;

  const resolveText = (el: CanvasElement): string => {
    let txt = el.text ?? '';
    if (options.rowVariables) {
      for (const [key, val] of Object.entries(options.rowVariables)) {
        txt = txt.replaceAll(`{{${key}}}`, val);
      }
      if (el.placeholder && options.rowVariables[el.placeholder] !== undefined) {
        txt = options.rowVariables[el.placeholder];
      }
    }
    return txt;
  };

  const elementsSvg = (canvas.elements || [])
    .map((el) => {
      const ex = trimX + (el.x / 100) * trimW;
      const ey = trimY + (el.y / 100) * trimH;
      const ew = (el.width / 100) * trimW;
      const eh = (el.height / 100) * trimH;
      const cx = ex + ew / 2;
      const cy = ey + eh / 2;
      const transform = el.rotation
        ? ` transform="rotate(${el.rotation} ${cx} ${cy})"`
        : '';

      if (el.type === 'rect') {
        return `<rect x="${ex}" y="${ey}" width="${ew}" height="${eh}" fill="${escapeXml(
          el.fill || 'transparent'
        )}" stroke="${escapeXml(el.stroke || 'none')}" stroke-width="${
          (el.strokeWidth ?? 1) * (scale / 3)
        }"${transform} />`;
      }

      if (el.type === 'image' && el.imageDataUrl) {
        return `<image href="${escapeXml(
          el.imageDataUrl
        )}" x="${ex}" y="${ey}" width="${ew}" height="${eh}" preserveAspectRatio="xMidYMid meet"${transform} />`;
      }

      if (el.type === 'text') {
        const content = resolveText(el);
        const preferredPx = (el.fontSize ?? 16) * (scale / 3);
        const fitted = computeFittedText(
          content,
          ew,
          eh,
          preferredPx,
          el.fitting
            ? {
                ...el.fitting,
                minFontSize: el.fitting.minFontSize * (scale / 3),
                maxFontSize: el.fitting.maxFontSize * (scale / 3),
              }
            : undefined
        );

        const anchor =
          el.align === 'left'
            ? 'start'
            : el.align === 'right'
            ? 'end'
            : 'middle';
        const tx =
          el.align === 'left'
            ? ex + 8
            : el.align === 'right'
            ? ex + ew - 8
            : cx;
        const ty = cy + fitted.fontSize * 0.35;
        const family =
          el.fontFamily === 'JetBrains Mono'
            ? 'monospace'
            : 'sans-serif';

        return `<text x="${tx}" y="${ty}" fill="${escapeXml(
          el.color || '#141619'
        )}" font-family="${family}" font-size="${
          fitted.fontSize
        }" font-weight="${escapeXml(
          el.fontWeight || '600'
        )}" letter-spacing="${fitted.letterSpacingEm}em" text-anchor="${anchor}"${transform}>${escapeXml(
          content
        )}</text>`;
      }

      return '';
    })
    .join('\n  ');

  const trimMarksSvg = options.includeTrimMarks && bleed > 0
    ? `
  <g stroke="#000000" stroke-width="1" opacity="0.75">
    <line x1="${trimX}" y1="0" x2="${trimX}" y2="${trimY * 0.7}" />
    <line x1="0" y1="${trimY}" x2="${trimX * 0.7}" y2="${trimY}" />
    <line x1="${trimX + trimW}" y1="0" x2="${trimX + trimW}" y2="${trimY * 0.7}" />
    <line x1="${svgW}" y1="${trimY}" x2="${svgW - trimX * 0.7}" y2="${trimY}" />
    <line x1="${trimX}" y1="${svgH}" x2="${trimX}" y2="${svgH - trimY * 0.7}" />
    <line x1="0" y1="${trimY + trimH}" x2="${trimX * 0.7}" y2="${trimY + trimH}" />
    <line x1="${trimX + trimW}" y1="${svgH}" x2="${trimX + trimW}" y2="${svgH - trimY * 0.7}" />
    <line x1="${svgW}" y1="${trimY + trimH}" x2="${svgW - trimX * 0.7}" y2="${trimY + trimH}" />
  </g>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">
  <rect x="0" y="0" width="${svgW}" height="${svgH}" fill="${escapeXml(
    canvas.backgroundColor || '#FFFFFF'
  )}" />
  ${elementsSvg}
  ${trimMarksSvg}
</svg>`;
}

