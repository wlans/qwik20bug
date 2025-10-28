import { component$, useSignal, useVisibleTask$, $ } from '@qwik.dev/core';
import { useNavigate } from '@qwik.dev/router';
import { isSignInWithEmailLink, signInWithEmailLink } from 'firebase/auth';
import { auth as firebaseAuth } from '../../../firebase/firebase-config';

export default component$(() => {
    const status = useSignal<'pending' | 'success' | 'error' | 'prompt'>('pending');
    const error = useSignal<string | null>(null);
    const showEmailPrompt = useSignal(false);
    const inputEmail = useSignal('');
    const inputError = useSignal<string | null>(null);
    const nav = useNavigate();

    const doSignIn = $(async (providedEmail?: string) => {
        if (isSignInWithEmailLink(firebaseAuth, window.location.href)) {
            const email = window.localStorage.getItem('emailForSignIn') || providedEmail;
            if (!email) {
                showEmailPrompt.value = true;
                return;
            }
            try {
                await signInWithEmailLink(firebaseAuth, email, window.location.href);
                window.localStorage.removeItem('emailForSignIn');
                status.value = 'success';
                setTimeout(() => {
                    nav('/');
                }, 1500);
            } catch (err: any) {
                error.value = err.message || 'Failed to sign in with email link.';
                status.value = 'error';
            }
        } else {
            error.value = 'Invalid or expired sign-in link.';
            status.value = 'error';
        }
    });

    useVisibleTask$(() => {
        doSignIn();
    });

    const handleEmailSubmit = $(async () => {
        if (!inputEmail.value || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(inputEmail.value)) {
            inputError.value = 'Please enter a valid email address.';
            return;
        }
        inputError.value = null;
        showEmailPrompt.value = false;
        status.value = 'pending';
        await new Promise((r) => setTimeout(r, 100));
        await doSignIn(inputEmail.value);
    });

    return (
        <div style={{ minHeight: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff' }}>
            {showEmailPrompt.value ? (
                <div style={{ background: '#f8f8f8', borderRadius: 8, padding: 24, alignItems: 'center', minWidth: 320, boxShadow: '0 2px 8px rgba(0,0,0,0.08)', margin: 'auto' }}>
                    <div style={{ fontSize: 16, color: '#222', marginBottom: 8, textAlign: 'center' }}>Please enter your email to complete sign-in:</div>
                    <input
                        type="email"
                        value={inputEmail.value}
                        onInput$={e => (inputEmail.value = (e.target as HTMLInputElement).value)}
                        style={{ padding: 8, fontSize: 16, borderRadius: 4, border: '1px solid #ccc', marginTop: 12, width: 260 }}
                        placeholder="your@email.com"
                        autoFocus
                    />
                    {inputError.value && <div style={{ color: 'red', fontSize: 16, textAlign: 'center', marginTop: 20 }}>{inputError.value}</div>}
                    <button
                        style={{ marginTop: 16, backgroundColor: '#4092c6', color: '#fff', border: 'none', borderRadius: 4, padding: '8px 20px', fontSize: 16, cursor: 'pointer' }}
                        onClick$={handleEmailSubmit}
                    >
                        Submit
                    </button>
                </div>
            ) : (
                <>
                    {status.value === 'pending' && <div style={{ textAlign: 'center', marginTop: 40 }}><span class="loader" /> Loading...</div>}
                    {status.value === 'success' && <div style={{ color: 'green', fontSize: 16, textAlign: 'center', marginTop: 20 }}>Sign-in successful! Redirecting...</div>}
                    {status.value === 'error' && <div style={{ color: 'red', fontSize: 16, textAlign: 'center', marginTop: 20 }}>{error.value}</div>}
                </>
            )}
            <style>{`
        .loader {
          display: inline-block;
          width: 32px;
          height: 32px;
          border: 4px solid #4092c6;
          border-radius: 50%;
          border-top-color: transparent;
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
        </div>
    );
});
