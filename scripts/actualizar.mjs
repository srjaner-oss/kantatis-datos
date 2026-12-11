// Actualiza catalogo.json con lo que Kantâtis publica en Spotify (vía DistroKid) y YouTube.
// Fuentes:
//  - Spotify Web API (canciones, portadas, fechas). Necesita SPOTIFY_CLIENT_ID y SPOTIFY_CLIENT_SECRET.
//  - RSS público de YouTube del canal (videos y títulos) y de la playlist del domingo (línea de la Misa).
// Solo escribe el archivo si algo cambió.
import { readFile, writeFile } from 'node:fs/promises';

const ARCHIVO = new URL('../catalogo.json', import.meta.url);
const ARTISTA = '3psk7EOwgCxJr8E7zqbUdP';
const CANAL = 'UC0fU-5-cZseJiA7K3CU_MaQ';
const PLAYLIST_DOMINGO = 'PLQ2l8R2nzy2A';
const DIAS_NUEVO = 21;

const cat = JSON.parse(await readFile(ARCHIVO, 'utf8'));
const antes = JSON.stringify({ ...cat, actualizado: null });
const log = (...a) => console.log('·', ...a);

import { norm, full, slug, nombreYT, etiquetaYT, seccion, momento, MOMENTOS } from './reglas.mjs';

// ---------- YouTube (RSS público, sin clave) ----------
async function rss(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`RSS ${r.status} ${url}`);
  const xml = await r.text();
  const dec = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: (e.match(/<yt:videoId>(.*?)<\/yt:videoId>/) || [])[1],
    titulo: dec((e.match(/<title>(.*?)<\/title>/) || [])[1] || ''),
    link: (e.match(/<link rel="alternate" href="(.*?)"/) || [])[1] || '',
  })).filter(v => v.id);
}

// ---------- Spotify ----------
async function spotify() {
  const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: sec } = process.env;
  if (!id || !sec) { log('Sin credenciales de Spotify: no se buscan canciones nuevas.'); return null; }
  const tk = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${id}:${sec}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  }).then(r => r.json());
  if (!tk.access_token) throw new Error('Spotify no entregó token: ' + JSON.stringify(tk));
  const get = u => fetch(u, { headers: { Authorization: 'Bearer ' + tk.access_token } }).then(async r => { if (!r.ok) throw new Error(`Spotify ${r.status} ${u} ${await r.text()}`); return r.json(); });
  const albums = [];
  let u = `https://api.spotify.com/v1/artists/${ARTISTA}/albums?include_groups=album,single&market=CO&limit=10`;
  while (u) { const p = await get(u); albums.push(...p.items); u = p.next; }
  log(`Spotify: ${albums.length} lanzamientos.`);
  return { albums, get };
}

// ---------- 1. Canciones nuevas desde Spotify ----------
const porAlbum = new Map(cat.canciones.map(x => [x.al, x]));
let fallo = false;
const sp = await spotify().catch(e => { console.error('Spotify falló:', e.message); fallo = true; return null; });
if (sp) {
  for (const a of sp.albums) {
    if (porAlbum.has(a.id)) continue;
    const det = await sp.get(`https://api.spotify.com/v1/albums/${a.id}?market=CO`);
    const tracks = det.tracks.items;
    for (const tr of tracks) {
      const nombre = tracks.length === 1 ? a.name : tr.name;
      const m = nombre.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
      const t = (m ? m[1] : nombre).trim(), s = m ? m[2].trim() : undefined;
      let id = slug(t + (s || '')), k = 2;
      while (cat.canciones.some(x => x.id === id)) id = slug(t + (s || '')) + k++;
      const d = a.release_date.length === 4 ? a.release_date + '-01-01' : a.release_date.length === 7 ? a.release_date + '-01' : a.release_date;
      const c = (a.images[0]?.url || '').split('/image/')[1];
      const nueva = { id, t, ...(s && { s }), d, al: a.id, tr: tr.id, c, g: seccion(full({ t, s })) };
      cat.canciones.push(nueva);
      porAlbum.set(a.id, nueva);
      log('Canción nueva:', full(nueva));
    }
  }
}

// ---------- 2. Videos de YouTube ----------
const subidas = await rss(`https://www.youtube.com/feeds/videos.xml?channel_id=${CANAL}`).catch(e => { console.error(e.message); return []; });
const buscar = titulo => { const n = norm(nombreYT(titulo)); return cat.canciones.find(x => norm(full(x)) === n) || cat.canciones.find(x => norm(x.t) === n && !x.s); };
log(`YouTube: ${subidas.length} videos recientes en el canal.`);
for (const v of subidas) {
  if (v.link.includes('/shorts/') || /#shorts/i.test(v.titulo)) continue;
  const x = buscar(v.titulo);
  if (!x) continue;
  if (!x.yt) { x.yt = v.id; log('Video para', full(x)); }
  if (x.yt === v.id) {
    x.ytt = v.titulo;
    if (!x.fijo) x.g = seccion(v.titulo);
  }
}

// ---------- 3. Línea de la Misa desde la playlist del domingo ----------
const domingo = await rss(`https://www.youtube.com/feeds/videos.xml?playlist_id=${PLAYLIST_DOMINGO}`).catch(e => { console.error(e.message); return null; });
log(`Playlist del domingo: ${domingo ? domingo.length : 0} canciones.`);
if (domingo && domingo.length) {
  const misa = [];
  for (const v of domingo) {
    const m = momento(v.titulo);
    const x = cat.canciones.find(c => c.yt === v.id) || buscar(v.titulo);
    if (m && x && !misa.some(z => z.m === m)) misa.push({ m, id: x.id });
  }
  misa.sort((a, b) => MOMENTOS.indexOf(a.m) - MOMENTOS.indexOf(b.m));
  if (misa.length) cat.misa = misa;
}

// ---------- 4. Orden, lanzamiento, etiquetas y canciones nuevas ----------
for (const x of cat.canciones) { if (x.ytt) x.lab = etiquetaYT(x.ytt); else delete x.lab; }
cat.canciones.sort((a, b) => b.d.localeCompare(a.d) || (b.yt ? 1 : 0) - (a.yt ? 1 : 0));
cat.lanzamiento = cat.canciones[0].id;
const hoy = Date.now();
for (const x of cat.canciones) {
  const nuevo = (hoy - new Date(x.d + 'T12:00:00Z')) / 864e5 <= DIAS_NUEVO;
  if (nuevo) x.nuevo = 1; else delete x.nuevo;
}

// ---------- 5. Guardar solo si cambió ----------
// Si Spotify falló, la tarea termina en error para que GitHub avise por correo (igual guarda lo demás).
if (fallo) process.exitCode = 1;
if (JSON.stringify({ ...cat, actualizado: null }) === antes) { log('Sin cambios.'); process.exit(process.exitCode || 0); }
cat.actualizado = new Date().toISOString();
await writeFile(ARCHIVO, JSON.stringify(cat, null, 1) + '\n');
log('Catálogo actualizado. Lanzamiento:', cat.lanzamiento, '· Misa:', cat.misa.map(z => z.m + '=' + z.id).join(', '));
