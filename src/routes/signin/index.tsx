import { component$, useSignal, $ } from '@builder.io/qwik';
import { sendSignInLinkToEmail, getAuth } from 'firebase/auth';

export default component$(() => {
    const email = useSignal('');
    const errors = useSignal<{ [key: string]: string }>({});
    const notice = useSignal('');

    const validateEmailField = $((emailLocal: string) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailLocal || !emailRegex.test(emailLocal)) {
            return 'Please enter a valid email address.';
        }
        return null;
    });

    const handleError = $((error: any) => {
        const errorMessage =
            typeof error === 'string'
                ? error
                : error.message || 'An unknown error occurred';
        errors.value = { general: errorMessage };
    });

    const handleEmailLinkSignIn = $(async () => {
        errors.value = {};
        notice.value = '';
        const emailError = await validateEmailField(email.value);
        if (emailError) {
            errors.value = { email: emailError };
            return;
        }
        try {
            const isDev = typeof window !== 'undefined' && window.location.hostname === 'localhost';
            const actionCodeSettings = {
                url: isDev
                    ? 'http://localhost:5173/auth/email-link'
                    : 'https://www.notworking.com/auth/email-link',
                handleCodeInApp: true,
            };
            await sendSignInLinkToEmail(getAuth(), email.value, actionCodeSettings);
            window.localStorage.setItem('emailForSignIn', email.value);
            notice.value = 'A sign-in link has been sent to your email. Please check your inbox. If you do not see it, check your spam or junk folder.';
        } catch (error) {
            handleError(error);
        }
    });

    return (
        <div style={{ minHeight: '100vh', background: 'url(https://source.unsplash.com/random/800x600)', backgroundSize: 'cover', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ background: 'rgba(255,255,255,0.95)', borderRadius: 10, padding: 32, maxWidth: 400, width: '90%', boxShadow: '0 2px 16px rgba(0,0,0,0.08)' }}>
                <h2 style={{ fontSize: 24, fontWeight: 'bold', marginBottom: 20 }}>Sign In</h2>
                {notice.value && <div style={{ color: '#3498db', marginBottom: 8 }}>{notice.value}</div>}
                {errors.value.general && <div style={{ color: 'red', marginBottom: 8 }}>{errors.value.general}</div>}
                <input
                    type="email"
                    style={{ width: '100%', height: 48, border: '1px solid #ccc', borderRadius: 5, padding: '0 10px', marginBottom: 5 }}
                    placeholder="Email"
                    value={email.value}
                    onInput$={e => (email.value = (e.target as HTMLInputElement).value)}
                />
                {errors.value.email && <div style={{ color: 'red', marginBottom: 5 }}>{errors.value.email}</div>}
                <button
                    type="button"
                    style={{ background: '#3498db', color: '#fff', width: '100%', height: 48, borderRadius: 5, marginTop: 15, marginBottom: 10, fontWeight: 'bold', fontSize: 16, border: 'none', cursor: 'pointer', opacity: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value) ? 1 : 0.5 }}
                    onClick$={handleEmailLinkSignIn}
                    disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)}
                >
                    Sign In with Email Link
                </button>
                <div style={{ fontSize: 12, color: '#555', textAlign: 'center', marginTop: 20 }}>
                    By using this service, you agree to our{' '}
                    <a href="/terms-of-service" style={{ color: '#3498db', textDecoration: 'underline' }}>
                        Terms of Service
                    </a>
                    .
                </div>
            </div>
        </div>
    );
});
