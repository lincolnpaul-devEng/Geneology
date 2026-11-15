'use client';

import { useState } from 'react';
import {
  GraduationCap,
  ShieldCheck,
  ShieldAlert,
  ArrowUpRight,
  Search,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Send,
  Users,
  Store,
  Layers,
  Sparkles,
  Award,
  Wallet,
  Building,
  Bell,
  Trash2,
  Plus,
} from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { CCard, CPill, CMeter, CModal, type PillTone } from '@/components/fo-classic/kit';
import type {
  CampusNotification,
  CampusServer,
  EscrowOrder,
  MarketItem,
  PatriarchOverview,
  StudentProfile,
} from '@/lib/connectors/patriarch';

interface Props {
  initialOverview: PatriarchOverview;
  initialStudents: StudentProfile[];
  initialEscrows: EscrowOrder[];
  initialMarket: MarketItem[];
  initialServers: CampusServer[];
  initialNotifications: CampusNotification[];
}

type Tab = 'overview' | 'students' | 'escrow' | 'market' | 'servers' | 'broadcasts';

export function PatriarchDashboard({
  initialOverview,
  initialStudents,
  initialEscrows,
  initialMarket,
  initialServers,
  initialNotifications,
}: Props) {
  const [tab, setTab] = useState<Tab>('overview');
  const [overview, setOverview] = useState<PatriarchOverview>(initialOverview);
  const [students, setStudents] = useState<StudentProfile[]>(initialStudents);
  const [escrows, setEscrows] = useState<EscrowOrder[]>(initialEscrows);
  const [market, setMarket] = useState<MarketItem[]>(initialMarket);
  const [servers, setServers] = useState<CampusServer[]>(initialServers);
  const [notifications, setNotifications] = useState<CampusNotification[]>(initialNotifications);

  const [loading, setLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Search & Filter States
  const [studentSearch, setStudentSearch] = useState('');
  const [studentVerifiedFilter, setStudentVerifiedFilter] = useState<'all' | 'verified' | 'unverified'>('all');
  const [escrowStatusFilter, setEscrowStatusFilter] = useState<string>('all');

  // Broadcast composer state
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastRecipient, setBroadcastRecipient] = useState('general');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  // Manual Escrow creator state
  const [showCreateEscrow, setShowCreateEscrow] = useState(false);
  const [newEscrowTitle, setNewEscrowTitle] = useState('');
  const [newEscrowAmount, setNewEscrowAmount] = useState(1500);
  const [newEscrowBuyer, setNewEscrowBuyer] = useState('student_alpha');
  const [newEscrowSeller, setNewEscrowSeller] = useState('student_beta');

  function showMessage(type: 'ok' | 'err', text: string) {
    setActionMsg({ type, text });
    setTimeout(() => setActionMsg(null), 4000);
  }

  async function refreshAll() {
    setLoading(true);
    try {
      const [ovRes, stRes, esRes, mkRes, svRes, ntRes] = await Promise.all([
        fetch('/api/patriarch/overview').then((r) => r.json()),
        fetch('/api/patriarch/students').then((r) => r.json()),
        fetch('/api/patriarch/escrow').then((r) => r.json()),
        fetch('/api/patriarch/market').then((r) => r.json()),
        fetch('/api/patriarch/servers').then((r) => r.json()),
        fetch('/api/patriarch/notifications').then((r) => r.json()),
      ]);

      if (ovRes.ok) setOverview(ovRes.overview);
      if (stRes.ok) setStudents(stRes.students);
      if (esRes.ok) setEscrows(esRes.orders);
      if (mkRes.ok) setMarket(mkRes.items);
      if (svRes.ok) setServers(svRes.servers);
      if (ntRes.ok) setNotifications(ntRes.notifications);

      showMessage('ok', 'Patriarch data refreshed from cloud database');
    } catch {
      showMessage('err', 'Failed to refresh Patriarch data');
    } finally {
      setLoading(false);
    }
  }

  async function handleToggleStudentVerification(student: StudentProfile) {
    const nextVal = !student.isVerifiedStudent;
    setStudents((prev) =>
      prev.map((s) => (s.id === student.id ? { ...s, isVerifiedStudent: nextVal } : s)),
    );

    try {
      const res = await fetch('/api/patriarch/students', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: student.id, isVerifiedStudent: nextVal }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      showMessage('ok', `${student.fullName} verification set to ${nextVal ? 'VERIFIED' : 'UNVERIFIED'}`);
    } catch (err) {
      setStudents((prev) =>
        prev.map((s) => (s.id === student.id ? { ...s, isVerifiedStudent: !nextVal } : s)),
      );
      showMessage('err', err instanceof Error ? err.message : 'Verification update failed');
    }
  }

  async function handleAwardMerit(student: StudentProfile, points: number) {
    const nextPoints = student.campusMeritPoints + points;
    setStudents((prev) =>
      prev.map((s) => (s.id === student.id ? { ...s, campusMeritPoints: nextPoints } : s)),
    );

    try {
      const res = await fetch('/api/patriarch/students', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: student.id, campusMeritPoints: nextPoints }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      showMessage('ok', `Awarded +${points} merit points to ${student.fullName}`);
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Failed to award merit');
    }
  }

  async function handleEscrowAction(orderId: string, action: 'release' | 'refund' | 'dispute') {
    try {
      const res = await fetch('/api/patriarch/escrow', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, action }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);

      setEscrows((prev) =>
        prev.map((e) =>
          e.id === orderId
            ? { ...e, status: action === 'release' ? 'released' : action === 'refund' ? 'refunded' : 'disputed' }
            : e,
        ),
      );
      showMessage('ok', `Escrow order ${action.toUpperCase()}D successfully`);
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Escrow action failed');
    }
  }

  async function handleCreateEscrow(e: React.FormEvent) {
    e.preventDefault();
    if (!newEscrowTitle || newEscrowAmount <= 0) return;

    try {
      const res = await fetch('/api/patriarch/escrow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemTitle: newEscrowTitle,
          amount: newEscrowAmount,
          currencyCode: 'KES',
          buyerUserId: newEscrowBuyer,
          sellerUserId: newEscrowSeller,
          rendezvousSpot: 'Student Union Plaza',
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);

      showMessage('ok', 'New SafeTrade Escrow order created');
      setShowCreateEscrow(false);
      setNewEscrowTitle('');
      refreshAll();
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Failed to create escrow order');
    }
  }

  async function handleToggleSellerVerified(item: MarketItem) {
    const nextVal = !item.isCampusVerifiedSeller;
    setMarket((prev) =>
      prev.map((m) => (m.id === item.id ? { ...m, isCampusVerifiedSeller: nextVal } : m)),
    );

    try {
      const res = await fetch('/api/patriarch/market', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, isCampusVerifiedSeller: nextVal }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      showMessage('ok', 'Seller verified badge updated');
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Failed to update seller status');
    }
  }

  async function handleDeleteMarketItem(id: string) {
    if (!confirm('Are you sure you want to delist this item from the campus marketplace?')) return;
    try {
      const res = await fetch(`/api/patriarch/market?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);

      setMarket((prev) => prev.filter((m) => m.id !== id));
      showMessage('ok', 'Listing delisted successfully');
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Failed to delete listing');
    }
  }

  async function handleToggleServerVerified(server: CampusServer) {
    const nextVal = !server.isVerified;
    setServers((prev) =>
      prev.map((s) => (s.id === server.id ? { ...s, isVerified: nextVal } : s)),
    );

    try {
      const res = await fetch('/api/patriarch/servers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: server.id, isVerified: nextVal }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      showMessage('ok', 'Official community status updated');
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Failed to update server status');
    }
  }

  async function handleSendBroadcast(e: React.FormEvent) {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastBody.trim()) return;

    setSendingBroadcast(true);
    try {
      const res = await fetch('/api/patriarch/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: broadcastTitle,
          body: broadcastBody,
          recipientUserId: broadcastRecipient,
          type: 'SYSTEM_ANNOUNCEMENT',
          actorName: 'Patriarch Admin Command',
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);

      showMessage('ok', 'Broadcast push sent successfully to campus network');
      setBroadcastTitle('');
      setBroadcastBody('');
      refreshAll();
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Broadcast failed');
    } finally {
      setSendingBroadcast(false);
    }
  }

  const filteredStudents = students.filter((s) => {
    if (studentVerifiedFilter === 'verified' && !s.isVerifiedStudent) return false;
    if (studentVerifiedFilter === 'unverified' && s.isVerifiedStudent) return false;
    if (!studentSearch.trim()) return true;
    const q = studentSearch.toLowerCase();
    return (
      s.fullName.toLowerCase().includes(q) ||
      s.universityEmail.toLowerCase().includes(q) ||
      s.studentId.toLowerCase().includes(q) ||
      s.universityName.toLowerCase().includes(q)
    );
  });

  const filteredEscrows = escrows.filter((e) => {
    if (escrowStatusFilter === 'all') return true;
    return e.status.toLowerCase() === escrowStatusFilter.toLowerCase();
  });

  const escrowTone = (st: string): PillTone => {
    switch (st.toLowerCase()) {
      case 'released':
        return 'ok';
      case 'funded':
        return 'accent';
      case 'disputed':
        return 'err';
      default:
        return 'default';
    }
  };

  return (
    <div className="patriarch-page space-y-6">
      {/* Admin PageHeader with consistent UX tokens */}
      <PageHeader
        title="Patriarch"
        eyebrow="Campus network ecosystem · student identity, SafeTrade escrow, dorm marketplace & push broadcasts"
        right={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => refreshAll()}
              disabled={loading}
              className="c-btn flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setTab('broadcasts')}
              className="c-btn c-btn-primary flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              New Broadcast
            </button>
          </div>
        }
      />

      {/* Action Notification Banner */}
      {actionMsg && (
        <div
          className={`flex items-center gap-2 px-3.5 py-2 rounded-sm-t text-[12.5px] border ${
            actionMsg.type === 'ok'
              ? 'bg-os-surface border-os-ok text-os-ok'
              : 'bg-os-surface border-os-err text-os-err'
          }`}
        >
          {actionMsg.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{actionMsg.text}</span>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="fo-c-grid">
        <CCard title="Registered Students" id="pt-c-students" className="fo-c-span-3">
          <div className="mb-2 flex items-baseline gap-2">
            <span className="text-[32px] font-light leading-none tracking-[-0.02em] text-os-text">
              {overview.totalStudents}
            </span>
            <span className="text-[12px] text-os-muted">profiles</span>
          </div>
          <div className="mt-2">
            <CMeter label="Verified students" value={overview.verifiedStudents} of={overview.totalStudents || 1} tone="ok" />
          </div>
          <p className="mt-2.5 text-[11.5px] text-os-dim">
            {overview.verifiedStudents} verified ({overview.verificationRate}%)
          </p>
        </CCard>

        <CCard title="SafeTrade Escrow" id="pt-c-escrow" className="fo-c-span-3">
          <div className="mb-2 flex items-baseline gap-2">
            <span className="text-[32px] font-light leading-none tracking-[-0.02em] font-mono text-os-text">
              KES {overview.totalEscrowVolumeKes.toLocaleString()}
            </span>
          </div>
          <div className="mt-2">
            <CMeter label="Active orders" value={overview.openEscrowOrders} of={overview.totalEscrowOrders || 1} tone="accent" />
          </div>
          <p className="mt-2.5 text-[11.5px] text-os-dim">
            {overview.openEscrowOrders} active · {overview.totalEscrowOrders} total orders
          </p>
        </CCard>

        <CCard title="Campus Marketplace" id="pt-c-market" className="fo-c-span-3">
          <div className="mb-2 flex items-baseline gap-2">
            <span className="text-[32px] font-light leading-none tracking-[-0.02em] text-os-text">
              {overview.totalMarketItems}
            </span>
            <span className="text-[12px] text-os-muted">listings</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[12px] text-os-muted">
            <Store className="w-3.5 h-3.5 text-os-accent" />
            <span>Active dorm listings & micro-gigs</span>
          </div>
          <p className="mt-2.5 text-[11.5px] text-os-dim">
            QR code verified handoffs enabled
          </p>
        </CCard>

        <CCard title="Campus Communities" id="pt-c-servers" className="fo-c-span-3">
          <div className="mb-2 flex items-baseline gap-2">
            <span className="text-[32px] font-light leading-none tracking-[-0.02em] text-os-text">
              {overview.totalServers}
            </span>
            <span className="text-[12px] text-os-muted">networks</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[12px] text-os-muted">
            <Layers className="w-3.5 h-3.5 text-os-accent" />
            <span>{overview.totalNotifications} push alerts delivered</span>
          </div>
          <p className="mt-2.5 text-[11.5px] text-os-dim">
            Channels, flash meets & Stream chat
          </p>
        </CCard>
      </div>

      {/* Tabs Filter Bar (Console Theme Standard) */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-os-border pb-3" role="tablist">
        {(
          [
            ['overview', 'Overview'],
            ['students', `Students (${students.length})`],
            ['escrow', `SafeTrade Escrow (${escrows.length})`],
            ['market', `Marketplace (${market.length})`],
            ['servers', `Communities (${servers.length})`],
            ['broadcasts', 'Broadcasts'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className="fo-c-filter"
            data-active={tab === key || undefined}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB CONTENT: OVERVIEW */}
      {tab === 'overview' && (
        <div className="fo-c-grid">
          {/* Recent Student Profiles */}
          <CCard
            title="Recent Student Registrations"
            id="pt-ov-students"
            right={
              <button
                type="button"
                onClick={() => setTab('students')}
                className="text-os-accent hover:underline flex items-center gap-1 text-[12px]"
              >
                View all <ArrowUpRight className="w-3 h-3" />
              </button>
            }
            className="fo-c-span-8"
          >
            {overview.recentStudents.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-os-muted">No student profiles registered yet.</p>
            ) : (
              <ul className="divide-y divide-os-hairline">
                {overview.recentStudents.map((s) => (
                  <li key={s.id} className="py-2.5 flex items-center justify-between text-[13px]">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-os-surface2 border border-os-border flex items-center justify-center font-mono font-medium text-os-text text-xs">
                        {s.fullName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-medium text-os-text flex items-center gap-2">
                          <span>{s.fullName}</span>
                          <CPill tone={s.isVerifiedStudent ? 'ok' : 'warn'}>
                            {s.isVerifiedStudent ? 'Verified' : 'Unverified'}
                          </CPill>
                        </div>
                        <div className="text-[11.5px] text-os-muted font-mono">
                          {s.studentId} · {s.universityName || 'Main Campus'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right font-mono text-[11.5px]">
                        <div className="text-os-text">Trust: {s.behavioralTrustScore}</div>
                        <div className="text-os-accent">{s.campusMeritPoints} pts</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleStudentVerification(s)}
                        className="c-btn text-xs py-1 px-2.5"
                      >
                        {s.isVerifiedStudent ? 'Revoke' : 'Verify'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CCard>

          {/* Quick Shortcuts & Architecture */}
          <CCard title="Management Shortcuts" id="pt-ov-shortcuts" className="fo-c-span-4">
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setTab('students')}
                className="fo-c-row text-left p-2.5 rounded-sm-t border border-os-border hover:border-os-border-strong transition-colors"
              >
                <div>
                  <div className="font-medium text-[13px] text-os-text">Triage Student Verifications</div>
                  <div className="text-[11.5px] text-os-muted">Review credentials and assign verified student status</div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-os-muted" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowCreateEscrow(true);
                  setTab('escrow');
                }}
                className="fo-c-row text-left p-2.5 rounded-sm-t border border-os-border hover:border-os-border-strong transition-colors"
              >
                <div>
                  <div className="font-medium text-[13px] text-os-text">Create Escrow Hold</div>
                  <div className="text-[11.5px] text-os-muted">Manual SafeTrade escrow order creation</div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-os-muted" />
              </button>

              <button
                type="button"
                onClick={() => setTab('broadcasts')}
                className="fo-c-row text-left p-2.5 rounded-sm-t border border-os-border hover:border-os-border-strong transition-colors"
              >
                <div>
                  <div className="font-medium text-[13px] text-os-text">Broadcast Push Alert</div>
                  <div className="text-[11.5px] text-os-muted">Dispatch announcement to student mobile feeds</div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-os-muted" />
              </button>
            </div>

            <div className="mt-4 pt-3 border-t border-os-hairline text-[11.5px] text-os-muted space-y-1">
              <div className="flex justify-between">
                <span>SafeTrade Escrow:</span>
                <span className="font-mono text-os-ok">Connected (KES)</span>
              </div>
              <div className="flex justify-between">
                <span>Backend Store:</span>
                <span className="font-mono text-os-accent">Supabase Postgres</span>
              </div>
              <div className="flex justify-between">
                <span>Push Tokens:</span>
                <span className="font-mono text-os-text">FCM / Notification Feed</span>
              </div>
            </div>
          </CCard>

          {/* Recent SafeTrade Escrow Activity */}
          <CCard
            title="Recent SafeTrade Escrows"
            id="pt-ov-escrows"
            right={
              <button
                type="button"
                onClick={() => setTab('escrow')}
                className="text-os-accent hover:underline flex items-center gap-1 text-[12px]"
              >
                View all <ArrowUpRight className="w-3 h-3" />
              </button>
            }
            className="fo-c-span-12"
          >
            {overview.recentEscrows.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-os-muted">No active SafeTrade escrow orders on record.</p>
            ) : (
              <table className="fo-c-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Item</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Rendezvous Spot</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.recentEscrows.map((e) => (
                    <tr key={e.id}>
                      <td className="font-mono text-os-muted">{e.orderNumber}</td>
                      <td className="font-medium text-os-text">{e.itemTitle}</td>
                      <td className="font-mono text-os-text font-semibold">
                        {e.currencyCode} {e.amount.toLocaleString()}
                      </td>
                      <td>
                        <CPill tone={escrowTone(e.status)}>{e.status}</CPill>
                      </td>
                      <td className="text-os-muted text-[12px]">{e.rendezvousSpot || 'Main Campus'}</td>
                      <td className="text-right">
                        {e.status === 'funded' && (
                          <button
                            type="button"
                            onClick={() => handleEscrowAction(e.id, 'release')}
                            className="c-btn c-btn-primary text-xs py-1 px-2.5"
                          >
                            Release
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CCard>
        </div>
      )}

      {/* TAB CONTENT: STUDENTS */}
      {tab === 'students' && (
        <CCard
          title="Student Directory & Verifications"
          id="pt-c-student-table"
          right={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-os-muted" />
                <input
                  type="text"
                  placeholder="Search name, ID, campus..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="pl-8 pr-3 py-1 rounded-sm-t border border-os-border bg-os-surface text-os-text text-xs focus:outline-none focus:border-os-accent w-56"
                />
              </div>

              <div className="flex items-center gap-1">
                {(['all', 'verified', 'unverified'] as const).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    className="fo-c-filter capitalize text-xs"
                    data-active={studentVerifiedFilter === filter || undefined}
                    onClick={() => setStudentVerifiedFilter(filter)}
                  >
                    {filter}
                  </button>
                ))}
              </div>
            </div>
          }
          className="fo-c-span-12"
        >
          {filteredStudents.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-os-muted">No students matching query found.</p>
          ) : (
            <table className="fo-c-table">
              <thead>
                <tr>
                  <th>Student Profile</th>
                  <th>Campus / Degree</th>
                  <th>Trust & Merit</th>
                  <th>Wallet Balance</th>
                  <th>Verification</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div className="font-medium text-os-text">{s.fullName}</div>
                      <div className="font-mono text-os-muted text-[11px]">{s.studentId}</div>
                      {s.universityEmail && (
                        <div className="text-os-accent text-[11px]">{s.universityEmail}</div>
                      )}
                    </td>
                    <td>
                      <div className="text-os-text">{s.universityName || 'Main Campus'}</div>
                      <div className="text-os-muted text-[11px]">{s.degreeProgram || 'Undergraduate'}</div>
                    </td>
                    <td>
                      <div className="font-mono text-os-text text-xs">Trust: {s.behavioralTrustScore}</div>
                      <div className="text-os-accent text-[11.5px] font-mono">{s.campusMeritPoints} pts</div>
                    </td>
                    <td className="font-mono text-os-text">
                      KES {s.walletBalance.toLocaleString()}
                    </td>
                    <td>
                      <CPill tone={s.isVerifiedStudent ? 'ok' : 'warn'}>
                        {s.isVerifiedStudent ? 'Verified' : 'Pending Verification'}
                      </CPill>
                    </td>
                    <td className="text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleToggleStudentVerification(s)}
                        className={`c-btn text-xs py-1 px-2.5 ${
                          s.isVerifiedStudent ? '' : 'c-btn-primary'
                        }`}
                      >
                        {s.isVerifiedStudent ? 'Revoke Status' : 'Verify Student'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAwardMerit(s, 50)}
                        className="c-btn text-xs py-1 px-2"
                        title="Award 50 campus merit points"
                      >
                        +50 Pts
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CCard>
      )}

      {/* TAB CONTENT: SAFETRADE ESCROW */}
      {tab === 'escrow' && (
        <div className="space-y-4">
          <CCard
            title="SafeTrade Escrow Orders"
            id="pt-c-escrow-table"
            right={
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1">
                  {['all', 'funded', 'released', 'disputed', 'refunded'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      className="fo-c-filter uppercase text-xs"
                      data-active={escrowStatusFilter === st || undefined}
                      onClick={() => setEscrowStatusFilter(st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateEscrow(true)}
                  className="c-btn c-btn-primary text-xs flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> New Escrow Hold
                </button>
              </div>
            }
          >
            {filteredEscrows.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-os-muted">No SafeTrade escrow transactions found.</p>
            ) : (
              <table className="fo-c-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Item Title</th>
                    <th>Amount</th>
                    <th>Buyer / Seller</th>
                    <th>Rendezvous Spot</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEscrows.map((e) => (
                    <tr key={e.id}>
                      <td className="font-mono text-os-muted">{e.orderNumber}</td>
                      <td className="font-medium text-os-text">{e.itemTitle}</td>
                      <td className="font-mono font-semibold text-os-text">
                        {e.currencyCode} {e.amount.toLocaleString()}
                      </td>
                      <td className="text-[11.5px] font-mono">
                        <div>
                          <span className="text-os-muted">B: </span>
                          <span className="text-os-text">{e.buyerUserId}</span>
                        </div>
                        <div>
                          <span className="text-os-muted">S: </span>
                          <span className="text-os-text">{e.sellerUserId}</span>
                        </div>
                      </td>
                      <td className="text-os-muted text-[12px]">{e.rendezvousSpot || 'Campus Center'}</td>
                      <td>
                        <CPill tone={escrowTone(e.status)}>{e.status}</CPill>
                      </td>
                      <td className="text-right space-x-2">
                        {e.status === 'funded' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleEscrowAction(e.id, 'release')}
                              className="c-btn c-btn-primary text-xs py-1 px-2.5"
                            >
                              Release
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEscrowAction(e.id, 'refund')}
                              className="c-btn text-xs py-1 px-2.5 text-os-err"
                            >
                              Refund
                            </button>
                          </>
                        )}
                        {e.status === 'disputed' && (
                          <button
                            type="button"
                            onClick={() => handleEscrowAction(e.id, 'release')}
                            className="c-btn c-btn-primary text-xs py-1 px-2.5"
                          >
                            Resolve (Release)
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CCard>

          {/* Modal to create Escrow Order */}
          <CModal
            open={showCreateEscrow}
            onClose={() => setShowCreateEscrow(false)}
            title="Create SafeTrade Escrow Order (Admin Hold)"
            footer={
              <>
                <button type="button" className="c-btn" onClick={() => setShowCreateEscrow(false)}>
                  Cancel
                </button>
                <button type="button" className="c-btn c-btn-primary" onClick={handleCreateEscrow}>
                  Confirm Escrow Hold
                </button>
              </>
            }
          >
            <form onSubmit={handleCreateEscrow} className="space-y-3.5 text-xs">
              <div>
                <label className="text-os-muted block mb-1">Item Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Calculus Textbook, Dorm Refrigerator"
                  value={newEscrowTitle}
                  onChange={(e) => setNewEscrowTitle(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-sm-t border border-os-border bg-os-surface text-os-text"
                />
              </div>
              <div>
                <label className="text-os-muted block mb-1">Amount (KES)</label>
                <input
                  type="number"
                  required
                  value={newEscrowAmount}
                  onChange={(e) => setNewEscrowAmount(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-sm-t border border-os-border bg-os-surface text-os-text font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-os-muted block mb-1">Buyer User ID</label>
                  <input
                    type="text"
                    required
                    value={newEscrowBuyer}
                    onChange={(e) => setNewEscrowBuyer(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-sm-t border border-os-border bg-os-surface text-os-text font-mono"
                  />
                </div>
                <div>
                  <label className="text-os-muted block mb-1">Seller User ID</label>
                  <input
                    type="text"
                    required
                    value={newEscrowSeller}
                    onChange={(e) => setNewEscrowSeller(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-sm-t border border-os-border bg-os-surface text-os-text font-mono"
                  />
                </div>
              </div>
            </form>
          </CModal>
        </div>
      )}

      {/* TAB CONTENT: MARKETPLACE */}
      {tab === 'market' && (
        <CCard title="Dorm Marketplace Listings & Micro-Gigs" id="pt-c-market-table">
          {market.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-os-muted">No marketplace listings on record.</p>
          ) : (
            <table className="fo-c-table">
              <thead>
                <tr>
                  <th>Item Title</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Seller</th>
                  <th>Pickup Spot</th>
                  <th className="text-right">Moderation Actions</th>
                </tr>
              </thead>
              <tbody>
                {market.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="font-medium text-os-text">{item.title}</div>
                      {item.condition && (
                        <div className="text-[11px] text-os-muted">Condition: {item.condition}</div>
                      )}
                    </td>
                    <td>
                      <CPill tone="default">{item.category}</CPill>
                    </td>
                    <td className="font-mono font-semibold text-os-text">
                      {item.currency} {item.price.toLocaleString()}
                    </td>
                    <td>
                      <div className="text-os-text font-medium">{item.sellerName}</div>
                      {item.isCampusVerifiedSeller && (
                        <span className="text-[10.5px] text-os-ok flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" /> Verified Seller
                        </span>
                      )}
                    </td>
                    <td className="text-os-muted text-[12px]">
                      {item.pickupSpotName || item.campusHallLocation || 'On Campus'}
                    </td>
                    <td className="text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleToggleSellerVerified(item)}
                        className="c-btn text-xs py-1 px-2.5"
                      >
                        {item.isCampusVerifiedSeller ? 'Revoke Seller Badge' : 'Verify Seller'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMarketItem(item.id)}
                        className="c-btn text-xs py-1 px-2 text-os-err"
                        title="Delist Item"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CCard>
      )}

      {/* TAB CONTENT: SERVERS */}
      {tab === 'servers' && (
        <CCard title="Campus Communities & Discord-like Hubs" id="pt-c-servers-table">
          {servers.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-os-muted">No community servers created yet.</p>
          ) : (
            <table className="fo-c-table">
              <thead>
                <tr>
                  <th>Server Name</th>
                  <th>Category</th>
                  <th>Membership</th>
                  <th>Official Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {servers.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div className="font-medium text-os-text">{s.name}</div>
                      {s.description && (
                        <div className="text-[11.5px] text-os-muted line-clamp-1">{s.description}</div>
                      )}
                    </td>
                    <td>
                      <CPill tone="accent">{s.category}</CPill>
                    </td>
                    <td className="font-mono text-os-text">{s.memberCount} members</td>
                    <td>
                      <CPill tone={s.isVerified ? 'ok' : 'default'}>
                        {s.isVerified ? 'Verified Official' : 'Student Led'}
                      </CPill>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleServerVerified(s)}
                        className="c-btn text-xs py-1 px-2.5"
                      >
                        {s.isVerified ? 'Remove Official Badge' : 'Make Official'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CCard>
      )}

      {/* TAB CONTENT: BROADCAST ANNOUNCEMENTS */}
      {tab === 'broadcasts' && (
        <div className="fo-c-grid">
          <CCard title="Compose Push Announcement" id="pt-c-broadcast-form" className="fo-c-span-5">
            <form onSubmit={handleSendBroadcast} className="space-y-3.5 text-xs">
              <p className="text-[12px] text-os-muted leading-relaxed">
                Dispatches instant push alerts directly to student devices and their in-app notification center.
              </p>

              <div>
                <label className="text-os-muted block mb-1">Target Recipient</label>
                <select
                  value={broadcastRecipient}
                  onChange={(e) => setBroadcastRecipient(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-sm-t border border-os-border bg-os-surface text-os-text text-xs"
                >
                  <option value="general">Broadcast to All Students (General)</option>
                  {students.map((st) => (
                    <option key={st.id} value={st.userId || st.studentId}>
                      Student: {st.fullName} ({st.studentId})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-os-muted block mb-1">Announcement Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Campus SafeTrade Rendezvous Update"
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-sm-t border border-os-border bg-os-surface text-os-text"
                />
              </div>

              <div>
                <label className="text-os-muted block mb-1">Message Body</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Enter message text shown in student notifications feed..."
                  value={broadcastBody}
                  onChange={(e) => setBroadcastBody(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-sm-t border border-os-border bg-os-surface text-os-text resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={sendingBroadcast}
                className="c-btn c-btn-primary w-full flex items-center justify-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                {sendingBroadcast ? 'Dispatching...' : 'Dispatch Push Announcement'}
              </button>
            </form>
          </CCard>

          <CCard title="Broadcast Delivery History" id="pt-c-broadcast-history" className="fo-c-span-7">
            {notifications.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-os-muted">No broadcast notifications recorded.</p>
            ) : (
              <ul className="divide-y divide-os-hairline max-h-[500px] overflow-y-auto">
                {notifications.map((n) => (
                  <li key={n.id} className="py-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-os-text">{n.title}</span>
                      <span className="text-[11px] text-os-dim font-mono">
                        {new Date(n.createdAt).toLocaleDateString()} {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-os-muted text-[12px] leading-relaxed">{n.body}</p>
                    <div className="flex items-center gap-2 text-[11px] text-os-dim">
                      <span>Sender: {n.actorName || 'System'}</span>
                      <span>·</span>
                      <span>Target: {n.recipientUserId}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CCard>
        </div>
      )}
    </div>
  );
}
