export type UserRole = 'customer' | 'admin';

export type PipelineStatus =
  | 'QUOTE'
  | 'ORDER'
  | 'ARTWORK'
  | 'PROOF'
  | 'PRODUCTION'
  | 'COMPLETED';

export type ProofStatus = 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED';

export interface VolumeTier {
  min_qty: number;
  discount_pct: number;
}

export interface MaterialOption {
  id: string;
  name: string;
  multiplier: number;
}

export interface PrintZones {
  safeMarginMm: number;
  bleedMm: number;
}

export interface Division {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  icon_name: string;
  sort_order: number;
}

export interface Product {
  id: string;
  division_id: string;
  division_slug?: string;
  division_name?: string;
  slug: string;
  name: string;
  description: string;
  base_setup_fee: number;
  rate_per_sq_cm: number;
  min_width_mm: number;
  max_width_mm: number;
  min_height_mm: number;
  max_height_mm: number;
  default_width_mm: number;
  default_height_mm: number;
  bleed_mm: number;
  dpi: number;
  supports_csv_merge: boolean;
  volume_tiers: VolumeTier[];
  materials: MaterialOption[];
  orientations: string[];
  print_zones: PrintZones;
}

export interface FittingRule {
  shrinkToFit: boolean;
  minFontSize: number;
  maxFontSize: number;
  minTracking: number;
  maxTracking: number;
}

export interface CanvasElement {
  id: string;
  type: 'text' | 'rect' | 'image';
  x: number; // percentage 0..100 of printable area
  y: number; // percentage 0..100
  width: number; // percentage 0..100
  height: number; // percentage 0..100
  rotation?: number;
  text?: string;
  placeholder?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  color?: string;
  align?: 'left' | 'center' | 'right';
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  imageDataUrl?: string;
  fitting?: FittingRule;
}

export interface CanvasData {
  backgroundColor: string;
  elements: CanvasElement[];
}

export interface ProductConfiguration {
  widthMm: number;
  heightMm: number;
  materialId: string;
  materialName: string;
  orientation: 'landscape' | 'portrait' | 'square';
  quantity: number;
}

export interface PriceBreakdown {
  areaSqCm: number;
  baseUnitNet: number;
  discountPct: number;
  discountedUnitNet: number;
  subtotalNet: number;
  discountSavingsNet: number;
  vatRate: number;
  vatAmount: number;
  totalGross: number;
  unitGross: number;
  nextTier?: { minQty: number; discountPct: number } | null;
}

export interface SessionUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  organization_id: string | null;
}

