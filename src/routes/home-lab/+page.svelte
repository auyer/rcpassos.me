<script lang="js">
	import HomelabGraph from '#lib/components/HomelabGraph.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { absoluteUrl } from '#lib/site-url.js';

	import homelabPhotoUrl from './homelab.avif?url';
</script>

<svelte:head>
	<title>Homelab Docs</title>
	<meta name="description" content="Interactive visualization of my home lab infrastructure." />
</svelte:head>

<Seo
	title="Homelab Docs"
	description="Interactive visualization of my home lab infrastructure."
	url={absoluteUrl('/home-lab')}
	image={absoluteUrl('/og/pages/home-lab.png')}
/>

<div class="homelab-page">
	<div class="homelab-header-wrap">
		<header class="homelab-header">
			<div class="homelab-header-text">
				<h1>Home Lab</h1>
				<p>Personal map of my HomeLab. Some of these are configured with Ansible</p>
				<p>Most parts live under my desk :)</p>
				<p>
					<a href="https://github.com/auyer/HomeLab">auyer/Homelab</a>
				</p>
			</div>
			<div class="homelab-header-media">
				<img
					src={homelabPhotoUrl}
					alt="Home Lab mini-rack under my desk. One SFF PC with a 3D printed Hard Drive Slots, 3 Mini PCs, one router, and a ventilation controller."
					loading="lazy"
				/>
			</div>
		</header>
	</div>

	<div class="homelab-graph-wrap">
		<HomelabGraph />
	</div>
</div>

<style>
	:global(.homelab-page) {
		display: flex;
		flex-direction: column;
		height: calc(100vh - 5.5rem);
	}

	:global(.homelab-header-wrap) {
		max-width: 1024px;
		width: 100%;
		margin: 0 auto;
		padding: 1rem 1rem 0 1rem;
		flex-shrink: 0;
	}

	:global(.homelab-header) {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		padding-top: 1rem;
		border-bottom: 1px solid var(--terminal-border);
		padding-bottom: 1rem;
		margin-bottom: 0;
	}

	:global(.homelab-header-text) {
		flex: 1 1 55%;
		width: 100%;
	}

	:global(.homelab-header-media) {
		flex: 1 1 45%;
		width: 100%;
	}

	:global(.homelab-header-media img) {
		max-width: 100%;
		height: auto;
	}

	@media (min-width: 768px) {
		:global(.homelab-header) {
			flex-direction: row;
		}
	}

	:global(.homelab-header h1) {
		font-size: 1.25rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--terminal-fg);
	}

	:global(.homelab-header p) {
		color: var(--terminal-fg2);
		margin-top: 0.5rem;
	}

	:global(.homelab-graph-wrap) {
		flex: 1 1 0;
		min-height: 0;
		padding: 0 1rem 1rem 1rem;
	}
</style>
