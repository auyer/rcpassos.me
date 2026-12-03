<script>
	import { name as siteName } from '#lib/info.js';
	import {
		absoluteUrl,
		hostnameOf,
		imageMimeType,
		sanitizeDescription,
		toIsoDateTime
	} from '#lib/seo.js';

	/** Page title, also rendered as `<title>`. */
	export let title;
	/** Meta description, reused for link previews. */
	export let description = '';
	/** Absolute or root-relative URL of this page. */
	export let url = '/';
	/** Absolute or root-relative URL of the preview image; falsy omits image tags. */
	export let image = '';
	/** Text alternative for the preview image. */
	export let imageAlt = '';
	/** Preview image intrinsic size; only emitted when both are known. */
	export let imageWidth = /** @type {number | undefined} */ (undefined);
	/** @type {number | undefined} */
	export let imageHeight = undefined;
	/** Author name, exposed as `author` and `article:author`. */
	export let author = siteName;
	/** Open Graph object type. */
	export let type = /** @type {'website' | 'article'} */ ('website');
	/** Publication date (`yyyy-MM-dd`, ISO or `Date`) for `article` pages. */
	export let publishedTime = /** @type {string | undefined} */ (undefined);
	/** Last modification date (`yyyy-MM-dd`, ISO or `Date`) for `article` pages. */
	export let modifiedTime = /** @type {string | undefined} */ (undefined);
	/** Keep the page out of search indexes. */
	export let noindex = false;

	$: canonical = absoluteUrl(url);
	$: descriptionText = sanitizeDescription(description, 320);
	$: imageUrl = image ? absoluteUrl(image) : '';
	$: imageType = imageUrl ? imageMimeType(imageUrl) : '';
	$: host = hostnameOf(canonical);
	$: publishedIso = toIsoDateTime(publishedTime);
	$: modifiedIso = toIsoDateTime(modifiedTime);
	$: hasDimensions = typeof imageWidth === 'number' && typeof imageHeight === 'number';
</script>

<svelte:head>
	<title>{title}</title>

	<!-- Standard document metadata. LinkedIn's Post Inspector (and other
	     scrapers) look for these even when Open Graph tags are present. -->
	<meta name="description" content={descriptionText} />
	<meta name="author" content={author} />
	{#if noindex}
		<meta name="robots" content="noindex, nofollow" />
	{/if}
	<link rel="canonical" href={canonical} />

	<!-- Open Graph -->
	<meta property="og:site_name" content={siteName} />
	<meta property="og:type" content={type} />
	<meta property="og:url" content={canonical} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={descriptionText} />
	{#if imageUrl}
		<!-- `name="image"` is what LinkedIn's Post Inspector looks for; the
		     `property` attribute is what Open Graph consumers read. -->
		<meta name="image" property="og:image" content={imageUrl} />
		{#if imageType}
			<meta property="og:image:type" content={imageType} />
		{/if}
		{#if hasDimensions}
			<meta property="og:image:width" content={String(imageWidth)} />
			<meta property="og:image:height" content={String(imageHeight)} />
		{/if}
		{#if imageAlt}
			<meta property="og:image:alt" content={imageAlt} />
		{/if}
	{/if}
	{#if type === 'article'}
		<meta property="article:author" content={author} />
		{#if publishedIso}
			<meta property="article:published_time" content={publishedIso} />
		{/if}
		{#if modifiedIso}
			<meta property="article:modified_time" content={modifiedIso} />
		{/if}
	{/if}

	<!-- Twitter Card -->
	<meta name="twitter:card" content={imageUrl ? 'summary_large_image' : 'summary'} />
	{#if host}
		<meta name="twitter:domain" content={host} />
	{/if}
	<meta property="twitter:url" content={canonical} />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={descriptionText} />
	{#if imageUrl}
		<meta name="twitter:image" content={imageUrl} />
		{#if imageAlt}
			<meta name="twitter:image:alt" content={imageAlt} />
		{/if}
	{/if}
</svelte:head>
