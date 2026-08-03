
const esbuild = require('esbuild');
const fs = require('fs');
const code = fs.readFileSync(process.argv[2], 'utf8');
try {
  esbuild.transformSync(code, { loader: 'jsx' });
  console.log('OK');
} catch (e) {
  const l = e.errors && e.errors[0];
  if (l) console.log('ERR col=' + (l.location && l.location.column) + ' text=' + l.text);
  else console.log('ERR ' + (e.message || String(e)));
}
