import { query, queryOne } from './db';
import { CanvasData, Division, Product } from '@/types';

export interface GalleryItem {
  id: string;
  division_id: string;
  division_slug: string;
  division_name: string;
  title: string;
  specs_summary: string;
  client_label: string;
  accent_hex: string;
  preview_svg: string;
}

export async function getCatalogData(): Promise<{
  divisions: Division[];
  products: Product[];
  gallery: GalleryItem[];
  dbConnected: boolean;
}> {
  try {
    const divisions = await query<Division>(
      'SELECT * FROM divisions WHERE is_active = TRUE ORDER BY sort_order ASC'
    );
    const products = await query<Product>(
      `SELECT p.*, d.slug AS division_slug, d.name AS division_name
       FROM products p
       JOIN divisions d ON p.division_id = d.id
       WHERE p.is_active = TRUE
       ORDER BY d.sort_order ASC, p.name ASC`
    );
    const gallery = await query<GalleryItem>(
      `SELECT g.*, d.slug AS division_slug, d.name AS division_name
       FROM gallery_items g
       JOIN divisions d ON g.division_id = d.id
       ORDER BY d.sort_order ASC`
    );
    return { divisions, products, gallery, dbConnected: true };
  } catch (err) {
    console.warn('DB catalog fallback active:', err);
    return { divisions: [], products: [], gallery: [], dbConnected: false };
  }
}

export async function getProductWithTemplate(slug: string): Promise<{
  product: Product | null;
  template: { id: string; name: string; canvas_schema: CanvasData } | null;
}> {
  try {
    const product = await queryOne<Product>(
      `SELECT p.*, d.slug AS division_slug, d.name AS division_name
       FROM products p
       JOIN divisions d ON p.division_id = d.id
       WHERE p.slug = $1 AND p.is_active = TRUE`,
      [slug]
    );
    if (!product) return { product: null, template: null };

    const template = await queryOne<{
      id: string;
      name: string;
      canvas_schema: CanvasData;
    }>(
      'SELECT id, name, canvas_schema FROM templates WHERE product_id = $1 ORDER BY is_default DESC LIMIT 1',
      [product.id]
    );

    return { product, template };
  } catch {
    return { product: null, template: null };
  }
}

