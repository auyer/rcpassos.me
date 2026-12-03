import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

// Node-only helpers for resolving a post's `ogImage` frontmatter value to a
// public URL. Imported by `#lib/data/posts.js` (server/build only) and by
// `scripts/generate-og-images.mjs`; never import this from client code.

/** Absolute URLs and protocol-relative URLs are used verbatim. */
const REMOTE_RE = /^(?:https?:)?\/\//i;

/**
 * @param {string} value
 * @returns {boolean}
 */
function isRemoteOgImage(value) {
	return REMOTE_RE.test(value);
}

/**
 * `true` when the value points at a file next to the post's markdown, e.g.
 * `./wii-remote.png` or `images/wii-remote.png`.
 * @param {unknown} ogImage
 * @returns {boolean}
 */
export function isRelativeOgImage(ogImage) {
	if (typeof ogImage !== 'string') return false;
	const value = ogImage.trim();
	if (value === '') return false;
	if (isRemoteOgImage(value)) return false;
	return !value.startsWith('/');
}

/**
 * Where a relative `ogImage` source ends up in the published site.
 * The file is copied (flattened to its basename) by
 * `scripts/generate-og-images.mjs`.
 * @param {string} slug
 * @param {string} source absolute or cwd-relative path of the source file
 * @returns {string}
 */
function ogImagePublicPath(slug, source) {
	return `/og/${slug}/${basename(source)}`;
}

/**
 * Resolve a `ogImage` frontmatter value to the path the page should use.
 *
 * - `false` stays `false` (no og/twitter image tags).
 * - `undefined` for absent/empty values and for relative paths whose file is
 *   missing, so the caller falls back to the generated `/og/<slug>.png`.
 * - Remote (`https://…`, `//…`) and root-relative (`/assets/…`) values are
 *   returned unchanged.
 * - Relative paths become `/og/<slug>/<basename>`.
 *
 * @param {unknown} ogImage
 * @param {string} slug
 * @param {string} markdownPath path to the post's markdown file
 * @returns {string | false | undefined}
 */
export function resolveOgImage(ogImage, slug, markdownPath) {
	if (ogImage === false) return false;
	if (typeof ogImage !== 'string') return undefined;

	const value = ogImage.trim();
	if (value === '') return undefined;

	if (!isRelativeOgImage(value)) return value;

	const source = resolve(dirname(markdownPath), value);
	if (!existsSync(source)) return undefined;

	return ogImagePublicPath(slug, source);
}

/**
 * Copy a relative `ogImage` into `<outDir>/<slug>/` so it is served at the
 * public path returned by `ogImagePublicPath`. No-op for non-relative values
 * and for missing files.
 *
 * @param {unknown} ogImage
 * @param {string} slug
 * @param {string} markdownPath path to the post's markdown file
 * @param {string} outDir absolute path of the output directory (e.g. `static/og`)
 * @returns {boolean} `true` when a file was copied
 */
export function copyRelativeOgImage(ogImage, slug, markdownPath, outDir) {
	if (!isRelativeOgImage(ogImage)) return false;

	const value = /** @type {string} */ (ogImage).trim();
	const source = resolve(dirname(markdownPath), value);
	if (!existsSync(source)) return false;

	const destDir = join(outDir, slug);
	mkdirSync(destDir, { recursive: true });
	copyFileSync(source, join(destDir, basename(source)));
	return true;
}
