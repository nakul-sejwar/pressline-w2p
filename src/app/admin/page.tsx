'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Search,
  Lock,
  Unlock,
  Download,
  Cog,
  BarChart3,
  FileSpreadsheet,
  Mail,
  Archive,
  Users,
  Plus,
} from 'lucide-react';
import { formatCurrency } from '@/lib/pricing';
import { PipelineStatus } from '@/types';
import { useToast } from '@/components/ToastProvider';

const STAGES: PipelineStatus[] = [
  'QUOTE',
  'ORDER',
  'ARTWORK',
  'PROOF',
  'PRODUCTION',
  'COMPLETED',
];

interface AdminOrder {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  pipeline_status: PipelineStatus;
  payment_status: string;
  total_gross: string;
  proof_approved_at: string | null;
  created_at: string;
  items: Array<{
    product_name: string;
    product_slug: string;
    division_name: string;
    quantity: number;
    csv_row_count: number;
    configuration: { widthMm: number; heightMm: number; materialName: string };
  }>;
  proofs: Array<{
    id: string;
    version_number: number;
    status: string;
    customer_note: string | null;
    admin_note: string | null;
  }>;
  production_files: Array<{
    id: string;
    file_name: string;
    file_type: string;
    dpi: number;
    bleed_mm: number;
  }>;
}

interface ReportsData {
  summary: {
    total_orders: string;
    total_revenue_gross: string;
    total_revenue_net: string;
    approved_jobs: string;
  };
  byDivision: Array<{
    division_name: string;
    order_count: number;
    total_units: number;
    net_revenue: string;
  }>;
  notifications: Array<{
    id: string;
    order_number: string;
    recipient_email: string;
    event_type: string;
    status: string;
    created_at: string;
  }>;
  xeroInvoices: Array<{
    order_number: string;
    xero_payload: Record<string, unknown>;
  }>;
  users: Array<{
    id: string;
    email: string;
    full_name: string;
    role: string;
    is_active: boolean;
    created_at: string;
  }>;
  divisions: Array<{ id: string; slug: string; name: string }>;
  products: Array<{
    id: string;
    slug: string;
    name: string;
    division_name: string;
    base_setup_fee: string;
    rate_per_sq_cm: string;
    min_width_mm: number;
    max_width_mm: number;
    min_height_mm: number;
    max_height_mm: number;
    bleed_mm: string;
    dpi: number;
    supports_csv_merge: boolean;
    is_active: boolean;
  }>;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const toast = useToast();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [reports, setReports] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'pipeline' | 'archive' | 'reports' | 'catalog'>(
    'pipeline'
  );
  const [newProduct, setNewProduct] = useState({
    divisionId: '',
    name: '',
    description: '',
    baseSetupFee: 10,
    ratePerSqCm: 0.02,
    minWidthMm: 30,
    maxWidthMm: 500,
    minHeightMm: 30,
    maxHeightMm: 500,
    bleedMm: 3,
    dpi: 300,
    supportsCsvMerge: false,
  });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState('');

  async function loadAdminData(showSpinner = true) {
    if (showSpinner) setLoading(true);
    const meRes = await fetch('/api/v1/auth/me');
    const meData = await meRes.json();
    if (!meData.user || meData.user.role !== 'admin') {
      router.push('/login');
      return;
    }

    const [ordRes, repRes] = await Promise.all([
      fetch('/api/v1/orders?scope=admin'),
      fetch('/api/v1/admin/reports'),
    ]);
    const ordData = await ordRes.json();
    const repData = await repRes.json();
    setOrders(ordData.orders || []);
    setReports(repData);
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      await loadAdminData(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (tab === 'archive' && o.pipeline_status !== 'COMPLETED') return false;
      if (tab === 'pipeline' && o.pipeline_status === 'COMPLETED') return false;
      if (statusFilter !== 'ALL' && o.pipeline_status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          o.order_number.toLowerCase().includes(q) ||
          o.customer_name.toLowerCase().includes(q) ||
          o.customer_email.toLowerCase().includes(q) ||
          o.items?.[0]?.division_name?.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [orders, tab, statusFilter, search]);

  async function handleAdvanceStatus(orderId: string, nextStatus: PipelineStatus) {
    setBanner('');
    setBusyId(orderId);
    const res = await fetch(`/api/v1/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pipelineStatus: nextStatus }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      const err = data.error || 'Failed to update status.';
      setBanner(err);
      toast.error(err);
      return;
    }
    const okMsg = `Pipeline updated to ${nextStatus}. Customer notification logged.`;
    setBanner(okMsg);
    toast.success(okMsg);
    loadAdminData();
  }

  async function handleGenerateFiles(orderId: string) {
    setBanner('');
    setBusyId(orderId);
    const res = await fetch(`/api/v1/admin/production/${orderId}/generate`, {
      method: 'POST',
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      const err = data.error || 'Print file generation failed.';
      setBanner(err);
      toast.error(err);
      return;
    }
    const okMsg = `Generated ${data.files?.length || 0} production-ready files (300 DPI + Bleed).`;
    setBanner(okMsg);
    toast.success(okMsg);
    loadAdminData();
  }

  async function handleToggleUserActive(userId: string, currentActive: boolean) {
    setBusyId(userId);
    const res = await fetch(`/api/v1/admin/users/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !currentActive }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      toast.error(data.error || 'Failed to update user.');
      return;
    }
    toast.success(`User ${data.user.is_active ? 'activated' : 'disabled'}.`);
    loadAdminData(false);
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    const divId = newProduct.divisionId || reports?.divisions?.[0]?.id;
    if (!divId) return;
    setBusyId('create-product');
    const res = await fetch('/api/v1/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...newProduct, divisionId: divId }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      toast.error(data.error || 'Failed to create product.');
      return;
    }
    toast.success(`Product "${data.product.name}" added to catalog.`);
    setNewProduct((p) => ({ ...p, name: '', description: '' }));
    loadAdminData(false);
  }

  async function handleToggleProductActive(productId: string, currentActive: boolean) {
    setBusyId(productId);
    const res = await fetch('/api/v1/admin/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: productId, isActive: !currentActive }),
    });
    setBusyId(null);
    if (res.ok) {
      toast.success('Product status updated.');
      loadAdminData(false);
    } else {
      toast.error('Failed to update product.');
    }
  }

  function handleExportXeroJson() {
    if (!reports?.xeroInvoices) return;
    const blob = new Blob([JSON.stringify(reports.xeroInvoices, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pressline-xero-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    toast.success('Xero-ready JSON invoices exported.');
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center font-mono text-sm text-neutral-500">
        Loading Production Console...
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="bg-[#141619] text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#1F4E43] flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="font-mono text-[11px] uppercase tracking-widest text-[#D95D39] font-semibold">
              Internal Production Console
            </div>
            <h1 className="font-display text-2xl font-bold">
              One Queue, Quote to Done
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('pipeline')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'pipeline'
                ? 'bg-[#D95D39] text-white'
                : 'bg-white/10 text-neutral-200 hover:bg-white/20'
            }`}
          >
            Active Pipeline
          </button>
          <button
            type="button"
            onClick={() => setTab('archive')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'archive'
                ? 'bg-[#D95D39] text-white'
                : 'bg-white/10 text-neutral-200 hover:bg-white/20'
            }`}
          >
            <Archive className="w-3.5 h-3.5" /> Archive
          </button>
          <button
            type="button"
            onClick={() => setTab('reports')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'reports'
                ? 'bg-[#D95D39] text-white'
                : 'bg-white/10 text-neutral-200 hover:bg-white/20'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" /> Reports &amp; Xero
          </button>
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'catalog'
                ? 'bg-[#D95D39] text-white'
                : 'bg-white/10 text-neutral-200 hover:bg-white/20'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Users &amp; Catalog
          </button>
        </div>
      </div>

      {banner && (
        <div className="p-3.5 rounded-xl bg-[#1F4E43]/10 border border-[#1F4E43]/30 text-xs font-semibold text-[#1F4E43]">
          {banner}
        </div>
      )}

      {tab === 'pipeline' || tab === 'archive' ? (
        <>
          {/* Search & Filter Bar (§11) */}
          <div className="bg-white border border-[#E2E4E8] rounded-xl p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by Order ID, customer name, email, or division..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E2E4E8] text-xs focus:outline-none focus:border-[#141619]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-[#E2E4E8] px-3 py-2 text-xs font-semibold bg-[#F7F6F2]"
            >
              <option value="ALL">All Stages</option>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Job Pipeline Cards */}
          <div className="space-y-4">
            {filteredOrders.length === 0 ? (
              <div className="bg-white border border-[#E2E4E8] rounded-xl p-10 text-center text-sm text-neutral-500">
                No jobs match the current filter.
              </div>
            ) : (
              filteredOrders.map((order) => {
                const unlocked = Boolean(order.proof_approved_at);
                const firstItem = order.items?.[0];
                const revisionProof = (order.proofs || []).find(
                  (pr) => pr.customer_note
                );
                return (
                  <div
                    key={order.id}
                    className="bg-white border border-[#E2E4E8] rounded-xl p-5 space-y-4"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-base">
                            {order.order_number}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded font-semibold ${
                              unlocked
                                ? 'bg-[#1F4E43]/10 text-[#1F4E43]'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {unlocked ? (
                              <>
                                <Unlock className="w-3 h-3" /> READY FOR PRODUCTION
                              </>
                            ) : (
                              <>
                                <Lock className="w-3 h-3" /> LOCKED (AWAITING PROOF)
                              </>
                            )}
                          </span>
                          {firstItem && firstItem.csv_row_count > 0 && (
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-blue-50 text-blue-800 font-semibold">
                              CSV MERGE: {firstItem.csv_row_count} ROWS
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-neutral-600">
                          <strong>{order.customer_name}</strong> ({order.customer_email}) ·{' '}
                          {firstItem?.division_name} — {firstItem?.product_name} (
                          {firstItem?.configuration.widthMm}×
                          {firstItem?.configuration.heightMm}mm · {firstItem?.quantity}{' '}
                          units)
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-sm mr-2">
                          {formatCurrency(Number(order.total_gross))}
                        </span>
                        <select
                          value={order.pipeline_status}
                          disabled={busyId === order.id}
                          onChange={(e) =>
                            handleAdvanceStatus(
                              order.id,
                              e.target.value as PipelineStatus
                            )
                          }
                          className="rounded-lg border border-[#E2E4E8] bg-[#F7F6F2] px-3 py-1.5 font-mono text-xs font-semibold"
                        >
                          {STAGES.map((s) => (
                            <option key={s} value={s}>
                              Stage: {s}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          disabled={!unlocked || busyId === order.id}
                          onClick={() => handleGenerateFiles(order.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#141619] text-white text-xs font-semibold hover:bg-[#D95D39] transition-colors disabled:opacity-40"
                        >
                          <Cog className="w-3.5 h-3.5" />
                          {busyId === order.id
                            ? 'Generating...'
                            : 'Generate Print Files'}
                        </button>
                      </div>
                    </div>

                    {/* Customer Revision Request Banner & Edit Design Link */}
                    {!unlocked && (revisionProof || firstItem) && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="text-amber-900">
                          {revisionProof?.customer_note ? (
                            <span>
                              <strong>
                                Customer Change Request (v{revisionProof.version_number}):
                              </strong>{' '}
                              &ldquo;{revisionProof.customer_note}&rdquo;
                            </span>
                          ) : (
                            <span>Awaiting customer proof approval before print files unlock.</span>
                          )}
                        </div>
                        {firstItem && (
                          <Link
                            href={`/designer/${firstItem.product_slug}?w=${firstItem.configuration.widthMm}&h=${firstItem.configuration.heightMm}&q=${firstItem.quantity}&orderId=${order.id}`}
                            className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-white border border-amber-300 text-amber-900 font-semibold hover:border-[#141619] transition-colors"
                          >
                            Edit Artwork &amp; Send New Proof →
                          </Link>
                        )}
                      </div>
                    )}

                    {/* Generated Production Files (§07, §11) */}
                    {order.production_files && order.production_files.length > 0 && (
                      <div className="pt-3 border-t border-[#E2E4E8] flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] text-neutral-500 mr-1">
                          Outputs:
                        </span>
                        {order.production_files.map((pf) => (
                          <a
                            key={pf.id}
                            href={`/api/v1/admin/production/files/${pf.id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F6F2] border border-[#E2E4E8] text-xs font-mono font-semibold hover:border-[#1F4E43] hover:text-[#1F4E43] transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {pf.file_type} ({pf.dpi} DPI)
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : tab === 'reports' ? (
        /* Reports, Analytics & Xero Export (§11) */
        reports && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#E2E4E8] rounded-xl p-5">
                <div className="font-mono text-xs text-neutral-500">Total Orders</div>
                <div className="font-mono text-2xl font-bold mt-1">
                  {reports.summary.total_orders}
                </div>
              </div>
              <div className="bg-white border border-[#E2E4E8] rounded-xl p-5">
                <div className="font-mono text-xs text-neutral-500">Gross Revenue</div>
                <div className="font-mono text-2xl font-bold mt-1">
                  {formatCurrency(Number(reports.summary.total_revenue_gross))}
                </div>
              </div>
              <div className="bg-white border border-[#E2E4E8] rounded-xl p-5">
                <div className="font-mono text-xs text-neutral-500">Net Revenue</div>
                <div className="font-mono text-2xl font-bold mt-1">
                  {formatCurrency(Number(reports.summary.total_revenue_net))}
                </div>
              </div>
              <div className="bg-white border border-[#E2E4E8] rounded-xl p-5">
                <div className="font-mono text-xs text-neutral-500">
                  Approved for Print
                </div>
                <div className="font-mono text-2xl font-bold text-[#1F4E43] mt-1">
                  {reports.summary.approved_jobs}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E2E4E8] rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-lg">
                    Division Throughput
                  </h2>
                  <button
                    type="button"
                    onClick={handleExportXeroJson}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1F4E43] text-white text-xs font-semibold"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Export Xero Invoices
                  </button>
                </div>
                <div className="space-y-2.5">
                  {reports.byDivision.map((row) => (
                    <div
                      key={row.division_name}
                      className="flex items-center justify-between p-3 rounded-lg bg-[#F7F6F2] text-xs"
                    >
                      <span className="font-semibold">{row.division_name}</span>
                      <span className="font-mono text-neutral-600">
                        {row.order_count} orders · {row.total_units} units ·{' '}
                        <strong>{formatCurrency(Number(row.net_revenue))}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#E2E4E8] rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#D95D39]" />
                  <h2 className="font-display font-bold text-lg">
                    Email Notification Log
                  </h2>
                </div>
                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                  {reports.notifications.map((n) => (
                    <div
                      key={n.id}
                      className="p-2.5 rounded-lg bg-[#F7F6F2] text-xs flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-mono font-semibold">{n.event_type}</div>
                        <div className="text-neutral-500">{n.recipient_email}</div>
                      </div>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white border border-[#E2E4E8]">
                        {n.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )
      ) : (
        /* Users & Parameter-Driven Catalog (§03, §15) */
        reports && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Users Management */}
            <div className="lg:col-span-5 bg-white border border-[#E2E4E8] rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#D95D39]" />
                <h2 className="font-display font-bold text-lg">
                  Registered Users ({reports.users?.length || 0})
                </h2>
              </div>
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
                {(reports.users || []).map((u) => (
                  <div
                    key={u.id}
                    className="p-3 rounded-lg bg-[#F7F6F2] border border-[#E2E4E8] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{u.full_name}</div>
                      <div className="font-mono text-[11px] text-neutral-500 truncate">
                        {u.email}
                      </div>
                      <span className="inline-block mt-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-white border border-[#E2E4E8] uppercase">
                        {u.role}
                      </span>
                    </div>
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        disabled={busyId === u.id}
                        onClick={() => handleToggleUserActive(u.id, u.is_active)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold border ${
                          u.is_active
                            ? 'border-red-300 text-red-700 hover:bg-red-50'
                            : 'border-[#1F4E43] text-[#1F4E43] hover:bg-[#1F4E43]/10'
                        }`}
                      >
                        {u.is_active ? 'Disable' : 'Activate'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Parameter-Driven Products Management */}
            <div className="lg:col-span-7 space-y-6">
              <form
                onSubmit={handleCreateProduct}
                className="bg-white border border-[#E2E4E8] rounded-xl p-6 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#D95D39]" />
                  <h2 className="font-display font-bold text-lg">
                    Add Parameter-Driven Product
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-mono text-[11px] text-neutral-500 mb-1">
                      Division
                    </label>
                    <select
                      value={newProduct.divisionId || reports.divisions?.[0]?.id || ''}
                      onChange={(e) =>
                        setNewProduct((p) => ({ ...p, divisionId: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[#E2E4E8] px-3 py-2"
                    >
                      {(reports.divisions || []).map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] text-neutral-500 mb-1">
                      Product Name
                    </label>
                    <input
                      type="text"
                      required
                      value={newProduct.name}
                      onChange={(e) =>
                        setNewProduct((p) => ({ ...p, name: e.target.value }))
                      }
                      placeholder="Heavy-Duty Roll Labels"
                      className="w-full rounded-lg border border-[#E2E4E8] px-3 py-2"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-mono text-[11px] text-neutral-500 mb-1">
                      Description
                    </label>
                    <input
                      type="text"
                      required
                      value={newProduct.description}
                      onChange={(e) =>
                        setNewProduct((p) => ({ ...p, description: e.target.value }))
                      }
                      placeholder="Custom-dimension waterproof labels with dynamic pricing."
                      className="w-full rounded-lg border border-[#E2E4E8] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] text-neutral-500 mb-1">
                      Setup Fee (£)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={newProduct.baseSetupFee}
                      onChange={(e) =>
                        setNewProduct((p) => ({
                          ...p,
                          baseSetupFee: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-lg border border-[#E2E4E8] px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] text-neutral-500 mb-1">
                      Rate per cm² (£)
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      value={newProduct.ratePerSqCm}
                      onChange={(e) =>
                        setNewProduct((p) => ({
                          ...p,
                          ratePerSqCm: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-lg border border-[#E2E4E8] px-3 py-2 font-mono"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newProduct.supportsCsvMerge}
                      onChange={(e) =>
                        setNewProduct((p) => ({
                          ...p,
                          supportsCsvMerge: e.target.checked,
                        }))
                      }
                      className="accent-[#1F4E43]"
                    />
                    Enable CSV Variable-Data Merge
                  </label>
                  <button
                    type="submit"
                    disabled={busyId === 'create-product'}
                    className="px-4 py-2 rounded-lg bg-[#D95D39] text-white text-xs font-semibold hover:bg-[#c04e2d] disabled:opacity-60"
                  >
                    {busyId === 'create-product' ? 'Adding...' : 'Add Product'}
                  </button>
                </div>
              </form>

              <div className="bg-white border border-[#E2E4E8] rounded-xl p-6 space-y-3">
                <h3 className="font-display font-bold text-base">
                  Active Parameter-Driven Products ({reports.products?.length || 0})
                </h3>
                <div className="space-y-2 max-h-[280px] overflow-y-auto">
                  {(reports.products || []).map((p) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-lg bg-[#F7F6F2] border border-[#E2E4E8] flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold">
                          {p.name}{' '}
                          <span className="font-mono text-[10px] text-neutral-500">
                            ({p.division_name})
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-neutral-500">
                          {p.min_width_mm}–{p.max_width_mm}mm · Setup £{p.base_setup_fee} · £
                          {p.rate_per_sq_cm}/cm²
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => handleToggleProductActive(p.id, p.is_active)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold border ${
                          p.is_active
                            ? 'border-[#1F4E43] text-[#1F4E43]'
                            : 'border-neutral-300 text-neutral-500'
                        }`}
                      >
                        {p.is_active ? 'Active' : 'Hidden'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}

