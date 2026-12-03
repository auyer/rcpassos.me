// Default/canonical origin of the site, used for absolute URLs (og:url,
// og:image, twitter:domain, feeds, sitemap).
//
// Runtime resolution lives in `#lib/site-url.js`: at request time (dev, preview,
// any SSR) the origin follows the hostname the page was served from; static
// prerendered HTML uses `paths.origin` from `vite.config.js`, which reads
// PUBLIC_SITE_URL and falls back to this value.
export const website = 'https://rcpassos.me';

export const firstName = 'Rafael';
export const lastName = 'Passos';
export const name = `${firstName} ${lastName}`;

// Used for the landing page & footer of posts
export const avatar_avif = '/assets/profile.avif';
export const avatar_png = '/assets/profile.png';

export const bio = `\
I'm Rafael Passos.
This blog is a place where I share fun experiences.
A personal incentive to keep learning.
Written by a Human`;

export const bio_splitted = bio.split(/\n/).map((line) => line.replace(/\.$/, ''));

// Your social usernames, empty strings won't be used.
// For sake of the live demo, I'm using `username/repo` for github,
// but you can replace with just your username.
export const github = 'auyer';
export const linkedin = 'passosRafael';
export const debian = 'https://salsa.debian.org/rcpassos';
export const gitlab = 'https://gitlab.com/auyer/';
export const mastodon = 'https://mastodon.social/@auyer';
export const stackoverflow = '5621569/auyer?tab=profile';
export const xmpp = 'xmpp:auyer@chat.rcpassos.me';
export const matrix = 'rafael:matrix.rcpassos.me';
export const codeberg = 'https://codeberg.org/auyer';
export const gpg = 'rcpassos.public.asc';
