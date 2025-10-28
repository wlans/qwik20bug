import { $, component$, useSignal, useVisibleTask$ } from '@qwik.dev/core';
import type { DocumentHead } from '@qwik.dev/router';

export default component$(() => {
  const code = useSignal<string>('');
  const username = useSignal<string>('');
  const profile = useSignal<any | null>(null);
  const added = useSignal<string>('');

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(() => {
    try {
      const url = new URL(location.href);
      const path = url.pathname; // /invite/ABC123
      const parts = path.split('/');
      code.value = parts[parts.length - 1] || '';
      // Resolve code -> username from localStorage map
      const codesRaw = localStorage.getItem('codes');
      const codes = codesRaw ? JSON.parse(codesRaw) : {};
      const uname = codes[code.value] || localStorage.getItem('profile.username') || 'cooks';
      username.value = uname;
      const dirRaw = localStorage.getItem('directory');
      const dir = dirRaw ? JSON.parse(dirRaw) : {};
      profile.value = dir[uname] || null;
    } catch {/* ignore */ }
  });

  const addToPool$ = $(() => {
    try {
      const raw = localStorage.getItem('my.pool');
      const pool: { username: string; code: string }[] = raw ? JSON.parse(raw) : [];
      if (!pool.find((p) => p.code === code.value)) {
        pool.push({ username: username.value || 'cooks', code: code.value });
        localStorage.setItem('my.pool', JSON.stringify(pool));
      }
      added.value = 'Added to your pool';
    } catch {/* ignore */ }
  });

  return (
    <section class="invite" style={{ padding: '2rem 0' }}>
      <div class="container" style={{ maxWidth: '48rem', margin: '0 auto', padding: '0 1rem' }}>
        <h1 style={{ fontWeight: 600, fontSize: '1.25rem' }}>Invite</h1>
        <p>You're viewing the invite page for code <strong>{code.value}</strong>.</p>
        <div style={{ border: '1px solid #e5e7eb', background: '#fff', borderRadius: '0.75rem', padding: '1rem', marginTop: '0.5rem' }}>
          <div style={{ display: 'grid', gap: '0.75rem', gridTemplateColumns: '96px 1fr', alignItems: 'center' }}>
            <div style={{ width: '96px', height: '96px', borderRadius: '0.75rem', background: '#f3f4f6', border: '1px solid #e5e7eb', display: 'grid', placeItems: 'center', color: '#6b7280', fontWeight: 600 }}>
              {profile.value?.imageUrl ? (
                <img src={profile.value.imageUrl} alt="Avatar" width={96} height={96} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '0.75rem' }} />
              ) : (
                <span>{(profile.value?.fullName || username.value || 'S')[0].toUpperCase()}</span>
              )}
            </div>
            <div>
              <div style={{ fontWeight: 600 }}>@{username.value || 'cooks'} {profile.value?.fullName ? `— ${profile.value.fullName}` : ''}</div>
              <div style={{ color: '#374151', fontSize: '0.9375rem', marginTop: '0.25rem' }}>{profile.value?.bio || 'No bio provided yet.'}</div>
              <div style={{ color: '#6b7280', fontSize: '0.875rem', marginTop: '0.375rem' }}>
                {profile.value?.yearsExp ? `${profile.value.yearsExp} year${profile.value.yearsExp === 1 ? '' : 's'} experience` : 'Experience not set'}
                {profile.value?.cpr ? ' • CPR certified' : ''}
              </div>
            </div>
          </div>
        </div>
        <button onClick$={addToPool$} style={{ marginTop: '0.75rem', padding: '0.5rem 0.75rem', border: '1px solid #e5e7eb', borderRadius: '0.5rem' }}>Add to my pool</button>
        {added.value ? <p style={{ color: '#059669', marginTop: '0.5rem' }}>{added.value}</p> : null}
      </div>
    </section>
  );
});

export const head: DocumentHead = {
  title: 'Invite — notworking',
};
