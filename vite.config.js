import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const readJson = (relativePath) => {
	const filePath = new URL(relativePath, import.meta.url);
	return JSON.parse(fs.readFileSync(filePath, 'utf8'));
};

const stripLeadingLineComments = (source) => {
	return String(source || '').replace(/^(?:\/\/[^\n]*\n)+\s*/, '');
};

const buildBanner = (packageData, buildDateValue) => {
	const buildDate = buildDateValue || new Date().toISOString().slice(0, 10);
	const licenseTag = String(packageData?.license || '').trim();
	const repositoryTag = String(packageData?.repository?.url || '')
		.replace(/\.git$/i, '')
		.trim();

	return `/**
 * @file Quick Edit
 * @description Edit sections of a page without leaving the article. Based on [[:en:w:User:BrandonXLF/QuickEdit]] by [[:en:w:User:BrandonXLF]]. Some changes from [[meta:User:Jack who built the house/editHere.js]] by [[meta:User:Jack who built the house]]. Extra functions and refactoring by [[meta:Iniquity]].
 * @author BrandonXLF
 * @author Jack who built the house
 * @author Iniquity
 * @license ${licenseTag || 'CC-BY-SA-3.0'}
 * @documentation ${packageData.documentation}
 * @repository ${repositoryTag || packageData.documentation}
 * @version ${packageData.version}
 * @buildDate ${buildDate}
 */`;
};

export default defineConfig(({ command, mode }) => {
	const isProd = command === 'build' && mode === 'production';
	const isDev = command === 'serve' || mode === 'development';
	const pkg = readJson('./package.json');
	const buildDate = new Date().toISOString().slice(0, 10);
	const banner = buildBanner(pkg, buildDate);

	return {
		define: {
			__DEV__: isDev,
			__PROD__: isProd
		},
		plugins: [
			{
				name: 'quick-edit-banner',
				apply: 'build',
				enforce: 'post',
				generateBundle(_options, bundle) {
					const pkgNow = readJson('./package.json');
					const bannerNow = buildBanner(pkgNow);
					for (const [ fileName, chunk ] of Object.entries(bundle)) {
						if (chunk.type === 'chunk' && fileName.endsWith('.js')) {
							chunk.code = `${bannerNow}\n${chunk.code}\n`;
						}
					}
				}
			},
			{
				name: 'quick-edit-copy-assets',
				apply: 'build',
				generateBundle() {
					const loaderSource = path.resolve(__dirname, 'scr', 'quickEdit.js');
					if (fs.existsSync(loaderSource)) {
						this.emitFile({
							type: 'asset',
							fileName: 'quickEdit.js',
							source: `${banner}\n${stripLeadingLineComments(fs.readFileSync(loaderSource, 'utf8'))}\n`
						});
					}

					const cssSource = path.resolve(__dirname, 'css', 'quickEdit-core.css');
					if (fs.existsSync(cssSource)) {
						this.emitFile({
							type: 'asset',
							fileName: 'quickEdit-core.css',
							source: fs.readFileSync(cssSource, 'utf8')
						});
					}
				}
			}
		],
		build: {
			emptyOutDir: true,
			lib: {
				entry: path.resolve(__dirname, 'scr', 'quickEdit-core.js'),
				name: 'QuickEdit',
				fileName: () => 'quickEdit-core.js',
				formats: [ 'iife' ]
			},
			target: 'es2021',
			minify: isProd ? 'esbuild' : false,
			sourcemap: isDev,
			rollupOptions: {
				output: {
					extend: true,
					inlineDynamicImports: true,
					entryFileNames: 'quickEdit-core.js',
					chunkFileNames: 'quickEdit-core.js'
				}
			},
			reportCompressedSize: false,
			chunkSizeWarningLimit: 1000
		},
		publicDir: false
	};
});
