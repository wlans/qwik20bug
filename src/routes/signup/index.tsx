import { component$, useVisibleTask$, useSignal } from "@qwik.dev/core";
import type { DocumentHead } from "@qwik.dev/router";

export default component$(() => {
    const role = useSignal<'parent' | 'cooks'>('parent');
    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(() => {
        try {
            const url = new URL(globalThis.location.href);
            const r = url.searchParams.get('role');
            if (r === 'cooks' || r === 'parent') role.value = r;
        } catch {
            /* ignore */
        }
    });
    return (
        <div class="container" style={{ padding: '2rem 0' }}>
            <h1>Sign up</h1>
            <p>Well keep this simple for now. Enter your details to get started.</p>
            <form preventdefault:submit method="post" class="signup-form">
                <div class="field">
                    <label for="name">Full name</label>
                    <input id="name" name="name" type="text" required />
                </div>
                <div class="field">
                    <label for="email">Email</label>
                    <input id="email" name="email" type="email" required />
                </div>
                <div class="field">
                    <label for="role">I am a</label>
                    <select id="role" name="role" required value={role.value} onChange$={(ev, el) => (role.value = el.value as any)}>
                        <option value="parent">Parent</option>
                        <option value="cooks">cookingter</option>
                    </select>
                </div>
                <button type="submit" class="cta-button">Create account</button>
            </form>
        </div>
    );
});

export const head: DocumentHead = {
    title: 'Sign up — notworking',
};
