import esbuild from 'esbuild';

esbuild.build({
  entryPoints: ['src/content.js'],
  bundle: true,
  outfile: 'public/dist/content.bundle.js',
  format: 'esm',
  target: ['chrome90'],
  sourcemap: 'inline',
  logLevel: 'info',
  loader: { '.css': 'text' },
}).catch(() => process.exit(1));
