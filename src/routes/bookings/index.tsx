import { component$, useSignal, useVisibleTask$, useStyles$, $ } from '@qwik.dev/core';
import styles from './index.scss?inline';
import { BookingRow } from '../../components/BookingRow';

interface Booking {
    date: string; // ISO yyyy-mm-dd
    cooksId: string;
    cooksName: string;
    startTime: string; // HH:mm
    endTime: string;   // HH:mm
    status: 'Requested' | 'Confirmed' | 'Declined' | 'Cancelled' | 'Archived';
    createdAt: string; // ISO
    cancelReason?: string;
    groupId?: string; // bookings grouped by id (fake/grouped client request)
    rescheduleRequest?: { date: string; startTime: string; endTime: string; note?: string };
}

function fmtHuman(d: string) {
    const dd = new Date(d + 'T00:00:00');
    return dd.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

const pad2 = (n: number) => String(n).padStart(2, '0');
function to12h(hhmm: string) {
    const [hh, mm] = hhmm.split(':').map((x) => parseInt(x, 10));
    if (isNaN(hh) || isNaN(mm)) return '—';
    const ampm = hh >= 12 ? 'PM' : 'AM';
    let h12 = hh % 12;
    if (h12 === 0) h12 = 12;
    return `${h12}:${pad2(mm)} ${ampm}`;
}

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
    // Let Google infer timezone from the browser; we supply UTC values
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${dates}&details=${details}`;
}

export default component$(() => {
    useStyles$(styles);
    const bookings = useSignal<Booking[]>([]);
    const openGroups = useSignal<Record<string, boolean>>({});
    const cancelKey = useSignal<string | null>(null);
    const cancelReason = useSignal('');
    const reschedKey = useSignal<string | null>(null);
    const reschedDate = useSignal('');
    const reschedStart = useSignal('');
    const reschedEnd = useSignal('');
    const reschedNote = useSignal('');
    const now = new Date();
    const todayIso = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    const month = useSignal<number>(now.getMonth()); // 0..11
    const year = useSignal<number>(now.getFullYear());
    const selectedDate = useSignal<string | null>(todayIso);
    const tab = useSignal<'calendar' | 'list'>('calendar');
    // Mobile calendar show/hide toggle
    const showCalendar = useSignal<boolean>(true);

    const save = $(() => {
        try {
            localStorage.setItem('bookings', JSON.stringify(bookings.value));
            try { window.dispatchEvent(new CustomEvent('bookings-changed')); } catch { /* ignore */ }
        } catch {
            /* ignore */
        }
    });

    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(() => {
        try {
            const raw = localStorage.getItem('bookings');
            const list: Booking[] = raw ? JSON.parse(raw) : [];
            // one-time migration: ensure groupId exists
            let migrated = false;
            for (const b of list) {
                if (!b.groupId) {
                    // Use createdAt as group key (requests created in the same submission share createdAt)
                    b.groupId = `grp_${(b.createdAt || '').replace(/\W/g, '')}`;
                    migrated = true;
                }
            }
            bookings.value = list;
            if (migrated) {
                try {
                    localStorage.setItem('bookings', JSON.stringify(bookings.value));
                    try { window.dispatchEvent(new CustomEvent('bookings-changed')); } catch { /* ignore */ }
                } catch { /* ignore */ }
            }
        } catch {
            bookings.value = [];
        }
    });

    // Calendar helpers
    function getMonthMatrix(y: number, m: number) {
        const first = new Date(y, m, 1);
        const startDow = first.getDay(); // 0..6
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

    const toggleGroup$ = $((gid: string) => {
        // Default-open: when undefined, consider it open
        const curOpen = openGroups.value[gid] !== false;
        openGroups.value = { ...openGroups.value, [gid]: !curOpen };
    });

    const dayList = (iso: string | null) => {
        if (!iso) return <div class="empty">Select a date to see bookings.</div>;
        const list = bookings.value.filter((b) => b.date === iso);
        if (list.length === 0) return <div class="empty">No bookings for this day.</div>;
        // group by groupId
        const groups: Record<string, Booking[]> = {};
        for (const b of list) {
            const gid = b.groupId || `grp_${(b.createdAt || '').replace(/\W/g, '')}`;
            groups[gid] = groups[gid] || [];
            groups[gid].push(b);
        }
        // If any booking in a group is confirmed, archive the rest
        Object.values(groups).forEach((items) => {
            const confirmedIdx = items.findIndex((b) => b.status === 'Confirmed');
            if (confirmedIdx !== -1) {
                items.forEach((b, idx) => {
                    if (idx !== confirmedIdx && b.status !== 'Cancelled') {
                        b.status = 'Archived';
                    }
                });
            }
        });
        const groupEntries = Object.entries(groups).sort((a, b) => {
            const aMin = a[1][0];
            const bMin = b[1][0];
            const byDate = aMin.date.localeCompare(bMin.date);
            return byDate || aMin.startTime.localeCompare(bMin.startTime);
        });
        return (
            <ul class="list">
                {groupEntries.map(([gid, items]) => {
                    const any = items[0];
                    const requestedCount = items.filter((x) => x.status === 'Requested').length;
                    const confirmedCount = items.filter((x) => x.status === 'Confirmed').length;
                    // Default-open when no explicit state is set
                    const isOpen = openGroups.value[gid] !== false;
                    return (
                        <li key={gid} class="card group-card">
                            <div class="group-header-row">
                                <div class="meta">
                                    <div class="times">{fmtHuman(any.date)} {to12h(any.startTime)}–{to12h(any.endTime)}</div>
                                    <div class="status">Booking ID: <span class="name">{gid}</span></div>
                                    <div class="chips" style={{ marginTop: '0.25rem' }}>
                                        {requestedCount > 0 ? <span class="chip requested">Requested {requestedCount}</span> : null}
                                        {confirmedCount > 0 ? <span class="chip confirmed">Confirmed {confirmedCount}</span> : null}
                                    </div>
                                </div>
                                <div class="actions">
                                    <button class="btn" onClick$={$(() => toggleGroup$(gid))} aria-expanded={isOpen ? 'true' : 'false'} aria-controls={`grp-${gid}`}>
                                        {isOpen ? '▴ Hide details' : '▾ Show details'}
                                    </button>
                                    <button class="btn danger" onClick$={$(() => {
                                        // Cancel every non-cancelled item in this group
                                        const reason = prompt(`Cancel entire booking '${gid}'? Optional reason:`) || '';
                                        bookings.value = bookings.value.map((x) => (
                                            (x.groupId || `grp_${(x.createdAt || '').replace(/\W/g, '')}`) === gid && x.status !== 'Cancelled'
                                                ? { ...x, status: 'Cancelled', cancelReason: reason || 'No reason provided' }
                                                : x
                                        ));
                                        save();
                                    })}>
                                        Cancel booking
                                    </button>
                                </div>
                            </div>
                            {isOpen ? (
                                <ul id={`grp-${gid}`} class="day-bookings" style={{ marginTop: '0.5rem' }}>
                                    {items.map((b, idx) => {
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
                                                {b.status !== 'Cancelled' && b.status !== 'Archived' && cancelKey.value !== keyStr && (
                                                    <button class="btn danger" onClick$={$(() => { cancelKey.value = keyStr; cancelReason.value = ''; })}>
                                                        Cancel
                                                    </button>
                                                )}
                                            </>
                                        );
                                        const cancelBox = cancelKey.value === keyStr && (
                                            <div class="cancel-box" style={{ gridColumn: '1 / -1' }}>
                                                <label class="cancel-label" for={`reason-${idx}`}>Reason for cancellation</label>
                                                <textarea id={`reason-${idx}`} class="cancel-input" rows={2} value={cancelReason.value} onInput$={(ev, el) => (cancelReason.value = el.value)} />
                                                <div class="cancel-actions">
                                                    <button class="btn danger" onClick$={$(() => {
                                                        const k = keyStr;
                                                        bookings.value = bookings.value.map((x) => (
                                                            `${x.groupId || 'nogrp'}|${x.cooksId}|${x.date}|${x.startTime}|${x.endTime}` === k
                                                                ? { ...x, status: 'Cancelled', cancelReason: cancelReason.value || 'No reason provided' }
                                                                : x
                                                        ));
                                                        cancelKey.value = null;
                                                        cancelReason.value = '';
                                                        save();
                                                    })}>
                                                        Confirm cancel
                                                    </button>
                                                    <button class="btn" onClick$={$(() => { cancelKey.value = null; cancelReason.value = ''; })}>Keep booking</button>
                                                </div>
                                            </div>
                                        );
                                        return (
                                            <BookingRow
                                                key={keyStr}
                                                cooksName={b.cooksName}
                                                status={b.status}
                                                rescheduleRequest={b.rescheduleRequest}
                                                actions={actions}
                                                cancelBox={cancelBox}
                                            />
                                        );
                                    })}
                                </ul>
                            ) : null}
                        </li>
                    );
                })}
            </ul>
        );
    };

    return (
        <section class="bookings">
            <div class="container">
                <div class="header">
                    <h1 class="title">Your bookings</h1>
                </div>
                <div class="tabs">
                    <button class={`tab-button ${tab.value === 'calendar' ? 'active' : ''}`} onClick$={$(() => { tab.value = 'calendar'; })}>Calendar</button>
                    <button class={`tab-button ${tab.value === 'list' ? 'active' : ''}`} onClick$={$(() => { tab.value = 'list'; })}>List</button>
                </div>

                {tab.value === 'calendar' ? (
                    <div class="cal-split">
                        {showCalendar.value ? (
                            <div>
                                <div class="calendar-wrapper">
                                    <div class="calendar-header">
                                        <div class="month-title">{new Date(year.value, month.value).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</div>
                                        <div class="month-nav">
                                            <button class="nav-button" onClick$={prevMonth$}>Prev</button>
                                            <button class="nav-button" onClick$={nextMonth$}>Next</button>
                                        </div>
                                    </div>
                                    <div class="mobile-controls">
                                        <button class="btn" onClick$={$(() => { showCalendar.value = !showCalendar.value; })}>
                                            {showCalendar.value ? 'Hide calendar' : 'Show calendar'}
                                        </button>
                                    </div>
                                    <div class="weekday-headers">
                                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => (
                                            <div key={w} class="weekday-header">{w}</div>
                                        ))}
                                    </div>
                                    <div class="calendar-grid">
                                        {monthCells.map((c) => {
                                            const isSelected = selectedDate.value === c.iso;
                                            const isPast = c.iso < todayIso;
                                            const isToday = c.iso === todayIso;
                                            const reqCount = bookings.value.filter((b) => b.status === 'Requested' && b.date === c.iso).length;
                                            const confCount = bookings.value.filter((b) => b.status === 'Confirmed' && b.date === c.iso).length;
                                            const total = reqCount + confCount;
                                            const unavailable = isPast && total === 0;
                                            return (
                                                <button
                                                    key={c.iso}
                                                    class={`date-button ${isSelected ? 'selected' : ''} ${unavailable ? 'unavailable' : ''} ${c.inMonth ? '' : 'day-outside'}`}
                                                    onClick$={$(() => { selectedDate.value = isSelected ? null : c.iso; })}
                                                >
                                                    <span class="date-content">
                                                        <span class="date-label">{c.date.getDate() === 1 ? `${c.date.toLocaleDateString(undefined, { month: 'short' })} ${c.date.getDate()}` : c.date.getDate()}</span>
                                                        {isToday ? <span class="today-label">Today</span> : null}
                                                        {(reqCount > 0 || confCount > 0) ? (
                                                            <span class="chips">
                                                                {reqCount > 0 ? <span class="chip requested">Requested {reqCount}</span> : null}
                                                                {confCount > 0 ? <span class="chip confirmed">Confirmed {confCount}</span> : null}
                                                            </span>
                                                        ) : isPast ? (
                                                            <span class="unavailable-label">No activity</span>
                                                        ) : (
                                                            <span class="unavailable-label">—</span>
                                                        )}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <div class="calendar-filter-info">
                                        {selectedDate.value ? (
                                            <button class="clear-filter" onClick$={$(() => { selectedDate.value = null; })}>
                                                {(() => {
                                                    const iso = selectedDate.value as string;
                                                    const dd = new Date(iso + 'T00:00:00');
                                                    const label = dd.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
                                                    return `Clear filter • ${label}`;
                                                })()}
                                            </button>
                                        ) : (
                                            <span class="muted">Click a date to see bookings on the right</span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div>
                                <div class="mobile-controls">
                                    <button class="btn" onClick$={$(() => { showCalendar.value = !showCalendar.value; })}>
                                        {showCalendar.value ? 'Hide calendar' : 'Show calendar'}
                                    </button>
                                </div>
                            </div>
                        )}
                        <aside class="day-panel">
                            <h3 class="subtitle" style={{ marginBottom: '0.5rem' }}>
                                {selectedDate.value ? fmtHuman(selectedDate.value) : 'Day details'}
                            </h3>
                            {dayList(selectedDate.value)}
                        </aside>
                    </div>
                ) : null}

                {tab.value === 'list' ? (
                    (() => {
                        const data = selectedDate.value ? bookings.value.filter((b) => b.date === selectedDate.value) : bookings.value;
                        if (data.length === 0) return <p class="empty">No bookings yet.</p>;
                        const groups: Record<string, Booking[]> = {};
                        for (const b of data) {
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
                            <ul class="list">
                                {groupEntries.map(([gid, items]) => {
                                    const any = items[0];
                                    const requestedCount = items.filter((x) => x.status === 'Requested').length;
                                    const confirmedCount = items.filter((x) => x.status === 'Confirmed').length;
                                    // Default-open when no explicit state is set
                                    const isOpen = openGroups.value[gid] !== false;
                                    return (
                                        <li key={gid} class="card group-card">
                                            <div class="group-header-row">
                                                <div class="meta">
                                                    <div class="times">{fmtHuman(any.date)} {to12h(any.startTime)}–{to12h(any.endTime)}</div>
                                                    <div class="status">Booking ID: <span class="name">{gid}</span></div>
                                                    <div class="chips" style={{ marginTop: '0.25rem' }}>
                                                        {requestedCount > 0 ? <span class="chip requested">Requested {requestedCount}</span> : null}
                                                        {confirmedCount > 0 ? <span class="chip confirmed">Confirmed {confirmedCount}</span> : null}
                                                    </div>
                                                </div>
                                                <div class="actions">
                                                    <button class="btn" onClick$={$(() => toggleGroup$(gid))} aria-expanded={isOpen ? 'true' : 'false'} aria-controls={`grp-${gid}`}>
                                                        {isOpen ? '▴ Hide details' : '▾ Show details'}
                                                    </button>
                                                    <button class="btn danger" onClick$={$(() => {
                                                        const reason = prompt(`Cancel entire booking '${gid}'? Optional reason:`) || '';
                                                        bookings.value = bookings.value.map((x) => (
                                                            (x.groupId || `grp_${(x.createdAt || '').replace(/\W/g, '')}`) === gid && x.status !== 'Cancelled'
                                                                ? { ...x, status: 'Cancelled', cancelReason: reason || 'No reason provided' }
                                                                : x
                                                        ));
                                                        save();
                                                    })}>
                                                        Cancel booking
                                                    </button>
                                                </div>
                                            </div>
                                            {isOpen ? (
                                                <ul id={`grp-${gid}`} class="day-bookings" style={{ marginTop: '0.5rem' }}>
                                                    {items.map((b, idx) => {
                                                        const keyStr = `${b.groupId || 'nogrp'}|${b.cooksId}|${b.date}|${b.startTime}|${b.endTime}`;
                                                        return (
                                                            <li key={keyStr} class="day-booking-row">
                                                                <span class="t">{to12h(b.startTime)}–{to12h(b.endTime)}</span>
                                                                <span class="n">{b.cooksName} {b.rescheduleRequest ? <span class="badge reschedule">Reschedule requested</span> : null}</span>
                                                                <span class={`s ${b.status.toLowerCase()}`}>{b.status}</span>
                                                                <span class="actions" style={{ justifySelf: 'end' }}>
                                                                    {b.status !== 'Cancelled' && (
                                                                        <>
                                                                            <a class="btn" href={buildGoogleCalUrl(b)} target="_blank" rel="noopener noreferrer">Google</a>
                                                                            <a class="btn" href={buildIcs(b)} download={`notworking-${b.date}-${b.cooksId}.ics`}>
                                                                                Apple
                                                                            </a>
                                                                        </>
                                                                    )}
                                                                    {b.status !== 'Cancelled' && reschedKey.value !== keyStr && (
                                                                        <button class="btn" onClick$={$(() => {
                                                                            reschedKey.value = keyStr;
                                                                            reschedDate.value = b.date;
                                                                            reschedStart.value = b.startTime;
                                                                            reschedEnd.value = b.endTime;
                                                                            reschedNote.value = '';
                                                                        })}>Reschedule</button>
                                                                    )}
                                                                    {b.status !== 'Cancelled' && cancelKey.value !== keyStr && (
                                                                        <button class="btn danger" onClick$={$(() => { cancelKey.value = keyStr; cancelReason.value = ''; })}>
                                                                            Cancel
                                                                        </button>
                                                                    )}
                                                                    {reschedKey.value === keyStr && (
                                                                        <div class="resched-box" style={{ gridColumn: '1 / -1', marginTop: '0.5rem' }}>
                                                                            <div class="resched-grid" style={{ display: 'grid', gap: '0.375rem', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                                                                                <label class="resched-label" style={{ gridColumn: '1 / -1' }}>Suggest new time</label>
                                                                                <input class="resched-input" type="date" value={reschedDate.value} onInput$={(ev, el) => (reschedDate.value = el.value)} />
                                                                                <input class="resched-input" type="time" step={900} value={reschedStart.value} onInput$={(ev, el) => (reschedStart.value = el.value)} />
                                                                                <input class="resched-input" type="time" step={900} value={reschedEnd.value} onInput$={(ev, el) => (reschedEnd.value = el.value)} />
                                                                            </div>
                                                                            <label class="resched-label" style={{ marginTop: '0.375rem' }}>Note (optional)</label>
                                                                            <textarea class="resched-input" rows={2} value={reschedNote.value} onInput$={(ev, el) => (reschedNote.value = el.value)} />
                                                                            <div class="resched-actions" style={{ display: 'flex', gap: '0.5rem', marginTop: '0.375rem' }}>
                                                                                <button class="btn" onClick$={$(() => {
                                                                                    const k = keyStr;
                                                                                    bookings.value = bookings.value.map((x) => (
                                                                                        `${x.groupId || 'nogrp'}|${x.cooksId}|${x.date}|${x.startTime}|${x.endTime}` === k
                                                                                            ? { ...x, rescheduleRequest: { date: reschedDate.value, startTime: reschedStart.value, endTime: reschedEnd.value, note: reschedNote.value || undefined } }
                                                                                            : x
                                                                                    ));
                                                                                    reschedKey.value = null;
                                                                                    save();
                                                                                })}>Send request</button>
                                                                                <button class="btn" onClick$={$(() => { reschedKey.value = null; })}>Cancel</button>
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </span>
                                                                {cancelKey.value === keyStr && (
                                                                    <div class="cancel-box" style={{ gridColumn: '1 / -1' }}>
                                                                        <label class="cancel-label" for={`reason-${idx}`}>Reason for cancellation</label>
                                                                        <textarea id={`reason-${idx}`} class="cancel-input" rows={2} value={cancelReason.value} onInput$={(ev, el) => (cancelReason.value = el.value)} />
                                                                        <div class="cancel-actions">
                                                                            <button class="btn danger" onClick$={$(() => {
                                                                                const k = keyStr;
                                                                                bookings.value = bookings.value.map((x) => (
                                                                                    `${x.groupId || 'nogrp'}|${x.cooksId}|${x.date}|${x.startTime}|${x.endTime}` === k
                                                                                        ? { ...x, status: 'Cancelled', cancelReason: cancelReason.value || 'No reason provided' }
                                                                                        : x
                                                                                ));
                                                                                cancelKey.value = null;
                                                                                cancelReason.value = '';
                                                                                save();
                                                                            })}>
                                                                                Confirm cancel
                                                                            </button>
                                                                            <button class="btn" onClick$={$(() => { cancelKey.value = null; cancelReason.value = ''; })}>Keep booking</button>
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </li>
                                                        );
                                                    })}
                                                </ul>
                                            ) : null}
                                        </li>
                                    );
                                })}
                            </ul>
                        );
                    })()
                ) : null}
            </div>
        </section>
    );
});
