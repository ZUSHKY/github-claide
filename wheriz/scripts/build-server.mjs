import { build } from 'esbuild';
await build({ entryPoints: ['src/server/node.ts'], outfile: 'dist/server/node.js', bundle: true, platform: 'node', format: 'esm', target: 'node20', packages: 'external' });
console.log('Serveur construit : dist/server/node.js');
