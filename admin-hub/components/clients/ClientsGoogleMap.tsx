'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  LocateFixed,
  MapPin,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import type { LeadRow } from '@/lib/clients-view';
import { pinColorForLead } from '@/lib/clients-map';
import { WhatsAppDraftModal } from '@/components/clients/WhatsAppDraftModal';
import type { WhatsAppProspectContext } from '@/lib/whatsapp-url';

declare global {
  interface Window {
    google?: any;
    gm_authFailure?: () => void;
  }
}

type MapFilter = 'all' | 'signed' | 'hot' | 'pipeline';
type MapStyleMode = 'dark' | 'roadmap' | 'satellite';

const DARK_MAP_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#14171f' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8f98ad' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#14171f' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#272c3a' }] },
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#181c26' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#1d222e' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#15241e' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#262c3b' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#333b4f' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#1f2431' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0c111b' }] },
];

let mapsLoaderPromise: Promise<any> | null = null;

function loadGoogleMapsSdk(apiKey: string): Promise<any> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  if (window.google?.maps?.Map) {
    return Promise.resolve(window.google.maps);
  }
  if (mapsLoaderPromise) return mapsLoaderPromise;

  mapsLoaderPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-founderos-gmaps="1"]',
    );
    if (existing) {
      existing.addEventListener('load', () =>
        window.google?.maps ? resolve(window.google.maps) : reject(new Error('Maps SDK unavailable')),
      );
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Maps JS API')));
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.dataset.founderosGmaps = '1';
    script.onload = () => {
      if (window.google?.maps) resolve(window.google.maps);
      else reject(new Error('Google Maps JS API initialized without maps namespace'));
    };
    script.onerror = () => {
      mapsLoaderPromise = null;
      reject(new Error('Failed to load Google Maps JS API'));
    };
    document.head.appendChild(script);
  });

  return mapsLoaderPromise;
}

export function ClientsGoogleMap({
  leads,
  onLeadLocated,
  onBatchLocated,
  onOpenWhatsApp,
}: {
  leads: LeadRow[];
  onLeadLocated: (id: string, geo: { address: string; latitude: number; longitude: number }) => void;
  onBatchLocated: (
    updates: Array<{ id: string; address: string; latitude: number; longitude: number }>,
  ) => void;
  onOpenWhatsApp?: (target: WhatsAppProspectContext) => void;
}) {
  const [localWaTarget, setLocalWaTarget] = useState<WhatsAppProspectContext | null>(null);
  const triggerWhatsApp = onOpenWhatsApp ?? setLocalWaTarget;
  const [collapsed, setCollapsed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<MapFilter>('all');
  const [styleMode, setStyleMode] = useState<MapStyleMode>('dark');

  const [mapsApiKey, setMapsApiKey] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [mapsError, setMapsError] = useState<string | null>(null);
  const [sdkReady, setSdkReady] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [locatingAll, setLocatingAll] = useState(false);
  const [locateNotice, setLocateNotice] = useState<string | null>(null);

  const [pinBarOpen, setPinBarOpen] = useState(false);
  const [pinLeadId, setPinLeadId] = useState('');
  const [pinQuery, setPinQuery] = useState('');
  const [pinningOne, setPinningOne] = useState(false);

  const [updateQuery, setUpdateQuery] = useState('');
  const [updatingSelected, setUpdatingSelected] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  const pinnedLeads = useMemo(
    () =>
      leads.filter(
        (l) => typeof l.latitude === 'number' && typeof l.longitude === 'number',
      ),
    [leads],
  );

  const unlocatedLeads = useMemo(
    () =>
      leads.filter(
        (l) => typeof l.latitude !== 'number' || typeof l.longitude !== 'number',
      ),
    [leads],
  );

  const visiblePins = useMemo(() => {
    return pinnedLeads.filter((l) => {
      if (filter === 'signed') return l.status === 'signed';
      if (filter === 'hot') return l.priority.toLowerCase() === 'hot';
      if (filter === 'pipeline') {
        return ['scheduled', 'proposal_sent', 'negotiating'].includes(l.status);
      }
      return true;
    });
  }, [pinnedLeads, filter]);

  const selectedLead = useMemo(
    () => visiblePins.find((l) => l.id === selectedId) ?? pinnedLeads.find((l) => l.id === selectedId) ?? null,
    [visiblePins, pinnedLeads, selectedId],
  );

  useEffect(() => {
    if (!pinLeadId && unlocatedLeads[0]) {
      setPinLeadId(unlocatedLeads[0].id);
    }
  }, [pinLeadId, unlocatedLeads]);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded]);

  useEffect(() => {
    let active = true;
    fetch('/api/clients/map')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setConfigured(Boolean(data?.configured));
        if (typeof data?.mapsApiKey === 'string' && data.mapsApiKey.trim()) {
          setMapsApiKey(data.mapsApiKey.trim());
        }
      })
      .catch(() => {
        if (active) setConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!mapsApiKey || collapsed) return;
    let active = true;
    window.gm_authFailure = () => {
      if (active) {
        setMapsError(
          'Google Maps rejected this API key or referrer. Enable Maps JavaScript API in Google Cloud Console.',
        );
      }
    };
    loadGoogleMapsSdk(mapsApiKey)
      .then(() => {
        if (active) setSdkReady(true);
      })
      .catch((err) => {
        if (active) setMapsError(err instanceof Error ? err.message : 'Unable to load map');
      });
    return () => {
      active = false;
    };
  }, [mapsApiKey, collapsed]);

  useEffect(() => {
    if (!sdkReady || collapsed || !mapContainerRef.current || !window.google?.maps) return;
    const gmaps = window.google.maps;

    if (!mapInstanceRef.current) {
      mapInstanceRef.current = new gmaps.Map(mapContainerRef.current, {
        center: { lat: -1.2921, lng: 36.8219 },
        zoom: 3,
        mapTypeId: styleMode === 'satellite' ? 'hybrid' : 'roadmap',
        styles: styleMode === 'dark' ? DARK_MAP_STYLES : undefined,
        disableDefaultUI: false,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        backgroundColor: '#14171f',
      });
    } else {
      mapInstanceRef.current.setMapTypeId(styleMode === 'satellite' ? 'hybrid' : 'roadmap');
      mapInstanceRef.current.setOptions({
        styles: styleMode === 'dark' ? DARK_MAP_STYLES : null,
      });
    }
  }, [sdkReady, collapsed, styleMode, expanded]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const gmaps = window.google?.maps;
    if (!sdkReady || collapsed || !map || !gmaps) return;

    for (const m of markersRef.current) {
      m.setMap(null);
    }
    markersRef.current = [];

    if (visiblePins.length === 0) {
      map.setCenter({ lat: -1.2921, lng: 36.8219 });
      map.setZoom(3);
      return;
    }

    const bounds = new gmaps.LatLngBounds();

    for (const lead of visiblePins) {
      const lat = lead.latitude as number;
      const lng = lead.longitude as number;
      const pos = { lat, lng };
      bounds.extend(pos);

      const isSelected = lead.id === selectedId;
      const color = pinColorForLead(lead.status, lead.priority);
      const marker = new gmaps.Marker({
        position: pos,
        map,
        title: `${lead.company || lead.name}${lead.address ? ` · ${lead.address}` : ''}`,
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: isSelected ? 10 : 7.5,
          fillColor: color,
          fillOpacity: 0.95,
          strokeColor: isSelected ? '#ffffff' : '#0b0d12',
          strokeWeight: isSelected ? 2.5 : 1.75,
        },
        zIndex: isSelected ? 20 : 1,
      });

      marker.addListener('click', () => {
        setSelectedId(lead.id);
        setUpdateQuery(lead.address ?? '');
      });
      markersRef.current.push(marker);
    }

    if (visiblePins.length === 1) {
      map.setCenter({
        lat: visiblePins[0].latitude as number,
        lng: visiblePins[0].longitude as number,
      });
      map.setZoom(12);
    } else {
      map.fitBounds(bounds, 48);
    }
  }, [sdkReady, collapsed, visiblePins, selectedId, expanded]);

  const handleAutoLocate = async () => {
    setLocatingAll(true);
    setLocateNotice(null);
    setMapsError(null);
    try {
      const res = await fetch('/api/clients/map', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'auto_locate', limit: 12 }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to locate clients');
      }
      const located = Array.isArray(data.located) ? data.located : [];
      if (located.length > 0) {
        onBatchLocated(located);
        setSelectedId(located[0].id);
      }
      setLocateNotice(
        located.length > 0
          ? `Pinned ${located.length} client${located.length === 1 ? '' : 's'} via Google Places.${
              data.failedCount > 0 ? ` ${data.failedCount} had no exact match.` : ''
            }`
          : 'No unlocated clients matched a street/city query automatically. Use Pin a Client to place one manually.',
      );
    } catch (err) {
      setLocateNotice((err as Error).message);
    } finally {
      setLocatingAll(false);
    }
  };

  const locateSingle = async (leadId: string, query: string, onDone?: () => void) => {
    const res = await fetch('/api/clients/map', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'locate_one', leadId, query }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Could not locate client');
    }
    onLeadLocated(leadId, {
      address: data.address,
      latitude: data.latitude,
      longitude: data.longitude,
    });
    setSelectedId(leadId);
    setUpdateQuery(data.address);
    onDone?.();
  };

  const cleanSelectedPhone = (selectedLead?.phone || '').replace(/[^0-9]/g, '');

  return (
    <>
      {expanded && (
        <div
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm"
          onClick={() => setExpanded(false)}
          aria-hidden="true"
        />
      )}

      <div
        className={
          expanded
            ? 'fixed inset-3 z-50 flex flex-col overflow-hidden rounded-xl border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] shadow-2xl'
            : 'mb-4 overflow-hidden rounded-xl border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)]'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#141519)] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text,#f4f5f7)]">
              <MapPin className="h-3.5 w-3.5 text-blue-400" />
              Client Map View
            </span>
            <span className="rounded-full border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] px-2 py-0.5 text-[11px] tabular-nums text-[var(--color-muted,#888)]">
              {pinnedLeads.length} pinned · {unlocatedLeads.length} unlocated
            </span>
            {!collapsed && (
              <div className="flex items-center gap-1 rounded-md border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] p-0.5 text-[11px]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'signed', label: 'Signed' },
                    { id: 'hot', label: 'Hot' },
                    { id: 'pipeline', label: 'Pipeline' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`rounded px-2 py-0.5 font-medium transition-colors ${
                      filter === item.id
                        ? 'bg-[var(--surface-2,#1f2026)] text-[var(--color-text,#f4f5f7)]'
                        : 'text-[var(--color-muted,#888)] hover:text-[var(--color-text,#f4f5f7)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!collapsed && (
              <div className="hidden sm:flex items-center gap-0.5 rounded-md border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] p-0.5 text-[11px]">
                {(['dark', 'roadmap', 'satellite'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setStyleMode(m)}
                    className={`rounded px-2 py-0.5 capitalize transition-colors ${
                      styleMode === m
                        ? 'bg-[var(--surface-2,#1f2026)] text-[var(--color-text,#f4f5f7)]'
                        : 'text-[var(--color-muted,#888)] hover:text-[var(--color-text,#f4f5f7)]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}

            {unlocatedLeads.length > 0 && configured && !collapsed && (
              <>
                <button
                  type="button"
                  onClick={handleAutoLocate}
                  disabled={locatingAll}
                  className="inline-flex items-center gap-1 rounded-md border border-blue-500/35 bg-blue-500/15 px-2.5 py-1 text-[11px] font-medium text-blue-300 hover:bg-blue-500/25 disabled:opacity-50"
                >
                  <LocateFixed className="h-3 w-3" />
                  <span>{locatingAll ? 'Locating...' : 'Locate Clients'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPinBarOpen((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-text,#f4f5f7)] hover:bg-[var(--surface-2,#1f2026)]"
                >
                  Pin a Client
                </button>
              </>
            )}

            {!collapsed && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-label={expanded ? 'Exit fullscreen map' : 'Expand map'}
                title={expanded ? 'Exit fullscreen (Esc)' : 'Expand map'}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] text-[var(--color-muted,#888)] hover:text-[var(--color-text,#f4f5f7)]"
              >
                {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                setCollapsed((v) => !v);
              }}
              className="rounded-md border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] px-2.5 py-1 text-[11px] text-[var(--color-muted,#888)] hover:text-[var(--color-text,#f4f5f7)]"
            >
              {collapsed ? 'Show Map' : 'Hide Map'}
            </button>
          </div>
        </div>

        {locateNotice && !collapsed && (
          <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border,#2a2a2a)] bg-blue-500/10 px-3.5 py-1.5 text-[11px] text-blue-300">
            <span>{locateNotice}</span>
            <button
              type="button"
              onClick={() => setLocateNotice(null)}
              className="text-blue-300/80 hover:text-blue-200"
              aria-label="Dismiss map notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {pinBarOpen && !collapsed && unlocatedLeads.length > 0 && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!pinLeadId || !pinQuery.trim()) return;
              setPinningOne(true);
              setLocateNotice(null);
              try {
                await locateSingle(pinLeadId, pinQuery.trim(), () => {
                  setPinQuery('');
                  setPinBarOpen(false);
                  setLocateNotice('Client pinned on Google Maps.');
                });
              } catch (err) {
                setLocateNotice((err as Error).message);
              } finally {
                setPinningOne(false);
              }
            }}
            className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)] px-3.5 py-2 text-xs"
          >
            <select
              value={pinLeadId}
              onChange={(e) => setPinLeadId(e.target.value)}
              className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1 text-xs text-[var(--color-text,#f4f5f7)] max-w-[240px]"
            >
              {unlocatedLeads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.company || l.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={pinQuery}
              onChange={(e) => setPinQuery(e.target.value)}
              placeholder="City, street, or company location (e.g. Nairobi, Kenya or Austin, TX)"
              className="flex-1 min-w-[220px] rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2.5 py-1 text-xs text-[var(--color-text,#f4f5f7)]"
            />
            <button
              type="submit"
              disabled={pinningOne || !pinQuery.trim()}
              className="rounded bg-[var(--color-accent,#3b82f6)] px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
            >
              {pinningOne ? 'Pinning...' : 'Pin Location'}
            </button>
          </form>
        )}

        {!collapsed && (
          <div className={`relative w-full ${expanded ? 'flex-1 min-h-0' : 'h-[380px]'} bg-[#14171f]`}>
            {configured === false ? (
              <div className="grid h-full place-items-center p-6 text-center">
                <div className="max-w-sm space-y-2">
                  <p className="text-xs font-medium text-[var(--color-text,#f4f5f7)]">
                    Google Maps API key not configured
                  </p>
                  <p className="text-[11px] text-[var(--color-muted,#888)]">
                    Add your Google Places / Maps key in Connections to plot clients on Google Maps.
                  </p>
                  <Link
                    href="/integrations"
                    className="inline-block rounded bg-[var(--color-accent,#3b82f6)] px-3 py-1.5 text-xs font-medium text-white"
                  >
                    Configure in Connections
                  </Link>
                </div>
              </div>
            ) : mapsError ? (
              <div className="grid h-full place-items-center p-6 text-center">
                <div className="max-w-md space-y-1.5">
                  <p className="text-xs font-medium text-red-400">Unable to load Google Maps</p>
                  <p className="text-[11px] text-[var(--color-muted,#888)]">{mapsError}</p>
                </div>
              </div>
            ) : (
              <>
                <div ref={mapContainerRef} className="h-full w-full" />

                {/* Pin legend */}
                <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2.5 rounded-md border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)]/90 px-2.5 py-1 text-[10px] text-[var(--color-muted,#bbb)] backdrop-blur">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#22c55e]" />
                    Signed
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#ef4444]" />
                    Hot
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#f59e0b]" />
                    Pipeline / Warm
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#3b82f6]" />
                    New
                  </span>
                </div>

                {/* Selected Client Detail Overlay */}
                {selectedLead && (
                  <div className="absolute right-3 top-3 z-10 w-80 max-w-[calc(100%-24px)] rounded-xl border border-[var(--color-border,#2a2a2a)] bg-[var(--surface,#121316)]/95 p-3.5 text-xs shadow-2xl backdrop-blur-md space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-semibold text-[var(--color-text,#f4f5f7)] truncate">
                          {selectedLead.company || selectedLead.name}
                        </h4>
                        {selectedLead.company && selectedLead.name !== selectedLead.company && (
                          <p className="text-[11px] text-[var(--color-muted,#888)] truncate">
                            {selectedLead.name}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedId(null)}
                        aria-label="Close client pin card"
                        className="text-[var(--color-muted,#888)] hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-1.5 py-0.5 text-[var(--color-text,#f4f5f7)]">
                        {selectedLead.statusLabel}
                      </span>
                      <span className="rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-1.5 py-0.5 text-[var(--color-muted,#aaa)]">
                        {selectedLead.priority}
                        {selectedLead.aiScore > 0 ? ` · ${selectedLead.aiScore}` : ''}
                      </span>
                    </div>

                    {selectedLead.address && (
                      <p className="text-[11px] text-[var(--color-text,#f4f5f7)]">
                        {selectedLead.address}
                      </p>
                    )}

                    <div className="space-y-0.5 text-[11px] text-[var(--color-muted,#aaa)]">
                      {selectedLead.email && <div className="truncate">{selectedLead.email}</div>}
                      {selectedLead.phone && (
                        <div className="flex items-center gap-2">
                          <span className="text-emerald-400">{selectedLead.phone}</span>
                          {cleanSelectedPhone && selectedLead.phone && (
                            <a
                              href={`https://wa.me/${cleanSelectedPhone}`}
                              target="_blank"
                              rel="noreferrer"
                              title="Draft personalized WhatsApp message with AI"
                              onClick={(e) => {
                                e.preventDefault();
                                triggerWhatsApp({
                                  leadId: selectedLead.id,
                                  kind: 'prospect',
                                  name: selectedLead.name,
                                  phone: selectedLead.phone!,
                                  email: selectedLead.email,
                                  company: selectedLead.company,
                                  problem: selectedLead.problem,
                                  goals: selectedLead.goals,
                                  budget: selectedLead.budget,
                                  timeline: selectedLead.timeline,
                                  address: selectedLead.address,
                                  status: selectedLead.status,
                                  priority: selectedLead.priority,
                                });
                              }}
                              className="text-blue-400 hover:underline"
                            >
                              WhatsApp
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    {selectedLead.problem && (
                      <p className="text-[11px] text-[var(--color-muted,#888)] line-clamp-2">
                        {selectedLead.problem}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          `${selectedLead.latitude},${selectedLead.longitude}`,
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-400 hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Open in Google Maps
                      </a>
                    </div>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!updateQuery.trim()) return;
                        setUpdatingSelected(true);
                        setLocateNotice(null);
                        try {
                          await locateSingle(selectedLead.id, updateQuery.trim(), () =>
                            setLocateNotice('Updated client location.'),
                          );
                        } catch (err) {
                          setLocateNotice((err as Error).message);
                        } finally {
                          setUpdatingSelected(false);
                        }
                      }}
                      className="flex gap-1.5 border-t border-[var(--color-border,#2a2a2a)] pt-2"
                    >
                      <input
                        type="text"
                        value={updateQuery}
                        onChange={(e) => setUpdateQuery(e.target.value)}
                        placeholder="Update location..."
                        className="flex-1 min-w-0 rounded border border-[var(--color-border,#2a2a2a)] bg-[var(--surface-2,#18191d)] px-2 py-1 text-[11px] text-[var(--color-text,#f4f5f7)]"
                      />
                      <button
                        type="submit"
                        disabled={updatingSelected || !updateQuery.trim()}
                        className="rounded bg-[var(--surface-2,#1f2026)] border border-[var(--color-border,#2a2a2a)] px-2 py-1 text-[11px] font-medium text-[var(--color-text,#f4f5f7)] hover:bg-white/10 disabled:opacity-50"
                      >
                        {updatingSelected ? '...' : 'Update'}
                      </button>
                    </form>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {!onOpenWhatsApp && (
        <WhatsAppDraftModal target={localWaTarget} onClose={() => setLocalWaTarget(null)} />
      )}
    </>
  );
}
