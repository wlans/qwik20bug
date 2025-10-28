import { MainLayout } from '~/components/MainLayout';
import { Link, RequestHandler } from '@qwik.dev/router';
import { component$, Slot } from '@qwik.dev/core';
import { useAuthProvider } from '~/context/auth-context';

export const onGet: RequestHandler = async ({ cacheControl }) => {
  // Control caching for this request for best performance and to reduce hosting costs:
  // https://qwik.builder.io/docs/caching/
  cacheControl({
    // Always serve a cached response by default, up to a week stale
    staleWhileRevalidate: 60 * 60 * 24 * 7,
    // Max once every 5 seconds, revalidate on the server to get a fresh version of this page
    maxAge: 5,
  });
};

export default component$(() => {
  useAuthProvider(); // Initialize and provide the AuthContext


  return (
    <>
      <MainLayout>
        <Slot />
      </MainLayout>
      <footer class="bg-gray-800 text-white py-6 mt-8">
        <div class="container mx-auto text-center">
          <p class="text-sm mb-2">&copy; 2025 Seek. All rights reserved.</p>
          <p class="text-sm">
            <Link href="/terms" class="text-blue-400 hover:underline">Terms of Service</Link> |
            <Link href="/privacy" class="text-blue-400 hover:underline">Privacy Policy</Link> |
            <Link href="/contact" class="text-blue-400 hover:underline">Contact Us</Link>
          </p>
        </div>
      </footer>
    </>
  );
});

