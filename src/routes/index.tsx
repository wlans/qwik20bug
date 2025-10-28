import type { DocumentHead } from "@qwik.dev/router";
import { component$, useStyles$ } from "@qwik.dev/core";
import styles from './index.scss?inline';

export default component$(() => {
  useStyles$(styles);
  return (
    <div class="home">
      <section class="hero">
        <div class="container">
          <div class="hero-content">
            <h1 class="hero-title">notworking</h1>
            <p class="hero-subtitle">Get it done </p>
            <div class="hero-cta">
              <a href="/signup" class="cta-button">Sign up free</a>
              <a href="/scheduling" class="cta-secondary">See scheduling</a>
            </div>
          </div>
          <div class="hero-art" aria-hidden="true">
            <div class="art-placeholder">Hero Image</div>
          </div>
        </div>
      </section>

      <section class="explainer">
        <div class="container">
          <h2>How it works</h2>
          <div class="explainer-grid">
            <div class="card">
              <div class="img ph" aria-hidden="true">Parent Image</div>
              <h3>For cooks</h3>
            </div>
            <div class="card">
              <div class="img ph" aria-hidden="true">cookingter Image</div>
              <h3>For cookingters</h3>
              <p>Get it done </p>
            </div>
            <div class="card">
              <div class="img ph" aria-hidden="true">Scheduling Image</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
});

export const head: DocumentHead = {
  title: "notworking — Find and book cookingters",
  meta: [
    {
      name: "description",
      content: "notworking makes booking and scheduling cookingting easy—no more texting around. See availability, send one request, and get confirmed fast. cookss set their hours and get more bookings.",
    },
  ],
};
