<script>
	/** @type {string} */
	export let title;
	/** @type {string} */
	export let description;
	/** @type {string} absolute URL of the page */
	export let url;
	/** @type {string} absolute URL of the image */
	export let image;

	// `twitter:domain` should follow whatever host the page is served from,
	// which `url` already carries (see `#lib/site-url.js`).
	$: domain = url.startsWith('http') ? new URL(url).origin : url;
</script>

<svelte:head>
	<!-- Facebook Meta Tags -->
	<meta property="og:url" content={url} />
	<meta property="og:type" content="website" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:image" content={image} />

	<!-- Twitter Meta Tags -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta property="twitter:domain" content={domain} />
	<meta property="twitter:url" content={url} />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={image} />
</svelte:head>
