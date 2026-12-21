-- Pressline Web-to-Print Platform (Level 2)
-- Idempotent Seed Data for All 6 Print Divisions, Products, Templates, Gallery & Demo Users

-- Demo Organization
INSERT INTO organizations (id, name, tax_number, billing_email, xero_contact_id)
VALUES ('11111111-1111-1111-1111-111111111111', 'Apex Trail Events Ltd', 'GB394820112', 'accounts@apextrail.co.uk', 'XERO-ORG-001')
ON CONFLICT (id) DO NOTHING;

-- Demo Admin & Customer Accounts
INSERT INTO users (id, email, password_hash, full_name, role, organization_id, phone, shipping_address)
VALUES
  ('aaaa1111-1111-1111-1111-111111111111', 'admin@digitalheroes.co.in', '__ADMIN_HASH__', 'Production Lead (Admin)', 'admin', NULL, '+44 20 7946 0100', '{"line1":"Unit 4, Foundry Industrial Estate","city":"Bristol","postcode":"BS2 0XJ","country":"UK"}'::jsonb),
  ('cccc2222-2222-2222-2222-222222222222', 'customer@digitalheroes.co.in', '__CUSTOMER_HASH__', 'Alex Mercer', 'customer', '11111111-1111-1111-1111-111111111111', '+44 7700 900412', '{"line1":"18 Ridgeway Terrace","city":"Sheffield","postcode":"S10 2QA","country":"UK"}'::jsonb)
ON CONFLICT (email) DO NOTHING;

-- The 6 Print Divisions (§04)
INSERT INTO divisions (id, slug, name, tagline, description, icon_name, sort_order)
VALUES
  ('d0000001-0000-0000-0000-000000000001', 'labels-stickers', 'Labels & Stickers', 'Die-cut vinyl, roll labels & weatherproof decals', 'Precision-cut adhesive vinyl and BOPP roll labels with UV-resistant lamination for packaging, equipment, and retail.', 'Tag', 1),
  ('d0000002-0000-0000-0000-000000000002', 'race-event-numbers', 'Race & Event Numbers', 'Tyvek bibs & CSV variable-data numbering', 'Tear-proof, waterproof DuPont Tyvek race bibs with automated CSV variable-data merge for marathons, trail runs, and sportives.', 'Hash', 2),
  ('d0000003-0000-0000-0000-000000000003', 'mtb-boards', 'MTB Boards', 'Enduro & downhill handlebar number plates', 'Impact-resistant 1.2mm polypropylene MTB & BMX number boards with cable-tie slots and rider-name variable printing.', 'Bike', 3),
  ('d0000004-0000-0000-0000-000000000004', 'stamps', 'Stamps', 'Self-inking & laser-engraved rubber stamps', 'Crisp 1200-DPI laser-engraved rubber dies mounted on heavy-duty self-inking or solid beechwood handles.', 'Stamp', 4),
  ('d0000005-0000-0000-0000-000000000005', 'trophies', 'Trophies', 'Custom acrylic, anodized & timber awards', 'UV-printed and laser-engraved presentation trophies built for podiums, corporate milestones, and club championships.', 'Trophy', 5),
  ('d0000006-0000-0000-0000-000000000006', 'laser-cut-work', 'Laser-Cut Work', 'Precision CNC & CO2 laser-cut panels & tags', 'Custom-profiled acrylic, birch ply, and brushed anodized aluminum tags, stencils, and architectural signage.', 'Scissors', 6)
ON CONFLICT (slug) DO NOTHING;

-- Parameter-Driven Products (Zero SKU Bloat §04)
INSERT INTO products (id, division_id, slug, name, description, base_setup_fee, rate_per_sq_cm, min_width_mm, max_width_mm, min_height_mm, max_height_mm, default_width_mm, default_height_mm, bleed_mm, dpi, supports_csv_merge, volume_tiers, materials, orientations, print_zones)
VALUES
  (
    'b0000001-0000-0000-0000-000000000001',
    'd0000001-0000-0000-0000-000000000001',
    'custom-die-cut-vinyl-stickers',
    'Custom Die-Cut Vinyl Stickers',
    'Dynamic-size weatherproof vinyl stickers with kiss-cut or through-cut backing and matte/gloss UV laminate.',
    6.00, 0.0120, 25, 400, 25, 400, 90, 60, 3.0, 300, FALSE,
    '[{"min_qty":1,"discount_pct":0},{"min_qty":50,"discount_pct":12},{"min_qty":100,"discount_pct":22},{"min_qty":250,"discount_pct":30},{"min_qty":500,"discount_pct":38}]'::jsonb,
    '[{"id":"matte-vinyl","name":"Matte Waterproof Vinyl (100mic)","multiplier":1.0},{"id":"gloss-vinyl","name":"Gloss UV Vinyl (100mic)","multiplier":1.05},{"id":"holographic","name":"Brushed Holographic Film","multiplier":1.35},{"id":"clear-bopp","name":"Crystal Clear BOPP","multiplier":1.15}]'::jsonb,
    '["landscape","portrait","square"]'::jsonb,
    '{"safeMarginMm":4,"bleedMm":3}'::jsonb
  ),
  (
    'b0000002-0000-0000-0000-000000000002',
    'd0000002-0000-0000-0000-000000000002',
    'tyvek-race-bib-numbers',
    'Tyvek Race & Event Bibs',
    'Waterproof, tear-proof race bibs with 4 corner pin-holes and server-side CSV variable-data merge.',
    12.00, 0.0085, 140, 260, 100, 220, 210, 148, 3.0, 300, TRUE,
    '[{"min_qty":1,"discount_pct":0},{"min_qty":50,"discount_pct":15},{"min_qty":100,"discount_pct":25},{"min_qty":250,"discount_pct":35},{"min_qty":500,"discount_pct":45}]'::jsonb,
    '[{"id":"tyvek-75","name":"DuPont Tyvek 75gsm (Standard)","multiplier":1.0},{"id":"tyvek-105","name":"DuPont Tyvek 105gsm (Heavy Duty)","multiplier":1.20},{"id":"tyvek-rfid","name":"Tyvek + Timing Foam Strip","multiplier":1.45}]'::jsonb,
    '["landscape","portrait"]'::jsonb,
    '{"safeMarginMm":8,"bleedMm":3}'::jsonb
  ),
  (
    'b0000003-0000-0000-0000-000000000003',
    'd0000003-0000-0000-0000-000000000003',
    'enduro-mtb-number-boards',
    'Enduro & DH MTB Number Boards',
    'Flexible high-impact polypropylene handlebar plates with pre-punched zip-tie slots and CSV rider merge.',
    14.00, 0.0110, 150, 240, 140, 230, 190, 175, 3.0, 300, TRUE,
    '[{"min_qty":1,"discount_pct":0},{"min_qty":50,"discount_pct":12},{"min_qty":100,"discount_pct":24},{"min_qty":250,"discount_pct":34}]'::jsonb,
    '[{"id":"pp-12","name":"1.2mm Matte Polypropylene","multiplier":1.0},{"id":"pp-18","name":"1.8mm Pro DH Polypropylene","multiplier":1.25},{"id":"pp-uv","name":"1.2mm PP + Heavy Gravel Overlam","multiplier":1.35}]'::jsonb,
    '["portrait","square"]'::jsonb,
    '{"safeMarginMm":10,"bleedMm":3}'::jsonb
  ),
  (
    'b0000004-0000-0000-0000-000000000004',
    'd0000004-0000-0000-0000-000000000004',
    'industrial-self-inking-stamp',
    'Custom Self-Inking & Timber Stamps',
    'Precision 1200-DPI laser-engraved rubber stamp customized to exact impression dimensions.',
    8.50, 0.1800, 20, 120, 15, 90, 58, 22, 1.5, 600, FALSE,
    '[{"min_qty":1,"discount_pct":0},{"min_qty":10,"discount_pct":10},{"min_qty":25,"discount_pct":18},{"min_qty":100,"discount_pct":28}]'::jsonb,
    '[{"id":"trodat-black","name":"Heavy-Duty Self-Inking (Black Ink)","multiplier":1.0},{"id":"trodat-blue","name":"Heavy-Duty Self-Inking (Cobalt Ink)","multiplier":1.0},{"id":"trodat-red","name":"Heavy-Duty Self-Inking (Crimson Ink)","multiplier":1.0},{"id":"beech-handle","name":"Solid Beechwood Rocker Handle","multiplier":1.18}]'::jsonb,
    '["landscape","square"]'::jsonb,
    '{"safeMarginMm":3,"bleedMm":1.5}'::jsonb
  ),
  (
    'b0000005-0000-0000-0000-000000000005',
    'd0000005-0000-0000-0000-000000000005',
    'custom-acrylic-timber-trophy',
    'Custom Podium & Event Trophies',
    'Freestanding laser-cut and UV-printed awards with custom category & winner variable text.',
    18.00, 0.0650, 80, 250, 120, 320, 140, 200, 2.0, 300, TRUE,
    '[{"min_qty":1,"discount_pct":0},{"min_qty":10,"discount_pct":10},{"min_qty":25,"discount_pct":18},{"min_qty":100,"discount_pct":25}]'::jsonb,
    '[{"id":"acrylic-10","name":"10mm Optical Cast Acrylic","multiplier":1.0},{"id":"walnut-oak","name":"12mm Smoked Walnut + Brass Base","multiplier":1.35},{"id":"anodized-alu","name":"6mm Brushed Anodized Aluminum","multiplier":1.50}]'::jsonb,
    '["portrait","square"]'::jsonb,
    '{"safeMarginMm":8,"bleedMm":2}'::jsonb
  ),
  (
    'b0000006-0000-0000-0000-000000000006',
    'd0000006-0000-0000-0000-000000000006',
    'precision-laser-cut-panels',
    'Precision Laser-Cut Panels & Tags',
    'Custom-dimensioned laser-cut & engraved industrial tags, stencils, and architectural plaques.',
    10.00, 0.0320, 30, 600, 30, 450, 150, 100, 2.0, 300, TRUE,
    '[{"min_qty":1,"discount_pct":0},{"min_qty":25,"discount_pct":12},{"min_qty":100,"discount_pct":22},{"min_qty":250,"discount_pct":32}]'::jsonb,
    '[{"id":"birch-4","name":"4mm Baltic Birch Plywood","multiplier":1.0},{"id":"acrylic-matte-3","name":"3mm Matte Black Cast Acrylic","multiplier":1.20},{"id":"rowmark-alu","name":"1.6mm Brushed Silver/Black Laminate","multiplier":1.40}]'::jsonb,
    '["landscape","portrait","square"]'::jsonb,
    '{"safeMarginMm":5,"bleedMm":2}'::jsonb
  )
ON CONFLICT (slug) DO NOTHING;

-- Default Templates with Per-Placeholder Fitting Rules (§04, §06)
INSERT INTO templates (id, product_id, name, is_default, canvas_schema)
VALUES
  (
    'e0000001-0000-0000-0000-000000000001',
    'b0000001-0000-0000-0000-000000000001',
    'Industrial Brand Badge',
    TRUE,
    '{"backgroundColor":"#141619","elements":[{"id":"el-1","type":"rect","x":8,"y":8,"width":84,"height":84,"fill":"transparent","stroke":"#D95D39","strokeWidth":2},{"id":"el-2","type":"text","x":12,"y":28,"width":76,"height":22,"text":"PRESSLINE","fontFamily":"Space Grotesk","fontSize":22,"fontWeight":"700","color":"#F7F6F2","align":"center","fitting":{"shrinkToFit":true,"minFontSize":10,"maxFontSize":32,"minTracking":-0.04,"maxTracking":0.06}},{"id":"el-3","type":"text","x":12,"y":56,"width":76,"height":16,"text":"EST. 2026 · HEAVY DUTY","fontFamily":"JetBrains Mono","fontSize":11,"fontWeight":"500","color":"#D95D39","align":"center","fitting":{"shrinkToFit":true,"minFontSize":7,"maxFontSize":14,"minTracking":-0.02,"maxTracking":0.1}}]}'::jsonb
  ),
  (
    'e0000002-0000-0000-0000-000000000002',
    'b0000002-0000-0000-0000-000000000002',
    'Pro Marathon Bib (CSV Ready)',
    TRUE,
    '{"backgroundColor":"#FFFFFF","elements":[{"id":"el-1","type":"rect","x":0,"y":0,"width":100,"height":20,"fill":"#1F4E43"},{"id":"el-2","type":"text","x":8,"y":4,"width":84,"height":12,"text":"APEX TRAIL SERIES 2026","fontFamily":"Space Grotesk","fontSize":14,"fontWeight":"700","color":"#FFFFFF","align":"center","fitting":{"shrinkToFit":true,"minFontSize":8,"maxFontSize":18,"minTracking":-0.03,"maxTracking":0.08}},{"id":"el-3","type":"text","x":10,"y":26,"width":80,"height":44,"text":"{{number}}","placeholder":"number","fontFamily":"Space Grotesk","fontSize":52,"fontWeight":"800","color":"#141619","align":"center","fitting":{"shrinkToFit":true,"minFontSize":22,"maxFontSize":64,"minTracking":-0.05,"maxTracking":0.02}},{"id":"el-4","type":"text","x":10,"y":76,"width":80,"height":16,"text":"{{name}}","placeholder":"name","fontFamily":"Inter","fontSize":16,"fontWeight":"600","color":"#D95D39","align":"center","fitting":{"shrinkToFit":true,"minFontSize":9,"maxFontSize":20,"minTracking":-0.04,"maxTracking":0.04}}]}'::jsonb
  ),
  (
    'e0000003-0000-0000-0000-000000000003',
    'b0000003-0000-0000-0000-000000000003',
    'Enduro Pro Plate (CSV Ready)',
    TRUE,
    '{"backgroundColor":"#141619","elements":[{"id":"el-1","type":"rect","x":0,"y":0,"width":100,"height":18,"fill":"#D95D39"},{"id":"el-2","type":"text","x":10,"y":3,"width":80,"height":12,"text":"MTB ENDURO CUP","fontFamily":"Space Grotesk","fontSize":13,"fontWeight":"700","color":"#FFFFFF","align":"center","fitting":{"shrinkToFit":true,"minFontSize":8,"maxFontSize":16,"minTracking":-0.02,"maxTracking":0.06}},{"id":"el-3","type":"text","x":10,"y":25,"width":80,"height":46,"text":"{{number}}","placeholder":"number","fontFamily":"Space Grotesk","fontSize":54,"fontWeight":"800","color":"#FFFFFF","align":"center","fitting":{"shrinkToFit":true,"minFontSize":24,"maxFontSize":68,"minTracking":-0.05,"maxTracking":0.02}},{"id":"el-4","type":"text","x":10,"y":78,"width":80,"height":14,"text":"{{name}}","placeholder":"name","fontFamily":"JetBrains Mono","fontSize":14,"fontWeight":"600","color":"#F7F6F2","align":"center","fitting":{"shrinkToFit":true,"minFontSize":8,"maxFontSize":18,"minTracking":-0.03,"maxTracking":0.05}}]}'::jsonb
  ),
  (
    'e0000004-0000-0000-0000-000000000004',
    'b0000004-0000-0000-0000-000000000004',
    'Approved Workshop Stamp',
    TRUE,
    '{"backgroundColor":"#FFFFFF","elements":[{"id":"el-1","type":"rect","x":4,"y":8,"width":92,"height":84,"fill":"transparent","stroke":"#141619","strokeWidth":3},{"id":"el-2","type":"text","x":10,"y":22,"width":80,"height":28,"text":"QC INSPECTED","fontFamily":"Space Grotesk","fontSize":20,"fontWeight":"800","color":"#141619","align":"center","fitting":{"shrinkToFit":true,"minFontSize":10,"maxFontSize":26,"minTracking":-0.03,"maxTracking":0.05}},{"id":"el-3","type":"text","x":10,"y":56,"width":80,"height":20,"text":"BATCH NO. _______","fontFamily":"JetBrains Mono","fontSize":12,"fontWeight":"600","color":"#141619","align":"center","fitting":{"shrinkToFit":true,"minFontSize":8,"maxFontSize":16,"minTracking":-0.02,"maxTracking":0.04}}]}'::jsonb
  ),
  (
    'e0000005-0000-0000-0000-000000000005',
    'b0000005-0000-0000-0000-000000000005',
    'Podium First Place Award',
    TRUE,
    '{"backgroundColor":"#1C2026","elements":[{"id":"el-1","type":"text","x":10,"y":18,"width":80,"height":16,"text":"CHAMPIONSHIP 2026","fontFamily":"JetBrains Mono","fontSize":12,"fontWeight":"500","color":"#D95D39","align":"center","fitting":{"shrinkToFit":true,"minFontSize":8,"maxFontSize":16,"minTracking":0,"maxTracking":0.1}},{"id":"el-2","type":"text","x":10,"y":40,"width":80,"height":24,"text":"1ST PLACE","fontFamily":"Space Grotesk","fontSize":28,"fontWeight":"800","color":"#FFFFFF","align":"center","fitting":{"shrinkToFit":true,"minFontSize":14,"maxFontSize":34,"minTracking":-0.03,"maxTracking":0.04}},{"id":"el-3","type":"text","x":10,"y":70,"width":80,"height":16,"text":"{{name}}","placeholder":"name","fontFamily":"Inter","fontSize":15,"fontWeight":"600","color":"#D1D5DB","align":"center","fitting":{"shrinkToFit":true,"minFontSize":9,"maxFontSize":18,"minTracking":-0.02,"maxTracking":0.04}}]}'::jsonb
  ),
  (
    'e0000006-0000-0000-0000-000000000006',
    'b0000006-0000-0000-0000-000000000006',
    'Industrial Equipment Plaque',
    TRUE,
    '{"backgroundColor":"#2B2D30","elements":[{"id":"el-1","type":"rect","x":5,"y":6,"width":90,"height":88,"fill":"transparent","stroke":"#A1A1AA","strokeWidth":1.5},{"id":"el-2","type":"text","x":10,"y":24,"width":80,"height":22,"text":"HIGH VOLTAGE 415V","fontFamily":"Space Grotesk","fontSize":18,"fontWeight":"700","color":"#F7F6F2","align":"center","fitting":{"shrinkToFit":true,"minFontSize":10,"maxFontSize":24,"minTracking":-0.03,"maxTracking":0.04}},{"id":"el-3","type":"text","x":10,"y":56,"width":80,"height":18,"text":"{{name}}","placeholder":"name","fontFamily":"JetBrains Mono","fontSize":12,"fontWeight":"500","color":"#D95D39","align":"center","fitting":{"shrinkToFit":true,"minFontSize":8,"maxFontSize":16,"minTracking":-0.02,"maxTracking":0.06}}]}'::jsonb
  )
ON CONFLICT (id) DO NOTHING;

-- Live Work Gallery Items (§01, §12)
INSERT INTO gallery_items (id, division_id, title, specs_summary, client_label, accent_hex, preview_svg)
VALUES
  ('f0000001-0000-0000-0000-000000000001', 'd0000001-0000-0000-0000-000000000001', 'Roastery Tin Seal Labels', '90x60mm · Matte UV Vinyl · 500 units', 'Northbound Coffee', '#D95D39', '<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg"><rect width="240" height="160" rx="12" fill="#141619"/><rect x="16" y="16" width="208" height="128" rx="6" fill="none" stroke="#D95D39" stroke-width="2"/><text x="120" y="76" fill="#F7F6F2" font-family="sans-serif" font-weight="700" font-size="18" text-anchor="middle">NORTHBOUND</text><text x="120" y="102" fill="#D95D39" font-family="monospace" font-size="10" text-anchor="middle">SMALL BATCH ROAST · 250G</text></svg>'),
  ('f0000002-0000-0000-0000-000000000002', 'd0000002-0000-0000-0000-000000000002', 'Peak District Ultra Bibs', '210x148mm · Tyvek 75gsm · 1,200 CSV rows', 'Apex Trail Events', '#1F4E43', '<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg"><rect width="240" height="160" rx="6" fill="#FFFFFF" stroke="#E2E4E8" stroke-width="2"/><rect width="240" height="34" fill="#1F4E43"/><text x="120" y="22" fill="#FFFFFF" font-family="sans-serif" font-weight="700" font-size="11" text-anchor="middle">PEAK ULTRA 50K</text><text x="120" y="98" fill="#141619" font-family="sans-serif" font-weight="800" font-size="48" text-anchor="middle">0418</text><text x="120" y="136" fill="#D95D39" font-family="sans-serif" font-weight="700" font-size="13" text-anchor="middle">A. MERCER · ELITE</text></svg>'),
  ('f0000003-0000-0000-0000-000000000003', 'd0000003-0000-0000-0000-000000000003', 'Tweed Valley Enduro Plates', '190x175mm · 1.2mm PP · 350 plates', 'Borderline MTB', '#D95D39', '<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg"><rect width="240" height="160" rx="16" fill="#141619"/><rect width="240" height="30" fill="#D95D39"/><text x="120" y="20" fill="#FFFFFF" font-family="sans-serif" font-weight="700" font-size="11" text-anchor="middle">TWEED ENDURO ROUND 3</text><text x="120" y="102" fill="#FFFFFF" font-family="sans-serif" font-weight="800" font-size="52" text-anchor="middle">77</text><text x="120" y="138" fill="#A1A1AA" font-family="monospace" font-size="11" text-anchor="middle">PRO MEN · #077</text></svg>'),
  ('f0000004-0000-0000-0000-000000000004', 'd0000004-0000-0000-0000-000000000004', 'Workshop Inspection Stamp', '58x22mm · Self-Inking · 600 DPI Die', 'Clydebank Engineering', '#141619', '<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg"><rect width="240" height="160" rx="8" fill="#F7F6F2"/><rect x="30" y="36" width="180" height="88" fill="none" stroke="#141619" stroke-width="3"/><text x="120" y="76" fill="#141619" font-family="sans-serif" font-weight="800" font-size="18" text-anchor="middle">QC PASSED</text><text x="120" y="102" fill="#141619" font-family="monospace" font-size="11" text-anchor="middle">INSPECTOR: ______</text></svg>'),
  ('f0000005-0000-0000-0000-000000000005', 'd0000005-0000-0000-0000-000000000005', 'Gravel Nationals Podium', '140x200mm · 10mm Cast Acrylic · 18 units', 'British Gravel', '#1F4E43', '<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg"><rect width="240" height="160" rx="8" fill="#1C2026"/><rect x="55" y="16" width="130" height="128" rx="4" fill="#282D35" stroke="#4B5563"/><text x="120" y="54" fill="#D95D39" font-family="monospace" font-size="10" text-anchor="middle">NATIONALS 2026</text><text x="120" y="88" fill="#FFFFFF" font-family="sans-serif" font-weight="800" font-size="16" text-anchor="middle">1ST PLACE</text><text x="120" y="116" fill="#D1D5DB" font-family="sans-serif" font-size="11" text-anchor="middle">ELITE OVERALL</text></svg>'),
  ('f0000006-0000-0000-0000-000000000006', 'd0000006-0000-0000-0000-000000000006', 'Anodized Control Plates', '150x100mm · 1.6mm Brushed Alu · 80 units', 'VoltGrid Systems', '#D95D39', '<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg"><rect width="240" height="160" rx="6" fill="#2B2D30"/><rect x="20" y="20" width="200" height="120" rx="4" fill="none" stroke="#9CA3AF" stroke-width="1.5"/><circle cx="34" cy="34" r="4" fill="#141619"/><circle cx="206" cy="34" r="4" fill="#141619"/><circle cx="34" cy="126" r="4" fill="#141619"/><circle cx="206" cy="126" r="4" fill="#141619"/><text x="120" y="76" fill="#F7F6F2" font-family="sans-serif" font-weight="700" font-size="16" text-anchor="middle">ISOLATOR 415V</text><text x="120" y="102" fill="#D95D39" font-family="monospace" font-size="11" text-anchor="middle">PANEL ID: VG-04A</text></svg>')
ON CONFLICT (id) DO NOTHING;

-- Sample Saved Design for Customer (for instant One-Click Reorder testing)
INSERT INTO saved_designs (id, user_id, product_id, template_id, title, configuration, canvas_data, preview_svg, last_ordered_at)
VALUES (
  '55555555-5555-5555-5555-555555555555',
  'cccc2222-2222-2222-2222-222222222222',
  'b0000001-0000-0000-0000-000000000001',
  'e0000001-0000-0000-0000-000000000001',
  'Apex Trail Sticker Pack v1',
  '{"widthMm":90,"heightMm":60,"materialId":"matte-vinyl","materialName":"Matte Waterproof Vinyl (100mic)","orientation":"landscape","quantity":100}'::jsonb,
  '{"backgroundColor":"#141619","elements":[{"id":"el-1","type":"rect","x":8,"y":8,"width":84,"height":84,"fill":"transparent","stroke":"#D95D39","strokeWidth":2},{"id":"el-2","type":"text","x":12,"y":28,"width":76,"height":22,"text":"APEX TRAIL","fontFamily":"Space Grotesk","fontSize":22,"fontWeight":"700","color":"#F7F6F2","align":"center","fitting":{"shrinkToFit":true,"minFontSize":10,"maxFontSize":32,"minTracking":-0.04,"maxTracking":0.06}},{"id":"el-3","type":"text","x":12,"y":56,"width":76,"height":16,"text":"SHEFFIELD · 2026","fontFamily":"JetBrains Mono","fontSize":11,"fontWeight":"500","color":"#D95D39","align":"center","fitting":{"shrinkToFit":true,"minFontSize":7,"maxFontSize":14,"minTracking":-0.02,"maxTracking":0.1}}]}'::jsonb,
  '<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="200" fill="#141619"/><rect x="24" y="16" width="252" height="168" fill="none" stroke="#D95D39" stroke-width="3"/><text x="150" y="92" fill="#F7F6F2" font-family="sans-serif" font-weight="700" font-size="24" text-anchor="middle">APEX TRAIL</text><text x="150" y="128" fill="#D95D39" font-family="monospace" font-size="13" text-anchor="middle">SHEFFIELD · 2026</text></svg>',
  NOW() - INTERVAL '5 days'
)
ON CONFLICT (id) DO NOTHING;

-- Sample Order (In PROOF stage so evaluator can immediately test Approve Proof / Request Changes)
INSERT INTO orders (id, order_number, user_id, organization_id, pipeline_status, payment_status, subtotal_net, discount_amount, vat_rate, vat_amount, total_gross, currency, xero_payload)
VALUES (
  '00000001-aaaa-bbbb-cccc-000000000001',
  'DH-2026-0001',
  'cccc2222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111111',
  'PROOF',
  'PAID',
  55.22,
  15.58,
  0.2000,
  11.04,
  66.26,
  'GBP',
  '{"Type":"ACCREC","Contact":{"Name":"Alex Mercer"},"InvoiceNumber":"DH-2026-0001","CurrencyCode":"GBP","LineItems":[{"Description":"Custom Die-Cut Vinyl Stickers (90x60mm, Matte Waterproof Vinyl) x100","Quantity":100,"UnitAmount":0.5522,"AccountCode":"200","TaxType":"OUTPUT2"}]}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO order_items (id, order_id, product_id, saved_design_id, configuration, canvas_data, quantity, unit_price_net, line_total_net)
VALUES (
  '00000002-aaaa-bbbb-cccc-000000000002',
  '00000001-aaaa-bbbb-cccc-000000000001',
  'b0000001-0000-0000-0000-000000000001',
  '55555555-5555-5555-5555-555555555555',
  '{"widthMm":90,"heightMm":60,"materialId":"matte-vinyl","materialName":"Matte Waterproof Vinyl (100mic)","orientation":"landscape","quantity":100}'::jsonb,
  '{"backgroundColor":"#141619","elements":[{"id":"el-1","type":"rect","x":8,"y":8,"width":84,"height":84,"fill":"transparent","stroke":"#D95D39","strokeWidth":2},{"id":"el-2","type":"text","x":12,"y":28,"width":76,"height":22,"text":"APEX TRAIL","fontFamily":"Space Grotesk","fontSize":22,"fontWeight":"700","color":"#F7F6F2","align":"center","fitting":{"shrinkToFit":true,"minFontSize":10,"maxFontSize":32,"minTracking":-0.04,"maxTracking":0.06}},{"id":"el-3","type":"text","x":12,"y":56,"width":76,"height":16,"text":"SHEFFIELD · 2026","fontFamily":"JetBrains Mono","fontSize":11,"fontWeight":"500","color":"#D95D39","align":"center","fitting":{"shrinkToFit":true,"minFontSize":7,"maxFontSize":14,"minTracking":-0.02,"maxTracking":0.1}}]}'::jsonb,
  100,
  0.5522,
  55.22
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO proofs (id, order_id, version_number, proof_svg, status, admin_note)
VALUES (
  '00000003-aaaa-bbbb-cccc-000000000003',
  '00000001-aaaa-bbbb-cccc-000000000001',
  1,
  '<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="200" fill="#141619"/><rect x="24" y="16" width="252" height="168" fill="none" stroke="#D95D39" stroke-width="3"/><text x="150" y="92" fill="#F7F6F2" font-family="sans-serif" font-weight="700" font-size="24" text-anchor="middle">APEX TRAIL</text><text x="150" y="128" fill="#D95D39" font-family="monospace" font-size="13" text-anchor="middle">SHEFFIELD · 2026</text></svg>',
  'PENDING_REVIEW',
  'Initial proof v1 generated from saved design. Please verify bleed & typography.'
)
ON CONFLICT (order_id, version_number) DO NOTHING;

