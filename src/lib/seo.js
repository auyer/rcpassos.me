import { website } from '#lib/info.js';

/**
 * Turn a root-relative path into a fully-qualified URL.
 *
 * Absolute URLs (`https://…`) and protocol-relative URLs (`//…`) are returned
 * unchanged, so remote `ogImage` values keep working.
 *
 * @param {string} [pathname]
 * @returns {string}
 */
export function absoluteUrl(pathname = '') {
	if (!pathname) return website;
	if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(pathname)) return pathname;
	if (pathname === '/') return website;
	return `${website}${pathname.startsWith('/') ? '' : '/'}${pathname}`;
}

/**
 * Hostname of an absolute URL. Used for `twitter:domain`, which expects a bare
 * host (`rcpassos.me`) and not an origin (`https://rcpassos.me`).
 *
 * @param {string} value
 * @returns {string} empty string when the URL cannot be parsed
 */
export function hostnameOf(value) {
	try {
		return new URL(value).hostname;
	} catch {
		return '';
	}
}

/**
 * MIME type for a preview image, derived from its file extension.
 *
 * @param {string} value URL or path of the image
 * @returns {string} empty string when the type is unknown
 */
export function imageMimeType(value) {
	const match = /\.([a-z0-9]+)(?:[?#].*)?$/i.exec(value ?? '');
	switch (match?.[1]?.toLowerCase()) {
		case 'png':
			return 'image/png';
		case 'jpg':
		case 'jpeg':
			return 'image/jpeg';
		case 'webp':
			return 'image/webp';
		case 'gif':
			return 'image/gif';
		case 'avif':
			return 'image/avif';
		case 'svg':
			return 'image/svg+xml';
		default:
			return '';
	}
}

/**
 * Collapse whitespace (markdown previews keep hard line breaks) and truncate on
 * a word boundary so meta descriptions stay single-line and reasonably short.
 *
 * @param {string | undefined | null} text
 * @param {number} [maxLength]
 * @returns {string}
 */
export function sanitizeDescription(text, maxLength = 300) {
	if (!text) return '';

	const collapsed = String(text).replace(/\s+/g, ' ').trim();
	if (collapsed.length <= maxLength) return collapsed;

	const cut = collapsed.slice(0, maxLength - 1);
	const lastSpace = cut.lastIndexOf(' ');
	const trimmed = (lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd();
	return `${trimmed}…`;
}

/**
 * Normalize `yyyy-MM-dd`, ISO strings and `Date` instances for the
 * `article:published_time` / `article:modified_time` tags.
 *
 * @param {string | Date | undefined | null} value
 * @returns {string} empty string when the value is missing or unparseable
 */
export function toIsoDateTime(value) {
	if (!value) return '';

	if (value instanceof Date) {
		return Number.isNaN(value.getTime()) ? '' : value.toISOString();
	}

	const raw = String(value).trim();
	if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return `${raw}T00:00:00Z`;

	const parsed = new Date(raw);
	return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}
