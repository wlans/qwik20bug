import { component$, Slot } from '@qwik.dev/core';
import { Header } from './Header';

export const MainLayout = component$(() => {
    return (
        <div class="main-layout">
            <Header />
            <main class="site-main">
                <div class="container">
                    <Slot />
                </div>
            </main>
            <footer class="site-footer">
                <div class="container">
                    <span>© {new Date().getFullYear()} notworking</span>
                </div>
            </footer>
        </div>
    );
});
