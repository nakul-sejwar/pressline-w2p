import { PriceBreakdown, Product } from '@/types';

const DEFAULT_VAT_RATE = 0.2;

/**
 * Shared deterministic pricing engine used by both the live client calculator
 * and the authoritative server-side checkout API.
 */
export function calculatePrice(
  product: Pick<
    Product,
    | 'base_setup_fee'
    | 'rate_per_sq_cm'
    | 'min_width_mm'
    | 'max_width_mm'
    | 'min_height_mm'
    | 'max_height_mm'
    | 'volume_tiers'
    | 'materials'
  >,
  params: {
    widthMm: number;
    heightMm: number;
    materialId: string;
    quantity: number;
    vatRate?: number;
  }
): PriceBreakdown {
  const width = Math.min(
    Math.max(Number(params.widthMm) || product.min_width_mm, product.min_width_mm),
    product.max_width_mm
  );
  const height = Math.min(
    Math.max(Number(params.heightMm) || product.min_height_mm, product.min_height_mm),
    product.max_height_mm
  );
  const quantity = Math.max(1, Math.min(100000, Math.floor(Number(params.quantity) || 1)));
  const vatRate = params.vatRate ?? DEFAULT_VAT_RATE;

  const material =
    product.materials.find((m) => m.id === params.materialId) ??
    product.materials[0] ?? { id: 'default', name: 'Standard', multiplier: 1 };

  const areaSqCm = (width * height) / 100;
  const setupPerUnit = Number(product.base_setup_fee) / quantity;
  const baseUnitNet =
    areaSqCm * Number(product.rate_per_sq_cm) * Number(material.multiplier) +
    setupPerUnit;

  const sortedTiers = [...(product.volume_tiers || [])].sort(
    (a, b) => a.min_qty - b.min_qty
  );

  let discountPct = 0;
  let nextTier: { minQty: number; discountPct: number } | null = null;

  for (const tier of sortedTiers) {
    if (quantity >= tier.min_qty) {
      discountPct = tier.discount_pct;
    } else if (!nextTier) {
      nextTier = { minQty: tier.min_qty, discountPct: tier.discount_pct };
    }
  }

  const discountedUnitNet = baseUnitNet * (1 - discountPct / 100);
  const rawTotalNet = baseUnitNet * quantity;
  const subtotalNet = Number((discountedUnitNet * quantity).toFixed(2));
  const discountSavingsNet = Number(Math.max(0, rawTotalNet - subtotalNet).toFixed(2));
  const vatAmount = Number((subtotalNet * vatRate).toFixed(2));
  const totalGross = Number((subtotalNet + vatAmount).toFixed(2));
  const unitGross = Number((totalGross / quantity).toFixed(4));

  return {
    areaSqCm: Number(areaSqCm.toFixed(2)),
    baseUnitNet: Number(baseUnitNet.toFixed(4)),
    discountPct,
    discountedUnitNet: Number(discountedUnitNet.toFixed(4)),
    subtotalNet,
    discountSavingsNet,
    vatRate,
    vatAmount,
    totalGross,
    unitGross,
    nextTier,
  };
}

export function formatCurrency(amount: number, currency = 'GBP'): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

