import { browser } from '$app/env';
import { format } from 'date-fns';
import { parse } from 'node-html-parser';
import readingTime from 'reading-time/lib/reading-time.js';
import { readFileSync } from 'node:fs';
import { marked } from 'marked';
import { resolveOgImage } from '#lib/og-image-assets.js';
import { sanitizeDescription } from '#lib/seo.js';

// we require some server-side APIs to parse all metadata
if (browser) {
	throw new Error(`posts can only be imported server-side`);
}

// Get all posts and add metadata
/** @typedef {{ metadata?: { title?: string, date?: string, preview?: string, headings?: any[], updated?: string, ogImage?: string | false, [key: string]: any }, plugin_data?: { toc?: { headings?: any[] } }, default?: any }} GlobResult */

const globResult = /** @type {Record<string, GlobResult>} */ (
	import.meta.glob('/posts/**/*.md', { eager: true })
);
export const posts = Object.entries(globResult)
	.map(([filepath, post]) => {
		// Read raw markdown to extract content for preview
		const rawMarkdown = readFileSync(filepath.replace(/^\//, ''), 'utf-8');
		// Remove frontmatter to get content
		const contentWithoutFrontmatter = rawMarkdown.replace(/^---[\s\S]*?---\n/, '');
		// Get first paragraph for preview
		const firstParagraphMatch = contentWithoutFrontmatter.match(/^#\s+.*?\n\n([\s\S]*?)(?=\n\n|$)/);
		const previewText = firstParagraphMatch
			? firstParagraphMatch[1].trim()
			: contentWithoutFrontmatter.split('\n\n')[0];

		// Convert markdown to HTML for the preview
		const previewHtml = post.metadata?.preview
			? post.metadata.preview
			: marked.parseInline(previewText);
		const html = parse(`<div>${previewHtml}</div>`);
		const preview = html;

		// Calculate reading time from full content (without frontmatter)
		const fullReadingTime = readingTime(contentWithoutFrontmatter);

		// mdsvex 1.x leaves the headings on the compiled module's `plugin_data`
		// rather than injecting them into the frontmatter. Map them onto the
		// `{ depth, value, id }` shape ToC.svelte reads.
		const tocHeadings = post.plugin_data?.toc?.headings;
		const headings = (tocHeadings ?? post.metadata?.headings ?? []).map(
			(/** @type {{ depth: number, id: string, text: string }} */ heading) => ({
				depth: heading.depth,
				value: heading.text,
				id: heading.id
			})
		);

		// generate the slug from the file path
		const slug = /** @type {string} */ (
			filepath
				.replace(/(\/index)?\.md/, '')
				.split('/')
				.pop()
		);

		return {
			...post.metadata,

			// table of contents data for this post
			headings,

			slug,

			// normalize the `ogImage` override: a path relative to the post's own
			// directory is copied to `static/og/<slug>/` at build time and becomes
			// `/og/<slug>/<basename>`. Missing relative files fall back to the
			// generated `/og/<slug>.png` card (`undefined` here).
			ogImage: resolveOgImage(post.metadata?.ogImage, slug, filepath.replace(/^\//, '')),

			// whether or not this file is `my-post.md` or `my-post/index.md`
			// (needed to do correct dynamic import in posts/[slug].svelte)
			isIndexFile: filepath.endsWith('/index.md'),

			// format date as yyyy-MM-dd
			date: post.metadata?.date
				? format(
						// offset by timezone so that the date is correct
						addTimezoneOffset(new Date(post.metadata.date)),
						'yyyy-MM-dd'
					)
				: undefined,

			// include updated date for sitemap
			updated: post.metadata?.updated,

			preview: {
				html: preview.toString(),
				// text-only preview (i.e no html elements), used for SEO and the RSS
				// feed. Markdown keeps hard line breaks; collapse them so the value
				// stays on one line inside meta tags.
				text: sanitizeDescription(preview.structuredText ?? preview.toString(), 400)
			},

			// get estimated reading time for the full post
			readingTime: fullReadingTime.text
		};
	})
	// sort by date
	.sort(
		(a, b) =>
			new Date(/** @type {{ date: string }} */ (b).date).getTime() -
			new Date(/** @type {{ date: string }} */ (a).date).getTime()
	)
	// add references to the next/previous post
	.map((post, index, allPosts) => ({
		...post,
		next: allPosts[index - 1],
		previous: allPosts[index + 1]
	}));

/** @param {Date} date */
function addTimezoneOffset(date) {
	const offsetInMilliseconds = new Date().getTimezoneOffset() * 60 * 1000;
	return new Date(new Date(date).getTime() + offsetInMilliseconds);
}
