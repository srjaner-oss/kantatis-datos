// Reglas para leer los títulos de Kantâtis. Las usa actualizar.mjs.
export const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[“”"'’¡!¿?.,:;()\[\]-]/g, ' ').replace(/\s+/g, ' ').trim();
export const full = x => x.s ? `${x.t} (${x.s})` : x.t;
export const slug = s => norm(s).replace(/ /g, '').slice(0, 24) || 'cancion';

// Nombre de la canción dentro de un título de YouTube: lo que va antes del primer "|".
export function nombreYT(titulo) {
  let n = titulo.split('|')[0];
  n = n.replace(/\s+-\s+kant[aáâā]tis.*$/i, '').replace(/[“”"]/g, '');
  return n.trim();
}
// Etiqueta del título de YouTube: lo que va después de "Kantátis", sin "(Video con letra)" ni "Video oficial".
export function etiquetaYT(titulo) {
  const partes = titulo.split('|').map(p => p.trim()).slice(1)
    .filter(p => !/^kant[aáâā]tis/i.test(p) && !/video oficial/i.test(p));
  return partes.join(' · ').replace(/\(?video con letra\)?/i, '').trim();
}

// Sección de la web según el título.
export function seccion(titulo) {
  const t = norm(titulo);
  if (/\b(maria|madre|virgen|mariano|mariana|inmaculada)\b/.test(t)) return 'mariana';
  if (/^(senor ten piedad|gloria|aleluya|santo|cordero de dios)\b/.test(t) ||
      /\b(entrada|ofertorio|comunion|salida)\b/.test(t)) return 'misa';
  return 'oracion';
}
// Momento de la Misa según el título.
export const MOMENTOS = ['entrada', 'piedad', 'gloria', 'aleluya', 'ofertorio', 'santo', 'cordero', 'comunion', 'salida'];
export function momento(titulo) {
  const t = norm(titulo), n = norm(nombreYT(titulo));
  if (/\bten piedad\b/.test(n)) return 'piedad';
  if (/^gloria\b/.test(n)) return 'gloria';
  if (/^aleluya\b/.test(n)) return 'aleluya';
  if (/^santo\b/.test(n)) return 'santo';
  if (/^cordero de dios\b/.test(n)) return 'cordero';
  for (const m of ['entrada', 'ofertorio', 'comunion', 'salida']) if (new RegExp('\\b' + m + '\\b').test(t)) return m;
  return null;
}

