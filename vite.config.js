import { resolve } from 'path';
import handlebars from 'vite-plugin-handlebars';
import { work, projects, heroLabels, hobbies, hobbiesIntro, hobbiesRange, hobbiesSheet } from './src/App/utils/content.js';

// Build id: compiled into the page (__BUILD__) and published as version.json, so a page the browser served
// from its cache can tell that a newer deploy exists and reload into it (src/freshness.js).
const BUILD = Date.now().toString(36);
const buildStamp = {
	name: 'build-stamp',
	apply: 'build',
	generateBundle() {
		this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) });
	},
};

export default {
	root: 'src/',
	publicDir: '../static/',
	base: './',
	define: {
		__BUILD__: JSON.stringify(BUILD),
	},
	server: {
		open: true,
	},
	build: {
		outDir: '../dist',
		emptyOutDir: true,
		sourcemap: true,
	},
	plugins: [
		handlebars({
			partialDirectory: resolve(__dirname, 'src/App/partials'),
			context: { work, projects, heroLabels, hobbies, hobbiesIntro, hobbiesRange, hobbiesSheet },
		}),
		buildStamp,
	],
};
