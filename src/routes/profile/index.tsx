import { $, component$, useSignal, useStyles$, useVisibleTask$ } from '@qwik.dev/core';
import type { DocumentHead } from '@qwik.dev/router';

const styles = `
.profile { padding: 2rem 0; }
.title { font-size: 1.25rem; font-weight: 600; margin-bottom: 0.75rem; }
.card { background: #fff; border: 1px solid #e5e7eb; border-radius: 0.75rem; padding: 1rem; }
.grid { display: grid; gap: 1rem; grid-template-columns: 1fr; }
@media (min-width: 768px) { .grid { grid-template-columns: 220px 1fr; align-items: start; } }
.field { display: grid; gap: 0.25rem; margin-bottom: 0.75rem; }
label { font-size: 0.875rem; color: #374151; }
input { padding: 0.5rem 0.625rem; border: 1px solid #e5e7eb; border-radius: 0.5rem; }
.textarea { min-height: 96px; padding: 0.5rem 0.625rem; border: 1px solid #e5e7eb; border-radius: 0.5rem; resize: vertical; }
.row { display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
.btn { padding: 0.5rem 0.75rem; border-radius: 0.5rem; border: 1px solid #e5e7eb; background: #fff; }
.btn.primary { background: #2563eb; color: #fff; border-color: #2563eb; }
.muted { color: #6b7280; font-size: 0.875rem; }
.code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 0.375rem; padding: 0.25rem 0.5rem; }
.avatar { width: 180px; height: 180px; border-radius: 1rem; background: #f3f4f6; border: 1px solid #e5e7eb; display: grid; place-items: center; color: #6b7280; font-weight: 600; font-size: 2rem; }
.avatar img { width: 100%; height: 100%; object-fit: cover; border-radius: 1rem; display: block; }
.checkbox { display: inline-flex; align-items: center; gap: 0.5rem; }
`;

export default component$(() => {
    useStyles$(styles);
    const username = useSignal<string>('');
    const fullName = useSignal<string>('');
    const yearsExp = useSignal<number>(0);
    const cpr = useSignal<boolean>(false);
    const bio = useSignal<string>('');
    const imageUrl = useSignal<string>('');
    const code = useSignal<string>('');
    const saved = useSignal<string>('');
    const isPrivate = useSignal<boolean>(false);
    type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
    const days: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const dayLabels: Record<DayKey, string> = { sun: 'Sun', mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat' };
    const availability = useSignal<Record<DayKey, { enabled: boolean; start: string; end: string }>>({
        sun: { enabled: false, start: '17:00', end: '21:00' },
        mon: { enabled: false, start: '17:00', end: '21:00' },
        tue: { enabled: false, start: '17:00', end: '21:00' },
        wed: { enabled: false, start: '17:00', end: '21:00' },
        thu: { enabled: false, start: '17:00', end: '21:00' },
        fri: { enabled: false, start: '17:00', end: '21:00' },
        sat: { enabled: false, start: '17:00', end: '21:00' },
    });
    const bulkDays = useSignal<Record<DayKey, boolean>>({ sun: false, mon: false, tue: false, wed: false, thu: false, fri: false, sat: false });
    const bulkStart = useSignal<string>('17:00');
    const bulkEnd = useSignal<string>('21:00');

    // Load from localStorage
    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(() => {
        try {
            const u = localStorage.getItem('profile.username');
            const c = localStorage.getItem('profile.code');
            const dataRaw = localStorage.getItem('profile.data');
            if (u) username.value = u;
            if (c) code.value = c;
            if (dataRaw) {
                try {
                    const data = JSON.parse(dataRaw);
                    fullName.value = data.fullName || '';
                    yearsExp.value = Number(data.yearsExp || 0);
                    cpr.value = !!data.cpr;
                    bio.value = data.bio || '';
                    imageUrl.value = data.imageUrl || '';
                    isPrivate.value = !!data.private;
                    if (data.availability) {
                        availability.value = { ...availability.value, ...data.availability };
                    }
                } catch {/* ignore */ }
            }
            if (!c) {
                // create a simple code
                const newCode = Math.random().toString(36).slice(2, 8).toUpperCase();
                code.value = newCode;
                localStorage.setItem('profile.code', newCode);
            }
        } catch {/* ignore */ }
    });

    const save$ = $(() => {
        try {
            const uname = username.value.trim();
            localStorage.setItem('profile.username', uname);
            const data = {
                username: uname,
                fullName: fullName.value.trim(),
                yearsExp: Number(yearsExp.value || 0),
                cpr: !!cpr.value,
                bio: bio.value.trim(),
                imageUrl: imageUrl.value.trim(),
                code: code.value,
                private: !!isPrivate.value,
                availability: availability.value,
            };
            localStorage.setItem('profile.data', JSON.stringify(data));
            const dirRaw = localStorage.getItem('directory');
            const dir = dirRaw ? JSON.parse(dirRaw) : {};
            dir[uname] = data;
            localStorage.setItem('directory', JSON.stringify(dir));
            const codesRaw = localStorage.getItem('codes');
            const codes = codesRaw ? JSON.parse(codesRaw) : {};
            codes[code.value] = uname;
            localStorage.setItem('codes', JSON.stringify(codes));
            saved.value = 'Saved';
            setTimeout(() => { saved.value = ''; }, 1200);
        } catch {/* ignore */ }
    });

    const copy$ = $(() => {
        try {
            navigator.clipboard.writeText(`${location.origin}/invite/${code.value}`);
            saved.value = 'Link copied';
            setTimeout(() => { saved.value = ''; }, 1000);
        } catch {/* ignore */ }
    });

    return (
        <section class="profile">
            <div class="container">
                <h1 class="title">cooks profile</h1>
                <div class="card">
                    <div class="grid">
                        <div>
                            <div class="avatar">
                                {imageUrl.value ? (
                                    <img src={imageUrl.value} alt="Profile" width={180} height={180} />
                                ) : (
                                    <span>{(fullName.value || username.value || 'S')[0].toUpperCase()}</span>
                                )}
                            </div>
                            <div class="field" style={{ marginTop: '0.5rem' }}>
                                <label for="imageUrl">Image URL (optional)</label>
                                <input id="imageUrl" value={imageUrl.value} onInput$={(ev, el) => (imageUrl.value = el.value)} placeholder="https://…" />
                            </div>
                            <div class="field">
                                <label class="checkbox" for="private">
                                    <input id="private" type="checkbox" checked={isPrivate.value} onChange$={(ev, el) => (isPrivate.value = el.checked)} />
                                    Private profile (hide from search)
                                </label>
                            </div>
                        </div>
                        <div>
                            <div class="field">
                                <label for="username">Username</label>
                                <input id="username" value={username.value} onInput$={(ev, el) => (username.value = el.value)} placeholder="e.g. miacarter" />
                            </div>
                            <div class="field">
                                <label for="fullName">Full name</label>
                                <input id="fullName" value={fullName.value} onInput$={(ev, el) => (fullName.value = el.value)} placeholder="Mia Carter" />
                            </div>
                            <div class="row" style={{ gap: '1rem' }}>
                                <div class="field" style={{ minWidth: '160px' }}>
                                    <label for="years">Years of experience</label>
                                    <input id="years" type="number" min={0} value={String(yearsExp.value)} onInput$={(ev, el) => (yearsExp.value = Number(el.value || 0))} />
                                </div>
                                <label class="checkbox" for="cpr">
                                    <input id="cpr" type="checkbox" checked={cpr.value} onChange$={(ev, el) => (cpr.value = el.checked)} />
                                    CPR certified
                                </label>
                            </div>
                            <div class="field">
                                <label for="bio">Short bio</label>
                                <textarea id="bio" class="textarea" value={bio.value} onInput$={(ev, el) => (bio.value = el.value)} placeholder="Tell cooks about yourself…" />
                            </div>
                            <div class="row" style={{ margin: '0.5rem 0 0.75rem' }}>
                                <button class="btn primary" onClick$={save$}>Save</button>
                                {saved.value ? <span class="muted">{saved.value}</span> : null}
                            </div>
                            <div class="field">
                                <label>Weekly availability</label>
                                <div class="muted" style={{ marginBottom: '0.375rem' }}>Select days and set times you’re available. Use bulk apply to set multiple days at once.</div>
                                <div style={{ display: 'grid', gap: '0.5rem' }}>
                                    {days.map((d) => (
                                        <div key={d} style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto auto', alignItems: 'center', gap: '0.5rem' }}>
                                            <label class="checkbox" for={`day-${d}`}>
                                                <input id={`day-${d}`} type="checkbox" checked={availability.value[d].enabled} onChange$={(ev, el) => (availability.value = { ...availability.value, [d]: { ...availability.value[d], enabled: el.checked } })} />
                                                {dayLabels[d]}
                                            </label>
                                            <div />
                                            <input type="time" step={900} value={availability.value[d].start} onInput$={(ev, el) => (availability.value = { ...availability.value, [d]: { ...availability.value[d], start: el.value } })} />
                                            <input type="time" step={900} value={availability.value[d].end} onInput$={(ev, el) => (availability.value = { ...availability.value, [d]: { ...availability.value[d], end: el.value } })} />
                                        </div>
                                    ))}
                                </div>
                                <div class="card" style={{ marginTop: '0.75rem' }}>
                                    <div class="row" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
                                        {days.map((d) => (
                                            <label key={`bulk-${d}`} class="checkbox">
                                                <input type="checkbox" checked={bulkDays.value[d]} onChange$={(ev, el) => (bulkDays.value = { ...bulkDays.value, [d]: el.checked })} />
                                                {dayLabels[d]}
                                            </label>
                                        ))}
                                    </div>
                                    <div class="row" style={{ marginTop: '0.5rem', gap: '0.5rem' }}>
                                        <input type="time" step={900} value={bulkStart.value} onInput$={(ev, el) => (bulkStart.value = el.value)} />
                                        <span class="muted">to</span>
                                        <input type="time" step={900} value={bulkEnd.value} onInput$={(ev, el) => (bulkEnd.value = el.value)} />
                                        <button class="btn" onClick$={$(() => {
                                            const updates: Partial<typeof availability.value> = {};
                                            (Object.keys(bulkDays.value) as DayKey[]).forEach((k) => {
                                                if (bulkDays.value[k]) updates[k] = { enabled: true, start: bulkStart.value, end: bulkEnd.value } as any;
                                            });
                                            availability.value = { ...availability.value, ...updates } as any;
                                        })}>Apply to selected days</button>
                                    </div>
                                </div>
                            </div>
                            <div class="field">
                                <label>Invite link</label>
                                <div class="row">
                                    <span class="code">/invite/{code.value}</span>
                                    <button class="btn" onClick$={copy$}>Copy link</button>
                                </div>
                                <div class="muted">Share your link so cooks can request to add you to their pool.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
});

export const head: DocumentHead = {
    title: 'Profile — notworking',
};
