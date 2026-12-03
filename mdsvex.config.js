import { anchors } from '@mdsvex/plugin-anchors';
import { toc } from '@mdsvex/plugin-toc';
import { external_links } from '@mdsvex/plugin-external-links';
import { createHighlighter } from 'shiki';

// Shiki is loaded once, up front, so the highlighter itself can be synchronous,
// which is what mdsvex 1.x requires.
const THEMES = {
	light: 'catppuccin-latte',
	dark: 'catppuccin-mocha'
};

// Every non-`text` language used by a fence in `posts/`. Add to this list when a
// document starts using another one.
const LANGUAGES = ['bash', 'c', 'cpp', 'go', 'python', 'yaml', 'xml', 'diff'];

const shiki = await createHighlighter({
	themes: Object.values(THEMES),
	langs: LANGUAGES
});

// Fences whose content is a unified/git diff rather than a single source file.
// ` ```diff ` and ` ```git ` keep working as plain diff; ` ```<lang> diff ` (e.g.
// ` ```c diff `) renders the body with real syntax highlighting and layers the
// add/remove styling on top.
const DIFF_FENCES = new Set(['diff', 'git', 'patch']);

// Extension -> loaded language id, used to infer the base language of a bare
// ` ```diff `/` ```git ` fence from its `--- a/…` / `+++ b/…` headers.
const EXT_LANG = {
	c: 'c',
	h: 'c',
	cc: 'cpp',
	cpp: 'cpp',
	cxx: 'cpp',
	hpp: 'cpp',
	hh: 'cpp',
	go: 'go',
	py: 'python',
	yml: 'yaml',
	yaml: 'yaml',
	xml: 'xml',
	sh: 'bash',
	bash: 'bash'
};

function inferDiffLang(code) {
	const match = code.match(/^(?:---|\+\+\+) [ab]\/(.+?)(?:\t| {2,}|$)/m);
	if (!match) return null;
	const filename = match[1];
	const ext = filename.includes('.')
		? filename.split('.').pop().toLowerCase()
		: filename.toLowerCase();
	return EXT_LANG[ext] ?? null;
}

/**
 * Strips the diff markers (`+`, `-`) before Shiki tokenizes so the body gets
 * real syntax highlighting, then re-adds them as non-selectable gutter markers
 * and tags each line (`diff add` / `diff remove` / `diff context` / `diff meta`)
 * for CSS styling.
 */
function diffTransformer() {
	// One entry per line, filled in `preprocess` and consumed in `line`.
	const lineInfo = [];

	const isMeta = (line) =>
		/^@@/.test(line) ||
		/^(---|\+\+\+)\s/.test(line) ||
		/^(diff --git |index |new file mode|deleted file mode|similarity index|rename (from|to)|\\ No newline)/.test(
			line
		);

	return {
		name: 'mdsvex-diff',
		preprocess(code) {
			lineInfo.length = 0;
			const cleaned = code.split('\n').map((line) => {
				let type;
				let content;
				if (isMeta(line)) {
					type = 'meta';
					content = line;
				} else if (line.startsWith('+')) {
					type = 'add';
					content = line.slice(1);
				} else if (line.startsWith('-')) {
					type = 'remove';
					content = line.slice(1);
				} else {
					type = 'context';
					content = line;
				}
				lineInfo.push({ type, display: line });
				return content;
			});
			return cleaned.join('\n');
		},
		pre(pre) {
			this.addClassToHast(pre, 'has-diff');
		},
		line(line, n) {
			const info = lineInfo[n - 1];
			if (!info) return;

			if (info.type === 'meta') {
				// Hunk/file headers are metadata, not code: drop the token spans
				// and render the raw line.
				this.addClassToHast(line, ['diff', 'meta']);
				line.children = [{ type: 'text', value: info.display }];
				return;
			}

			this.addClassToHast(line, ['diff', info.type]);
			if (info.type === 'add' || info.type === 'remove') {
				line.children.unshift({
					type: 'element',
					tagName: 'span',
					properties: { class: 'diff-marker' },
					children: [{ type: 'text', value: info.type === 'add' ? '+' : '-' }]
				});
			}
		}
	};
}

/** @type {import('mdsvex').MdsvexOptions} */
export default {
	extensions: ['.svx', '.md'],

	// Replaces rehype-slug: the ids are GitHub's, which is what the site had.
	heading_ids: true,

	// Replaces the 0.x `smartypants: { quotes: true, dashes: 'oldschool' }`.
	// `dashes: true` is the default and means the same as 'oldschool' did.
	smart_punctuation: true,

	plugins: [
		// Replaces rehype-autolink-headings with `behavior: 'wrap'`.
		anchors({ position: 'wrap' }),
		// Replaces @vcarl/remark-headings plus the custom `headings()` transformer.
		// The data lands on `plugin_data.toc.headings` of the compiled module.
		toc(),
		// Replaces the rel="nofollow" mdsvex 0.x put on links to other sites.
		external_links({ rel: ['nofollow'] })
	],

	/**
	 * @param {string} code
	 * @param {{ lang: string, meta: string, inline: boolean, filename?: string }} info
	 */
	highlight: (code, { lang, meta, inline }) => {
		if (inline) return null;

		const metaTokens = (meta || '').trim().split(/\s+/).filter(Boolean);
		const isDiff = metaTokens.includes('diff') || DIFF_FENCES.has(lang);

		if (!isDiff) {
			const language = lang || 'text';
			if (language !== 'text' && !shiki.getLoadedLanguages().includes(language)) {
				// Render unknown languages as plain code rather than failing the build.
				console.error(`[mdsvex] no highlighter for fence language "${lang}", rendering plain`);
				return null;
			}
			return shiki.codeToHtml(code, { lang: language, themes: THEMES });
		}

		// ` ```c diff ` uses the fence language as the base; ` ```diff `/` ```git `
		// try a language hint in the meta (` ```diff c `), then the file extension.
		const baseLang = DIFF_FENCES.has(lang)
			? (metaTokens.find((token) => shiki.getLoadedLanguages().includes(token)) ??
				inferDiffLang(code))
			: lang;

		const language = baseLang && shiki.getLoadedLanguages().includes(baseLang) ? baseLang : 'diff';

		return shiki.codeToHtml(code, {
			lang: language,
			themes: THEMES,
			transformers: [diffTransformer()]
		});
	}
};
