'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  User,
  Package,
  RefreshCw,
  FileText,
  CheckCircle2,
  MessageSquareWarning,
  Bookmark,
  ArrowRight,
  Printer,
  Trash2,
} from 'lucide-react';
import { formatCurrency } from '@/lib/pricing';
import { PipelineStatus, SessionUser } from '@/types';
import { useToast } from '@/components/ToastProvider';

const STAGES: PipelineStatus[] = [
  'QUOTE',
  'ORDER',
  'ARTWORK',
  'PROOF',
  'PRODUCTION',
  'COMPLETED',
];

interface OrderRecord {
  id: string;
  order_number: string;
  pipeline_status: PipelineStatus;
  payment_status: string;
  subtotal_net: string;
  vat_amount: string;
  total_gross: string;
  currency: string;
  proof_approved_at: string | null;
  created_at: string;
  items: Array<{
    product_name: string;
    product_slug: string;
    division_name: string;
    quantity: number;
    configuration: { widthMm: number; heightMm: number; materialName: string };
  }>;
  proofs: Array<{
    id: string;
    version_number: number;
    proof_svg: string | null;
    status: string;
    customer_note: string | null;
    admin_note: string | null;
    approved_at: string | null;
  }>;
}

interface SavedDesignRecord {
  id: string;
  title: string;
  product_name: string;
  product_slug: string;
  division_name: string;
  preview_svg: string | null;
  configuration: {
    widthMm: number;
    heightMm: number;
    materialName: string;
    quantity: number;
  };
}

export default function CustomerDashboardPage() {
  const router = useRouter();
  const toast = useToast();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [designs, setDesigns] = useState<SavedDesignRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [changeNote, setChangeNote] = useState<Record<string, string>>({});
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    phone: '',
    line1: '',
    city: '',
    postcode: '',
    country: 'UK',
  });

  async function loadAll(showSpinner = true) {
    if (showSpinner) setLoading(true);
    const meRes = await fetch('/api/v1/auth/me');
    const meData = await meRes.json();
    if (!meData.user) {
      router.push('/login');
      return;
    }
    setUser(meData.user);

    const params = new URLSearchParams(window.location.search);
    const stripeSessionId = params.get('session_id');
    if (stripeSessionId) {
      await fetch('/api/v1/orders/verify-stripe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: stripeSessionId }),
      }).catch(() => {});
      setActionMsg('Payment confirmed via Stripe Checkout!');
      window.history.replaceState({}, '', '/dashboard');
    }

    const [ordRes, desRes, profRes] = await Promise.all([
      fetch('/api/v1/orders'),
      fetch('/api/v1/designs'),
      fetch('/api/v1/profile'),
    ]);
    const ordData = await ordRes.json();
    const desData = await desRes.json();
    const profData = await profRes.json();
    setOrders(ordData.orders || []);
    setDesigns(desData.designs || []);
    if (profData.profile) {
      const addr = profData.profile.shipping_address || {};
      setProfileForm({
        fullName: profData.profile.full_name || '',
        phone: profData.profile.phone || '',
        line1: addr.line1 || '',
        city: addr.city || '',
        postcode: addr.postcode || '',
        country: addr.country || 'UK',
      });
    }
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      await loadAll(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleApproveProof(orderId: string) {
    setActionMsg('');
    setBusyKey(`approve-${orderId}`);
    try {
      const res = await fetch(`/api/v1/proofs/${orderId}/approve`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok) {
        const msg = `Proof v${data.approvedVersion} approved! Order moved to PRODUCTION.`;
        setActionMsg(msg);
        toast.success(msg);
        loadAll();
      } else {
        const err = data.error || 'Failed to approve proof.';
        setActionMsg(err);
        toast.error(err);
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRequestChanges(orderId: string) {
    const note = changeNote[orderId]?.trim();
    if (!note) {
      toast.error('Please enter a revision note first.');
      return;
    }
    setBusyKey(`changes-${orderId}`);
    try {
      const res = await fetch(`/api/v1/proofs/${orderId}/request-changes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note }),
      });
      const data = await res.json();
      if (res.ok) {
        const msg = `Change request logged. Proof v${data.newVersion} queued.`;
        setActionMsg(msg);
        toast.success(msg);
        setChangeNote((prev) => ({ ...prev, [orderId]: '' }));
        loadAll();
      } else {
        const err = data.error || 'Failed to request changes.';
        setActionMsg(err);
        toast.error(err);
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleReorder(orderId: string) {
    setActionMsg('');
    setBusyKey(`reorder-${orderId}`);
    try {
      const res = await fetch(`/api/v1/orders/${orderId}/reorder`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok) {
        if (data.checkoutUrl) {
          toast.success('Redirecting to Stripe Checkout...');
          window.location.href = data.checkoutUrl;
          return;
        }
        const msg = `One-click reorder created: ${data.order.order_number}. Ready for proof sign-off.`;
        setActionMsg(msg);
        toast.success(msg);
        loadAll();
      } else {
        const err = data.error || 'Reorder failed.';
        setActionMsg(err);
        toast.error(err);
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteDesign(designId: string) {
    setBusyKey(`del-${designId}`);
    try {
      const res = await fetch(`/api/v1/designs/${designId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setDesigns((prev) => prev.filter((item) => item.id !== designId));
        toast.success('Saved design deleted.');
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to delete design.');
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusyKey('profile');
    try {
      const res = await fetch('/api/v1/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: profileForm.fullName,
          phone: profileForm.phone,
          shippingAddress: {
            line1: profileForm.line1,
            city: profileForm.city,
            postcode: profileForm.postcode,
            country: profileForm.country,
          },
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setUser((prev) =>
          prev ? { ...prev, full_name: data.profile.full_name } : prev
        );
        setShowProfileModal(false);
        toast.success('Profile & shipping details updated.');
      } else {
        toast.error(data.error || 'Failed to update profile.');
      }
    } finally {
      setBusyKey(null);
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center font-mono text-sm text-neutral-500">
        Loading customer portal...
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Module 1: Account & Profile Status (§10) */}
      <div className="bg-white border border-[#E2E4E8] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#141619] text-white flex items-center justify-center">
            <User className="w-6 h-6" />
          </div>
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#1F4E43] font-semibold">
              Verified Customer Account · {user?.role.toUpperCase()}
            </div>
            <h1 className="font-display text-2xl font-bold text-[#141619]">
              {user?.full_name}
            </h1>
            <p className="font-mono text-xs text-neutral-500">{user?.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#E2E4E8] bg-[#F7F6F2] text-xs font-semibold hover:border-[#141619] transition-colors"
          >
            Edit Profile &amp; Shipping
          </button>
          <Link
            href="/#divisions"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D95D39] text-white text-xs font-semibold hover:bg-[#c04e2d] transition-colors"
          >
            New Print Job <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {actionMsg && (
        <div className="p-3.5 rounded-xl bg-[#1F4E43]/10 border border-[#1F4E43]/30 text-xs font-semibold text-[#1F4E43]">
          {actionMsg}
        </div>
      )}

      {/* Module 2, 4, 5, 6: Order History, Active Proofs, One-Click Reorder, Invoices */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Package className="w-5 h-5 text-[#D95D39]" />
          <h2 className="font-display text-xl font-bold">
            Orders &amp; Versioned Proofs ({orders.length})
          </h2>
        </div>

        {orders.length === 0 ? (
          <div className="bg-white border border-[#E2E4E8] rounded-xl p-8 text-center text-sm text-neutral-500">
            No orders yet. Configure a product to place your first order.
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const latestProof = order.proofs?.[0];
              const stageIdx = STAGES.indexOf(order.pipeline_status);
              const firstItem = order.items?.[0];

              return (
                <div
                  key={order.id}
                  className="bg-white border border-[#E2E4E8] rounded-xl p-5 sm:p-6 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E4E8]">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-bold text-base text-[#141619]">
                          {order.order_number}
                        </span>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#F7F6F2] border border-[#E2E4E8]">
                          {order.payment_status}
                        </span>
                        {order.proof_approved_at && (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] px-2 py-0.5 rounded bg-[#1F4E43]/10 text-[#1F4E43] font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Proof Approved
                          </span>
                        )}
                      </div>
                      {firstItem && (
                        <p className="text-xs text-neutral-600 mt-1">
                          {firstItem.division_name} · {firstItem.product_name} (
                          {firstItem.configuration.widthMm}×
                          {firstItem.configuration.heightMm}mm ·{' '}
                          {firstItem.quantity} units)
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-base mr-2">
                        {formatCurrency(Number(order.total_gross), order.currency)}
                      </span>
                      {!order.proof_approved_at && firstItem && (
                        <Link
                          href={`/designer/${firstItem.product_slug}?w=${firstItem.configuration.widthMm}&h=${firstItem.configuration.heightMm}&q=${firstItem.quantity}&orderId=${order.id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D95D39] text-[#D95D39] text-xs font-semibold hover:bg-[#D95D39] hover:text-white transition-colors"
                        >
                          Edit Design
                        </Link>
                      )}
                      <button
                        type="button"
                        disabled={busyKey === `reorder-${order.id}`}
                        onClick={() => handleReorder(order.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141619] text-white text-xs font-semibold hover:bg-neutral-800 transition-colors disabled:opacity-60"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        {busyKey === `reorder-${order.id}`
                          ? 'Reordering...'
                          : 'One-Click Reorder'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E4E8] bg-[#F7F6F2] text-xs font-semibold hover:border-[#141619] transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        VAT Invoice
                      </button>
                    </div>
                  </div>

                  {/* 6-Stage Visual Pipeline */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {STAGES.map((stage, i) => {
                      const done = i <= stageIdx;
                      return (
                        <div
                          key={stage}
                          className={`px-2.5 py-1.5 rounded-md font-mono text-[10px] text-center font-semibold border ${
                            done
                              ? 'bg-[#1F4E43] text-white border-[#1F4E43]'
                              : 'bg-[#F7F6F2] text-neutral-400 border-[#E2E4E8]'
                          }`}
                        >
                          {stage}
                        </div>
                      );
                    })}
                  </div>

                  {/* Active Proof & Version State (§08, §10) */}
                  {latestProof && (
                    <div className="bg-[#F7F6F2] border border-[#E2E4E8] rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                      <div className="md:col-span-4 bg-white border border-[#E2E4E8] rounded-lg p-3 flex items-center justify-center h-36 overflow-hidden">
                        {latestProof.proof_svg ? (
                          <div
                            className="w-full h-full flex items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full [&>svg]:w-auto [&>svg]:h-auto"
                            dangerouslySetInnerHTML={{
                              __html: latestProof.proof_svg,
                            }}
                          />
                        ) : (
                          <span className="font-mono text-xs text-neutral-400">
                            Uploaded File Proof
                          </span>
                        )}
                      </div>
                      <div className="md:col-span-8 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-[#141619]">
                            Proof Version v{latestProof.version_number}
                          </span>
                          <span
                            className={`font-mono text-[10px] px-2 py-0.5 rounded font-semibold ${
                              latestProof.status === 'APPROVED'
                                ? 'bg-[#1F4E43] text-white'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {latestProof.status}
                          </span>
                        </div>
                        {latestProof.admin_note && (
                          <p className="text-xs text-neutral-600">
                            {latestProof.admin_note}
                          </p>
                        )}
                        {latestProof.status !== 'APPROVED' && (
                          <div className="flex flex-col sm:flex-row gap-2 pt-1">
                            <button
                              type="button"
                              disabled={busyKey === `approve-${order.id}`}
                              onClick={() => handleApproveProof(order.id)}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1F4E43] text-white text-xs font-semibold hover:bg-[#163830] disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {busyKey === `approve-${order.id}`
                                ? 'Approving...'
                                : `Approve Proof v${latestProof.version_number}`}
                            </button>
                            <div className="flex flex-1 gap-1.5">
                              <input
                                type="text"
                                placeholder="Request revision note..."
                                value={changeNote[order.id] || ''}
                                onChange={(e) =>
                                  setChangeNote((prev) => ({
                                    ...prev,
                                    [order.id]: e.target.value,
                                  }))
                                }
                                className="flex-1 rounded-lg border border-[#E2E4E8] bg-white px-3 py-1.5 text-xs"
                              />
                              <button
                                type="button"
                                disabled={busyKey === `changes-${order.id}`}
                                onClick={() => handleRequestChanges(order.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D95D39] text-[#D95D39] text-xs font-semibold hover:bg-[#D95D39] hover:text-white transition-colors disabled:opacity-60"
                              >
                                <MessageSquareWarning className="w-3.5 h-3.5" />
                                {busyKey === `changes-${order.id}`
                                  ? 'Sending...'
                                  : 'Request Changes'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Module 3: Saved Designs & Configuration Specs (§10) */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Bookmark className="w-5 h-5 text-[#D95D39]" />
          <h2 className="font-display text-xl font-bold">
            Saved Designs &amp; Configurations ({designs.length})
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {designs.map((d) => {
            const reopenUrl = `/designer/${d.product_slug}?w=${d.configuration.widthMm}&h=${d.configuration.heightMm}&q=${d.configuration.quantity}&designId=${d.id}`;
            return (
              <div
                key={d.id}
                onClick={() => router.push(reopenUrl)}
                className="group bg-white border border-[#E2E4E8] rounded-xl overflow-hidden flex flex-col justify-between cursor-pointer hover:border-[#141619] hover:shadow-md transition-all"
              >
                <div className="h-52 w-full bg-[#F7F6F2] p-4 flex items-center justify-center border-b border-[#E2E4E8] overflow-hidden">
                  {d.preview_svg ? (
                    <div
                      className="w-full h-full flex items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full [&>svg]:w-auto [&>svg]:h-auto group-hover:scale-[1.02] transition-transform"
                      dangerouslySetInnerHTML={{ __html: d.preview_svg }}
                    />
                  ) : (
                    <span className="font-mono text-xs text-neutral-400">
                      Saved Config
                    </span>
                  )}
                </div>
                <div className="p-4 space-y-2">
                  <div className="font-mono text-[10px] text-neutral-500">
                    {d.division_name}
                  </div>
                  <h3 className="font-display font-bold text-sm group-hover:text-[#D95D39] transition-colors">
                    {d.title}
                  </h3>
                  <p className="font-mono text-[11px] text-neutral-500">
                    {d.configuration.widthMm}×{d.configuration.heightMm}mm ·{' '}
                    {d.configuration.quantity} units
                  </p>
                  <div className="pt-1 flex items-center justify-between gap-2">
                    <Link
                      href={reopenUrl}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#D95D39] hover:underline"
                    >
                      Re-open in Designer <ArrowRight className="w-3 h-3" />
                    </Link>
                    <button
                      type="button"
                      disabled={busyKey === `del-${d.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteDesign(d.id);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-400 hover:text-red-600 transition-colors disabled:opacity-50"
                      title="Delete saved design"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {busyKey === `del-${d.id}` ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Profile & Shipping Edit Modal (§03, §10) */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 border border-[#E2E4E8]"
          >
            <div className="flex items-center justify-between border-b border-[#E2E4E8] pb-3">
              <h3 className="font-display text-lg font-bold">
                Profile &amp; Shipping Details
              </h3>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="text-xs font-semibold text-neutral-500"
              >
                Close
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={profileForm.fullName}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, fullName: e.target.value }))
                }
                className="w-full rounded-lg border border-[#E2E4E8] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Phone
              </label>
              <input
                type="text"
                value={profileForm.phone}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, phone: e.target.value }))
                }
                placeholder="+44 7700 900412"
                className="w-full rounded-lg border border-[#E2E4E8] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Shipping Address Line 1
              </label>
              <input
                type="text"
                value={profileForm.line1}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, line1: e.target.value }))
                }
                className="w-full rounded-lg border border-[#E2E4E8] px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  City
                </label>
                <input
                  type="text"
                  value={profileForm.city}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, city: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#E2E4E8] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Postcode
                </label>
                <input
                  type="text"
                  value={profileForm.postcode}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, postcode: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#E2E4E8] px-3 py-2 text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busyKey === 'profile'}
              className="w-full py-2.5 rounded-lg bg-[#D95D39] text-white text-xs font-semibold hover:bg-[#c04e2d] disabled:opacity-60"
            >
              {busyKey === 'profile' ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>
      )}

      {/* Printable VAT Invoice Modal (§10) */}
      {invoiceOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-8 space-y-5 border border-[#E2E4E8]">
            <div className="flex items-center justify-between border-b border-[#E2E4E8] pb-4">
              <div>
                <div className="font-mono text-xs text-neutral-500">
                  TAX INVOICE / RECEIPT
                </div>
                <h3 className="font-display text-lg font-bold">
                  {invoiceOrder.order_number}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                className="text-xs font-semibold text-neutral-500"
              >
                Close
              </button>
            </div>
            <div className="text-xs space-y-2 font-mono">
              <div className="flex justify-between">
                <span>Customer:</span>
                <span>{user?.full_name}</span>
              </div>
              <div className="flex justify-between">
                <span>Subtotal (Net):</span>
                <span>{formatCurrency(Number(invoiceOrder.subtotal_net))}</span>
              </div>
              <div className="flex justify-between">
                <span>VAT (20%):</span>
                <span>{formatCurrency(Number(invoiceOrder.vat_amount))}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E2E4E8] text-sm font-bold">
                <span>Total Paid:</span>
                <span>{formatCurrency(Number(invoiceOrder.total_gross))}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#141619] text-white text-xs font-semibold"
            >
              <Printer className="w-4 h-4" /> Print / Save Invoice PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

