import { $, component$, useSignal, useStylesScoped$, useVisibleTask$ } from '@qwik.dev/core';
import styles from './styles.scss?inline';

// Types
type ISODate = string;
interface PoolEntry { username: string; code: string }

interface cookingter {
    id: string; // username
    name: string;
    ratePerHour: number;
    rating: number; // 1..5
    about: string;
}

interface Booking {
    date: string; // ISO yyyy-mm-dd
    cooksId: string;
    cooksName: string;
    startTime: string; // HH:mm
    endTime: string;   // HH:mm
    status: 'Requested' | 'Confirmed' | 'Declined' | 'Cancelled';
    createdAt: string;
}

// Helpers

function fmtHuman(d: ISODate) {
    const dd = new Date(d + 'T00:00:00');
    return dd.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export default component$(() => {
    // Inline global styles for this route (Qwik)
    useStylesScoped$(styles);
    // Selected state
    const selectedDates = useSignal<ISODate[]>([]);
    const submitted = useSignal<string | null>(null);
    const initialized = useSignal<boolean>(false);
    const requests = useSignal<{ date: ISODate; cooksId: string; startTime: string; endTime: string }[]>([]);
    const now = new Date();
    const todayIso = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    const month = useSignal<number>(now.getMonth()); // 0-11
    const year = useSignal<number>(now.getFullYear());
    const showCalendarMobile = useSignal<boolean>(true);
    const enabledcookss = useSignal<Record<string, boolean>>({});
    const startTime = useSignal<string>('17:00'); // default 5:00 PM
    const endTime = useSignal<string>('21:00');   // default 9:00 PM
    const bookings = useSignal<Booking[]>([]);
    const pool = useSignal<PoolEntry[]>([]);
    const dirMap = useSignal<Record<string, any>>({});
    const dragIndex = useSignal<number | null>(null);
    const pendingConfirm = useSignal<null | { iso: ISODate; start: string; end: string; cooksIds: string[] }>(null);
    const contactIntervalMin = useSignal<number>(10);

    // Load bookings from storage and subscribe to changes
    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(() => {
        try {
            const raw = localStorage.getItem('bookings');
            bookings.value = raw ? JSON.parse(raw) : [];
            try {
                const pRaw = localStorage.getItem('my.pool');
                pool.value = pRaw ? JSON.parse(pRaw) : [];
            } catch { pool.value = []; }
            try {
                const dRaw = localStorage.getItem('directory');
                dirMap.value = dRaw ? JSON.parse(dRaw) : {};
            } catch { dirMap.value = {}; }
            try {
                const ciRaw = localStorage.getItem('pool.contactIntervalMin');
                const v = ciRaw ? parseInt(ciRaw, 10) : NaN;
                if (!isNaN(v) && v >= 0 && v <= 30) contactIntervalMin.value = v;
            } catch { /* ignore */ }
        } catch { bookings.value = []; }
        const onChanged = () => {
            try {
                const raw = localStorage.getItem('bookings');
                bookings.value = raw ? JSON.parse(raw) : [];
            } catch { /* ignore */ }
        };
        try { window.addEventListener('bookings-changed', onChanged as any); } catch { /* ignore */ }
        return () => {
            try { window.removeEventListener('bookings-changed', onChanged as any); } catch { /* ignore */ }
        };
    });

    const hasConfirmedBooking = (cooksId: string, iso: ISODate) =>
        bookings.value.some((b) => b.cooksId === cooksId && b.date === iso && b.status === 'Confirmed');

    const cooksList = () => {
        // Build cookss from pool order + directory profiles
        return pool.value.map((p) => {
            const prof = dirMap.value[p.username] || {};
            const name = prof.fullName || p.username;
            const rate = typeof prof.hourlyRate === 'number' ? prof.hourlyRate : 20;
            const rating = typeof prof.rating === 'number' ? prof.rating : 5;
            const about = prof.bio || '—';
            return { id: p.username, name, ratePerHour: rate, rating, about } as cookingter;
        });
    };

    const toggleDate$ = $((d: ISODate) => {
        submitted.value = null;
        // Enforce single-date selection
        if (selectedDates.value.length === 1 && selectedDates.value[0] === d) {
            // Deselection: clear cookss as well
            selectedDates.value = [];
            enabledcookss.value = {};
        } else {
            // New selection: auto-check all cookss available for the new date
            selectedDates.value = [d];
            const ids = pool.value.map((p) => p.username);
            enabledcookss.value = Object.fromEntries(
                ids.map((id) => [
                    id,
                    !bookings.value.some((bk) => bk.cooksId === id && bk.date === d && bk.status === 'Confirmed')
                ])
            );
        }
    });

    const request$ = $(() => {
        // basic time validation
        if (!startTime.value || !endTime.value) {
            submitted.value = 'Please choose a start and end time.';
            return;
        }
        if (endTime.value <= startTime.value) {
            submitted.value = 'End time must be after start time.';
            return;
        }
        const cooksIds = Object.keys(enabledcookss.value).filter((id) => enabledcookss.value[id]);
        if (cooksIds.length === 0) {
            submitted.value = 'Please select one or more cookss.';
            return;
        }
        if (selectedDates.value.length === 0) {
            submitted.value = 'Please select one or more dates.';
            return;
        }
        const newReqs: { date: ISODate; cooksId: string; startTime: string; endTime: string }[] = [];
        for (const sid of cooksIds) {
            const iso = selectedDates.value[0];
            if (!bookings.value.some((bk) => bk.cooksId === sid && bk.date === iso && bk.status === 'Confirmed')) {
                newReqs.push({ date: iso, cooksId: sid, startTime: startTime.value, endTime: endTime.value });
            }
        }
        requests.value = [...requests.value, ...newReqs];
        // persist to localStorage for bookings page
        try {
            const storedRaw = localStorage.getItem('bookings');
            const stored: any[] = storedRaw ? JSON.parse(storedRaw) : [];
            const nameMap: Record<string, string> = Object.fromEntries(
                pool.value.map((p) => {
                    const prof = dirMap.value[p.username] || {};
                    const nm = prof.fullName || p.username;
                    return [p.username, nm] as const;
                })
            );
            const saved = newReqs.map((r) => ({
                ...r,
                cooksName: nameMap[r.cooksId] || r.cooksId,
                status: 'Requested' as const,
                createdAt: new Date().toISOString(),
            }));
            localStorage.setItem('bookings', JSON.stringify([...stored, ...saved]));
            try { window.dispatchEvent(new CustomEvent('bookings-changed')); } catch { /* ignore */ }
        } catch {/* ignore storage errors */ }
        submitted.value =
            `Created ${newReqs.length} request(s) for ${cooksIds.length} cooks(s) on ${fmtHuman(selectedDates.value[0])}:\n` +
            newReqs
                .map((r) => {
                    const prof = dirMap.value[r.cooksId] || {};
                    const nm = prof.fullName || r.cooksId;
                    return ` • ${r.startTime}–${r.endTime} — ${nm}`;
                })
                .join('\n');
        // navigate to bookings page
        try { (globalThis as any).location.href = '/bookings'; } catch {/* ignore nav */ }
    });



    // Build a full month grid (6 weeks) including prev/next overflow days
    function getMonthMatrix(y: number, m: number) {
        const first = new Date(y, m, 1);
        const startDow = first.getDay(); // 0..6
        const start = new Date(y, m, 1 - startDow);
        const cells: { date: Date; iso: ISODate; inMonth: boolean }[] = [];
        for (let i = 0; i < 42; i++) {
            const d = new Date(start);
            d.setDate(start.getDate() + i);
            const iso = d.toISOString().slice(0, 10) as ISODate;
            cells.push({ date: d, iso, inMonth: d.getMonth() === m });
        }
        return cells;
    }

    const monthCells = getMonthMatrix(year.value, month.value);
    // todayIso is set above using browser local time
    const maxDate = new Date(now);
    maxDate.setHours(0, 0, 0, 0);
    maxDate.setMonth(maxDate.getMonth() + 3);
    const maxIso = maxDate.toISOString().slice(0, 10) as ISODate;

    // Default to select all visible days in current month once on mount/first render
    if (!initialized.value) {
        // Do not select a day by default; pre-check all cookss
        selectedDates.value = [];
        const ids = pool.value.map((p) => p.username);
        enabledcookss.value = Object.fromEntries(
            ids.map((id) => [id, true])
        );
        initialized.value = true;
    }

    const prevMonth$ = $(() => {
        const d = new Date(year.value, month.value, 1);
        d.setMonth(d.getMonth() - 1);
        year.value = d.getFullYear();
        month.value = d.getMonth();
        // keep current selections; do not auto-select
    });

    const nextMonth$ = $(() => {
        const d = new Date(year.value, month.value, 1);
        d.setMonth(d.getMonth() + 1);
        year.value = d.getFullYear();
        month.value = d.getMonth();
        // keep current selections; do not auto-select
    });

    const toggleCalendarMobile$ = $(() => {
        showCalendarMobile.value = !showCalendarMobile.value;
    });

    return (
        <section class="scheduling-container py-8 px-4 flex justify-center">
            <div class="scheduling-grid w-full max-w-7xl mx-auto">
                <div class="calendar-toggle-mobile">
                    <button class="nav-button" onClick$={toggleCalendarMobile$}>
                        {showCalendarMobile.value ? 'Hide calendar' : 'Show calendar'}
                    </button>
                </div>
                <div class="calendar-and-sidebar">
                    {/* Calendar (left) */}
                    <div>
                        {/* Desktop calendar - always visible */}
                        <div class="desktop-only">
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
                                <div class="calendar-grid">
                                    {monthCells.map((c) => {
                                        const isSelected = selectedDates.value.includes(c.iso);
                                        const cooksIds = cooksList().map((s) => s.id);
                                        const availCount = cooksIds.filter((id) => !hasConfirmedBooking(id, c.iso)).length;
                                        const anyAvailGlobally = availCount > 0;
                                        const isPast = c.iso < todayIso;
                                        const isToday = c.iso === todayIso;
                                        const outOfRange = c.iso > maxIso;
                                        const isUnavailable = isPast || outOfRange || !anyAvailGlobally;
                                        const plural = availCount === 1 ? 'cooks' : 'cookss';
                                        return (
                                            <button
                                                key={c.iso}
                                                disabled={isPast || outOfRange}
                                                class={`date-button ${isSelected ? 'selected' : isUnavailable ? 'unavailable' : ''} ${c.inMonth ? '' : 'day-outside'}`}
                                                onClick$={() => { if (!isPast && !outOfRange) toggleDate$(c.iso); }}
                                            >
                                                <span class="avail-fill" style={{
                                                    background: ((): string => {
                                                        const day = new Date(c.iso + 'T00:00:00');
                                                        const dow = day.getDay();
                                                        const dayKey = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][dow];
                                                        let morning = false, afternoon = false, night = false;
                                                        for (const p of pool.value) {
                                                            const prof = dirMap.value[p.username] || {};
                                                            const weekly = prof.availabilitySegments || {};
                                                            const ov = (prof.availabilityOverridesSegments || {})[c.iso] || {};
                                                            const base = weekly[dayKey] || { morning: { enabled: false }, afternoon: { enabled: false }, night: { enabled: false } };
                                                            const m = { enabled: (ov.morning?.enabled ?? base.morning?.enabled ?? false) };
                                                            const a = { enabled: (ov.afternoon?.enabled ?? base.afternoon?.enabled ?? false) };
                                                            const n = { enabled: (ov.night?.enabled ?? base.night?.enabled ?? false) };
                                                            morning = morning || !!m.enabled;
                                                            afternoon = afternoon || !!a.enabled;
                                                            night = night || !!n.enabled;
                                                            if (morning && afternoon && night) break;
                                                        }
                                                        const colorFor = (en: boolean) => (en ? '#dcfce7' : '#fecaca');
                                                        if (pool.value.length === 0) return '#f3f4f6';
                                                        return `linear-gradient(to bottom, ${colorFor(morning)} 0%, ${colorFor(morning)} 33.33%, ${colorFor(afternoon)} 33.33%, ${colorFor(afternoon)} 66.66%, ${colorFor(night)} 66.66%, ${colorFor(night)} 100%)`;
                                                    })()
                                                }} />
                                                <span class="date-content">
                                                    <span class="date-label">{c.date.getDate() === 1 ? `${c.date.toLocaleDateString(undefined, { month: 'short' })} ${c.date.getDate()}` : c.date.getDate()}</span>
                                                    {isToday ? <span class="today-label">Today</span> : null}
                                                    {isPast ? (
                                                        <span class="unavailable-label">Past day</span>
                                                    ) : outOfRange ? (
                                                        <span class="unavailable-label">3-mo limit</span>
                                                    ) : anyAvailGlobally ? (
                                                        <span class="avail-label">{availCount} {plural} available</span>
                                                    ) : (
                                                        <span class="unavailable-label">No cooks available</span>
                                                    )}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                                {pool.value.length === 0 ? (
                                    <div class="empty-hint">Add cookss in Pool to see availability on the calendar.</div>
                                ) : null}
                            </div>
                        </div>

                        {/* Mobile calendar - toggled visibility */}
                        <div class={`mobile-only ${showCalendarMobile.value ? '' : 'is-hidden'}`}>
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
                                <div class="calendar-grid">
                                    {monthCells.map((c) => {
                                        const isSelected = selectedDates.value.includes(c.iso);
                                        const cooksIds = cooksList().map((s) => s.id);
                                        const availCount = cooksIds.filter((id) => !hasConfirmedBooking(id, c.iso)).length;
                                        const anyAvailGlobally = availCount > 0;
                                        const isPast = c.iso < todayIso;
                                        const isToday = c.iso === todayIso;
                                        const outOfRange = c.iso > maxIso;
                                        const isUnavailable = isPast || outOfRange || !anyAvailGlobally;
                                        const plural = availCount === 1 ? 'cooks' : 'cookss';
                                        return (
                                            <button
                                                key={c.iso}
                                                disabled={isPast || outOfRange}
                                                class={`date-button ${isSelected ? 'selected' : isUnavailable ? 'unavailable' : ''} ${c.inMonth ? '' : 'day-outside'}`}
                                                onClick$={() => { if (!isPast && !outOfRange) toggleDate$(c.iso); }}
                                            >
                                                <span class="avail-fill" style={{
                                                    background: ((): string => {
                                                        const day = new Date(c.iso + 'T00:00:00');
                                                        const dow = day.getDay();
                                                        const dayKey = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][dow];
                                                        let morning = false, afternoon = false, night = false;
                                                        for (const p of pool.value) {
                                                            const prof = dirMap.value[p.username] || {};
                                                            const weekly = prof.availabilitySegments || {};
                                                            const ov = (prof.availabilityOverridesSegments || {})[c.iso] || {};
                                                            const base = weekly[dayKey] || { morning: { enabled: false }, afternoon: { enabled: false }, night: { enabled: false } };
                                                            const m = { enabled: (ov.morning?.enabled ?? base.morning?.enabled ?? false) };
                                                            const a = { enabled: (ov.afternoon?.enabled ?? base.afternoon?.enabled ?? false) };
                                                            const n = { enabled: (ov.night?.enabled ?? base.night?.enabled ?? false) };
                                                            morning = morning || !!m.enabled;
                                                            afternoon = afternoon || !!a.enabled;
                                                            night = night || !!n.enabled;
                                                            if (morning && afternoon && night) break;
                                                        }
                                                        const colorFor = (en: boolean) => (en ? '#dcfce7' : '#fecaca');
                                                        if (pool.value.length === 0) return '#f3f4f6';
                                                        return `linear-gradient(to bottom, ${colorFor(morning)} 0%, ${colorFor(morning)} 33.33%, ${colorFor(afternoon)} 33.33%, ${colorFor(afternoon)} 66.66%, ${colorFor(night)} 66.66%, ${colorFor(night)} 100%)`;
                                                    })()
                                                }} />
                                                <span class="date-content">
                                                    <span class="date-label">{c.date.getDate() === 1 ? `${c.date.toLocaleDateString(undefined, { month: 'short' })} ${c.date.getDate()}` : c.date.getDate()}</span>
                                                    {isToday ? <span class="today-label">Today</span> : null}
                                                    {isPast ? (
                                                        <span class="unavailable-label">Past day</span>
                                                    ) : outOfRange ? (
                                                        <span class="unavailable-label">3-mo limit</span>
                                                    ) : anyAvailGlobally ? (
                                                        <span class="avail-label">{availCount} {plural} available</span>
                                                    ) : (
                                                        <span class="unavailable-label">No cooks available</span>
                                                    )}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                                {pool.value.length === 0 ? (
                                    <div class="empty-hint">Add cookss in Pool to see availability on the calendar.</div>
                                ) : null}
                            </div>
                        </div>

                        {/* Summary moved to sidebar */}
                    </div>

                    {/* Sidebar (right) */}
                    <aside class="sidebar">
                        <div class="summary-section border rounded-lg p-4 bg-white">
                            <h3 class="summary-title font-semibold mb-2">Your selection</h3>
                            <div class="summary-content text-sm text-gray-700">
                                <div class="summary-item">cookss selected: {Object.values(enabledcookss.value).filter(Boolean).length}</div>
                                <div class="summary-item mt-1">Date: {selectedDates.value.length ? fmtHuman(selectedDates.value[0]) : <em class="summary-placeholder text-gray-500">none</em>}</div>
                            </div>
                            <div class="time-controls">
                                <div class="time-field">
                                    <label for="start-time">Start</label>
                                    <input
                                        id="start-time"
                                        class="time-input"
                                        type="time" step={900}
                                        value={startTime.value}
                                        onChange$={$((ev) => {
                                            const t = (ev.target as HTMLInputElement).value;
                                            startTime.value = t;
                                        })}
                                    />
                                </div>
                                <div class="time-field">
                                    <label for="end-time">End</label>
                                    <input
                                        id="end-time"
                                        class="time-input"
                                        type="time" step={900}
                                        value={endTime.value}
                                        onChange$={$((ev) => {
                                            const t = (ev.target as HTMLInputElement).value;
                                            endTime.value = t;
                                        })}
                                    />
                                </div>
                                {endTime.value <= startTime.value ? (
                                    <span class="time-error">End must be after start.</span>
                                ) : null}
                            </div>
                            <div class="action-buttons mt-4 flex gap-2">
                                <button
                                    class="primary-button px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                                    disabled={Object.values(enabledcookss.value).every((v) => !v) || selectedDates.value.length === 0 || endTime.value <= startTime.value}
                                    onClick$={$(() => {
                                        if (Object.values(enabledcookss.value).every((v) => !v)) return;
                                        if (selectedDates.value.length === 0) return;
                                        if (endTime.value <= startTime.value) return;
                                        const iso = selectedDates.value[0];
                                        const cooksIds = Object.keys(enabledcookss.value).filter((id) => enabledcookss.value[id]);
                                        pendingConfirm.value = { iso, start: startTime.value, end: endTime.value, cooksIds };
                                    })}
                                >
                                    Request booking
                                </button>
                                <button
                                    class="secondary-button px-4 py-2 bg-gray-100 text-gray-800 rounded hover:bg-gray-200"
                                    onClick$={$(() => { selectedDates.value = []; })}
                                >
                                    Clear dates
                                </button>
                                <button
                                    class="secondary-button px-4 py-2 bg-gray-100 text-gray-800 rounded hover:bg-gray-200"
                                    onClick$={$(() => { const ids = pool.value.map((p) => p.username); enabledcookss.value = Object.fromEntries(ids.map((id) => [id, true])); })}
                                >
                                    Select all cookss
                                </button>
                                <button
                                    class="secondary-button px-4 py-2 bg-gray-100 text-gray-800 rounded hover:bg-gray-200"
                                    onClick$={$(() => { const ids = pool.value.map((p) => p.username); enabledcookss.value = Object.fromEntries(ids.map((id) => [id, false])); })}
                                >
                                    Select none
                                </button>
                            </div>
                            {submitted.value ? (
                                <div class="submission-result mt-3 text-sm text-gray-800">{submitted.value}</div>
                            ) : null}
                            {pendingConfirm.value ? (
                                <div class="confirm mt-3">
                                    <div class="confirm-title">Confirm request</div>
                                    <div class="confirm-body">
                                        <div>
                                            <strong>Date:</strong> {fmtHuman(pendingConfirm.value.iso)}
                                        </div>
                                        <div>
                                            <strong>Time:</strong> {pendingConfirm.value.start}
                                            {'  '}
                                            {pendingConfirm.value.end}
                                        </div>
                                        {(() => {
                                            // Compute contact order (selected cookss in pool order) and contact times
                                            const order = pool.value.map((p) => p.username);
                                            const selected = pendingConfirm.value!.cooksIds.filter((id) => order.includes(id));
                                            const ordered = order.filter((id) => selected.includes(id));
                                            const nameMap: Record<string, string> = Object.fromEntries(
                                                pool.value.map((p) => {
                                                    const prof = dirMap.value[p.username] || {};
                                                    const nm = prof.fullName || p.username;
                                                    return [p.username, nm] as const;
                                                })
                                            );
                                            const base = new Date();
                                            const fmt = (d: Date) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
                                            return (
                                                <div>
                                                    <div><strong>cookss:</strong> {ordered.length} <span class="muted">(stagger {contactIntervalMin.value} min)</span></div>
                                                    <ul style={{ listStyle: 'none', padding: 0, margin: '0.25rem 0 0', display: 'grid', gap: '0.125rem' }}>
                                                        {ordered.map((id, idx) => {
                                                            const t = new Date(base);
                                                            t.setMinutes(t.getMinutes() + idx * contactIntervalMin.value);
                                                            return (
                                                                <li key={`sel-${id}`}>
                                                                    <span class="confirm-names">{nameMap[id] || id}</span> — <span class="muted">Contact at {fmt(t)}</span>
                                                                </li>
                                                            );
                                                        })}
                                                    </ul>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                    <div class="confirm-actions">
                                        <button class="secondary-button" onClick$={$(() => { pendingConfirm.value = null; })}>Cancel</button>
                                        <button class="primary-button" onClick$={$(() => { pendingConfirm.value = null; request$(); })}>Confirm</button>
                                    </div>
                                </div>
                            ) : null}
                            {requests.value.length ? (
                                <div class="mt-4">
                                    <h4 class="font-medium mb-1">Submitted requests</h4>
                                    <ul class="list-disc pl-5 text-sm text-gray-700">
                                        {requests.value.map((r, idx) => {
                                            const s = cooksList().find((b) => b.id === r.cooksId);
                                            return <li key={`${r.cooksId}-${r.date}-${idx}`}>{fmtHuman(r.date)} {r.startTime}–{r.endTime} — {s ? s.name : r.cooksId}</li>;
                                        })}
                                    </ul>
                                </div>
                            ) : null}
                        </div>

                        <div class="sidebar-title" style={{ marginTop: '0.75rem' }}>My cookss</div>
                        <div class="stagger-control">
                            <label class="muted">Contact stagger
                                <select value={String(contactIntervalMin.value)} onChange$={$((ev) => {
                                    const v = parseInt((ev.target as HTMLSelectElement).value, 10);
                                    if (!isNaN(v)) {
                                        contactIntervalMin.value = v;
                                        try { localStorage.setItem('pool.contactIntervalMin', String(v)); } catch { /* ignore */ }
                                    }
                                })}>
                                    {[0, 5, 10, 15, 20, 30].map((m) => (<option key={`stg-${m}`} value={String(m)}>{`${m} min`}</option>))}
                                </select>
                            </label>
                        </div>
                        <div class="space-y-2">
                            {cooksList().map((b, idx) => {
                                const checked = !!enabledcookss.value[b.id];
                                const isDisabled = selectedDates.value.length > 0 && selectedDates.value.every((iso) =>
                                    bookings.value.some((bk) => bk.cooksId === b.id && bk.date === iso && bk.status === 'Confirmed')
                                );
                                return (
                                    <label key={b.id} class={`cooks-item ${isDisabled ? 'opacity-50' : ''}`} data-id={b.id}
                                        draggable
                                        onDragStart$={$(() => { dragIndex.value = idx; })}
                                        onDragOver$={$((ev) => { (ev as unknown as DragEvent).preventDefault(); })}
                                        onDragEnter$={$(() => {
                                            const el = document.querySelector(`label.cooks-item[data-id="${b.id}"]`);
                                            if (el) el.classList.add('drop-before');
                                        })}
                                        onDragLeave$={$(() => {
                                            const el = document.querySelector(`label.cooks-item[data-id="${b.id}"]`);
                                            if (el) el.classList.remove('drop-before');
                                        })}
                                        onDrop$={$(() => {
                                            const from = dragIndex.value;
                                            const to = idx;
                                            if (from === null || from === to) return;
                                            const next = [...pool.value];
                                            const [moved] = next.splice(from, 1);
                                            next.splice(to, 0, moved);
                                            pool.value = next;
                                            dragIndex.value = null;
                                            try { localStorage.setItem('my.pool', JSON.stringify(next)); } catch { /* ignore */ }
                                            const el = document.querySelector(`label.cooks-item[data-id="${b.id}"]`);
                                            if (el) el.classList.remove('drop-before');
                                        })}
                                    >
                                        <span class="drag-handle" title="Drag to reorder" draggable onDragStart$={$(() => { dragIndex.value = idx; })}>≡</span>
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            disabled={isDisabled}
                                            data-id={b.id}
                                            onChange$={$((ev) => {
                                                const id = (ev.target as HTMLInputElement).dataset.id as string | undefined;
                                                if (!id) return;
                                                const curr = !!enabledcookss.value[id];
                                                enabledcookss.value = { ...enabledcookss.value, [id]: !curr };
                                            })}
                                        />
                                        <span class="cooks-name">{b.name}</span>
                                        <span class="cooks-rate text-sm text-gray-600">— ${b.ratePerHour}/hr • {Array.from({ length: b.rating }).map(() => '⭐').join('')}</span>
                                        {selectedDates.value.length > 0 ? (
                                            <span class="cooks-times">
                                                {(() => {
                                                    const iso = selectedDates.value[0];
                                                    const label = new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                                                    const booked = bookings.value.some((bk) => bk.cooksId === b.id && bk.date === iso && bk.status === 'Confirmed');
                                                    return `${label}: ${booked ? 'Booked' : `${startTime.value}–${endTime.value}`}`;
                                                })()}
                                            </span>
                                        ) : null}
                                    </label>
                                );
                            })}
                            {/* Drop at end zone */}
                            <div class="drop-zone-end" onDragOver$={$((ev) => { (ev as unknown as DragEvent).preventDefault(); })} onDrop$={$(() => {
                                const from = dragIndex.value;
                                if (from === null) return;
                                const next = [...pool.value];
                                const [moved] = next.splice(from, 1);
                                next.push(moved);
                                pool.value = next; dragIndex.value = null;
                                try { localStorage.setItem('my.pool', JSON.stringify(next)); } catch { /* ignore */ }
                            })}></div>
                        </div>
                    </aside>
                </div>
            </div>
        </section>
    );
});




// import { component$, useSignal, $ } from '@builder.io/qwik';

// // Types
// type ISODate = string;

// interface cookingter {
//     id: string;
//     name: string;
//     ratePerHour: number;
//     rating: number; // 1..5
//     about: string;
//     available: ISODate[]; // ISO yyyy-mm-dd
// }

// // Helpers
// function nextDays(n: number): ISODate[] {
//     const out: ISODate[] = [];
//     const base = new Date();
//     base.setHours(0, 0, 0, 0);
//     for (let i = 0; i < n; i++) {
//         const d = new Date(base);
//         d.setDate(base.getDate() + i);
//         out.push(d.toISOString().slice(0, 10)); // yyyy-mm-dd
//     }
//     return out;
// }

// const allDays = nextDays(21);

// const cookingters: cookingter[] = [
//     {
//         id: 'mia',
//         name: 'Mia Carter',
//         ratePerHour: 22,
//         rating: 5,
//         about: 'Get it done ',
//         available: allDays.filter((_, i) => i % 2 === 0), // every other day
//     },
//     {
//         id: 'leo',
//         name: 'Leo Nguyen',
//         ratePerHour: 18,
//         rating: 4,
//         about: 'Get it done ',
//         available: allDays.filter((d) => [1, 2, 5].includes(new Date(d).getDay())), // Mon, Tue, Fri
//     },
//     {
//         id: 'sara',
//         name: 'Sara Patel',
//         ratePerHour: 20,
//         rating: 5,
//         about: 'Get it done ',
//         available: allDays.filter((d) => [0, 6].includes(new Date(d).getDay())), // Sat/Sun
//     },
// ];

// function fmtHuman(d: ISODate) {
//     const dd = new Date(d + 'T00:00:00');
//     return dd.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
// }

// export default component$(() => {
//     const days = useSignal<ISODate[]>(nextDays(14));
//     const selectedcooksId = useSignal<string | null>(null);
//     const selectedDates = useSignal<ISODate[]>([]);
//     const submitted = useSignal<string | null>(null);

//     const selectcooks$ = $((id: string) => {
//         submitted.value = null;
//         selectedcooksId.value = id;
//     });

//     const toggleDate$ = $((d: ISODate) => {
//         submitted.value = null;
//         const set = new Set(selectedDates.value);
//         if (set.has(d)) {
//             set.delete(d);
//         } else {
//             set.add(d);
//         }
//         selectedDates.value = Array.from(set).sort();
//     });

//     const request$ = $(() => {
//         const cooks = cookingters.find((b) => b.id === selectedcooksId.value);
//         if (!cooks) {
//             submitted.value = 'Please select a cookingter.';
//             return;
//         }
//         if (selectedDates.value.length === 0) {
//             submitted.value = 'Please select one or more dates.';
//             return;
//         }
//         const available = selectedDates.value.filter((d) => cooks.available.includes(d));
//         const unavailable = selectedDates.value.filter((d) => !cooks.available.includes(d));
//         submitted.value =
//             `Requested ${cooks.name} for ${available.length} date(s): ${available.map(fmtHuman).join(', ')}` +
//             (unavailable.length ? ` (not available on: ${unavailable.map(fmtHuman).join(', ')})` : '');
//     });

//     const cooks = () => cookingters.find((b) => b.id === selectedcooksId.value) || null;

//     return (
//         <section class="py-8 px-4 flex justify-center">
//             <div class="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
//                 {/* cookingters list */}
//                 <div class="lg:col-span-1 space-y-3">
//                     <h2 class="text-xl font-semibold">Choose a cookingter</h2>
//                     {cookingters.map((b) => {
//                         const isSel = selectedcooksId.value === b.id;
//                         return (
//                             <button
//                                 key={b.id}
//                                 class={`w-full text-left border rounded-lg p-4 transition ${isSel ? 'border-blue-600 ring-2 ring-blue-200 bg-blue-50' : 'border-gray-200 bg-white hover:bg-gray-50'
//                                     }`}
//                                 onClick$={() => selectcooks$(b.id)}
//                             >
//                                 <div class="flex items-center justify-between">
//                                     <div class="font-medium">{b.name}</div>
//                                     <div class="text-sm text-gray-600">${b.ratePerHour}/hr • {Array.from({ length: b.rating }).map(() => '⭐').join('')}</div>
//                                 </div>
//                                 <div class="text-sm text-gray-600 mt-1">{b.about}</div>
//                                 <div class="text-xs text-gray-500 mt-2">
//                                     Available next 3 weeks: {b.available.length} day(s)
//                                 </div>
//                             </button>
//                         );
//                     })}
//                 </div>

//                 {/* Date selector */}
//                 <div class="lg:col-span-2">
//                     <h2 class="text-xl font-semibold mb-3">Select dates</h2>
//                     <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-2">
//                         {days.value.map((d) => {
//                             const isSelected = selectedDates.value.includes(d);
//                             const currentcooks = cooks();
//                             const isAvail = currentcooks ? currentcooks.available.includes(d) : true;
//                             return (
//                                 <button
//                                     key={d}
//                                     class={`border rounded px-3 py-2 text-sm transition ${isSelected
//                                         ? 'bg-blue-600 text-white border-blue-600'
//                                         : isAvail
//                                             ? 'bg-white hover:bg-gray-50 border-gray-200'
//                                             : 'bg-gray-100 text-gray-400 border-gray-200'
//                                         }`}
//                                     onClick$={() => toggleDate$(d)}
//                                 >
//                                     <div class="font-medium">{fmtHuman(d)}</div>
//                                     {!isAvail ? <div class="text-[11px]">Unavailable</div> : null}
//                                 </button>
//                             );
//                         })}
//                     </div>

//                     {/* Summary and submit */}
//                     <div class="mt-6 border rounded-lg p-4 bg-white">
//                         <h3 class="font-semibold mb-2">Your selection</h3>
//                         <div class="text-sm text-gray-700">
//                             <div>cookingter: {cooks() ? cooks()!.name : <em class="text-gray-500">none</em>}</div>
//                             <div class="mt-1">
//                                 Dates: {selectedDates.value.length ? selectedDates.value.map(fmtHuman).join(', ') : <em class="text-gray-500">none</em>}
//                             </div>
//                         </div>
//                         <div class="mt-4 flex gap-2">
//                             <button
//                                 class="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
//                                 disabled={!cooks() || selectedDates.value.length === 0}
//                                 onClick$={request$}
//                             >
//                                 Request booking
//                             </button>
//                             <button
//                                 class="px-4 py-2 bg-gray-100 text-gray-800 rounded hover:bg-gray-200"
//                                 onClick$={$(() => {
//                                     selectedDates.value = [];
//                                 })}
//                             >
//                                 Clear dates
//                             </button>
//                         </div>
//                         {submitted.value ? (
//                             <div class="mt-3 text-sm text-gray-800">{submitted.value}</div>
//                         ) : null}
//                     </div>
//                 </div>
//             </div>
//         </section>
//     );
// });
