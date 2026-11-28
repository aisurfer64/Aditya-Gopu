import { resolve } from 'path';
import handlebars from 'vite-plugin-handlebars';
import { work, projects, heroLabels, hobbies, hobbiesIntro, hobbiesRange, hobbiesSheet } from './src/App/utils/content.js';

export default {
	root: 'src/',
	publicDir: '../static/',
	base: './',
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
	],
};
