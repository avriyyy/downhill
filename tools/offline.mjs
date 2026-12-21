import { build } from 'vite'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'

const output = '.cache/single'
await build({
  base: './',
  build: {
    outDir: output,
    assetsInlineLimit: 1e7,
    chunkSizeWarningLimit: 1024,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const read = (src) => readFileSync(output + '/' + src, 'utf8')
const embed = (src, type) => 'data:' + type + ';base64,' + readFileSync('public/' + src).toString('base64')
const maps = Object.fromEntries(
  ['bromo', 'merapi', 'rinjani'].map((id) => [id, embed(id + '.bin', 'application/octet-stream')]),
)
const styles = (name) =>
  read(name)
    .replaceAll(/\.{1,2}\/downhill\.webp/g, embed('downhill.webp', 'image/webp'))
    .replaceAll(/\.{1,2}\/arena\.webp/g, embed('arena.webp', 'image/webp'))
const art = Object.fromEntries(
  readdirSync('public/art').map((name) => [
    name,
    embed(
      'art/' + name,
      { webp: 'image/webp', glb: 'model/gltf-binary', wasm: 'application/wasm', js: 'text/javascript' }[
        name.split('.').pop()
      ],
    ),
  ]),
)
let html = read('index.html')
  .replace(/<link rel="preload"[^>]*>/g, '')
  .replace('./mark.svg', embed('mark.svg', 'image/svg+xml'))
html = html.replace(
  /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/,
  (_, name) => '<style>' + styles(name) + '</style>',
)
html = html.replace(
  /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/,
  (_, name) =>
    '<script type="module">window.embeddedTerrain=' +
    JSON.stringify(maps) +
    ';window.embeddedArt=' +
    JSON.stringify(art) +
    ';\n' +
    read(name).replaceAll('</script', '<\\/script') +
    '\n</script>',
)
const notices = readFileSync('public/CREDITS.txt', 'utf8').replaceAll('--', '—')
writeFileSync('Downhill.html', html + '\n<!--\n' + notices + '\n-->\n')
