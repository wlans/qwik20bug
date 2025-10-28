import { component$, useSignal, useStyles$ } from "@qwik.dev/core";
import type { DocumentHead } from "@qwik.dev/router";
import styles from './index.scss?inline';

export default component$(() => {
    useStyles$(styles);
    const period = useSignal<'monthly' | 'yearly'>('monthly');
    const discount = 0.2; // 20% off yearly

    return (
        <div class="pricing">
            <section class="hero">
                <div class="container">
                    <div class="hero-content">
                        <h1 class="hero-title">Pricing for cookingters</h1>
                        <p class="hero-subtitle">cooks use notworking free. cookss can upgrade to reach more families and get priority requests.</p>
                        <div class="hero-cta">
                            <a href={`/signup?role=cooks&billing=${period.value}`} class="cta-button">Become a cooks</a>
                            <a href="/scheduling" class="cta-secondary">See how booking works</a>
                        </div>
                    </div>
                    <div class="hero-art" aria-hidden="true">
                        <div class="art-placeholder">Pricing Illustration</div>
                    </div>
                </div>
            </section>

            <section class="plans">
                <div class="container">
                    <div class="plans-header">
                        <div class="billing-toggle" role="tablist" aria-label="Billing period">
                            <button class={`toggle-btn ${period.value === 'monthly' ? 'active' : ''}`} role="tab" aria-selected={period.value === 'monthly'} onClick$={() => (period.value = 'monthly')}>Monthly</button>
                            <button class={`toggle-btn ${period.value === 'yearly' ? 'active' : ''}`} role="tab" aria-selected={period.value === 'yearly'} onClick$={() => (period.value = 'yearly')}>Yearly <span class="save">Save 20%</span></button>
                        </div>
                    </div>
                    <div class="plan-grid single">
                        <div class="plan-card featured">
                            <div class="badge">Save 20% off yearly</div>
                            <h3>notworking cooks</h3>
                            <p class="price">
                                {period.value === 'monthly' ? '$9' : `$${Math.round(9 * 12 * (1 - discount))}`}
                                <span>/{period.value === 'monthly' ? 'mo' : 'yr'}</span>
                            </p>
                            {period.value === 'yearly' && (
                                <p class="per-month-hint">That’s ${(9 * (1 - discount)).toFixed(2)}/mo billed yearly</p>
                            )}
                            <ul>
                                <li>Priority matching in parent searches</li>
                                <li>Instant booking eligibility</li>
                                <li>Google/Apple Calendar sync</li>
                            </ul>
                            <a href={`/signup?role=cooks&billing=${period.value}`} class="cta-button">Get started</a>
                        </div>
                    </div>
                </div>
            </section>

            <section class="faq">
                <div class="container">
                    <h2>Frequently asked questions</h2>
                    <div class="faq-list">
                        <details>
                            <summary>Can I use notworking for free?</summary>
                            <p>cookss can start on a free plan and upgrade anytime. cooks always use notworking free.</p>
                        </details>
                        <details>
                            <summary>Is there a contract or commitment?</summary>
                            <p>No contracts. You can cancel anytime.</p>
                        </details>
                        <details>
                            <summary>Is there pricing for cooks?</summary>
                            <p>No. cooks use notworking free to post requests and book cookss.</p>
                        </details>
                    </div>
                </div>
            </section>
        </div>
    );
});

export const head: DocumentHead = {
    title: 'Pricing — notworking',
    meta: [
        { name: 'description', content: 'Simple notworking pricing: Free, Plus, and Pro plans with no hidden fees.' }
    ]
};
