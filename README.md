# Kantâtis · datos

Catálogo de canciones que lee kantatis.com.

Todos los días una tarea de GitHub revisa:

- Spotify: canciones nuevas que llegan por DistroKid, con portada y fecha.
- El canal de YouTube: el video de cada canción y su título.
- La playlist del domingo: las canciones de la línea de la Misa.

Si algo cambió, actualiza `catalogo.json`. La web lo lee al abrirse, así que no hace falta publicar en Netlify.

## Reglas de los títulos de YouTube

- Si el título dice María, Madre, Virgen, Mariano o Inmaculada, la canción va a Marianas.
- Si es una parte de la Misa (Señor, ten piedad, Gloria, Aleluya, Santo, Cordero de Dios) o dice Entrada, Ofertorio, Comunión o Salida, va a Misa.
- Todo lo demás va a Alabanza y oración.
- El nombre antes del primer `|` debe ser igual al nombre de la canción en Spotify.

## Claves

Necesita dos secretos del repositorio: `SPOTIFY_CLIENT_ID` y `SPOTIFY_CLIENT_SECRET`. Sin ellos la tarea sigue funcionando con YouTube, pero no agrega canciones nuevas.

Para correrla a mano: pestaña Actions, "Actualizar catálogo", botón Run workflow.

Diseño y desarrollo: PrimiTribu DS

🟠 Claude · 11 dic 2026
