import { posts } from '#lib/data/posts.js';
import { resolveOrigin } from '#lib/site-url.js';

export const prerender = true;

// make sure this matches your post route
/** @param {string} origin @param {string} slug */
const getPostUrl = (origin, slug) => `${origin}/post/${slug}`;

/**
 * @type {import('@sveltejs/kit').RequestHandler}
 */
export async function GET({ url, setHeaders }) {
	setHeaders({
		'Cache-Control': `max-age=0, s-max-age=600`,
		'Content-Type': 'application/xml'
	});

	// Follows the request host in dev/preview, and `paths.origin` while
	// prerendering the static build.
	const origin = resolveOrigin(url.origin);

	const xml = `<?xml version="1.0" encoding="UTF-8" ?>
    <urlset
      xmlns="https://www.sitemaps.org/schemas/sitemap/0.9"
      xmlns:news="https://www.google.com/schemas/sitemap-news/0.9"
      xmlns:xhtml="https://www.w3.org/1999/xhtml"
      xmlns:mobile="https://www.google.com/schemas/sitemap-mobile/1.0"
      xmlns:image="https://www.google.com/schemas/sitemap-image/1.1"
      xmlns:video="https://www.google.com/schemas/sitemap-video/1.1"
    >
      <url>
        <loc>${origin}</loc>
        <priority>1.0</priority>
      </url>

      ${posts
				.map(
					(post) => `<url>
            <loc>${getPostUrl(origin, post.slug ?? '')}</loc>
            <lastmod
              >${
								post.updated
									? new Date(post.updated).toISOString()
									: new Date(post.date ?? new Date()).toISOString()
							}</lastmod
            >
            <changefreq>monthly</changefreq>
            <priority>1.0</priority>
          </url>`
				)
				.join('')}
    </urlset>`;

	return new Response(xml);
}
