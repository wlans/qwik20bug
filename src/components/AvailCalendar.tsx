import { $, component$, useStylesScoped$ } from "@qwik.dev/core";
import styles from '../routes/manage/index.scss?inline';
import type { DayKey, SegmentKey } from "../routes/manage/index";

interface AvailCalendarProps {
    monthCells: Array<{ date: Date; iso: string; inMonth: boolean }>;
    todayIso: string;
    selectedDate: any;
    days: DayKey[];
    bookings: any;
    onDateClick$: any;
    editSelected: any;
    weekly: any;
    overridesSeg: any;
}

export const AvailCalendar = component$((props: AvailCalendarProps) => {
    useStylesScoped$(styles);
    const {
        monthCells,
        todayIso,
        selectedDate,
        days,
        bookings,
        onDateClick$,
        editSelected,
        weekly,
        overridesSeg,
    } = props;

    return (
        <div class="calendar-grid">
            {monthCells.map((c) => {
                const isSelected = selectedDate.value === c.iso;
                const isEditSelected = editSelected.value.includes(c.iso);
                const isPast = c.iso < todayIso;
                const isToday = c.iso === todayIso;
                const reqCount = bookings.value.filter((b: any) => b.status === "Requested" && b.date === c.iso).length;
                const confCount = bookings.value.filter((b: any) => b.status === "Confirmed" && b.date === c.iso).length;
                const total = reqCount + confCount;
                const unavailable = isPast && total === 0;
                const d = new Date(c.iso + "T00:00:00");
                const dow = days[d.getDay()];
                const baseSeg = weekly.value[dow];
                const ovSeg = overridesSeg.value[c.iso] as Partial<Record<SegmentKey, any>> | undefined;
                const merged = {
                    morning: { ...baseSeg.morning, ...(ovSeg?.morning || {}) },
                    afternoon: { ...baseSeg.afternoon, ...(ovSeg?.afternoon || {}) },
                    night: { ...baseSeg.night, ...(ovSeg?.night || {}) },
                };
                const colorFor = (en: boolean) => (en ? "#dcfce7" : "#fecaca");
                const bg = `linear-gradient(to bottom,
          ${colorFor(merged.morning.enabled)} 0%, ${colorFor(merged.morning.enabled)} 33.33%,
          ${colorFor(merged.afternoon.enabled)} 33.33%, ${colorFor(merged.afternoon.enabled)} 66.66%,
          ${colorFor(merged.night.enabled)} 66.66%, ${colorFor(merged.night.enabled)} 100%)`;
                return (
                    <button
                        key={c.iso}
                        class={`date-button ${isSelected ? "selected" : ""} ${isEditSelected ? "edit-selected" : ""} ${unavailable ? "unavailable" : ""} ${c.inMonth ? "" : "day-outside"}`}
                        onClick$={$(() => onDateClick$(c.iso))}
                    >
                        <span class="avail-fill" style={{ background: bg }} />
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
    );
});
