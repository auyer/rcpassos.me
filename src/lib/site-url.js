import { page } from '$app/state';
import { website } from '#lib/info.js';

/**
 * SvelteKit's placeholder origin while prerendering. If we ever see it, the
 * real origin is not known (a plain `vite build` without `paths.origin`), so we
 * fall back to the configured site URL.
 */
export const PRERENDER_ORIGIN = 'http://sveltekit-prerender';

/**
 * Normalize an origin to something safe to put in an absolute URL.
 *
 * - Request-time origins (`http://localhost:5173`, `https://preview.example`)
 *   are returned as-is, so dev and previews follow the host they are served
 *   from.
 * - Missing origins and the prerender placeholder fall back to `website`.
 *
 * @param {string | null | undefined} origin
 * @returns {string}
 */
export function resolveOrigin(origin) {
	if (!origin || origin === PRERENDER_ORIGIN) return website;
	return origin;
}

/**
 * Origin to use for absolute URLs (og:url, og:image, twitter:domain, canonical
 * links).
 *
 * - `vite dev` and any request-time SSR: the request origin, e.g.
 *   `http://localhost:5173`.
 * - Prerendered pages (this site is fully static): `paths.origin` from the
 *   SvelteKit config, which `vite.config.js` reads from `PUBLIC_SITE_URL` and
 *   defaults to `https://rcpassos.me`.
 *
 * Reads `$app/state`, so only call it from component initialization.
 *
 * @returns {string}
 */
export function siteOrigin() {
	return resolveOrigin(page.url?.origin);
}

/**
 * Turn a root-relative path into an absolute URL against `siteOrigin()`.
 * Absolute and protocol-relative URLs are returned unchanged.
 *
 * @param {string} pathname
 * @returns {string}
 */
export function absoluteUrl(pathname) {
	if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(pathname)) return pathname;

	const origin = siteOrigin();
	if (pathname === '/' || pathname === '') return origin;
	return `${origin}${pathname.startsWith('/') ? '' : '/'}${pathname}`;
}
