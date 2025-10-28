import { $, component$, useSignal, useVisibleTask$ } from '@qwik.dev/core';
import { Link, useNavigate } from '@qwik.dev/router';
import { logoutUser, useAuthContext } from '../context/auth-context';
import { Avatar } from './ui/avatar/avatar.tsx';
import { Logo } from './Logo';
import './ui/avatar/avatar.scss';
import { HamburgerIcon } from './HamburgerIcon';
import './header.scss';

export const Header = component$(() => {
    const open = useSignal(false); // profile menu
    const navOpen = useSignal(false); // hamburger nav
    const pendingCount = useSignal(0);
    const authContext = useAuthContext();
    const navigate = useNavigate();

    const toggle$ = $(() => {
        open.value = !open.value;
    });
    const toggleNav$ = $(() => {
        navOpen.value = !navOpen.value;
    });
    const closeNav$ = $(() => {
        navOpen.value = false;
    });

    const close$ = $(() => {
        open.value = false;
    });

    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(() => {
        const compute = () => {
            try {
                const raw = localStorage.getItem('bookings');
                const list = raw ? JSON.parse(raw) : [];
                const cnt = Array.isArray(list) ? list.filter((b: any) => b && b.status === 'Requested').length : 0;
                pendingCount.value = cnt;
            } catch {
                pendingCount.value = 0;
            }
        };
        compute();
        const onStorage = (e: StorageEvent) => {
            if (e.key === 'bookings') compute();
        };
        const onFocus = () => compute();
        window.addEventListener('storage', onStorage);
        const onChanged = () => compute();
        window.addEventListener('bookings-changed', onChanged as EventListener);
        window.addEventListener('focus', onFocus);
        return () => {
            window.removeEventListener('storage', onStorage);
            window.removeEventListener('bookings-changed', onChanged as EventListener);
            window.removeEventListener('focus', onFocus);
        };
    });

    const handleLogout = $(async () => {
        await logoutUser();
        navigate("/");
    });

    return (
        <header class="site-header">
            <div class="container">
                <Logo />
                <div class="header-actions">
                    <button class="hamburger" aria-label="Open navigation" aria-controls="main-nav" aria-expanded={navOpen.value ? 'true' : 'false'} onClick$={toggleNav$}>
                        <HamburgerIcon />
                    </button>
                    <nav id="main-nav" class={`nav${navOpen.value ? ' open' : ''}`} onClick$={closeNav$}>
                        <Link href="/" class="nav-link">Home</Link>
                        <Link href="/pricing" class="nav-link">cooks pricing</Link>
                        <Link href="/scheduling" class="nav-link">Schedule</Link>
                        <Link href="/search" class="nav-link">Search</Link>
                        <Link href="/faq" class="nav-link">FAQ</Link>
                        <Link href="/pool" class="nav-link">My pool</Link>
                        Manage
                        {pendingCount.value > 0 ? (
                            <span class="badge">
                                {pendingCount.value > 99 ? '99+' : String(pendingCount.value)}
                            </span>
                        ) : null}
                    </nav>
                    <div class="profile-menu">
                        {authContext.isAuthenticated ? (
                            <button class="menu-button avatar-link" aria-haspopup="menu" aria-expanded={open.value ? 'true' : 'false'} onClick$={toggle$}>
                                <Avatar.Root class="app-avatar">
                                    <Avatar.Image src="/assets/avatar.svg" alt="User avatar" />
                                </Avatar.Root>
                            </button>
                        ) : (
                            <Link href="/signin" class="menu-button avatar-link">Sign In</Link>
                        )}
                        {authContext.isAuthenticated && (
                            <div class={`menu-panel ${open.value ? 'open' : ''}`} onClick$={close$}>
                                <Link class="menu-item" href="/profile">Profile</Link>
                                <Link class="menu-item" href="/bookings">My bookings</Link>
                                <button class="menu-item" onClick$={handleLogout}>Logout</button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </header >
    );
});
