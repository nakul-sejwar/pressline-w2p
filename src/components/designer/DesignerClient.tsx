'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Papa from 'papaparse';
import {
  Type,
  Square,
  Image as ImageIcon,
  Upload,
  FileSpreadsheet,
  Eye,
  Save,
  CreditCard,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  SlidersHorizontal,
  Layers,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { CanvasData, CanvasElement, Product } from '@/types';
import { calculatePrice, formatCurrency } from '@/lib/pricing';
import { computeFittedText } from '@/lib/fitting';
import { useToast } from '@/components/ToastProvider';

const SAMPLE_CSV = `number,name
101,ALEXANDER MERCER-THORNTON
102,PRIYA SHARMA
103,LIAM O'CONNOR`;

export default function DesignerClient({
  product,
  initialTemplate,
  initialSavedDesign,
  editingOrderId,
  initialParams,
}: {
  product: Product;
  initialTemplate: { id: string; name: string; canvas_schema: CanvasData } | null;
  initialSavedDesign?: {
    id: string;
    title: string;
    canvasData: CanvasData;
    uploadedFile?: {
      blobId?: string;
      fileName: string;
      mimeType: string;
      previewUrl?: string;
    } | null;
  } | null;
  editingOrderId?: string | null;
  initialParams: { w?: number; h?: number; m?: string; q?: number };
}) {
  const router = useRouter();
  const toast = useToast();

  // Configuration state
  const [widthMm, setWidthMm] = useState(
    initialParams.w || product.default_width_mm
  );
  const [heightMm, setHeightMm] = useState(
    initialParams.h || product.default_height_mm
  );
  const [materialId, setMaterialId] = useState(
    initialParams.m || product.materials[0]?.id || ''
  );
  const [orientation, setOrientation] = useState<'landscape' | 'portrait' | 'square'>(
    (product.orientations[0] as 'landscape' | 'portrait' | 'square') || 'landscape'
  );
  const [quantity, setQuantity] = useState(initialParams.q || 100);

  // Designer Mode: 'design' | 'upload'
  const [mode, setMode] = useState<'design' | 'upload'>(
    initialSavedDesign?.uploadedFile ? 'upload' : 'design'
  );
  const [showGuides, setShowGuides] = useState(true);

  const [canvasData, setCanvasData] = useState<CanvasData>(
    initialSavedDesign?.canvasData ??
      initialTemplate?.canvas_schema ?? {
      backgroundColor: '#FFFFFF',
      elements: [
        {
          id: 'el-title',
          type: 'text',
          x: 10,
          y: 35,
          width: 80,
          height: 24,
          text: product.name.toUpperCase(),
          fontFamily: 'Space Grotesk',
          fontSize: 20,
          fontWeight: '700',
          color: '#141619',
          align: 'center',
          fitting: {
            shrinkToFit: true,
            minFontSize: 10,
            maxFontSize: 32,
            minTracking: -0.04,
            maxTracking: 0.05,
          },
        },
      ],
    }
  );

  const [selectedId, setSelectedId] = useState<string | null>(
    canvasData.elements[0]?.id ?? null
  );

  // Upload path state
  const [uploadedFile, setUploadedFile] = useState<{
    blobId?: string;
    fileName: string;
    mimeType: string;
    base64?: string;
    previewUrl?: string;
  } | null>(initialSavedDesign?.uploadedFile ?? null);
  const [uploadFit, setUploadFit] = useState<'contain' | 'cover'>('contain');
  const [uploadScale, setUploadScale] = useState<number>(100);

  // CSV Variable Data state
  const [csvText, setCsvText] = useState<string>('');
  const [csvPreviewIndex, setCsvPreviewIndex] = useState<number>(0);

  // Proof & Checkout modal
  const [showProofModal, setShowProofModal] = useState(false);
  const [preApproveProof, setPreApproveProof] = useState(true);
  const [savedDesignId, setSavedDesignId] = useState<string | null>(
    initialSavedDesign?.id ?? null
  );
  const [saveDesignTitle, setSaveDesignTitle] = useState(
    initialSavedDesign?.title ?? ''
  );
  const [checkoutError, setCheckoutError] = useState('');
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
  } | null>(null);

  const price = useMemo(
    () =>
      calculatePrice(product, {
        widthMm,
        heightMm,
        materialId,
        quantity,
      }),
    [product, widthMm, heightMm, materialId, quantity]
  );

  const parsedCsvRows = useMemo(() => {
    if (!csvText.trim()) return [];
    const res = Papa.parse<Record<string, string>>(csvText.trim(), {
      header: true,
      skipEmptyLines: true,
    });
    return res.data;
  }, [csvText]);

  const activeCsvRow = parsedCsvRows[csvPreviewIndex] ?? null;

  const selectedElement = useMemo(
    () => canvasData.elements.find((e) => e.id === selectedId) ?? null,
    [canvasData.elements, selectedId]
  );

  function updateElement(id: string, patch: Partial<CanvasElement>) {
    setCanvasData((prev) => ({
      ...prev,
      elements: prev.elements.map((el) => {
        if (el.id !== id) return el;
        const merged = { ...el, ...patch };
        // Hard-clamp inside printable zone [0..100%] (§06)
        merged.width = Math.max(8, Math.min(100, merged.width));
        merged.height = Math.max(6, Math.min(100, merged.height));
        merged.x = Math.max(0, Math.min(100 - merged.width, merged.x));
        merged.y = Math.max(0, Math.min(100 - merged.height, merged.y));
        return merged;
      }),
    }));
  }

  function addTextElement() {
    const id = `el-${Date.now()}`;
    const newEl: CanvasElement = {
      id,
      type: 'text',
      x: 15,
      y: 40,
      width: 70,
      height: 18,
      text: 'NEW TEXT',
      fontFamily: 'Space Grotesk',
      fontSize: 18,
      fontWeight: '700',
      color: '#141619',
      align: 'center',
      fitting: {
        shrinkToFit: true,
        minFontSize: 8,
        maxFontSize: 36,
        minTracking: -0.04,
        maxTracking: 0.05,
      },
    };
    setCanvasData((prev) => ({
      ...prev,
      elements: [...prev.elements, newEl],
    }));
    setSelectedId(id);
  }

  function addRectElement() {
    const id = `el-${Date.now()}`;
    const newEl: CanvasElement = {
      id,
      type: 'rect',
      x: 10,
      y: 10,
      width: 80,
      height: 80,
      fill: 'transparent',
      stroke: '#D95D39',
      strokeWidth: 2,
    };
    setCanvasData((prev) => ({
      ...prev,
      elements: [...prev.elements, newEl],
    }));
    setSelectedId(id);
  }

  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const id = `el-${Date.now()}`;
      const newEl: CanvasElement = {
        id,
        type: 'image',
        x: 30,
        y: 25,
        width: 40,
        height: 40,
        imageDataUrl: String(reader.result),
      };
      setCanvasData((prev) => ({
        ...prev,
        elements: [...prev.elements, newEl],
      }));
      setSelectedId(id);
    };
    reader.readAsDataURL(file);
  }

  function handleFinishedArtworkUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const base64 = dataUrl.split(',')[1] || '';
      setUploadedFile({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64,
        previewUrl: file.type.startsWith('image/') ? dataUrl : undefined,
      });
    };
    reader.readAsDataURL(file);
  }

  function handleCsvFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
      setCsvPreviewIndex(0);
    };
    reader.readAsText(file);
  }

  async function handleSaveDesign() {
    setSaving(true);
    const mat = product.materials.find((m) => m.id === materialId);

    const payloadCanvas: CanvasData =
      mode === 'upload' && uploadedFile?.previewUrl
        ? {
            backgroundColor: '#FFFFFF',
            elements: [
              {
                id: 'uploaded-artwork',
                type: 'image',
                x: 0,
                y: 0,
                width: 100,
                height: 100,
                imageDataUrl: uploadedFile.previewUrl,
              },
            ],
          }
        : canvasData;

    try {
      const res = await fetch('/api/v1/designs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          designId: savedDesignId,
          productId: product.id,
          templateId: initialTemplate?.id ?? null,
          title: saveDesignTitle || `${product.name} (${widthMm}x${heightMm}mm)`,
          configuration: {
            widthMm,
            heightMm,
            materialId,
            materialName: mat?.name || 'Standard',
            orientation,
            quantity,
          },
          canvasData: payloadCanvas,
          uploadedFile: mode === 'upload' ? uploadedFile : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        toast.error(data.error || 'Failed to save design.');
        return;
      }
      if (data.design?.id) {
        setSavedDesignId(data.design.id);
      }
      toast.success(data.updated ? 'Design updated.' : 'Design saved!');
    } catch {
      toast.error('Network error while saving design.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitRevision() {
    if (!editingOrderId) return;
    setSubmitting(true);
    const mat = product.materials.find((m) => m.id === materialId);
    try {
      const res = await fetch(`/api/v1/orders/${editingOrderId}/revise`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          canvasData,
          uploadedFile: mode === 'upload' ? uploadedFile : null,
          configuration: {
            widthMm,
            heightMm,
            materialId,
            materialName: mat?.name || 'Standard',
            orientation,
            quantity,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to submit revision.');
        setSubmitting(false);
        return;
      }
      toast.success(`Proof v${data.versionNumber} submitted for review!`);
      router.push(data.redirectUrl || '/dashboard');
    } catch {
      toast.error('Network error submitting revision.');
      setSubmitting(false);
    }
  }

  async function handleCheckout() {
    setSubmitting(true);
    setCheckoutError('');
    const mat = product.materials.find((m) => m.id === materialId);

    try {
      const res = await fetch('/api/v1/orders/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          configuration: {
            widthMm,
            heightMm,
            materialId,
            materialName: mat?.name || 'Standard',
            orientation,
            quantity,
          },
          canvasData,
          uploadedFile: mode === 'upload' ? uploadedFile : null,
          csvText: product.supports_csv_merge ? csvText : null,
          saveDesignTitle: saveDesignTitle || `${product.name} Design`,
          preApprovedAtCheckout: preApproveProof,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        const err = data.error || 'Checkout failed.';
        setCheckoutError(err);
        toast.error(err);
        setSubmitting(false);
        return;
      }

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      router.push(data.redirectUrl || '/dashboard');
    } catch {
      setCheckoutError('Network error during checkout.');
      setSubmitting(false);
    }
  }

  const aspectRatio = Math.max(0.4, Math.min(2.5, widthMm / Math.max(1, heightMm)));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E4E8] pb-5">
        <div>
          <div className="font-mono text-xs uppercase tracking-widest text-[#D95D39] font-semibold">
            {product.division_name} · Web-to-Print Studio
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141619]">
            {product.name}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveDesign}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E4E8] bg-white text-xs font-semibold hover:border-[#141619] transition-colors disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Design'}
          </button>
          {editingOrderId ? (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitRevision}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1F4E43] text-white text-xs font-semibold hover:bg-[#163830] transition-colors disabled:opacity-60"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {submitting ? 'Submitting Proof...' : 'Submit Proof Revision'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCheckoutError('');
                setShowProofModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D95D39] text-white text-xs font-semibold hover:bg-[#c04e2d] transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              Proof &amp; Checkout ({formatCurrency(price.totalGross)})
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:items-start">
        {/* Left Panel: Parameters + Tools */}
        <div className="lg:col-span-4 space-y-5">
          {/* Mode Switcher */}
          <div className="bg-white border border-[#E2E4E8] rounded-xl p-1.5 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setMode('design')}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'design'
                  ? 'bg-[#141619] text-white'
                  : 'text-neutral-600 hover:bg-[#F7F6F2]'
              }`}
            >
              In-Browser Designer
            </button>
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'upload'
                  ? 'bg-[#141619] text-white'
                  : 'text-neutral-600 hover:bg-[#F7F6F2]'
              }`}
            >
              Upload Finished File
            </button>
          </div>

          {/* Dynamic Parameters (§04, §05) */}
          <div className="bg-white border border-[#E2E4E8] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display font-bold text-sm">
                <SlidersHorizontal className="w-4 h-4 text-[#D95D39]" />
                Configuration &amp; Live Price
              </div>
              {editingOrderId && (
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                  SPECS LOCKED (PAID)
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[11px] text-neutral-500 mb-1">
                  Width ({product.min_width_mm}–{product.max_width_mm}mm)
                </label>
                <input
                  type="number"
                  disabled={Boolean(editingOrderId)}
                  min={product.min_width_mm}
                  max={product.max_width_mm}
                  value={widthMm}
                  onChange={(e) => setWidthMm(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#E2E4E8] px-3 py-1.5 font-mono text-xs disabled:bg-[#F7F6F2] disabled:text-neutral-500 disabled:cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] text-neutral-500 mb-1">
                  Height ({product.min_height_mm}–{product.max_height_mm}mm)
                </label>
                <input
                  type="number"
                  disabled={Boolean(editingOrderId)}
                  min={product.min_height_mm}
                  max={product.max_height_mm}
                  value={heightMm}
                  onChange={(e) => setHeightMm(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#E2E4E8] px-3 py-1.5 font-mono text-xs disabled:bg-[#F7F6F2] disabled:text-neutral-500 disabled:cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[11px] text-neutral-500 mb-1">
                Material
              </label>
              <select
                disabled={Boolean(editingOrderId)}
                value={materialId}
                onChange={(e) => setMaterialId(e.target.value)}
                className="w-full rounded-lg border border-[#E2E4E8] px-3 py-2 text-xs font-medium disabled:bg-[#F7F6F2] disabled:text-neutral-500 disabled:cursor-not-allowed"
              >
                {product.materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[11px] text-neutral-500 mb-1">
                  Orientation
                </label>
                <select
                  disabled={Boolean(editingOrderId)}
                  value={orientation}
                  onChange={(e) =>
                    setOrientation(e.target.value as 'landscape' | 'portrait' | 'square')
                  }
                  className="w-full rounded-lg border border-[#E2E4E8] px-3 py-1.5 text-xs font-medium capitalize disabled:bg-[#F7F6F2] disabled:text-neutral-500 disabled:cursor-not-allowed"
                >
                  {product.orientations.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-mono text-[11px] text-neutral-500 mb-1">
                  Quantity
                </label>
                <input
                  type="number"
                  disabled={Boolean(editingOrderId)}
                  min={1}
                  max={100000}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-lg border border-[#E2E4E8] px-3 py-1.5 font-mono text-xs disabled:bg-[#F7F6F2] disabled:text-neutral-500 disabled:cursor-not-allowed"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2E4E8] flex items-center justify-between text-xs">
              <span className="text-neutral-500">
                {price.discountPct > 0
                  ? `${price.discountPct}% volume discount`
                  : 'Standard rate'}
              </span>
              <span className="font-mono font-bold text-base text-[#141619]">
                {formatCurrency(price.totalGross)} <span className="text-[10px] font-normal text-neutral-500">incl. VAT</span>
              </span>
            </div>
          </div>

          {/* Layers Panel */}
          {mode === 'design' && (
            <div className="bg-white border border-[#E2E4E8] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display font-bold text-sm">
                  <Layers className="w-4 h-4 text-[#D95D39]" />
                  Layers ({canvasData.elements.length})
                </div>
                <span className="font-mono text-[10px] text-neutral-400">
                  Click to select
                </span>
              </div>
              {canvasData.elements.length === 0 ? (
                <p className="text-xs text-neutral-400 py-2">
                  No layers yet. Add text, a frame, or upload a logo.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {canvasData.elements.map((el, idx) => {
                    const active = el.id === selectedId;
                    const label =
                      el.type === 'text'
                        ? el.text || 'Text Layer'
                        : el.type === 'rect'
                        ? 'Border / Frame'
                        : 'Uploaded Image';
                    return (
                      <div
                        key={el.id}
                        onClick={() => setSelectedId(el.id)}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#141619] text-white border-[#141619]'
                            : 'bg-[#F7F6F2] text-[#141619] border-[#E2E4E8] hover:border-[#141619]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[10px] uppercase opacity-70 shrink-0">
                            {el.type}
                          </span>
                          <span className="truncate font-medium">{label}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCanvasData((prev) => {
                                const arr = [...prev.elements];
                                [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                                return { ...prev, elements: arr };
                              });
                            }}
                            className="p-0.5 opacity-70 hover:opacity-100 disabled:opacity-25"
                            title="Move layer back"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === canvasData.elements.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCanvasData((prev) => {
                                const arr = [...prev.elements];
                                [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
                                return { ...prev, elements: arr };
                              });
                            }}
                            className="p-0.5 opacity-70 hover:opacity-100 disabled:opacity-25"
                            title="Move layer forward"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Element Properties Inspector */}
          {mode === 'design' && selectedElement && (
            <div className="bg-white border border-[#E2E4E8] rounded-xl p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-sm">
                  Selected Element ({selectedElement.type})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCanvasData((prev) => ({
                      ...prev,
                      elements: prev.elements.filter((e) => e.id !== selectedElement.id),
                    }));
                    setSelectedId(null);
                  }}
                  className="text-red-600 hover:text-red-700 p-1"
                  title="Delete element"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {selectedElement.type === 'text' && (
                <>
                  <div>
                    <label className="block font-mono text-[11px] text-neutral-500 mb-1">
                      Text Content (supports {'{{number}}'}, {'{{name}}'})
                    </label>
                    <input
                      type="text"
                      value={selectedElement.text || ''}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { text: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#E2E4E8] px-3 py-1.5 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-mono text-[11px] text-neutral-500 mb-1">
                        Font Size
                      </label>
                      <input
                        type="number"
                        min={8}
                        max={72}
                        value={selectedElement.fontSize || 16}
                        onChange={(e) =>
                          updateElement(selectedElement.id, {
                            fontSize: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border border-[#E2E4E8] px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[11px] text-neutral-500 mb-1">
                        Color
                      </label>
                      <input
                        type="color"
                        value={selectedElement.color || '#141619'}
                        onChange={(e) =>
                          updateElement(selectedElement.id, { color: e.target.value })
                        }
                        className="w-full h-8 rounded border border-[#E2E4E8] cursor-pointer"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Constrained Position Sliders */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E2E4E8]">
                <div>
                  <label className="block font-mono text-[10px] text-neutral-500">
                    X Position ({Math.round(selectedElement.x)}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100 - selectedElement.width}
                    value={selectedElement.x}
                    onChange={(e) =>
                      updateElement(selectedElement.id, { x: Number(e.target.value) })
                    }
                    className="w-full accent-[#D95D39]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-neutral-500">
                    Y Position ({Math.round(selectedElement.y)}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100 - selectedElement.height}
                    value={selectedElement.y}
                    onChange={(e) =>
                      updateElement(selectedElement.id, { y: Number(e.target.value) })
                    }
                    className="w-full accent-[#D95D39]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-neutral-500">
                    Width ({Math.round(selectedElement.width)}%)
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={selectedElement.width}
                    onChange={(e) =>
                      updateElement(selectedElement.id, { width: Number(e.target.value) })
                    }
                    className="w-full accent-[#D95D39]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-neutral-500">
                    Height ({Math.round(selectedElement.height)}%)
                  </label>
                  <input
                    type="range"
                    min={6}
                    max={100}
                    value={selectedElement.height}
                    onChange={(e) =>
                      updateElement(selectedElement.id, { height: Number(e.target.value) })
                    }
                    className="w-full accent-[#D95D39]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-mono text-[10px] text-neutral-500">
                    Rotation ({selectedElement.rotation || 0}°)
                  </label>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    value={selectedElement.rotation || 0}
                    onChange={(e) =>
                      updateElement(selectedElement.id, {
                        rotation: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#D95D39]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* CSV Variable-Data Merge (§07) */}
          {product.supports_csv_merge && (
            <div className="bg-white border border-[#E2E4E8] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display font-bold text-sm">
                  <FileSpreadsheet className="w-4 h-4 text-[#1F4E43]" />
                  CSV Variable-Data Merge
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCsvText(SAMPLE_CSV);
                    setCsvPreviewIndex(0);
                  }}
                  className="text-[11px] font-semibold text-[#D95D39] hover:underline"
                >
                  Load Sample CSV
                </button>
              </div>
              <p className="text-xs text-neutral-500">
                Upload a CSV with <code>number</code> / <code>name</code> columns. Server generates one print-ready file per row.
              </p>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileUpload}
                className="block w-full text-xs text-neutral-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#F7F6F2] file:text-[#141619] hover:file:bg-[#E2E4E8]"
              />
              {parsedCsvRows.length > 0 && (
                <div className="pt-2 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-[#1F4E43] font-semibold">
                      {parsedCsvRows.length} rows ready
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setCsvPreviewIndex((i) => Math.max(0, i - 1))
                        }
                        className="px-2 py-0.5 border border-[#E2E4E8] rounded"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCsvPreviewIndex((i) =>
                            Math.min(parsedCsvRows.length - 1, i + 1)
                          )
                        }
                        className="px-2 py-0.5 border border-[#E2E4E8] rounded"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                  <div className="text-[11px] font-mono bg-[#F7F6F2] p-2 rounded border border-[#E2E4E8]">
                    Previewing Row {csvPreviewIndex + 1}: {JSON.stringify(activeCsvRow)}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Panel: Constrained Printable Canvas OR Upload Path */}
        <div className="lg:col-span-8 space-y-4 lg:sticky lg:top-20 lg:self-start">
          {mode === 'design' ? (
            <div className="bg-white border border-[#E2E4E8] rounded-xl p-5 space-y-4">
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E4E8]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={addTextElement}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F6F2] border border-[#E2E4E8] text-xs font-semibold hover:border-[#141619]"
                  >
                    <Type className="w-3.5 h-3.5" /> Add Text
                  </button>
                  <button
                    type="button"
                    onClick={addRectElement}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F6F2] border border-[#E2E4E8] text-xs font-semibold hover:border-[#141619]"
                  >
                    <Square className="w-3.5 h-3.5" /> Add Frame
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F6F2] border border-[#E2E4E8] text-xs font-semibold hover:border-[#141619] cursor-pointer">
                    <ImageIcon className="w-3.5 h-3.5" /> Upload Logo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                  <div className="flex items-center gap-1.5 pl-2">
                    <span className="font-mono text-[11px] text-neutral-500">BG:</span>
                    <input
                      type="color"
                      value={canvasData.backgroundColor}
                      onChange={(e) =>
                        setCanvasData((prev) => ({
                          ...prev,
                          backgroundColor: e.target.value,
                        }))
                      }
                      className="w-7 h-7 rounded border border-[#E2E4E8] cursor-pointer"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-1.5 text-xs font-mono text-neutral-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showGuides}
                    onChange={(e) => setShowGuides(e.target.checked)}
                    className="accent-[#D95D39]"
                  />
                  Show Bleed &amp; Safe Zone
                </label>
              </div>

              {/* Constrained Canvas */}
              <div className="bg-[#F7F6F2] rounded-xl p-6 sm:p-10 flex items-center justify-center bg-industrial-grid min-h-[420px]">
                <div
                  ref={canvasRef}
                  onPointerMove={(e) => {
                    const drag = dragRef.current;
                    const box = canvasRef.current?.getBoundingClientRect();
                    if (!drag || !box) return;
                    const dxPct = ((e.clientX - drag.startClientX) / box.width) * 100;
                    const dyPct = ((e.clientY - drag.startClientY) / box.height) * 100;
                    updateElement(drag.id, {
                      x: drag.startX + dxPct,
                      y: drag.startY + dyPct,
                    });
                  }}
                  onPointerUp={() => {
                    dragRef.current = null;
                  }}
                  onPointerLeave={() => {
                    dragRef.current = null;
                  }}
                  style={{
                    aspectRatio: String(aspectRatio),
                    backgroundColor: canvasData.backgroundColor,
                  }}
                  className="relative w-full max-w-[560px] shadow-xl overflow-hidden border border-neutral-400 touch-none"
                >
                  {/* Bleed & Safe Margin Guides (§06) */}
                  {showGuides && (
                    <>
                      <div className="pointer-events-none absolute inset-0 border-2 border-dashed border-red-500/60 z-20" />
                      <div className="pointer-events-none absolute inset-[5%] border border-dashed border-emerald-500/70 z-20" />
                    </>
                  )}

                  {canvasData.elements.map((el) => {
                    let displayText = el.text || '';
                    if (activeCsvRow) {
                      for (const [k, v] of Object.entries(activeCsvRow)) {
                        displayText = displayText.replaceAll(`{{${k}}}`, v);
                      }
                      if (el.placeholder && activeCsvRow[el.placeholder]) {
                        displayText = activeCsvRow[el.placeholder];
                      }
                    }

                    const estBoxW = (el.width / 100) * 520;
                    const estBoxH = (el.height / 100) * (520 / aspectRatio);
                    const fitted =
                      el.type === 'text'
                        ? computeFittedText(
                            displayText,
                            estBoxW,
                            estBoxH,
                            el.fontSize || 16,
                            el.fitting
                          )
                        : null;

                    const isSelected = el.id === selectedId;

                    return (
                      <div
                        key={el.id}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedId(el.id);
                          dragRef.current = {
                            id: el.id,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            startX: el.x,
                            startY: el.y,
                          };
                        }}
                        style={{
                          left: `${el.x}%`,
                          top: `${el.y}%`,
                          width: `${el.width}%`,
                          height: `${el.height}%`,
                          transform: el.rotation
                            ? `rotate(${el.rotation}deg)`
                            : undefined,
                        }}
                        className={`absolute cursor-grab active:cursor-grabbing flex items-center justify-center select-none transition-shadow ${
                          isSelected
                            ? 'ring-2 ring-[#D95D39] ring-offset-1 z-20'
                            : el.type === 'rect'
                            ? 'z-0'
                            : 'z-10'
                        }`}
                      >
                        {el.type === 'rect' && (
                          <div
                            style={{
                              width: '100%',
                              height: '100%',
                              backgroundColor: el.fill || 'transparent',
                              border: `${el.strokeWidth ?? 2}px solid ${
                                el.stroke || '#D95D39'
                              }`,
                            }}
                          />
                        )}
                        {el.type === 'image' && el.imageDataUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={el.imageDataUrl}
                            alt="Uploaded logo"
                            className="w-full h-full object-contain pointer-events-none"
                          />
                        )}
                        {el.type === 'text' && fitted && (
                          <div
                            style={{
                              fontFamily:
                                el.fontFamily === 'JetBrains Mono'
                                  ? 'var(--font-mono)'
                                  : 'var(--font-display)',
                              fontSize: `${fitted.fontSize}px`,
                              letterSpacing: `${fitted.letterSpacingEm}em`,
                              fontWeight: el.fontWeight || '700',
                              color: el.color || '#141619',
                              textAlign: el.align || 'center',
                              lineHeight: 1.1,
                            }}
                            className="w-full px-1 truncate"
                          >
                            {displayText}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-neutral-500">
                <span>
                  Trim: {widthMm}×{heightMm}mm · Bleed: +{product.bleed_mm}mm · Output: {product.dpi} DPI
                </span>
                <span className="text-[#1F4E43] font-semibold">
                  Print-Area Lock Active — Unprintable artwork prevented
                </span>
              </div>
            </div>
          ) : (
            /* Upload Finished Artwork Path (§06) */
            <div className="bg-white border border-[#E2E4E8] rounded-xl p-6 sm:p-8 space-y-6">
              <div className="border-2 border-dashed border-[#E2E4E8] rounded-xl p-6 text-center space-y-3 bg-[#F7F6F2]/50">
                <Upload className="w-8 h-8 text-[#D95D39] mx-auto" />
                <div>
                  <h3 className="font-display font-bold text-base">
                    Upload Finished Print Artwork
                  </h3>
                  <p className="text-xs text-neutral-500 mt-1">
                    Accepted formats: PDF, SVG, AI, PNG (300 DPI recommended)
                  </p>
                </div>
                <input
                  type="file"
                  accept=".pdf,.svg,.ai,.png,application/pdf,image/svg+xml,image/png"
                  onChange={handleFinishedArtworkUpload}
                  className="mx-auto block text-xs text-neutral-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#141619] file:text-white cursor-pointer"
                />
                {uploadedFile && (
                  <div className="mt-2 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#1F4E43]/10 text-[#1F4E43] text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    Attached: {uploadedFile.fileName}
                  </div>
                )}
              </div>

              {uploadedFile && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E4E8] pt-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-neutral-500">Fit:</span>
                      <button
                        type="button"
                        onClick={() => setUploadFit('contain')}
                        className={`px-2.5 py-1 rounded text-xs font-semibold border ${
                          uploadFit === 'contain'
                            ? 'bg-[#141619] text-white border-[#141619]'
                            : 'bg-[#F7F6F2] border-[#E2E4E8]'
                        }`}
                      >
                        Fit Inside
                      </button>
                      <button
                        type="button"
                        onClick={() => setUploadFit('cover')}
                        className={`px-2.5 py-1 rounded text-xs font-semibold border ${
                          uploadFit === 'cover'
                            ? 'bg-[#141619] text-white border-[#141619]'
                            : 'bg-[#F7F6F2] border-[#E2E4E8]'
                        }`}
                      >
                        Fill Bleed
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-neutral-500">
                        Scale ({uploadScale}%)
                      </span>
                      <input
                        type="range"
                        min={50}
                        max={120}
                        value={uploadScale}
                        onChange={(e) => setUploadScale(Number(e.target.value))}
                        className="w-28 accent-[#D95D39]"
                      />
                    </div>
                  </div>

                  {/* Proportional Live Print Area Preview */}
                  <div className="bg-[#F7F6F2] rounded-xl p-6 flex items-center justify-center bg-industrial-grid">
                    <div
                      style={{ aspectRatio: String(aspectRatio) }}
                      className="relative w-full max-w-[520px] bg-white shadow-lg overflow-hidden border border-neutral-400 flex items-center justify-center"
                    >
                      {showGuides && (
                        <>
                          <div className="pointer-events-none absolute inset-0 border-2 border-dashed border-red-500/60 z-20" />
                          <div className="pointer-events-none absolute inset-[5%] border border-dashed border-emerald-500/70 z-20" />
                        </>
                      )}

                      {uploadedFile.previewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={uploadedFile.previewUrl}
                          alt={uploadedFile.fileName}
                          style={{ transform: `scale(${uploadScale / 100})` }}
                          className={`w-full h-full transition-transform ${
                            uploadFit === 'cover' ? 'object-cover' : 'object-contain'
                          }`}
                        />
                      ) : (
                        <div className="text-center p-6 space-y-1">
                          <div className="font-mono text-xs font-bold text-[#141619]">
                            READY FOR PRINT
                          </div>
                          <div className="font-mono text-xs text-[#D95D39]">
                            {uploadedFile.fileName}
                          </div>
                          <div className="font-mono text-[10px] text-neutral-500">
                            {widthMm}×{heightMm}mm (+{product.bleed_mm}mm bleed)
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-neutral-500">
                    <span>
                      Preview: {widthMm}×{heightMm}mm · Bleed: +{product.bleed_mm}mm
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (uploadedFile.previewUrl) {
                          const id = `el-${Date.now()}`;
                          setCanvasData((prev) => ({
                            ...prev,
                            elements: [
                              ...prev.elements,
                              {
                                id,
                                type: 'image',
                                x: 5,
                                y: 5,
                                width: 90,
                                height: 90,
                                imageDataUrl: uploadedFile.previewUrl,
                              },
                            ],
                          }));
                          setSelectedId(id);
                          setMode('design');
                        }
                      }}
                      className="text-[#D95D39] font-semibold hover:underline"
                    >
                      {uploadedFile.previewUrl
                        ? 'Open in Canvas Editor to Drag/Resize →'
                        : ''}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Real-Time Proof Preview & Checkout Modal (§05, §06, §08) */}
      {showProofModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E4E8] rounded-2xl max-w-2xl w-full p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E2E4E8] pb-4">
              <div>
                <div className="font-mono text-xs uppercase tracking-wider text-[#D95D39] font-semibold">
                  Real-Time Proof &amp; Checkout
                </div>
                <h2 className="font-display text-xl font-bold">
                  Confirm Artwork &amp; Place Order
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowProofModal(false)}
                className="text-xs font-semibold text-neutral-500 hover:text-[#141619]"
              >
                Close
              </button>
            </div>

            <div className="bg-[#F7F6F2] rounded-xl p-4 border border-[#E2E4E8] space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span>Product:</span>
                <span className="font-semibold">{product.name}</span>
              </div>
              <div className="flex justify-between">
                <span>Dimensions:</span>
                <span>
                  {widthMm}×{heightMm}mm (+{product.bleed_mm}mm bleed, {product.dpi} DPI)
                </span>
              </div>
              <div className="flex justify-between">
                <span>Quantity:</span>
                <span>
                  {quantity} units ({price.discountPct}% discount)
                </span>
              </div>
              {parsedCsvRows.length > 0 && (
                <div className="flex justify-between text-[#1F4E43]">
                  <span>CSV Variable Merge:</span>
                  <span>{parsedCsvRows.length} rows attached</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-[#E2E4E8] text-sm font-bold">
                <span>Total (incl. 20% VAT):</span>
                <span>{formatCurrency(price.totalGross)}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Save Design Name (for One-Click Reorder)
              </label>
              <input
                type="text"
                value={saveDesignTitle}
                onChange={(e) => setSaveDesignTitle(e.target.value)}
                placeholder={`${product.name} — ${widthMm}x${heightMm}mm`}
                className="w-full rounded-lg border border-[#E2E4E8] px-3 py-2 text-xs"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#1F4E43]/5 border border-[#1F4E43]/20 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={preApproveProof}
                onChange={(e) => setPreApproveProof(e.target.checked)}
                className="mt-0.5 accent-[#1F4E43]"
              />
              <span>
                <strong>Approve Proof v1 immediately at checkout</strong> — unlocks production files for the print floor right away. (Uncheck if you want to review Proof v1 in your dashboard before production.)
              </span>
            </label>

            {checkoutError && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {checkoutError}
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleCheckout()}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#D95D39] text-white text-xs font-semibold hover:bg-[#c04e2d] transition-colors disabled:opacity-60"
              >
                <CreditCard className="w-4 h-4" />
                {submitting ? 'Redirecting to Stripe...' : 'Pay with Stripe Checkout'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

