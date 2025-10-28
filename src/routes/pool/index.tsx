import { $, component$, useSignal, useVisibleTask$, useStyles$ } from '@qwik.dev/core';
import type { DocumentHead } from '@qwik.dev/router';
import styles from './styles.scss?inline';

interface Entry { username: string; code: string }

export default component$(() => {
  useStyles$(styles);
  const pool = useSignal<Entry[]>([]);
  const dirMap = useSignal<Record<string, any>>({});
  const intervalMin = useSignal<number>(10); // contact stagger, 5–30 minutes
  const dragIndex = useSignal<number | null>(null);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(() => {
    try {
      const raw = localStorage.getItem('my.pool');
      pool.value = raw ? JSON.parse(raw) : [];
      const dirRaw = localStorage.getItem('directory');
      dirMap.value = dirRaw ? JSON.parse(dirRaw) : {};
      const im = localStorage.getItem('pool.contactIntervalMin');
      if (im) intervalMin.value = Math.min(30, Math.max(0, parseInt(im, 10) || 10));
    } catch { pool.value = []; }
  });

  const remove$ = $((code: string) => {
    try {
      pool.value = pool.value.filter((p) => p.code !== code);
      localStorage.setItem('my.pool', JSON.stringify(pool.value));
    } catch {/* ignore */ }
  });


  const setInterval$ = $((val: string) => {
    const v = Math.min(30, Math.max(0, parseInt(val, 10) || 10));
    intervalMin.value = v;
    try { localStorage.setItem('pool.contactIntervalMin', String(v)); } catch {/* ignore */ }
  });

  const previewTime = (index: number) => {
    const d = new Date();
    d.setMinutes(d.getMinutes() + index * intervalMin.value);
    return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  };

  return (
    <section style={{ padding: '2rem 0' }}>
      <div class="container" style={{ maxWidth: '48rem', margin: '0 auto', padding: '0 1rem' }}>
        <h1 style={{ fontWeight: 600, fontSize: '1.25rem' }}>My cooks pool</h1>
        <div style={{ marginTop: '0.75rem', border: '1px solid #e5e7eb', background: '#fff', borderRadius: '0.75rem', padding: '0.75rem 1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div style={{ fontWeight: 600 }}>Contact order</div>
            <div class="stagger-control" style={{ marginLeft: 'auto' }}>
              <label class="muted">Contact stagger
                <select value={String(intervalMin.value)} onChange$={$((ev) => setInterval$((ev.target as HTMLSelectElement).value))}>
                  {[0, 5, 10, 15, 20, 30].map((m) => (<option key={`pool-stg-${m}`} value={String(m)}>{`${m} min`}</option>))}
                </select>
              </label>
            </div>
            <span class="muted">Preview starts now</span>
          </div>
        </div>

        {pool.value.length === 0 ? (
          <p class="muted">No cookss yet. Use Search or an Invite link to add some.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, marginTop: '0.75rem', display: 'grid', gap: '0.5rem' }}>
            {pool.value.map((p, i) => {
              const prof = dirMap.value[p.username] || {};
              return (
                <li
                  key={p.code}
                  class="pool-item"
                  data-code={p.code}
                  draggable
                  onDragStart$={$(() => { dragIndex.value = i; })}
                  onDragOver$={$((ev) => { (ev as unknown as DragEvent).preventDefault(); })}
                  onDragEnter$={$(() => {
                    const el = document.querySelector(`li.pool-item[data-code="${p.code}"]`);
                    if (el) el.classList.add('drop-before');
                  })}
                  onDragLeave$={$(() => {
                    const el = document.querySelector(`li.pool-item[data-code="${p.code}"]`);
                    if (el) el.classList.remove('drop-before');
                  })}
                  onDrop$={$(() => {
                    const from = dragIndex.value;
                    const to = i;
                    if (from === null || from === to) return;
                    const next = [...pool.value];
                    const [moved] = next.splice(from, 1);
                    next.splice(to, 0, moved);
                    pool.value = next;
                    dragIndex.value = null;
                    try { localStorage.setItem('my.pool', JSON.stringify(next)); } catch {/* ignore */ }
                    const el = document.querySelector(`li.pool-item[data-code="${p.code}"]`);
                    if (el) el.classList.remove('drop-before');
                  })}
                  style={{ display: 'grid', gridTemplateColumns: '24px 64px 1fr auto', gap: '0.75rem', alignItems: 'center', border: '1px solid #e5e7eb', background: '#fff', borderRadius: '0.75rem', padding: '0.75rem 1rem' }}
                >
                  <span class="drag-handle" title="Drag to reorder" draggable onDragStart$={$(() => { dragIndex.value = i; })}>≡</span>
                  <div style={{ width: '64px', height: '64px', borderRadius: '0.5rem', background: '#f3f4f6', border: '1px solid #e5e7eb', display: 'grid', placeItems: 'center', color: '#6b7280', fontWeight: 600 }}>
                    {prof.imageUrl ? (
                      <img src={prof.imageUrl} alt={prof.fullName || p.username} width={64} height={64} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '0.5rem' }} />
                    ) : (
                      <span>{(prof.fullName || p.username || 'S')[0].toUpperCase()}</span>
                    )}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, display: 'flex', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-block', minWidth: '1.5rem', textAlign: 'center', border: '1px solid #e5e7eb', borderRadius: '9999px', padding: '0 0.375rem', fontSize: '0.75rem', background: '#f9fafb' }}>{i + 1}</span>
                      <span>@{p.username} {prof.fullName ? `— ${prof.fullName}` : ''}</span>
                      <span class="muted">• Contact at {previewTime(i)}</span>
                    </div>
                    <div style={{ color: '#374151', fontSize: '0.9375rem', marginTop: '0.125rem' }}>{prof.bio || 'No bio yet.'}</div>
                    <div style={{ color: '#6b7280', fontSize: '0.8125rem', marginTop: '0.25rem' }}>
                      {prof.yearsExp ? `${prof.yearsExp} yr${prof.yearsExp === 1 ? '' : 's'} exp` : 'Exp n/a'}{prof.cpr ? ' • CPR' : ''}
                    </div>
                  </div>
                  <div>
                    <a href={`/invite/${p.code}`} style={{ marginRight: '0.5rem' }}>View</a>
                    <button onClick$={() => remove$(p.code)} style={{ padding: '0.375rem 0.75rem', border: '1px solid #e5e7eb', borderRadius: '0.5rem' }}>Remove</button>
                  </div>
                </li>
              );
            })}
            {/* Drop at end zone */}
            <div class="drop-zone-end"
              onDragOver$={$((ev) => { (ev as unknown as DragEvent).preventDefault(); })}
              onDrop$={$(() => {
                const from = dragIndex.value;
                if (from === null) return;
                const next = [...pool.value];
                const [moved] = next.splice(from, 1);
                next.push(moved);
                pool.value = next; dragIndex.value = null;
                try { localStorage.setItem('my.pool', JSON.stringify(next)); } catch { /* ignore */ }
              })}
              style={{ marginTop: '0.25rem' }}
            />
          </ul>
        )}
      </div>
    </section>
  );
});

export const head: DocumentHead = {
  title: 'My Pool — notworking',
};
