import { BookingRow } from '../../components/BookingRow';
// Calendar export helpers
const pad2 = (n: number) => String(n).padStart(2, '0');
function buildIcs(b: Booking) {
  const dt = new Date(b.date + 'T' + b.startTime + ':00');
  const dtEnd = new Date(b.date + 'T' + b.endTime + ':00');
  const toICS = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    return (
      d.getUTCFullYear().toString() +
      pad(d.getUTCMonth() + 1) +
      pad(d.getUTCDate()) + 'T' +
      pad(d.getUTCHours()) +
      pad(d.getUTCMinutes()) +
      pad(d.getUTCSeconds()) + 'Z'
    );
  };
  const uid = `${b.cooksId}-${b.date}-${b.startTime}-${b.endTime}`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//notworking//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${toICS(new Date())}`,
    `DTSTART:${toICS(dt)}`,
    `DTEND:${toICS(dtEnd)}`,
    `SUMMARY:cookingting with ${b.cooksName} — notworking`,
    `DESCRIPTION:Generated via notworking`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
}
function buildGoogleCalUrl(b: Booking) {
  const dt = new Date(b.date + 'T' + b.startTime + ':00');
  const dtEnd = new Date(b.date + 'T' + b.endTime + ':00');
  const toICS = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    return (
      d.getUTCFullYear().toString() +
      pad(d.getUTCMonth() + 1) +
      pad(d.getUTCDate()) + 'T' +
      pad(d.getUTCHours()) +
      pad(d.getUTCMinutes()) +
      pad(d.getUTCSeconds()) + 'Z'
    );
  };
  const dates = `${toICS(dt)}/${toICS(dtEnd)}`;
  const text = encodeURIComponent(`cookingting with ${b.cooksName} — notworking`);
  const details = encodeURIComponent('Generated via notworking');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${dates}&details=${details}`;
}
import { BulkEditor } from '../../components/BulkEditor';
import { AvailCalendar } from '../../components/AvailCalendar';
import { BookingCalendar } from '../../components/BookingCalendar';
import { $, component$, useSignal, useStylesScoped$, useVisibleTask$ } from "@qwik.dev/core";
import type { DocumentHead } from "@qwik.dev/router";
import styles from './index.scss?inline';
import collapsibleStyles from './collapsible.css?inline';
import { pageTitle } from '../../utils/meta';

interface Booking {
  date: string;
  cooksId: string;
  cooksName: string;
  startTime: string;
  endTime: string;
  status: 'Requested' | 'Confirmed' | 'Declined' | 'Cancelled' | 'Archived';
  createdAt: string;
  groupId?: string;
  cancelReason?: string;
  rescheduleRequest?: { date: string; startTime: string; endTime: string; note?: string };
}

// Availability now supports segments with time ranges (morning/afternoon/night)
export type TimeRange = { start: string; end: string; enabled: boolean };
export type DaySegments = { morning: TimeRange; afternoon: TimeRange; night: TimeRange };

interface ClientRequest {
  id: string; // unique request id
  username: string; // client username
  fullName?: string;
  requestedAt: string; // ISO
  message?: string;
}

interface Client {
  username: string;
  fullName?: string;
  hourlyRate: number;
  notes?: string;
}

// Time helpers
// pad2 already defined above
const to12hParts = (hhmm: string) => {
  const [hh, mm] = hhmm.split(':').map((x) => parseInt(x, 10));
  if (isNaN(hh) || isNaN(mm)) return { h: 12, m: '00', ampm: 'AM' as 'AM' | 'PM' };
  const ampm: 'AM' | 'PM' = hh >= 12 ? 'PM' : 'AM';
  let h12 = hh % 12;
  if (h12 === 0) h12 = 12;
  return { h: h12, m: pad2(mm), ampm };
};
const formatTime12h = (hhmm: string) => {
  const { h, m, ampm } = to12hParts(hhmm);
  return `${h}:${m} ${ampm}`;
};

// Removed TimePicker; availability is day-level only

export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
export type SegmentKey = keyof DaySegments;

export default component$(() => {
  useStylesScoped$(styles);
  useStylesScoped$(collapsibleStyles);

  const bookings = useSignal<Booking[]>([]);
  const now = new Date();
  const todayIso = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  const month = useSignal<number>(now.getMonth());
  const year = useSignal<number>(now.getFullYear());
  const selectedDate = useSignal<string | null>(todayIso);
  const tab = useSignal<'calendar' | 'list' | 'availability' | 'clients'>('calendar');
  // Mobile calendar show/hide toggle
  const showCalendar = useSignal<boolean>(true);
  // Availability editing state
  const editMode = useSignal<boolean>(false);
  const editSelected = useSignal<string[]>([]);
  // deprecated single-slot signals removed in favor of arrays
  const rangeStart = useSignal<string | null>(null);
  const rangeEnd = useSignal<string | null>(null);
  const pendingApply = useSignal<null | { type: 'dates' | 'weekdays'; payload: any }>(null);
  const username = useSignal<string>('');
  const days: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const dayLabels: Record<DayKey, string> = { sun: 'Sun', mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat' };
  const defaultSeg = (enabled = false, start = '07:00', end = '12:00'): TimeRange => ({ start, end, enabled });
  // Fixed times: 7:00 → 12:00 → 17:00 → 23:59 (not editable)
  const defaultDaySegments = (available = false): DaySegments => ({
    morning: defaultSeg(available, '07:00', '12:00'),
    afternoon: defaultSeg(available, '12:00', '17:00'),
    night: defaultSeg(available, '17:00', '23:59'),
  });

  const weekly = useSignal<Record<DayKey, DaySegments>>({
    sun: defaultDaySegments(false),
    mon: defaultDaySegments(false),
    tue: defaultDaySegments(false),
    wed: defaultDaySegments(false),
    thu: defaultDaySegments(false),
    fri: defaultDaySegments(false),
    sat: defaultDaySegments(false),
  });
  // Per-date overrides (partial segments override weekly)
  const overridesSeg = useSignal<Record<string, Partial<DaySegments>>>({});
  const SEG_LABELS: Record<keyof DaySegments, string> = {
    morning: '7:00 AM–12:00 PM',
    afternoon: '12:00 PM–5:00 PM',
    night: '5:00 PM–12:00 AM',
  };
  // deprecated single-slot bulk signals removed in favor of arrays
  // Inline per-day editor (Availability timeline)
  // Selected-days editor (array of time ranges)
  // Bulk editor (day-level only)
  const bulkFrom = useSignal<string>(new Date().toISOString().slice(0, 10));
  const bulkEnd = useSignal<string>(''); // optional end date for apply-to-following
  const bulkWeekdays = useSignal<Record<DayKey, boolean>>({ sun: true, mon: true, tue: true, wed: true, thu: true, fri: true, sat: true });
  // type SegmentKey = keyof DaySegments;
  const selectedSegs = useSignal<Record<SegmentKey, boolean>>({ morning: true, afternoon: true, night: true });
  const bulkSegs = useSignal<Record<SegmentKey, boolean>>({ morning: true, afternoon: true, night: true });

  // Apply selected days: checked segments => available, unchecked => unavailable
  const applySelectedMixed$ = $(() => {
    const next = { ...overridesSeg.value } as Record<string, Partial<DaySegments>>;
    for (const iso of editSelected.value) {
      const cur = (next[iso] as Partial<DaySegments>) || {};
      cur.morning = { start: '07:00', end: '12:00', enabled: !!selectedSegs.value.morning };
      cur.afternoon = { start: '12:00', end: '17:00', enabled: !!selectedSegs.value.afternoon };
      cur.night = { start: '17:00', end: '23:59', enabled: !!selectedSegs.value.night };
      next[iso] = cur;
    }
    overridesSeg.value = next; saveAvailability$();
  });

  // Bulk apply: checked segments => available, unchecked => unavailable
  const applyFollowingMixed$ = $(() => {
    const start = new Date(bulkFrom.value + 'T00:00:00');
    if (isNaN(start.getTime())) return;
    const next = { ...overridesSeg.value } as Record<string, Partial<DaySegments>>;
    const processDate = (curDate: Date) => {
      const iso = curDate.toISOString().slice(0, 10);
      const dow = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][curDate.getDay()] as DayKey;
      if (!bulkWeekdays.value[dow]) return; // skip if weekday not selected
      const cur = (next[iso] as Partial<DaySegments>) || {};
      cur.morning = { start: '07:00', end: '12:00', enabled: !!bulkSegs.value.morning };
      cur.afternoon = { start: '12:00', end: '17:00', enabled: !!bulkSegs.value.afternoon };
      cur.night = { start: '17:00', end: '23:59', enabled: !!bulkSegs.value.night };
      next[iso] = cur;
    };

    if (bulkEnd.value) {
      const end = new Date(bulkEnd.value + 'T00:00:00');
      if (isNaN(end.getTime())) return;
      const cur = new Date(start);
      while (cur <= end) {
        processDate(cur);
        cur.setDate(cur.getDate() + 1);
      }
    } else {
      // Default: next 3 months inclusive
      const cur = new Date(start);
      const limit = new Date(start);
      limit.setMonth(limit.getMonth() + 3);
      while (cur <= limit) {
        processDate(cur);
        cur.setDate(cur.getDate() + 1);
      }
    }
    overridesSeg.value = next; saveAvailability$();
  });
  // Client requests and clients
  const clientRequests = useSignal<ClientRequest[]>([]);
  const clients = useSignal<Client[]>([]);
  // Collapsible state for Booking requests
  const openBooking = useSignal<boolean>(true);
  // Localized saved indicator for availability actions
  const savedKey = useSignal<string | null>(null);
  const savedTimer = useSignal<any>(null);
  const showSavedAt$ = $((key: string) => {
    savedKey.value = key;
    try { if (savedTimer.value) clearTimeout(savedTimer.value); } catch { /* ignore */ }
    try { savedTimer.value = setTimeout(() => { savedKey.value = null; savedTimer.value = null; }, 1500); } catch { /* ignore */ }
  });
  const pendingConfirm = useSignal<null | { type: 'selected' | 'bulk' | 'weekly'; state?: boolean }>(null);

  // Load persisted bookings and profile availability
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(() => {
    try {
      const raw = localStorage.getItem('bookings');
      bookings.value = raw ? JSON.parse(raw) : [];
      const u = localStorage.getItem('profile.username');
      if (u) username.value = u;
      const dataRaw = localStorage.getItem('profile.data');
      if (dataRaw) {
        try {
          const data = JSON.parse(dataRaw);
          // Migrate legacy single-slot shape to multi-slot
          if (data.availabilitySegments) {
            try {
              // New segments format present
              weekly.value = { ...weekly.value, ...data.availabilitySegments } as any;
            } catch { /* ignore */ }
          } else if (data.availability) {
            const w: any = {};
            for (const k of Object.keys(data.availability)) {
              const v = data.availability[k];
              // accept boolean directly or legacy shapes
              if (typeof v === 'boolean') {
                w[k] = {
                  morning: { start: '07:00', end: '12:00', enabled: !!v },
                  afternoon: { start: '12:00', end: '17:00', enabled: !!v },
                  night: { start: '17:00', end: '22:00', enabled: !!v },
                };
              } else if (v && typeof v === 'object') {
                const enabled = !!(v.enabled ?? false);
                const hasSlots = Array.isArray(v.slots) ? v.slots.length > 0 : (typeof v.start === 'string' && typeof v.end === 'string');
                w[k] = {
                  morning: { start: '07:00', end: '12:00', enabled: enabled && hasSlots },
                  afternoon: { start: '12:00', end: '17:00', enabled: enabled && hasSlots },
                  night: { start: '17:00', end: '22:00', enabled: enabled && hasSlots },
                };
              }
            }
            weekly.value = { ...weekly.value, ...w } as any;
          }
          if (data.availabilityOverridesSegments) {
            try { overridesSeg.value = { ...overridesSeg.value, ...data.availabilityOverridesSegments } as any; } catch { /* ignore */ }
          } else if (data.availabilityOverrides) {
            const o: any = {};
            for (const k of Object.keys(data.availabilityOverrides)) {
              const v = data.availabilityOverrides[k];
              if (typeof v === 'boolean') {
                o[k] = {
                  morning: { start: '07:00', end: '12:00', enabled: !!v },
                  afternoon: { start: '12:00', end: '17:00', enabled: !!v },
                  night: { start: '17:00', end: '22:00', enabled: !!v },
                };
              } else if (v && typeof v === 'object') {
                const enabled = !!(v.enabled ?? false);
                const hasSlots = Array.isArray(v.slots) ? v.slots.length > 0 : (typeof v.start === 'string' && typeof v.end === 'string');
                o[k] = {
                  morning: { start: '07:00', end: '12:00', enabled: enabled && hasSlots },
                  afternoon: { start: '12:00', end: '17:00', enabled: enabled && hasSlots },
                  night: { start: '17:00', end: '22:00', enabled: enabled && hasSlots },
                };
              }
            }
            overridesSeg.value = { ...overridesSeg.value, ...o } as any;
          }
        } catch { /* ignore bad profile data */ }
      }
      // load client requests and clients
      try {
        const reqRaw = localStorage.getItem('client.requests');
        clientRequests.value = reqRaw ? JSON.parse(reqRaw) : [];
      } catch { clientRequests.value = []; }
      try {
        const clientsRaw = localStorage.getItem('my.clients');
        clients.value = clientsRaw ? JSON.parse(clientsRaw) : [];
      } catch { clients.value = []; }
    } catch {
      bookings.value = [];
    }
  });

  const save$ = $(() => {
    try {
      localStorage.setItem('bookings', JSON.stringify(bookings.value));
      try { window.dispatchEvent(new CustomEvent('bookings-changed')); } catch { /* ignore */ }
    } catch {
      /* ignore */
    }
  });

  const updateStatus$ = $((idx: number, status: Booking['status']) => {
    const next = [...bookings.value];
    next[idx] = { ...next[idx], status };
    bookings.value = next;
    save$();
  });

  const fmtHuman = (iso: string) => {
    const dd = new Date(iso + 'T00:00:00');
    return dd.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const rel = (iso: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const d = new Date(iso + 'T00:00:00');
    const diff = Math.round((d.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff === -1) return 'Yesterday';
    return diff > 0 ? `in ${diff} day${diff === 1 ? '' : 's'}` : `${Math.abs(diff)} day${diff === -1 ? '' : 's'} ago`;
  };

  const requestedAll = () => bookings.value
    .map((b, i) => ({ b, i }))
    .filter((x) => x.b.status === 'Requested');

  // removed old confirmed() helper in favor of grouped day view

  // Calendar helpers
  function getMonthMatrix(y: number, m: number) {
    const first = new Date(y, m, 1);
    const startDow = first.getDay();
    const start = new Date(y, m, 1 - startDow);
    const cells: { date: Date; iso: string; inMonth: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      cells.push({ date: d, iso, inMonth: d.getMonth() === m });
    }
    return cells;
  }

  const monthCells = getMonthMatrix(year.value, month.value);
  // todayIso is now set above using browser local time

  const prevMonth$ = $(() => {
    const d = new Date(year.value, month.value, 1);
    d.setMonth(d.getMonth() - 1);
    year.value = d.getFullYear();
    month.value = d.getMonth();
  });

  const nextMonth$ = $(() => {
    const d = new Date(year.value, month.value, 1);
    d.setMonth(d.getMonth() + 1);
    year.value = d.getFullYear();
    month.value = d.getMonth();
  });

  const saveAvailability$ = $(() => {
    try {
      const dataRaw = localStorage.getItem('profile.data');
      const data = dataRaw ? JSON.parse(dataRaw) : {};
      // Save new segment format
      data.availabilitySegments = weekly.value;
      data.availabilityOverridesSegments = overridesSeg.value;
      // Maintain boolean summaries for simpler consumers
      const weeklyBool: any = {};
      (['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as DayKey[]).forEach((d) => {
        const seg = weekly.value[d];
        weeklyBool[d] = !!(seg.morning.enabled || seg.afternoon.enabled || seg.night.enabled);
      });
      const overridesBool: any = {};
      Object.keys(overridesSeg.value).forEach((iso) => {
        const baseDow = (['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as DayKey[])[new Date(iso + 'T00:00:00').getDay()];
        const base = weekly.value[baseDow];
        const ov = overridesSeg.value[iso] as Partial<DaySegments>;
        const merged: DaySegments = {
          morning: { ...(base?.morning || { start: '07:00', end: '12:00', enabled: false }), ...(ov?.morning || {}) },
          afternoon: { ...(base?.afternoon || { start: '12:00', end: '17:00', enabled: false }), ...(ov?.afternoon || {}) },
          night: { ...(base?.night || { start: '17:00', end: '23:59', enabled: false }), ...(ov?.night || {}) },
        } as any;
        overridesBool[iso] = !!(merged.morning.enabled || merged.afternoon.enabled || merged.night.enabled);
      });
      data.availability = weeklyBool;
      data.availabilityOverrides = overridesBool;
      localStorage.setItem('profile.data', JSON.stringify(data));
      if (username.value) {
        const dirRaw = localStorage.getItem('directory');
        const dir = dirRaw ? JSON.parse(dirRaw) : {};
        dir[username.value] = { ...(dir[username.value] || {}), ...data };
        localStorage.setItem('directory', JSON.stringify(dir));
      }
    } catch {/* ignore */ }
  });

  const saveClientRequests$ = $(() => {
    try { localStorage.setItem('client.requests', JSON.stringify(clientRequests.value)); } catch {/* ignore */ }
  });
  const saveClients$ = $(() => {
    try { localStorage.setItem('my.clients', JSON.stringify(clients.value)); } catch {/* ignore */ }
  });

  const acceptClientRequest$ = $((id: string) => {
    const req = clientRequests.value.find((r) => r.id === id);
    if (!req) return;
    const exists = clients.value.some((c) => c.username === req.username);
    const nextClients = exists
      ? clients.value
      : [...clients.value, { username: req.username, fullName: req.fullName, hourlyRate: 20 }];
    const nextReqs = clientRequests.value.filter((r) => r.id !== id);
    clients.value = nextClients;
    clientRequests.value = nextReqs;
    saveClients$();
    saveClientRequests$();
  });

  const declineClientRequest$ = $((id: string) => {
    clientRequests.value = clientRequests.value.filter((r) => r.id !== id);
    saveClientRequests$();
  });

  const updateClientRate$ = $((usernameKey: string, rateStr: string) => {
    const rate = parseFloat(rateStr);
    if (isNaN(rate)) return;
    clients.value = clients.value.map((c) => c.username === usernameKey ? { ...c, hourlyRate: rate } : c);
    saveClients$();
  });

  const removeClient$ = $((usernameKey: string) => {
    clients.value = clients.value.filter((c) => c.username !== usernameKey);
    saveClients$();
  });

  return (
    <section class="manage">
      <div class="container">
        <h1 class="title">Manage bookings</h1>
        <div class="group" style={{ marginTop: '0.75rem' }}>
          <div class={`collapsible ${openBooking.value ? 'open' : ''}`}>
            <button class="collapsible-trigger" onClick$={$(() => { openBooking.value = !openBooking.value; })}>
              <span class="subtitle" style={{ margin: 0 }}>
                Booking requests
                {requestedAll().length > 0 ? (
                  <span style={{
                    marginLeft: '0.5rem', background: '#ef4444', color: '#fff', borderRadius: '9999px',
                    padding: '0 0.5rem', fontSize: '0.75rem', lineHeight: '1.25rem', display: 'inline-block', minWidth: '1.25rem', textAlign: 'center',
                  }}>{requestedAll().length > 99 ? '99+' : String(requestedAll().length)}</span>
                ) : null}
              </span>
              <span aria-hidden="true" class="arrow" style={{ marginLeft: 'auto' }}>{openBooking.value ? '▴' : '▾'}</span>
            </button>
            {openBooking.value ? (
              <div class="collapsible-content collapsible-content-outline">
                {requestedAll().length === 0 ? (
                  <p class="empty">No pending requests.</p>
                ) : (
                  <ul class="list">
                    {requestedAll().map(({ b, i }) => (
                      <li key={`top-${b.cooksId}-${b.date}-${i}`} class="card">
                        <div class="meta">
                          <div class="times">{fmtHuman(b.date)} {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)}</div>
                          <div class="name">{b.cooksName}</div>
                          <div class="status">Requested • <span class="muted">{rel(b.date)}</span></div>
                        </div>
                        <div class="actions">
                          <button class="btn ok" onClick$={() => updateStatus$(i, 'Confirmed')}>Accept</button>
                          <button class="btn warn" onClick$={() => updateStatus$(i, 'Declined')}>Reject</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        </div>

        {/* Pool (Client) requests */}
        <div class="group">
          <h2 class="subtitle">
            Pool requests
            {clientRequests.value.length > 0 ? (
              <span style={{
                marginLeft: '0.5rem', background: '#2563eb', color: '#fff', borderRadius: '9999px',
                padding: '0 0.5rem', fontSize: '0.75rem', lineHeight: '1.25rem', display: 'inline-block', minWidth: '1.25rem', textAlign: 'center',
              }}>{clientRequests.value.length > 99 ? '99+' : String(clientRequests.value.length)}</span>
            ) : null}
          </h2>
          {clientRequests.value.length === 0 ? (
            <p class="empty">No pool requests.</p>
          ) : (
            <ul class="list">
              {clientRequests.value.map((r) => (
                <li key={r.id} class="card">
                  <div class="meta">
                    <div class="times">{r.fullName || r.username} wants to join your client list</div>
                    <div class="name">@{r.username}</div>
                    <div class="status">Requested • <span class="muted">{(() => {
                      const now = new Date();
                      const reqDate = new Date(r.requestedAt);
                      const diffMs = now.getTime() - reqDate.getTime();
                      const diffSec = Math.floor(diffMs / 1000);
                      if (diffSec < 60) return `${diffSec}s ago`;
                      const diffMin = Math.floor(diffSec / 60);
                      if (diffMin < 60) return `${diffMin}m ago`;
                      const diffHr = Math.floor(diffMin / 60);
                      if (diffHr < 24) return `${diffHr}h ago`;
                      const diffDay = Math.floor(diffHr / 24);
                      if (diffDay < 7) return `${diffDay}d ago`;
                      return reqDate.toLocaleDateString();
                    })()}</span></div>
                  </div>
                  <div class="actions">
                    <button class="btn ok" onClick$={() => acceptClientRequest$(r.id)}>Accept</button>
                    <button class="btn warn" onClick$={() => declineClientRequest$(r.id)}>Decline</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div class="tabs" style={{ marginTop: '1rem' }}>
          <button class={`tab-button ${tab.value === 'calendar' ? 'active' : ''}`} onClick$={$(() => {
            tab.value = 'calendar';
            editMode.value = false;
            // clear availability edit state
            editSelected.value = [];
            rangeStart.value = null;
            rangeEnd.value = null;
            pendingApply.value = null;
          })}>Calendar</button>
          <button class={`tab-button ${tab.value === 'list' ? 'active' : ''}`} onClick$={$(() => {
            tab.value = 'list';
            editMode.value = false;
            // clear availability edit state
            editSelected.value = [];
            rangeStart.value = null;
            rangeEnd.value = null;
            pendingApply.value = null;
          })}>List</button>
          <button class={`tab-button ${tab.value === 'availability' ? 'active' : ''}`} onClick$={$(() => {
            tab.value = 'availability';
            editMode.value = true;
            // start fresh when entering availability
            editSelected.value = [];
            rangeStart.value = null;
            rangeEnd.value = null;
            pendingApply.value = null;
          })}>Availability</button>
          <button class={`tab-button ${tab.value === 'clients' ? 'active' : ''}`} onClick$={$(() => {
            tab.value = 'clients';
            editMode.value = false;
          })}>Clients</button>
        </div>

        {/* Calendar tab (view only) */}
        {tab.value === 'calendar' ? (
          <div class="calendar-split">
            {/* Left: Calendar (can be hidden on mobile) */}
            <div class={`left ${showCalendar.value ? '' : 'is-hidden'}`}>
              <BookingCalendar
                year={year.value}
                month={month.value}
                todayIso={todayIso}
                monthCells={monthCells}
                selectedDate={selectedDate.value}
                onSelectDate={$((ev: any, el: any) => {
                  const iso = el?.dataset?.iso;
                  selectedDate.value = iso === undefined ? null : iso;
                })}
                bookings={bookings.value}
              />
              <div class="calendar-filter-info">
                {selectedDate.value ? (
                  <button class="clear-filter" onClick$={() => { selectedDate.value = null; }}>
                    {(() => {
                      const iso = selectedDate.value as string;
                      const dd = new Date(iso + 'T00:00:00');
                      const label = dd.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
                      return `Clear filter • ${label}`;
                    })()}
                  </button>
                ) : (
                  <span class="muted">Click a date to filter the lists below</span>
                )}
              </div>
              <div class="mobile-controls">
                <button class="tiny-btn" onClick$={$(() => { showCalendar.value = !showCalendar.value; })}>
                  {showCalendar.value ? 'Hide calendar' : 'Show calendar'}
                </button>
              </div>
            </div>
            {/* Right: Day details panel */}
            <aside class="right">
              <div class="group" style={{ marginTop: '0.5rem' }}>
                <h2 class="subtitle">Day details</h2>
                {(() => {
                  const iso = selectedDate.value as string;
                  if (!iso) {
                    return <p class="empty">Select a date to see details.</p>;
                  }
                  const list = bookings.value.filter((b) => b.date === iso);
                  if (list.length === 0) {
                    return <p class="empty">No bookings</p>;
                  }
                  // Group by groupId
                  const groups: Record<string, typeof list> = {};
                  for (const b of list) {
                    const gid = b.groupId || `grp_${(b.createdAt || '').replace(/\W/g, '')}`;
                    groups[gid] = groups[gid] || [];
                    groups[gid].push(b);
                  }
                  const groupEntries = Object.entries(groups).sort((a, b) => {
                    const aMin = a[1][0];
                    const bMin = b[1][0];
                    const byDate = aMin.date.localeCompare(bMin.date);
                    return byDate || aMin.startTime.localeCompare(bMin.startTime);
                  });
                  return (
                    <ul class="list day-list">
                      {groupEntries.map(([gid, items]) => {
                        const any = items[0];
                        const requestedCount = items.filter((x) => x.status === 'Requested').length;
                        const confirmedCount = items.filter((x) => x.status === 'Confirmed').length;
                        return (
                          <li key={gid} class="card group-card">
                            <div class="group-header-row">
                              <div class="meta">
                                <div class="times">{fmtHuman(any.date)} {formatTime12h(any.startTime)}–{formatTime12h(any.endTime)}</div>
                                <div class="status">Booking ID: <span class="name">{gid}</span></div>
                                <div class="chips" style={{ marginTop: '0.25rem' }}>
                                  {requestedCount > 0 ? <span class="chip requested">Requested {requestedCount}</span> : null}
                                  {confirmedCount > 0 ? <span class="chip confirmed">Confirmed {confirmedCount}</span> : null}
                                </div>
                              </div>
                            </div>
                            <ul class="day-bookings" style={{ marginTop: '0.5rem' }}>
                              {items.map((b) => {
                                const keyStr = `${b.groupId || 'nogrp'}|${b.cooksId}|${b.date}|${b.startTime}|${b.endTime}`;
                                const actions = (
                                  <>
                                    {b.status !== 'Cancelled' && b.status !== 'Archived' && (
                                      <>
                                        <a class="btn" href={buildGoogleCalUrl(b)} target="_blank" rel="noopener noreferrer">Google</a>
                                        <a class="btn" href={buildIcs(b)} download={`notworking-${b.date}-${b.cooksId}.ics`}>
                                          Apple
                                        </a>
                                        <a class="btn" href={buildIcs(b)} download={`notworking-${b.date}-${b.cooksId}.ics`}>
                                          iCal
                                        </a>
                                      </>
                                    )}
                                  </>
                                );
                                return (
                                  <BookingRow
                                    key={keyStr}
                                    cooksName={b.cooksName}
                                    status={b.status}
                                    rescheduleRequest={b.rescheduleRequest}
                                    actions={actions}
                                    cancelBox={null}
                                  />
                                );
                              })}
                            </ul>
                          </li>
                        );
                      })}
                    </ul>
                  );
                })()}
              </div>
            </aside>
          </div>
        ) : null}

        {/* Availability tab (edit mode) */}
        {tab.value === 'availability' ? (
          <div class="calendar-wrapper">
            <div class="calendar-header">
              <div class="month-title">{new Date(year.value, month.value).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</div>
              <div class="month-nav">
                <button class="nav-button" onClick$={prevMonth$}>Prev</button>
                <button class="nav-button" onClick$={nextMonth$}>Next</button>
              </div>
            </div>
            <div class="weekday-headers">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => (
                <div key={w} class="weekday-header">{w}</div>
              ))}
            </div>
            <AvailCalendar
              monthCells={monthCells}
              todayIso={todayIso}
              selectedDate={selectedDate}
              editSelected={editSelected}
              weekly={weekly}
              overridesSeg={overridesSeg}
              days={days}
              bookings={bookings}
              onDateClick$={$((iso: string) => {
                // Range selection only in availability tab
                if (!rangeStart.value) {
                  rangeStart.value = iso;
                  rangeEnd.value = null;
                  editSelected.value = [iso];
                  return;
                }
                if (!rangeEnd.value) {
                  rangeEnd.value = iso;
                  const a = new Date(rangeStart.value + 'T00:00:00');
                  const b = new Date(rangeEnd.value + 'T00:00:00');
                  const startDate = a <= b ? a : b;
                  const endDate = a <= b ? b : a;
                  const list: string[] = [];
                  const d0 = new Date(startDate);
                  while (d0 <= endDate) {
                    list.push(d0.toISOString().slice(0, 10));
                    d0.setDate(d0.getDate() + 1);
                  }
                  editSelected.value = list;
                  return;
                }
                // Third click starts a new range
                rangeStart.value = iso;
                rangeEnd.value = null;
                editSelected.value = [iso];
              })}
            />

            <div class="availability-editor">
              <div class="bulk">
                <div class="bulk-title">Selected days</div>
                <div class="muted">Select a range of days above. Checked segments will be marked Available; unchecked will be marked Unavailable.</div>
                <div class="row" style={{ gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                  {(['morning', 'afternoon', 'night'] as SegmentKey[]).map((k) => (
                    <label key={`sel-seg-${k}`} class="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem' }}>
                      <input type="checkbox" checked={!!selectedSegs.value[k]} onChange$={(_, el) => (selectedSegs.value = { ...selectedSegs.value, [k]: el.checked })} />
                      {k.charAt(0).toUpperCase() + k.slice(1)} <span class="seg-times-label">{SEG_LABELS[k]}</span>
                    </label>
                  ))}
                  <span style={{ flex: '1 1 auto' }} />
                  <button class="tiny-btn" onClick$={$(() => { selectedSegs.value = { morning: true, afternoon: true, night: true }; })}>All</button>
                  <button class="tiny-btn" onClick$={$(() => { selectedSegs.value = { morning: false, afternoon: false, night: false }; })}>None</button>
                </div>
                <div class="row" style={{ marginTop: '0.5rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button class="btn ok" disabled={editSelected.value.length === 0} onClick$={$(() => { pendingConfirm.value = { type: 'selected' }; })}>Apply changes ({editSelected.value.length})</button>
                  <button class="btn" onClick$={$(() => { editSelected.value = []; rangeStart.value = null; rangeEnd.value = null; })}>Clear selection</button>
                  {savedKey.value === 'selected' ? <span class="muted" style={{ color: '#16a34a' }}>Saved</span> : null}
                </div>
                {pendingConfirm.value && pendingConfirm.value.type === 'selected' ? (
                  <div class="confirm" style={{ marginTop: '0.5rem' }}>
                    <div style={{ marginBottom: '0.5rem' }}>
                      <strong>Confirm changes</strong>
                      <div>Apply changes for {editSelected.value.length} selected day(s)? Checked segments → Available; unchecked → Unavailable.</div>
                      {(() => {
                        const segs: SegmentKey[] = ['morning', 'afternoon', 'night'];
                        const avail = segs.filter((k) => !!selectedSegs.value[k]);
                        const unavail = segs.filter((k) => !selectedSegs.value[k]);
                        const labelize = (k: SegmentKey) => `${k.charAt(0).toUpperCase() + k.slice(1)} (${SEG_LABELS[k]})`;
                        return (
                          <div style={{ marginTop: '0.5rem', display: 'grid', gap: '0.25rem' }}>
                            {avail.length > 0 ? (
                              <div>
                                <span style={{ color: '#16a34a', fontWeight: 600 }}>Available:</span>{' '}
                                <span>{avail.map(labelize).join(', ')}</span>
                              </div>
                            ) : null}
                            {unavail.length > 0 ? (
                              <div>
                                <span style={{ color: '#dc2626', fontWeight: 600 }}>Unavailable:</span>{' '}
                                <span>{unavail.map(labelize).join(', ')}</span>
                              </div>
                            ) : null}
                          </div>
                        );
                      })()}
                    </div>
                    <div class="row" style={{ justifyContent: 'flex-end' }}>
                      <button class="btn" onClick$={$(() => { pendingConfirm.value = null; })}>Cancel</button>
                      <button class="btn ok" onClick$={$(() => {
                        if (!pendingConfirm.value) return;
                        applySelectedMixed$();
                        pendingConfirm.value = null; showSavedAt$('selected');
                      })}>Confirm</button>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Per-day override editor removed per request */}
              <BulkEditor
                days={days}
                dayLabels={dayLabels}
                SEG_LABELS={SEG_LABELS}
                bulkFrom={bulkFrom}
                bulkEnd={bulkEnd}
                bulkWeekdays={bulkWeekdays}
                bulkSegs={bulkSegs}
                pendingConfirm={pendingConfirm}
                savedKey={savedKey}
                applyFollowingMixed$={applyFollowingMixed$}
                showSavedAt$={showSavedAt$}
              />
              <div class="bulk">
                <div class="bulk-title">Normal days (weekly)</div>
                <div class="muted" style={{ margin: '0.25rem 0 0.5rem' }}>
                  These weekly defaults apply to all future availability. They will not overwrite any dates you've already set above.
                </div>
                <div class="row" style={{ display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0,1fr))', gap: '0.5rem' }}>
                  {days.map((d) => {
                    const seg = weekly.value[d];
                    const anyOn = !!(seg.morning.enabled || seg.afternoon.enabled || seg.night.enabled);
                    return (
                      <div key={`weekly-${d}`} class={`weekly-item ${anyOn ? 'available' : 'unavailable'}`}>
                        <div class="weekly-row">
                          <div class="weekly-day">{dayLabels[d]}</div>
                          <div class="weekly-segments">
                            {(['morning', 'afternoon', 'night'] as Array<keyof DaySegments>).map((k) => (
                              <div class={`seg ${seg[k].enabled ? 'on' : 'off'}`} key={`w-${d}-${k}`}>
                                <label class="seg-label">
                                  <input type="checkbox" checked={seg[k].enabled} onChange$={(_, el) => {
                                    weekly.value = { ...weekly.value, [d]: { ...weekly.value[d], [k]: { ...weekly.value[d][k], enabled: el.checked } } } as any;
                                  }} /> {k.charAt(0).toUpperCase() + k.slice(1)}
                                </label>
                                <div class="seg-times"><span class="seg-times-label">{SEG_LABELS[k]}</span></div>
                              </div>
                            ))}
                            <div class="row" style={{ justifyContent: 'flex-end' }}>
                              <button class="tiny-btn" onClick$={$(() => {
                                weekly.value = {
                                  ...weekly.value,
                                  [d]: {
                                    ...weekly.value[d],
                                    morning: { ...weekly.value[d].morning, enabled: true },
                                    afternoon: { ...weekly.value[d].afternoon, enabled: true },
                                    night: { ...weekly.value[d].night, enabled: true },
                                  },
                                } as any;
                              })}>All</button>
                              <button class="tiny-btn" onClick$={$(() => {
                                weekly.value = {
                                  ...weekly.value,
                                  [d]: {
                                    ...weekly.value[d],
                                    morning: { ...weekly.value[d].morning, enabled: false },
                                    afternoon: { ...weekly.value[d].afternoon, enabled: false },
                                    night: { ...weekly.value[d].night, enabled: false },
                                  },
                                } as any;
                              })}>None</button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div class="row" style={{ marginTop: '0.5rem' }}>
                  <button class="btn ok" onClick$={$(() => { saveAvailability$(); showSavedAt$('weekly'); })}>Save normal days</button>
                  {savedKey.value === 'weekly' ? <span class="muted" style={{ color: '#16a34a' }}>Saved</span> : null}
                </div>
              </div>
            </div>

            {/* Time-based timeline removed for day-level availability */}
          </div>
        ) : null}

        {tab.value === 'list' && selectedDate.value ? (
          <div class="calendar-filter-info">
            <button class="clear-filter" onClick$={$(() => { selectedDate.value = null; })}>
              {(() => {
                const iso = selectedDate.value as string;
                const dd = new Date(iso + 'T00:00:00');
                const label = dd.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
                return `Clear filter • ${label}`;
              })()}
            </button>
          </div>
        ) : null}

        {tab.value === 'list' ? (
          <div class="list-view">
            {(() => {
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              const isoToday = today.toISOString().slice(0, 10);

              const daysArray = (start: Date, len: number, dir: 1 | -1) => {
                const out: string[] = [];
                const d = new Date(start);
                for (let i = 0; i < len; i++) {
                  if (i > 0) d.setDate(d.getDate() + dir);
                  out.push(d.toISOString().slice(0, 10));
                }
                return out;
              };

              const upcoming = daysArray(today, 30, 1);
              const past = daysArray(new Date(today.getTime() - 24 * 60 * 60 * 1000), 30, -1);

              const dayCard = (iso: string) => {
                const list = bookings.value
                  .filter((b) => b.date === iso)
                  .sort((a, b) => a.startTime.localeCompare(b.startTime));
                const label = fmtHuman(iso);
                const isToday = iso === isoToday;
                return (
                  <li key={`day-${iso}`} class="card day-card">
                    <div class="day-header">
                      <div class="day-title">{label}{isToday ? <span class="badge">Today</span> : null}</div>
                      <div class="day-sub muted">{rel(iso)}</div>
                    </div>
                    {list.length === 0 ? (
                      <div class="empty">No bookings</div>
                    ) : (
                      <ul class="day-bookings">
                        {list.map((b, i) => {
                          const actions = (
                            <>
                              {b.status !== 'Cancelled' && b.status !== 'Archived' && (
                                <>
                                  <a class="btn" href={buildGoogleCalUrl(b)} target="_blank" rel="noopener noreferrer">Google</a>
                                  <a class="btn" href={buildIcs(b)} download={`notworking-${b.date}-${b.cooksId}.ics`}>
                                    Apple
                                  </a>
                                  <a class="btn" href={buildIcs(b)} download={`notworking-${b.date}-${b.cooksId}.ics`}>
                                    iCal
                                  </a>
                                </>
                              )}
                            </>
                          );
                          return (
                            <BookingRow
                              key={`${iso}-${b.cooksId}-${i}`}
                              cooksName={b.cooksName}
                              status={b.status}
                              rescheduleRequest={b.rescheduleRequest}
                              actions={actions}
                              cancelBox={null}
                            />
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              };

              if (selectedDate.value) {
                return (
                  <div class="group">
                    <h2 class="subtitle">Day details</h2>
                    <ul class="list day-list">
                      {dayCard(selectedDate.value)}
                    </ul>
                  </div>
                );
              }

              return (
                <>
                  <div class="group">
                    <h2 class="subtitle">Upcoming (next 30 days)</h2>
                    {(() => {
                      const upcomingWith = upcoming.filter((iso) => bookings.value.some((b) => b.date === iso && (b.status === 'Requested' || b.status === 'Confirmed')));
                      return upcomingWith.length === 0 ? (
                        <p class="empty">No upcoming days with requests or bookings.</p>
                      ) : (
                        <ul class="list day-list">{upcomingWith.map(dayCard)}</ul>
                      );
                    })()}
                  </div>
                  <div class="group">
                    <h2 class="subtitle">Past (last 30 days)</h2>
                    <ul class="list day-list">
                      {past.map(dayCard)}
                    </ul>
                  </div>
                </>
              );
            })()}
          </div>
        ) : null}

        {tab.value === 'clients' ? (
          <div class="list-view">
            <div class="group">
              <h2 class="subtitle">
                Pool requests
                {clientRequests.value.length > 0 ? (
                  <span style={{
                    marginLeft: '0.5rem', background: '#2563eb', color: '#fff', borderRadius: '9999px',
                    padding: '0 0.5rem', fontSize: '0.75rem', lineHeight: '1.25rem', display: 'inline-block', minWidth: '1.25rem', textAlign: 'center',
                  }}>{clientRequests.value.length > 99 ? '99+' : String(clientRequests.value.length)}</span>
                ) : null}
              </h2>
              {clientRequests.value.length === 0 ? (
                <p class="empty">No pool requests.</p>
              ) : (
                <ul class="list">
                  {clientRequests.value.map((r) => (
                    <li key={r.id} class="card">
                      <div class="meta">
                        <div class="name">{r.fullName || r.username} <span class="muted">@{r.username}</span></div>
                        <div class="status">Requested • <span class="muted">{new Date(r.requestedAt).toLocaleDateString()}</span></div>
                      </div>
                      <div class="actions">
                        <button class="btn ok" onClick$={() => acceptClientRequest$(r.id)}>Accept</button>
                        <button class="btn warn" onClick$={() => declineClientRequest$(r.id)}>Decline</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div class="group">
              <h2 class="subtitle">My Clients</h2>
              {clients.value.length === 0 ? (
                <p class="empty">No clients yet.</p>
              ) : (
                <ul class="list">
                  {clients.value.map((c) => (
                    <li key={c.username} class="card">
                      <div class="meta">
                        <div class="name">{c.fullName || c.username} <span class="muted">@{c.username}</span></div>
                        <div class="status">Rate</div>
                      </div>
                      <div class="actions" style={{ alignItems: 'center' }}>
                        <input
                          class="rate-input"
                          type="number"
                          min={0}
                          step={1}
                          value={String(c.hourlyRate)}
                          onChange$={$((ev) => updateClientRate$(c.username, (ev.target as HTMLInputElement).value))}
                        />
                        <span class="muted">$/hr</span>
                        <button class="btn warn" onClick$={() => removeClient$(c.username)}>Remove</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
});

export const head: DocumentHead = {
  title: pageTitle('Manage bookings'),
};
