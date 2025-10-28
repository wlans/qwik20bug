import { $, component$, useSignal, useVisibleTask$ } from '@qwik.dev/core';
import type { DocumentHead } from '@qwik.dev/router';

interface DirectoryEntry { username: string; code: string; fullName?: string; bio?: string; cpr?: boolean; yearsExp?: number; imageUrl?: string; private?: boolean }

export default component$(() => {
  const q = useSignal<string>('');
  const dir = useSignal<DirectoryEntry[]>([]);
  const notice = useSignal<string>('');

  // Seed a tiny in-browser directory from your profile for demo
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(() => {
    try {
      const u = localStorage.getItem('profile.username');
      const c = localStorage.getItem('profile.code');
      const dirRaw = localStorage.getItem('directory');
      const dirMap = dirRaw ? JSON.parse(dirRaw) : {};
      const base: DirectoryEntry[] = [];
      if (u && c) base.push({ username: u, code: c, ...dirMap[u] });
      // some demo cookss
      base.push({ username: 'miacarter', code: 'MIA001', fullName: 'Mia Carter', yearsExp: 4, cpr: true, bio: 'Get it done ' });
      base.push({ username: 'leonguyen', code: 'LEO222', fullName: 'Leo Nguyen', yearsExp: 2, cpr: false, bio: 'Get it done ' });
      base.push({ username: 'sarap', code: 'SAR777', fullName: 'Sara Patel', yearsExp: 5, cpr: true, bio: 'Get it done ' });
      dir.value = base;
    } catch {/* ignore */ }
  });

  const addToPool$ = $((entry: DirectoryEntry) => {
    try {
      const raw = localStorage.getItem('my.pool');
      const pool: DirectoryEntry[] = raw ? JSON.parse(raw) : [];
      if (!pool.find((p) => p.code === entry.code)) {
        pool.push(entry);
        localStorage.setItem('my.pool', JSON.stringify(pool));
      }
      notice.value = `@${entry.username} added`;
      setTimeout(() => { notice.value = ''; }, 1200);
    } catch {/* ignore */ }
  });

  const results = () => {
    const term = q.value.trim().toLowerCase();
    const visible = dir.value.filter((e) => !e.private);
    if (!term) return visible;
    return visible.filter((e) => e.username.toLowerCase().includes(term));
  };

  return (
    <section style={{ padding: '2rem 0' }}>
      <div class="container" >
        <h1 style={{ fontWeight: 600, fontSize: '1.25rem' }}>Search cookss</h1>
        <input placeholder="Search by username" value={q.value} onInput$={(ev, el) => (q.value = el.value)} style={{ marginTop: '0.5rem', padding: '0.5rem 0.625rem', border: '1px solid #e5e7eb', borderRadius: '0.5rem', width: '100%' }} />
        {notice.value ? <p style={{ color: '#059669', marginTop: '0.5rem' }}>{notice.value}</p> : null}
        <ul style={{ listStyle: 'none', padding: 0, marginTop: '0.75rem', display: 'grid', gap: '0.5rem' }}>
          {results().map((e) => (
            <li key={e.code} style={{ display: 'grid', gridTemplateColumns: '64px 1fr auto', gap: '0.75rem', alignItems: 'center', border: '1px solid #e5e7eb', background: '#fff', borderRadius: '0.75rem', padding: '0.75rem 1rem' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '0.5rem', background: '#f3f4f6', border: '1px solid #e5e7eb', display: 'grid', placeItems: 'center', color: '#6b7280', fontWeight: 600 }}>
                {e.imageUrl ? (
                  <img src={e.imageUrl} alt={e.fullName || e.username} width={64} height={64} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '0.5rem' }} />
                ) : (
                  <span>{(e.fullName || e.username || 'S')[0].toUpperCase()}</span>
                )}
              </div>
              <div>
                <div style={{ fontWeight: 600 }}>@{e.username} {e.fullName ? `— ${e.fullName}` : ''}</div>
                <div style={{ color: '#374151', fontSize: '0.9375rem', marginTop: '0.125rem' }}>{e.bio || 'No bio yet.'}</div>
                <div style={{ color: '#6b7280', fontSize: '0.8125rem', marginTop: '0.25rem' }}>
                  {e.yearsExp ? `${e.yearsExp} yr${e.yearsExp === 1 ? '' : 's'} exp` : 'Exp n/a'}{e.cpr ? ' • CPR' : ''}
                </div>
              </div>
              <div>
                <a href={`/invite/${e.code}`} style={{ marginRight: '0.5rem' }}>View</a>
                <button onClick$={() => addToPool$(e)} style={{ padding: '0.375rem 0.75rem', border: '1px solid #e5e7eb', borderRadius: '0.5rem' }}>Add</button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
});

export const head: DocumentHead = {
  title: 'Search — notworking',
};
