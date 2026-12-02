import fs from 'node:fs';

// Menulis ulang import "three/addons/..." dan "three/examples/jsm/..." menjadi alamat server kita.
// Import "three" polos dibiarkan, karena sudah dipetakan oleh import map halaman (jadi instance three tetap satu).
export function rewriteImports(src) {
  return String(src).replace(
    /(\bfrom\s*|\bimport\s*\(?\s*)(["'])three\/(?:addons|examples\/jsm)\/([^"']+)\2/g,
    '$1$2/vendor/three-addons/$3$2'
  );
}

const CHAR_RE = /^[\w][\w .()-]{0,60}\.(vrm|glb|txt)$/i;

// Daftar file karakter di folder client/assets/characters (vrm / glb / txt).
export function listCharacters(dir) {
  try {
    return fs.readdirSync(dir)
      .filter((n) => CHAR_RE.test(n) && !/^(readme|baca)/i.test(n))
      .sort()
      .map((name) => ({ name, size: fs.statSync(dir + '/' + name).size }))
      .filter((f) => f.size > 1000);
  } catch (e) {
    return [];
  }
}
