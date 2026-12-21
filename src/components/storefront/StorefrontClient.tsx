'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Tag,
  Hash,
  Bike,
  Stamp,
  Trophy,
  Scissors,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Sliders,
  Layers,
} from 'lucide-react';
import { Division, Product } from '@/types';
import { GalleryItem } from '@/lib/catalog';
import { calculatePrice, formatCurrency } from '@/lib/pricing';

const DIVISION_IMAGES: Record<string, string> = {
  'labels-stickers': '/images/div-stickers.jpg',
  'race-event-numbers': '/images/div-race-bibs.jpg',
  'mtb-boards': '/images/div-mtb-boards.jpg',
  'stamps': '/images/div-stamps.jpg',
  'trophies': '/images/div-trophies.jpg',
  'laser-cut-work': '/images/div-laser-cut.jpg',
};

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Tag,
  Hash,
  Bike,
  Stamp,
  Trophy,
  Scissors,
};

export default function StorefrontClient({
  divisions,
  products,
  gallery,
  dbConnected,
}: {
  divisions: Division[];
  products: Product[];
  gallery: GalleryItem[];
  dbConnected: boolean;
}) {
  const [selectedProductId, setSelectedProductId] = useState<string>(
    products[0]?.id ?? ''
  );

  const activeProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? products[0],
    [products, selectedProductId]
  );

  const [widthMm, setWidthMm] = useState<number>(
    activeProduct?.default_width_mm ?? 90
  );
  const [heightMm, setHeightMm] = useState<number>(
    activeProduct?.default_height_mm ?? 60
  );
  const [materialId, setMaterialId] = useState<string>(
    activeProduct?.materials?.[0]?.id ?? ''
  );
  const [quantity, setQuantity] = useState<number>(100);
  const [galleryFilter, setGalleryFilter] = useState<string>('all');

  function handleSelectProduct(prodId: string) {
    setSelectedProductId(prodId);
    const p = products.find((item) => item.id === prodId);
    if (p) {
      setWidthMm(p.default_width_mm);
      setHeightMm(p.default_height_mm);
      setMaterialId(p.materials?.[0]?.id ?? '');
    }
  }

  const price = useMemo(() => {
    if (!activeProduct) return null;
    return calculatePrice(activeProduct, {
      widthMm,
      heightMm,
      materialId,
      quantity,
    });
  }, [activeProduct, widthMm, heightMm, materialId, quantity]);

  const filteredGallery = useMemo(() => {
    if (galleryFilter === 'all') return gallery;
    return gallery.filter((g) => g.division_slug === galleryFilter);
  }, [gallery, galleryFilter]);

  return (
    <div className="space-y-20 pb-12">
      {!dbConnected && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-xs py-2.5 px-4 text-center font-mono">
          Database connection pending: switch DATABASE_URL in .env.local to your Supabase IPv4 Session Pooler URI and run <code className="font-bold">node scripts/migrate.mjs</code>.
        </div>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E2E4E8] bg-white bg-industrial-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F7F6F2] border border-[#E2E4E8] font-mono text-[11px] uppercase tracking-wider text-neutral-700">
                <span className="w-2 h-2 rounded-full bg-[#1F4E43]" />
                6 Print Divisions · Free Digital Proof · 300 DPI Output
              </div>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#141619] leading-[1.05]">
                Configure, design, proof &amp; print{' '}
                <span className="text-[#D95D39]">on one platform.</span>
              </h1>
              <p className="text-base sm:text-lg text-neutral-600 leading-relaxed max-w-2xl">
                Subscription-free transactional web-to-print for custom labels,
                Tyvek race bibs, MTB number boards, stamps, trophies, and
                laser-cut work. Instant VAT-inclusive pricing and automated
                300-DPI production files.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="#calculator"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#D95D39] text-white font-semibold text-sm hover:bg-[#c04e2d] transition-all shadow-sm"
                >
                  Launch Instant Calculator
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#divisions"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#F7F6F2] border border-[#E2E4E8] text-[#141619] font-semibold text-sm hover:border-[#141619] transition-colors"
                >
                  Explore 6 Divisions
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative rounded-2xl overflow-hidden border border-[#E2E4E8] bg-[#F7F6F2] shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/hero-print.jpg"
                  alt="Custom printed stickers, Tyvek race bibs, wooden stamp, and laser-cut aluminum tag"
                  className="w-full h-[320px] sm:h-[380px] object-cover"
                />
                <div className="px-4 py-3 bg-white/95 backdrop-blur-sm border-t border-[#E2E4E8] flex items-center justify-between text-xs font-mono">
                  <span className="text-[#141619] font-semibold">STUDIO SPECIMENS</span>
                  <span className="text-[#1F4E43] font-semibold">300 DPI + 3MM BLEED</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-12 pt-8 border-t border-[#E2E4E8]">
            {[
              { label: 'Print Divisions', val: '06' },
              { label: 'Output Resolution', val: '300 DPI + Bleed' },
              { label: 'Variable Data', val: 'Server CSV Merge' },
              { label: 'Accounting', val: 'Xero-Ready + VAT' },
            ].map((stat) => (
              <div key={stat.label}>
                <div className="font-mono text-lg sm:text-xl font-bold text-[#141619]">
                  {stat.val}
                </div>
                <div className="text-xs text-neutral-500 mt-0.5">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6 Equal-Weight Division Tiles (§04, §12) */}
      <section id="divisions" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="font-mono text-xs uppercase tracking-widest text-[#D95D39] font-semibold">
              § 01 · Product Hub
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
              Six print divisions, one unified workflow.
            </h2>
          </div>
          <p className="text-sm text-neutral-500 max-w-md">
            Every division runs on dynamic sizing and material multipliers—configure exact dimensions without hunting through static SKUs.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {divisions.map((div) => {
            const Icon = ICON_MAP[div.icon_name] ?? Layers;
            const divProduct = products.find((p) => p.division_id === div.id);
            const photoUrl = DIVISION_IMAGES[div.slug];
            return (
              <div
                key={div.id}
                className="group bg-white border border-[#E2E4E8] rounded-xl overflow-hidden flex flex-col justify-between hover:border-[#141619] hover:shadow-md transition-all"
              >
                <div>
                  {photoUrl && (
                    <div className="relative h-48 w-full bg-[#F7F6F2] overflow-hidden border-b border-[#E2E4E8]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photoUrl}
                        alt={div.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {divProduct?.supports_csv_merge && (
                        <span className="absolute top-3 right-3 font-mono text-[10px] px-2 py-0.5 rounded bg-white/95 text-[#1F4E43] border border-[#E2E4E8] font-semibold">
                          CSV MERGE
                        </span>
                      )}
                    </div>
                  )}
                  <div className="p-6">
                    <div className="flex items-center gap-2.5 mb-2">
                      <div className="w-8 h-8 rounded-lg bg-[#F7F6F2] border border-[#E2E4E8] flex items-center justify-center text-[#141619] group-hover:bg-[#D95D39] group-hover:text-white group-hover:border-[#D95D39] transition-colors">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#141619]">
                        {div.name}
                      </h3>
                    </div>
                    <p className="text-xs font-medium text-[#D95D39]">
                      {div.tagline}
                    </p>
                    <p className="text-sm text-neutral-600 mt-2.5 leading-relaxed">
                      {div.description}
                    </p>
                  </div>
                </div>

                {divProduct && (
                  <div className="px-6 py-4 bg-[#F7F6F2]/50 border-t border-[#E2E4E8] flex items-center justify-between">
                    <span className="font-mono text-xs text-neutral-500">
                      {divProduct.min_width_mm}–{divProduct.max_width_mm}mm
                    </span>
                    <Link
                      href={`/designer/${divProduct.slug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141619] group-hover:text-[#D95D39] transition-colors"
                    >
                      Configure &amp; Design
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Instant-Price Calculator (§05, §12) */}
      <section id="calculator" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-[#E2E4E8] rounded-2xl overflow-hidden shadow-sm">
          <div className="border-b border-[#E2E4E8] px-6 py-5 bg-[#141619] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Sliders className="w-5 h-5 text-[#D95D39]" />
              <div>
                <h2 className="font-display text-lg font-bold">
                  Instant Parameter-Driven Price Calculator
                </h2>
                <p className="text-xs text-neutral-400">
                  Live per-unit pricing, automatic volume discounts &amp; VAT-inclusive totals
                </p>
              </div>
            </div>
            <span className="font-mono text-[11px] px-2.5 py-1 rounded bg-white/10 text-neutral-200">
              NO QUOTE FORMS · INSTANT CHECKOUT
            </span>
          </div>

          {activeProduct && price ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E4E8]">
              {/* Left Controls */}
              <div className="lg:col-span-7 p-6 sm:p-8 space-y-6">
                <div>
                  <label className="block font-mono text-xs uppercase tracking-wider text-neutral-500 mb-2">
                    1. Select Product / Division
                  </label>
                  <select
                    value={activeProduct.id}
                    onChange={(e) => handleSelectProduct(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E4E8] bg-[#F7F6F2] px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-[#141619]"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.division_name} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-mono text-xs uppercase tracking-wider text-neutral-500 mb-1.5">
                      Width (mm) · {activeProduct.min_width_mm}–{activeProduct.max_width_mm}
                    </label>
                    <input
                      type="number"
                      min={activeProduct.min_width_mm}
                      max={activeProduct.max_width_mm}
                      value={widthMm}
                      onChange={(e) => setWidthMm(Number(e.target.value))}
                      className="w-full rounded-lg border border-[#E2E4E8] px-3.5 py-2 font-mono text-sm focus:outline-none focus:border-[#141619]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-xs uppercase tracking-wider text-neutral-500 mb-1.5">
                      Height (mm) · {activeProduct.min_height_mm}–{activeProduct.max_height_mm}
                    </label>
                    <input
                      type="number"
                      min={activeProduct.min_height_mm}
                      max={activeProduct.max_height_mm}
                      value={heightMm}
                      onChange={(e) => setHeightMm(Number(e.target.value))}
                      className="w-full rounded-lg border border-[#E2E4E8] px-3.5 py-2 font-mono text-sm focus:outline-none focus:border-[#141619]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-xs uppercase tracking-wider text-neutral-500 mb-1.5">
                    3. Material &amp; Finish
                  </label>
                  <select
                    value={materialId}
                    onChange={(e) => setMaterialId(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E4E8] px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-[#141619]"
                  >
                    {activeProduct.materials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} {m.multiplier > 1 ? `(+${Math.round((m.multiplier - 1) * 100)}%)` : '(Standard)'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="font-mono text-xs uppercase tracking-wider text-neutral-500">
                      4. Quantity (Automatic Volume Discounts)
                    </label>
                    <span className="font-mono text-xs font-semibold text-[#1F4E43]">
                      {price.discountPct > 0
                        ? `${price.discountPct}% Volume Discount Applied`
                        : 'Add 50+ for Volume Discount'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {[25, 50, 100, 250, 500].map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setQuantity(q)}
                        className={`px-3 py-1.5 rounded-md font-mono text-xs font-semibold border transition-colors ${
                          quantity === q
                            ? 'bg-[#141619] text-white border-[#141619]'
                            : 'bg-[#F7F6F2] text-neutral-700 border-[#E2E4E8] hover:border-[#141619]'
                        }`}
                      >
                        {q} units
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                    className="w-full rounded-lg border border-[#E2E4E8] px-3.5 py-2 font-mono text-sm focus:outline-none focus:border-[#141619]"
                  />
                </div>
              </div>

              {/* Right Live Summary */}
              <div className="lg:col-span-5 p-6 sm:p-8 bg-[#F7F6F2]/60 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs uppercase tracking-wider text-neutral-500">
                      Live Quote Summary
                    </span>
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-white border border-[#E2E4E8]">
                      {price.areaSqCm} cm² · {activeProduct.dpi} DPI
                    </span>
                  </div>

                  <div className="bg-white border border-[#E2E4E8] rounded-xl p-5 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-neutral-600">Unit price (ex. VAT)</span>
                      <span className="font-mono font-semibold">
                        {formatCurrency(price.discountedUnitNet)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-neutral-600">Subtotal (net)</span>
                      <span className="font-mono font-semibold">
                        {formatCurrency(price.subtotalNet)}
                      </span>
                    </div>
                    {price.discountSavingsNet > 0 && (
                      <div className="flex justify-between text-sm text-[#1F4E43]">
                        <span>Volume savings ({price.discountPct}%)</span>
                        <span className="font-mono font-semibold">
                          -{formatCurrency(price.discountSavingsNet)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm">
                      <span className="text-neutral-600">VAT (20%)</span>
                      <span className="font-mono">{formatCurrency(price.vatAmount)}</span>
                    </div>
                    <div className="pt-3 border-t border-[#E2E4E8] flex items-baseline justify-between">
                      <span className="font-display font-bold text-base">
                        Total (incl. VAT)
                      </span>
                      <span className="font-mono text-2xl font-bold text-[#141619]">
                        {formatCurrency(price.totalGross)}
                      </span>
                    </div>
                  </div>

                  {price.nextTier && (
                    <div className="flex items-center gap-2 text-xs text-[#1F4E43] bg-[#1F4E43]/10 px-3.5 py-2.5 rounded-lg">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        Order <strong>{price.nextTier.minQty}+ units</strong> to unlock{' '}
                        <strong>{price.nextTier.discountPct}% off</strong>.
                      </span>
                    </div>
                  )}
                </div>

                <Link
                  href={`/designer/${activeProduct.slug}?w=${widthMm}&h=${heightMm}&m=${materialId}&q=${quantity}`}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#D95D39] text-white font-semibold text-sm hover:bg-[#c04e2d] transition-colors shadow-sm"
                >
                  Open in Web-to-Print Designer
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ) : (
            <div className="p-8 text-sm text-neutral-500">
              No products loaded yet. Run database migration to seed the 6 divisions.
            </div>
          )}
        </div>
      </section>

      {/* Live Work Gallery (§01, §12) */}
      <section id="gallery" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <div className="font-mono text-xs uppercase tracking-widest text-[#D95D39] font-semibold">
              § 03 · Live Work Gallery
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
              Recent production runs across all six divisions.
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setGalleryFilter('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                galleryFilter === 'all'
                  ? 'bg-[#141619] text-white'
                  : 'bg-white border border-[#E2E4E8] text-neutral-600 hover:border-[#141619]'
              }`}
            >
              All
            </button>
            {divisions.map((d) => (
              <button
                key={d.id}
                onClick={() => setGalleryFilter(d.slug)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  galleryFilter === d.slug
                    ? 'bg-[#141619] text-white'
                    : 'bg-white border border-[#E2E4E8] text-neutral-600 hover:border-[#141619]'
                }`}
              >
                {d.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGallery.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden hover:border-[#141619] transition-colors"
            >
              <div
                className="aspect-[3/2] bg-[#F7F6F2] p-4 flex items-center justify-center border-b border-[#E2E4E8]"
                dangerouslySetInnerHTML={{ __html: item.preview_svg }}
              />
              <div className="p-4 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500">
                  <span>{item.division_name}</span>
                  <span className="inline-flex items-center gap-1 text-[#1F4E43]">
                    <CheckCircle2 className="w-3 h-3" /> {item.client_label}
                  </span>
                </div>
                <h3 className="font-display font-bold text-base text-[#141619]">
                  {item.title}
                </h3>
                <p className="font-mono text-xs text-neutral-500">
                  {item.specs_summary}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

