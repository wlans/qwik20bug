import { component$ } from '@qwik.dev/core';
import './logo.scss';

export const Logo = component$(() => {
    return (
        <a
            href="/"
            class="logo-link"
            aria-label="Go home"
        >
            <div class="logo-media" aria-hidden="true">
                {/* eslint-disable-next-line */}
                <img src="/assests/avatar.svg" alt="notworking logo" class="logo-img" loading="eager" />
            </div>
            <span class="logo-text">notworking</span>
        </a>
    );
});
