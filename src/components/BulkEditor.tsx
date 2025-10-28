import { $, component$, useStylesScoped$ } from "@qwik.dev/core";
import styles from '../routes/manage/index.scss?inline';
import type { DayKey, SegmentKey } from "../routes/manage/index";

interface BulkEditorProps {
    days: DayKey[];
    dayLabels: Record<DayKey, string>;
    SEG_LABELS: Record<SegmentKey, string>;
    bulkFrom: any;
    bulkEnd: any;
    bulkWeekdays: any;
    bulkSegs: any;
    pendingConfirm: any;
    savedKey: any;
    applyFollowingMixed$: any;
    showSavedAt$: any;
}

export const BulkEditor = component$((props: BulkEditorProps) => {
    useStylesScoped$(styles);
    const {
        days,
        dayLabels,
        SEG_LABELS,
        bulkFrom,
        bulkEnd,
        bulkWeekdays,
        bulkSegs,
        pendingConfirm,
        savedKey,
        applyFollowingMixed$,
        showSavedAt$,
    } = props;

    return (
        <div class="bulk">
            <div class="bulk-title">Apply to all following days</div>
            <div class="muted">Pick a start date; applies to each matching weekday from that date through the next 3 months (or until an end date).</div>
            <div class="row" style={{ gap: "0.5rem", flexWrap: "wrap" }}>
                <label class="muted">Start date <input type="date" value={bulkFrom.value} onChange$={(ev) => (bulkFrom.value = (ev.target as HTMLInputElement).value)} /></label>
                <label class="muted">End date (optional) <input type="date" value={bulkEnd.value} onChange$={(ev) => (bulkEnd.value = (ev.target as HTMLInputElement).value)} /></label>
            </div>
            <div class="row" style={{ gap: "0.5rem", flexWrap: "wrap", marginTop: "0.25rem" }}>
                {days.map((d) => (
                    <label key={`bw-${d}`} class="muted" style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem" }}>
                        <input type="checkbox" checked={!!bulkWeekdays.value[d]} onChange$={(ev, el) => (bulkWeekdays.value = { ...bulkWeekdays.value, [d]: el.checked })} />
                        {dayLabels[d]}
                    </label>
                ))}
                <span style={{ flex: "1 1 auto" }} />
                <button class="tiny-btn" onClick$={$(() => {
                    bulkWeekdays.value = { sun: true, mon: true, tue: true, wed: true, thu: true, fri: true, sat: true };
                })}>All</button>
                <button class="tiny-btn" onClick$={$(() => {
                    bulkWeekdays.value = { sun: false, mon: false, tue: false, wed: false, thu: false, fri: false, sat: false };
                })}>None</button>
            </div>
            <div class="row" style={{ gap: "0.5rem", flexWrap: "wrap", marginTop: "0.25rem" }}>
                {(["morning", "afternoon", "night"] as SegmentKey[]).map((k) => (
                    <label key={`bulk-seg-${k}`} class="muted" style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem" }}>
                        <input type="checkbox" checked={!!bulkSegs.value[k]} onChange$={(_, el) => (bulkSegs.value = { ...bulkSegs.value, [k]: el.checked })} />
                        {k.charAt(0).toUpperCase() + k.slice(1)} <span class="seg-times-label">{SEG_LABELS[k]}</span>
                    </label>
                ))}
                <span style={{ flex: "1 1 auto" }} />
                <button class="tiny-btn" onClick$={$(() => { bulkSegs.value = { morning: true, afternoon: true, night: true }; })}>All</button>
                <button class="tiny-btn" onClick$={$(() => { bulkSegs.value = { morning: false, afternoon: false, night: false }; })}>None</button>
            </div>
            <div class="row" style={{ marginTop: "0.5rem", gap: "0.5rem", flexWrap: "wrap" }}>
                <button class="btn ok" onClick$={$(() => { pendingConfirm.value = { type: "bulk" }; })}>Apply changes</button>
                {savedKey.value === "bulk" ? <span class="muted" style={{ color: "#16a34a" }}>Saved</span> : null}
            </div>
            {pendingConfirm.value && pendingConfirm.value.type === "bulk" ? (
                <div class="confirm" style={{ marginTop: "0.5rem" }}>
                    <div style={{ marginBottom: "0.5rem" }}>
                        <strong>Confirm changes</strong>
                        <div>
                            Apply changes starting {new Date(bulkFrom.value + "T00:00:00").toLocaleDateString()} {bulkEnd.value ? `through ${new Date(bulkEnd.value + "T00:00:00").toLocaleDateString()}` : "through next 3 months"}
                            {(() => {
                                const selected = days.filter((d) => bulkWeekdays.value[d]);
                                if (selected.length === 7) return "";
                                if (selected.length === 0) return " (no weekdays selected)";
                                return ` on ${selected.map((d) => dayLabels[d]).join(", ")}`;
                            })()}
                            .
                        </div>
                        {(() => {
                            const segs: SegmentKey[] = ["morning", "afternoon", "night"];
                            const avail = segs.filter((k) => !!bulkSegs.value[k]);
                            const unavail = segs.filter((k) => !bulkSegs.value[k]);
                            const labelize = (k: SegmentKey) => `${k.charAt(0).toUpperCase() + k.slice(1)} (${SEG_LABELS[k]})`;
                            return (
                                <div style={{ marginTop: "0.5rem", display: "grid", gap: "0.25rem" }}>
                                    {avail.length > 0 ? (
                                        <div>
                                            <span style={{ color: "#16a34a", fontWeight: 600 }}>Available:</span>{" "}
                                            <span>{avail.map(labelize).join(", ")}</span>
                                        </div>
                                    ) : null}
                                    {unavail.length > 0 ? (
                                        <div>
                                            <span style={{ color: "#dc2626", fontWeight: 600 }}>Unavailable:</span>{" "}
                                            <span>{unavail.map(labelize).join(", ")}</span>
                                        </div>
                                    ) : null}
                                </div>
                            );
                        })()}
                    </div>
                    <div class="row" style={{ justifyContent: "flex-end" }}>
                        <button class="btn" onClick$={$(() => { pendingConfirm.value = null; })}>Cancel</button>
                        <button class="btn ok" onClick$={$(() => {
                            if (!pendingConfirm.value) return;
                            applyFollowingMixed$();
                            pendingConfirm.value = null; showSavedAt$("bulk");
                        })}>Confirm</button>
                    </div>
                </div>
            ) : null}
        </div>
    );
});
