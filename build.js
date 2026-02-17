/**
 * Simple build script that copies the UMD source to dist/ and creates
 * a minified version. Since src/plugin.js already uses a UMD wrapper,
 * no bundler is needed — just copy and minify.
 */
const fs = require('fs');
const path = require('path');

const srcPath = path.join(__dirname, 'src', 'plugin.js');
const distDir = path.join(__dirname, 'dist');
const distPath = path.join(distDir, 'query-builder-relative-dates.js');
const distMinPath = path.join(distDir, 'query-builder-relative-dates.min.js');

// Ensure dist/ exists
if (!fs.existsSync(distDir)) {
	fs.mkdirSync(distDir, { recursive: true });
}

// Read source
const source = fs.readFileSync(srcPath, 'utf8');

// Write unminified dist
fs.writeFileSync(distPath, source, 'utf8');
console.log('Created: dist/query-builder-relative-dates.js');

// Basic minification: strip comments and collapse whitespace
// For a more robust minification, install terser: npm install --save-dev terser
let minified = source;
try {
	const { minify } = require('terser');
	minify(source, {
		compress: true,
		mangle: true,
		output: { comments: /^!|@license|@preserve/ }
	}).then(function (result) {
		fs.writeFileSync(distMinPath, result.code, 'utf8');
		console.log('Created: dist/query-builder-relative-dates.min.js (terser)');
	});
} catch (e) {
	// Terser not available — just copy the unminified version
	fs.writeFileSync(distMinPath, source, 'utf8');
	console.log('Created: dist/query-builder-relative-dates.min.js (unminified — install terser for minification)');
}
