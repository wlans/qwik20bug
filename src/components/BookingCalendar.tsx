import { component$, } from '@qwik.dev/core';

export interface CalendarCell {
    iso: string;
    date: Date;
    inMonth: boolean;
}

export interface BookingCalendarProps {
    year: number;
    month: number;
    todayIso: string;
    monthCells: CalendarCell[];
    selectedDate: string | null;
    // Must be a Qwik $ event handler: const onSelectDate = $((ev, el) => { ... })
    onSelectDate: any;
    bookings: Array<{ status: string; date: string }>;
}

export const BookingCalendar = component$<BookingCalendarProps>(({ year, month, todayIso, monthCells, selectedDate, onSelectDate, bookings }) => {

    return (
        <div class="calendar-wrapper">
            <div class="calendar-header">
                <div class="month-title">{new Date(year, month).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</div>
            </div>
            <div class="weekday-headers">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((w) => (
                    <div key={w} class="weekday-header">{w}</div>
                ))}
            </div>
            <div class="calendar-grid">
                {monthCells.map((c) => {
                    const isSelected = selectedDate === c.iso;
                    const isPast = c.iso < todayIso;
                    const isToday = c.iso === todayIso;
                    const reqCount = bookings.filter((b) => b.status === "Requested" && b.date === c.iso).length;
                    const confCount = bookings.filter((b) => b.status === "Confirmed" && b.date === c.iso).length;
                    const total = reqCount + confCount;
                    const unavailable = isPast && total === 0;
                    return (
                        <button
                            key={c.iso}
                            class={`date-button ${isSelected ? "selected" : ""} ${unavailable ? "unavailable" : ""} ${c.inMonth ? "" : "day-outside"}`}
                            onClick$={onSelectDate}
                            data-iso={isSelected ? '' : c.iso}
                            disabled={false}
                        >
                            <span class="date-content">
                                <span class="date-label">{c.date.getDate() === 1 ? `${c.date.toLocaleDateString(undefined, { month: "short" })} ${c.date.getDate()}` : c.date.getDate()}</span>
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
                {selectedDate ? (
                    <button class="clear-filter" onClick$={onSelectDate} data-iso="">
                        {(() => {
                            const iso = selectedDate as string;
                            const dd = new Date(iso + "T00:00:00");
                            const label = dd.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
                            return `Clear filter • ${label}`;
                        })()}
                    </button>
                ) : (
                    <span class="muted">Click a date to see bookings on the right</span>
                )}
            </div>
        </div>
    );
});
