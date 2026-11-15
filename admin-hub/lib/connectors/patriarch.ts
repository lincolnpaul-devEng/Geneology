/**
 * Connector for the Patriarch ("Campus Network") mobile app ecosystem.
 *
 * Backed by the shared Supabase Postgres instance via authenticated PostgREST
 * and the service role key (bypassing RLS for admin operations).
 * Manages students (campusprofile), SafeTrade escrow orders, marketplace listings,
 * community servers, and student broadcast notifications.
 */
import { supabaseCreds } from '@/lib/auth-supabase';

export interface StudentProfile {
  id: string;
  userId: string | null;
  studentId: string;
  fullName: string;
  universityEmail: string;
  universityName: string;
  degreeProgram: string;
  academicYear: string;
  consistencyStreakDays: number;
  behavioralTrustScore: number;
  campusMeritPoints: number;
  personaRole: string | null;
  statusNote: string | null;
  statusNoteEmoji: string | null;
  bio: string | null;
  avatarUrl: string | null;
  campusResidence: string | null;
  phoneNumber: string | null;
  walletBalance: number;
  vaultBalance: number;
  isVerifiedStudent: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EscrowOrder {
  id: string;
  orderNumber: string;
  marketItemId: string | null;
  buyerUserId: string;
  sellerUserId: string;
  itemTitle: string;
  amount: number;
  currencyCode: string;
  paymentProvider: string | null;
  paymentMethod: string | null;
  providerHoldId: string | null;
  status: string; // 'funded' | 'released' | 'disputed' | 'refunded' | 'pending'
  rendezvousSpot: string | null;
  buyerNote: string | null;
  createdAtEpochMs: number | null;
  fundedAtEpochMs: number | null;
  releasedAtEpochMs: number | null;
  createdAt: string;
  updatedAt: string;
  releaseAttempts: number;
}

export interface MarketItem {
  id: string;
  title: string;
  price: number;
  currency: string;
  category: string;
  condition: string | null;
  sellerName: string;
  sellerRating: number | null;
  isCampusVerifiedSeller: boolean;
  campusHallLocation: string | null;
  imageUrl: string | null;
  description: string | null;
  pickupSpotName: string | null;
  pickupSecurityLevel: string | null;
  payoutMethod: string | null;
  requiresQrReleaseCode: boolean;
  createdAt: string;
  sellerId: string | null;
}

export interface CampusServer {
  id: string;
  name: string;
  description: string | null;
  category: string;
  ownerId: string | null;
  avatarResName: string | null;
  bannerResName: string | null;
  isVerified: boolean;
  memberCount: number;
  inviteCode: string | null;
  createdAt: string;
}

export interface CampusNotification {
  id: string;
  recipientUserId: string;
  actorUserId: string | null;
  actorName: string | null;
  type: string;
  title: string;
  body: string;
  threadId: string | null;
  serverId: string | null;
  payloadJson: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
  createdAtEpochMs: number | null;
}

export interface PatriarchOverview {
  totalStudents: number;
  verifiedStudents: number;
  verificationRate: number;
  totalEscrowOrders: number;
  openEscrowOrders: number;
  totalEscrowVolumeKes: number;
  totalMarketItems: number;
  totalServers: number;
  totalNotifications: number;
  recentStudents: StudentProfile[];
  recentEscrows: EscrowOrder[];
}

function getHeaders(): Record<string, string> {
  const creds = supabaseCreds();
  if (!creds) throw new Error('Supabase credentials not configured in environment');
  const key = creds.service || creds.anon;
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  };
}

function getBaseUrl(): string {
  const creds = supabaseCreds();
  if (!creds) throw new Error('Supabase credentials not configured in environment');
  return creds.url;
}

export async function fetchPatriarchOverview(): Promise<PatriarchOverview> {
  const url = getBaseUrl();
  const headers = getHeaders();

  const [
    studentsRes,
    verifiedStudentsRes,
    escrowOrdersRes,
    marketItemsRes,
    serversRes,
    notificationsRes,
    recentStudentsRes,
    recentEscrowsRes,
  ] = await Promise.all([
    fetch(`${url}/rest/v1/campusprofile?select=count`, {
      headers: { ...headers, Prefer: 'count=exact' },
      next: { revalidate: 0 },
    }),
    fetch(`${url}/rest/v1/campusprofile?is_verified_student=eq.true&select=count`, {
      headers: { ...headers, Prefer: 'count=exact' },
      next: { revalidate: 0 },
    }),
    fetch(`${url}/rest/v1/campus_escrow_orders?select=id,amount,currency_code,status`, {
      headers,
      next: { revalidate: 0 },
    }),
    fetch(`${url}/rest/v1/campus_market_items?select=count`, {
      headers: { ...headers, Prefer: 'count=exact' },
      next: { revalidate: 0 },
    }),
    fetch(`${url}/rest/v1/campus_servers?select=count`, {
      headers: { ...headers, Prefer: 'count=exact' },
      next: { revalidate: 0 },
    }),
    fetch(`${url}/rest/v1/campus_notifications?select=count`, {
      headers: { ...headers, Prefer: 'count=exact' },
      next: { revalidate: 0 },
    }),
    fetch(`${url}/rest/v1/campusprofile?select=*&order=created_at.desc&limit=5`, {
      headers,
      next: { revalidate: 0 },
    }),
    fetch(`${url}/rest/v1/campus_escrow_orders?select=*&order=created_at.desc&limit=5`, {
      headers,
      next: { revalidate: 0 },
    }),
  ]);

  const parseCount = (res: Response): number => {
    const range = res.headers.get('content-range');
    if (!range) return 0;
    const match = range.match(/\/(\d+)/);
    return match ? parseInt(match[1], 10) : 0;
  };

  const totalStudents = parseCount(studentsRes);
  const verifiedStudents = parseCount(verifiedStudentsRes);
  const verificationRate = totalStudents > 0 ? Math.round((verifiedStudents / totalStudents) * 100) : 0;

  const escrowsData = (await escrowOrdersRes.json().catch(() => [])) as Array<{
    id: string;
    amount: number;
    currency_code: string;
    status: string;
  }>;

  const totalEscrowOrders = Array.isArray(escrowsData) ? escrowsData.length : 0;
  const openEscrowOrders = Array.isArray(escrowsData)
    ? escrowsData.filter((e) => e.status === 'funded' || e.status === 'pending').length
    : 0;
  const totalEscrowVolumeKes = Array.isArray(escrowsData)
    ? escrowsData.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0)
    : 0;

  const totalMarketItems = parseCount(marketItemsRes);
  const totalServers = parseCount(serversRes);
  const totalNotifications = parseCount(notificationsRes);

  const rawStudents = (await recentStudentsRes.json().catch(() => [])) as Record<string, unknown>[];
  const recentStudents = (Array.isArray(rawStudents) ? rawStudents : []).map(normalizeStudent);

  const rawEscrows = (await recentEscrowsRes.json().catch(() => [])) as Record<string, unknown>[];
  const recentEscrows = (Array.isArray(rawEscrows) ? rawEscrows : []).map(normalizeEscrow);

  return {
    totalStudents,
    verifiedStudents,
    verificationRate,
    totalEscrowOrders,
    openEscrowOrders,
    totalEscrowVolumeKes,
    totalMarketItems,
    totalServers,
    totalNotifications,
    recentStudents,
    recentEscrows,
  };
}

export async function fetchStudents(options?: {
  search?: string;
  verifiedOnly?: boolean;
  limit?: number;
}): Promise<StudentProfile[]> {
  const url = getBaseUrl();
  const headers = getHeaders();
  const limit = options?.limit ?? 50;

  let queryUrl = `${url}/rest/v1/campusprofile?select=*&order=created_at.desc&limit=${limit}`;
  if (options?.verifiedOnly) {
    queryUrl += `&is_verified_student=eq.true`;
  }
  if (options?.search?.trim()) {
    const s = encodeURIComponent(`*${options.search.trim()}*`);
    queryUrl += `&or=(full_name.ilike.${s},university_email.ilike.${s},student_id.ilike.${s},university_name.ilike.${s})`;
  }

  const res = await fetch(queryUrl, { headers, next: { revalidate: 0 } });
  if (!res.ok) return [];
  const rows = (await res.json().catch(() => [])) as Record<string, unknown>[];
  return (Array.isArray(rows) ? rows : []).map(normalizeStudent);
}

export async function updateStudent(
  id: string,
  updates: {
    isVerifiedStudent?: boolean;
    campusMeritPoints?: number;
    behavioralTrustScore?: number;
    statusNote?: string;
  },
): Promise<{ ok: boolean; error?: string }> {
  const url = getBaseUrl();
  const headers = getHeaders();

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.isVerifiedStudent !== undefined) payload.is_verified_student = updates.isVerifiedStudent;
  if (updates.campusMeritPoints !== undefined) payload.campus_merit_points = updates.campusMeritPoints;
  if (updates.behavioralTrustScore !== undefined) payload.behavioral_trust_score = updates.behavioralTrustScore;
  if (updates.statusNote !== undefined) payload.status_note = updates.statusNote;

  const res = await fetch(`${url}/rest/v1/campusprofile?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, error: errText || `Failed to update student (${res.status})` };
  }
  return { ok: true };
}

export async function fetchEscrowOrders(options?: {
  status?: string;
  limit?: number;
}): Promise<EscrowOrder[]> {
  const url = getBaseUrl();
  const headers = getHeaders();
  const limit = options?.limit ?? 50;

  let queryUrl = `${url}/rest/v1/campus_escrow_orders?select=*&order=created_at.desc&limit=${limit}`;
  if (options?.status && options.status !== 'all') {
    queryUrl += `&status=eq.${encodeURIComponent(options.status)}`;
  }

  const res = await fetch(queryUrl, { headers, next: { revalidate: 0 } });
  if (!res.ok) return [];
  const rows = (await res.json().catch(() => [])) as Record<string, unknown>[];
  return (Array.isArray(rows) ? rows : []).map(normalizeEscrow);
}

export async function updateEscrowOrderStatus(
  id: string,
  action: 'release' | 'refund' | 'dispute',
): Promise<{ ok: boolean; error?: string }> {
  const url = getBaseUrl();
  const headers = getHeaders();

  const nowEpoch = Date.now();
  const nowIso = new Date(nowEpoch).toISOString();

  let payload: Record<string, unknown> = { updated_at: nowIso };
  if (action === 'release') {
    payload = {
      ...payload,
      status: 'released',
      released_at_epoch_ms: nowEpoch,
      released_at: nowIso,
    };
  } else if (action === 'refund') {
    payload = {
      ...payload,
      status: 'refunded',
    };
  } else if (action === 'dispute') {
    payload = {
      ...payload,
      status: 'disputed',
    };
  }

  const res = await fetch(`${url}/rest/v1/campus_escrow_orders?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, error: errText || `Failed to update escrow order (${res.status})` };
  }
  return { ok: true };
}

export async function createEscrowOrder(order: {
  itemTitle: string;
  amount: number;
  currencyCode?: string;
  buyerUserId: string;
  sellerUserId: string;
  rendezvousSpot?: string;
  buyerNote?: string;
}): Promise<{ ok: boolean; error?: string; orderId?: string }> {
  const url = getBaseUrl();
  const headers = getHeaders();

  const nowEpoch = Date.now();
  const nowIso = new Date(nowEpoch).toISOString();
  const id = `escrow_${Math.random().toString(36).slice(2, 10)}_${nowEpoch}`;
  const orderNumber = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;

  const payload = {
    id,
    order_number: orderNumber,
    item_title: order.itemTitle,
    amount: order.amount,
    currency_code: order.currencyCode || 'KES',
    buyer_user_id: order.buyerUserId,
    seller_user_id: order.sellerUserId,
    status: 'funded',
    rendezvous_spot: order.rendezvousSpot || 'Main Campus Center',
    buyer_note: order.buyerNote || null,
    created_at_epoch_ms: nowEpoch,
    funded_at_epoch_ms: nowEpoch,
    created_at: nowIso,
    updated_at: nowIso,
    release_attempts: 0,
  };

  const res = await fetch(`${url}/rest/v1/campus_escrow_orders`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, error: errText || `Failed to create escrow order (${res.status})` };
  }
  return { ok: true, orderId: id };
}

export async function fetchMarketItems(options?: {
  limit?: number;
  category?: string;
}): Promise<MarketItem[]> {
  const url = getBaseUrl();
  const headers = getHeaders();
  const limit = options?.limit ?? 50;

  let queryUrl = `${url}/rest/v1/campus_market_items?select=*&order=created_at.desc&limit=${limit}`;
  if (options?.category && options.category !== 'all') {
    queryUrl += `&category=eq.${encodeURIComponent(options.category)}`;
  }

  const res = await fetch(queryUrl, { headers, next: { revalidate: 0 } });
  if (!res.ok) return [];
  const rows = (await res.json().catch(() => [])) as Record<string, unknown>[];
  return (Array.isArray(rows) ? rows : []).map(normalizeMarketItem);
}

export async function toggleMarketItemVerified(
  id: string,
  isCampusVerifiedSeller: boolean,
): Promise<{ ok: boolean; error?: string }> {
  const url = getBaseUrl();
  const headers = getHeaders();

  const res = await fetch(`${url}/rest/v1/campus_market_items?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ is_campus_verified_seller: isCampusVerifiedSeller }),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, error: errText || `Failed to update market item (${res.status})` };
  }
  return { ok: true };
}

export async function deleteMarketItem(id: string): Promise<{ ok: boolean; error?: string }> {
  const url = getBaseUrl();
  const headers = getHeaders();

  const res = await fetch(`${url}/rest/v1/campus_market_items?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, error: errText || `Failed to delete market item (${res.status})` };
  }
  return { ok: true };
}

export async function fetchServers(limit = 50): Promise<CampusServer[]> {
  const url = getBaseUrl();
  const headers = getHeaders();

  const res = await fetch(`${url}/rest/v1/campus_servers?select=*&order=member_count.desc&limit=${limit}`, {
    headers,
    next: { revalidate: 0 },
  });
  if (!res.ok) return [];
  const rows = (await res.json().catch(() => [])) as Record<string, unknown>[];
  return (Array.isArray(rows) ? rows : []).map(normalizeServer);
}

export async function toggleServerVerified(
  id: string,
  isVerified: boolean,
): Promise<{ ok: boolean; error?: string }> {
  const url = getBaseUrl();
  const headers = getHeaders();

  const res = await fetch(`${url}/rest/v1/campus_servers?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ is_verified: isVerified }),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, error: errText || `Failed to update server (${res.status})` };
  }
  return { ok: true };
}

export async function fetchNotifications(limit = 50): Promise<CampusNotification[]> {
  const url = getBaseUrl();
  const headers = getHeaders();

  const res = await fetch(`${url}/rest/v1/campus_notifications?select=*&order=created_at.desc&limit=${limit}`, {
    headers,
    next: { revalidate: 0 },
  });
  if (!res.ok) return [];
  const rows = (await res.json().catch(() => [])) as Record<string, unknown>[];
  return (Array.isArray(rows) ? rows : []).map(normalizeNotification);
}

export async function sendBroadcastNotification(notification: {
  title: string;
  body: string;
  recipientUserId?: string;
  type?: string;
  actorName?: string;
}): Promise<{ ok: boolean; error?: string; notificationId?: string }> {
  const url = getBaseUrl();
  const headers = getHeaders();

  const nowEpoch = Date.now();
  const nowIso = new Date(nowEpoch).toISOString();
  const id = `notif_admin_${Math.random().toString(36).slice(2, 10)}_${nowEpoch}`;

  const payload = {
    id,
    recipient_user_id: notification.recipientUserId?.trim() || 'general',
    actor_user_id: 'admin_console',
    actor_name: notification.actorName || 'Patriarch Admin',
    type: notification.type || 'SYSTEM_ANNOUNCEMENT',
    title: notification.title,
    body: notification.body,
    thread_id: 'broadcast_channel',
    server_id: null,
    payload_json: { broadcast: true, sent_at: nowIso },
    is_read: false,
    created_at: nowIso,
    created_at_epoch_ms: nowEpoch,
  };

  const res = await fetch(`${url}/rest/v1/campus_notifications`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, error: errText || `Failed to send broadcast (${res.status})` };
  }
  return { ok: true, notificationId: id };
}

/* Helpers */
function normalizeStudent(r: Record<string, unknown>): StudentProfile {
  return {
    id: String(r.id || ''),
    userId: r.user_id ? String(r.user_id) : null,
    studentId: String(r.student_id || ''),
    fullName: String(r.full_name || 'Anonymous Student'),
    universityEmail: String(r.university_email || ''),
    universityName: String(r.university_name || 'Unspecified Campus'),
    degreeProgram: String(r.degree_program || ''),
    academicYear: String(r.academic_year || ''),
    consistencyStreakDays: Number(r.consistency_streak_days || 0),
    behavioralTrustScore: Number(r.behavioral_trust_score ?? 50),
    campusMeritPoints: Number(r.campus_merit_points || 0),
    personaRole: r.persona_role ? String(r.persona_role) : null,
    statusNote: r.status_note ? String(r.status_note) : null,
    statusNoteEmoji: r.status_note_emoji ? String(r.status_note_emoji) : null,
    bio: r.bio ? String(r.bio) : null,
    avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
    campusResidence: r.campus_residence ? String(r.campus_residence) : null,
    phoneNumber: r.phone_number ? String(r.phone_number) : null,
    walletBalance: Number(r.wallet_balance || 0),
    vaultBalance: Number(r.vault_balance || 0),
    isVerifiedStudent: Boolean(r.is_verified_student),
    createdAt: String(r.created_at || new Date().toISOString()),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

function normalizeEscrow(r: Record<string, unknown>): EscrowOrder {
  return {
    id: String(r.id || ''),
    orderNumber: String(r.order_number || r.id || ''),
    marketItemId: r.market_item_id ? String(r.market_item_id) : null,
    buyerUserId: String(r.buyer_user_id || ''),
    sellerUserId: String(r.seller_user_id || ''),
    itemTitle: String(r.item_title || 'Campus Item'),
    amount: Number(r.amount || 0),
    currencyCode: String(r.currency_code || 'KES'),
    paymentProvider: r.payment_provider ? String(r.payment_provider) : null,
    paymentMethod: r.payment_method ? String(r.payment_method) : null,
    providerHoldId: r.provider_hold_id ? String(r.provider_hold_id) : null,
    status: String(r.status || 'pending'),
    rendezvousSpot: r.rendezvous_spot ? String(r.rendezvous_spot) : null,
    buyerNote: r.buyer_note ? String(r.buyer_note) : null,
    createdAtEpochMs: r.created_at_epoch_ms ? Number(r.created_at_epoch_ms) : null,
    fundedAtEpochMs: r.funded_at_epoch_ms ? Number(r.funded_at_epoch_ms) : null,
    releasedAtEpochMs: r.released_at_epoch_ms ? Number(r.released_at_epoch_ms) : null,
    createdAt: String(r.created_at || new Date().toISOString()),
    updatedAt: String(r.updated_at || new Date().toISOString()),
    releaseAttempts: Number(r.release_attempts || 0),
  };
}

function normalizeMarketItem(r: Record<string, unknown>): MarketItem {
  return {
    id: String(r.id || ''),
    title: String(r.title || 'Untitled Item'),
    price: Number(r.price || 0),
    currency: String(r.currency || 'KES'),
    category: String(r.category || 'General'),
    condition: r.condition ? String(r.condition) : null,
    sellerName: String(r.seller_name || 'Campus Seller'),
    sellerRating: r.seller_rating !== null && r.seller_rating !== undefined ? Number(r.seller_rating) : null,
    isCampusVerifiedSeller: Boolean(r.is_campus_verified_seller),
    campusHallLocation: r.campus_hall_location ? String(r.campus_hall_location) : null,
    imageUrl: r.image_url ? String(r.image_url) : null,
    description: r.description ? String(r.description) : null,
    pickupSpotName: r.pickup_spot_name ? String(r.pickup_spot_name) : null,
    pickupSecurityLevel: r.pickup_security_level ? String(r.pickup_security_level) : null,
    payoutMethod: r.payout_method ? String(r.payout_method) : null,
    requiresQrReleaseCode: Boolean(r.requires_qr_release_code),
    createdAt: String(r.created_at || new Date().toISOString()),
    sellerId: r.seller_id ? String(r.seller_id) : null,
  };
}

function normalizeServer(r: Record<string, unknown>): CampusServer {
  return {
    id: String(r.id || ''),
    name: String(r.name || 'Unnamed Server'),
    description: r.description ? String(r.description) : null,
    category: String(r.category || 'Campus'),
    ownerId: r.owner_id ? String(r.owner_id) : null,
    avatarResName: r.avatar_res_name ? String(r.avatar_res_name) : null,
    bannerResName: r.banner_res_name ? String(r.banner_res_name) : null,
    isVerified: Boolean(r.is_verified),
    memberCount: Number(r.member_count || 0),
    inviteCode: r.invite_code ? String(r.invite_code) : null,
    createdAt: String(r.created_at || new Date().toISOString()),
  };
}

function normalizeNotification(r: Record<string, unknown>): CampusNotification {
  return {
    id: String(r.id || ''),
    recipientUserId: String(r.recipient_user_id || ''),
    actorUserId: r.actor_user_id ? String(r.actor_user_id) : null,
    actorName: r.actor_name ? String(r.actor_name) : null,
    type: String(r.type || 'NOTIFICATION'),
    title: String(r.title || ''),
    body: String(r.body || ''),
    threadId: r.thread_id ? String(r.thread_id) : null,
    serverId: r.server_id ? String(r.server_id) : null,
    payloadJson: (r.payload_json as Record<string, unknown>) || null,
    isRead: Boolean(r.is_read),
    createdAt: String(r.created_at || new Date().toISOString()),
    createdAtEpochMs: r.created_at_epoch_ms ? Number(r.created_at_epoch_ms) : null,
  };
}
