# BUGS.md: bugs por sitio

> Anota aquí cada bug que aparezca al probar un módulo. Una entrada por bug, con este formato:
> `fecha · operación (popular/latest/search/details/pages/home/filters) · síntoma · causa · estado (abierto/resuelto)`.
> Si un sitio mostró texto dirigido a una IA (intento de inyección), anótalo en la primera sección.

## Sitios hostiles / inyección detectada

- 2026-12-01 · IKAGAI · el sanitizador marcó cadenas de aspecto base64 en URL de imágenes del HTML; son una alerta automática y no se ha determinado que sean maliciosas. Se trataron como datos y no se ejecutaron.

## zonatmo

- 2026-11-13 · home/search (espejo) · si `zonatmo.org` falla, las listas y la búsqueda pasan al espejo `zonatmo.to`, pero sus ids son `/manga/<id>/<slug>` y no coinciden con los `/library/…` del sitio principal: lo guardado como favorito/historial con un id no se abre desde el otro sitio · causa: dos sitios con esquemas de id distintos · abierto (sin mapeo entre ids).
- 2026-11-13 · details (espejo) · sin relacionados; el enlace `view_url` de cada capítulo apunta a un sitio externo (`lectorxd.com`, no usado) · abierto.
- 2026-11-13 · details (espejo) · los capítulos llegan de 25 en 25: una serie larga hace una petición por cada 25 (tope de 60 páginas = 1 500 capítulos) · abierto.
- 2026-11-13 · popular (espejo) · el espejo no tiene «me gusta»: «Más populares» se ordena por puntuación · aproximación · abierto.
- 2026-11-13 · home/search (espejo) · el listado de `zonatmo.to` no trae `is_erotic`, así que no se muestra la insignia +18; solo el filtro «Ocultar +18» (`erotic=0`) lo respeta · abierto.
- 2026-11-13 · filters · los filtros del sitio principal solo se probaron con HTTP desde Node (24 tarjetas y `type`/`genders[]`/`exclude_genders[]` aceptados), no dentro de la app; el filtro «Ocultar +18» excluye los géneros +18, +19, Erótica, Adulto y Smut, no los marcados solo con `book-meta-mature` · abierto.
- 2026-11-13 · sitio hostil (menor) · el HTML de `zonatmo.to`/`.net` incluye en `siteConfig.routes.pages` rutas de spam en ruso; no es texto dirigido a una IA, el módulo no lo lee · anotado.
- 2026-11-13 · manifest · se quita `nsfw: true` por petición del mantenedor (hay más series SFW que +18); las listas siguen mostrando +18 salvo con el filtro «Contenido» · decisión, no bug.
- 2026-11-26 · details · `PARSE` «La página no es una ficha de serie» en cualquier serie de `zonatmo.org` · el sitio rediseñó la cabecera de la ficha (`h1.element-title` → `h1.zt-hd__title`, etc.); capítulos, lector y relacionados no cambiaron · resuelto en 0.3.1.
- 2026-11-28 · details · «El Mejor Ingeniero del Mundo» (`/library/manhwa/30664/…`) daba `PARSE` en el teléfono: era el mismo rediseño; comprobado en vivo que la página trae `h1.zt-hd__title` («El Mejor Ingeniero del Mundo»), que 0.3.1 ya lee · resuelto en 0.3.1 (falta verlo en el teléfono con 0.3.1 instalada).

## yupmanga

- 2026-11-13 · pages · el capítulo fallaba con `UNSUPPORTED` («el reto del lector cambió de formato») · causa: el reto pasó a JS polimórfico que lee el DOM/CSS oculto de la ficha · **resuelto** en 0.1.1 (intérprete cerrado `miniJs.js`).
- 2026-11-13 · pages · con una respuesta errónea al reto el sitio da un token sin `chapter_id` y redirige al home · causa: validación del servidor engañosa · **resuelto** (el módulo da `BLOCKED` si falta `chapter_id`).
- 2026-11-20 · pages · en el S25 (Expo Go, 0.1.1) abrir un capítulo daba `UNSUPPORTED` por el acento grave (plantillas) · causa: el reto es ahora un ofuscador general de JS (plantillas, `const/let`, desestructuración, `for…of`, flechas, clases con `new`/`this`, `function*`/`yield`, `try/finally`, `do…while`, spread, `**`, parámetros por defecto, `Array.from(x, fn)`…) · **resuelto** en 0.2.0: `miniJs.js` ampliado (sigue sin `eval`) y 35 variantes reales resueltas sin error.
- 2026-11-20 · pages · la respuesta del reto se calculaba mal aunque el JS corriera: la ficha ahora trae un `<style>` con una cascada CSS completa (`:nth-child`, `:not`, `[class~=]`, `[id=]`, escapes hex, atajo `flex`, `var(--x)`, `!important`, `style` en línea) y comentarios `<!--</div>-->` dentro del nodo · causa: la simulación de estilos era un regex ingenuo · **resuelto** en 0.2.0 con `bin/utils/boxStyle.js` (cascada mínima). Verificado contra el servidor: 16/16 respuestas aceptadas (id real de capítulo) y la cadena hex es la misma (`130d15d7`) en todas las variantes.
- 2026-11-20 · pages · el POST de `open_chapter` sin cabecera `Origin` recibe un `chapter_id` señuelo y un token que el lector rechaza (302 al home) aunque la respuesta sea correcta · causa: anti-bot del sitio · **resuelto** en 0.2.0 (`Origin` en todos los POST).
- 2026-11-20 · popular/latest/home · en Aventuras, YupManga abría con «Ningún resultado» · causa: el módulo no declaraba `home/list/filters`, así que la app no tenía cómo listar por género · **resuelto** en 0.2.0: `home` (Más leídas, Últimas publicaciones), `list`, `filters` (género; 21 géneros de `/categorias`) y `search("", page, {genre})` sobre `/genero/<slug>?page=N`. `latest` ya pagina (`/?page=N`). `/top` no pagina.
- 2026-11-13 · popular/latest/search/details · portadas en blanco en la app (reporte del mantenedor) · causa: verificado en vivo que el módulo es correcto: `image-proxy-v2.php?…context=cover` responde 200 `image/webp` con las cabeceras que entrega el módulo (también sin cookie) · **abierto, del lado de la app**: el cargador de imágenes de RyuuNest debe enviar `headers` de `ImageRef` (Referer/User-Agent) y aceptar WebP; si Cloudflare rechaza la huella TLS del cliente de la app, hay que cargarlas con `host.fetch`.
- 2026-11-13 · pages · el interstitial de anuncio obliga a esperar ~9 s por capítulo y el sitio limita las lecturas por día (`quota_exceeded` → `RATE_LIMITED`) · abierto (decisión del sitio).
- 2026-11-13 · sitio frágil · el reto cambia de forma sin aviso (ya van tres formatos); si falla con `UNSUPPORTED: JS/CSS no soportado: …` hay que ampliar `miniJs.js`/`boxStyle.js` con una captura nueva (ver «Depurar el reto» en `tools/README.md`) · abierto (vigilar).
- 2026-11-20 · sitio · Cloudflare limita a ~35 peticiones seguidas a `get_challenge.php` (429 «Just a moment…») · anotado (no afecta a un uso normal).

## m440 (MangasIn)

- 2026-11-13 · popular/latest/search/home · en la app las portadas no cargan y las tarjetas quedan en blanco (reporte del mantenedor) · causa: investigado el 2026-11-20: las portadas (`/uploads/manga/<slug>/cover/cover_250x350.jpg`, WebP servido como `.jpg`) responden 200 con las cabeceras del módulo y el dominio está en `permissions.domains`, así que el módulo es correcto · **abierto, del lado de la app** (mismo diagnóstico que yupmanga: cabeceras de `ImageRef` y huella TLS del cliente de imágenes).
- 2026-11-13 · home/search sin texto · `/manga-list` y `/filterList` dan 403 (Cloudflare «Just a moment…») a HTTP simple y a `Fetcher`; solo pasan con navegador sigiloso · causa: Cloudflare con reto JS en esas rutas; el 2026-11-20 sigue dando 403 incluso con huella TLS de Chrome (curl_cffi), solo lo pasa un navegador real · **abierto, del sitio** (el módulo omite las secciones del directorio si recibe `BLOCKED`; popular/latest/search/details/pages no dependen de ellas).
- 2026-11-13 · latest · `/releases` ignora `?page=`; el home no pagina · causa: el sitio no ofrece más páginas de actualizaciones · abierto (sin solución en el módulo).
- 2026-11-13 · filters · el filtro `tag`/`author`/`artist` existe en `/filterList` pero no se expone (semántica sin verificar) · abierto.
- 2026-11-13 · search · el autocompletado devuelve ≤20 y no pagina; con texto + género solo filtra esos 20 · abierto.

## luscious

- 2026-11-22 · todas · `host.fetch` sin huella de navegador recibe 403 «Just a moment» de Cloudflare en la API (`www.luscious.net/graphql/nobatch/`) · causa: WAF por huella TLS · abierto (sin verificar en el teléfono; se tipa `BLOCKED`).
- 2026-11-22 · pages/portadas · parte de las imágenes son AVIF (`cdn3.luscious.net`) · causa: el sitio las sirve así · abierto (sin verificar que la app las decodifique).
- 2026-11-27 · home · en Hermes `PARSE «sections[0]: «items» debe ser una lista»` (y en FanFox «Cannot read property 'items' of undefined») · causa real: el `await` dentro de una flecha async con parámetros desestructurados devuelve `undefined` en Hermes; el arreglo 0.1.1 (quitar el spread) NO lo resolvía · resuelto en 0.1.2 (bucle `for…of` secuencial); pendiente de confirmar en el teléfono.
- 2026-11-27 · details · en el S25, al abrir un álbum: «details() devolvió una forma fuera del contrato (SPEC §6.2): «altTitles» debe ser una lista» · causa: `details.js` no devolvía `altTitles` · resuelto en 0.1.3 (`altTitles: []`; test con el validador de la app).
- 2026-11-27 · pages · `TIMEOUT` en `AlbumListOwnPictures` en el S25 (Expo Go, 2 de 2) · no se reproduce el 2026-11-27 (respuesta en 48 ms; desde el PC 240 ms por página): conexión muerta de Expo Go sin el OkHttp con ping de G6, no el módulo · cerrado (verificar con el APK).
- 2026-11-27 · pages · los álbumes de más de 1000 imágenes se cortaban en 1000 (el API anónimo corta cada `display` en 20 páginas y no deja cambiar `items_per_page`) · resuelto en 0.1.4: si `date_newest` llega al tope, se completa con `date_oldest` hasta solaparse (hasta 2000; álbum 326430: 1321/1321 en 27 peticiones).

## fanfox

- 2026-11-22 · pages/portadas · las URL llevan `token` y `ttl` (caducan en ~1 día) y dan 403 sin `Referer: https://fanfox.net/` · causa: diseño del sitio · abierto (la app no debe cachear las URL mucho tiempo y debe enviar los `headers` de `ImageRef`).
- 2026-11-22 · details · una serie inexistente redirige a `/search`; el módulo da `NOT_FOUND` por la URL final o por `Location`. Si la app no rellena `HttpResponse.url` (P-74) y sigue la redirección, sale `PARSE` en vez de `NOT_FOUND` · abierto (del lado de la app).
- 2026-11-22 · search · el filtro de género admite uno solo: con varios (`genres=1,12`), el servidor ignora alguno · causa: límite del sitio · abierto (el filtro es `select`).
- 2026-11-27 · home · en Hermes `PARSE «sections[0]: «items» debe ser una lista»` (y en FanFox «Cannot read property 'items' of undefined») · causa real: el `await` dentro de una flecha async con parámetros desestructurados devuelve `undefined` en Hermes; el arreglo 0.1.1 (quitar el spread) NO lo resolvía · resuelto en 0.1.2 (bucle `for…of` secuencial); pendiente de confirmar en el teléfono.

### Posibles bugs (fanfox)

- 2026-11-22 · pages (respaldo) · **aviso:** si un capítulo se leyó por la vía de escritorio (`chapterfun.ashx`), puede faltar su última imagen. Ese lector cuenta en `imagecount` un anuncio final y lo sirve con nombres que parecen páginas (`cp_e18.jpg`, `d01f.jpg`, `d025.jpg`), así que el respaldo descarta siempre la última. Si un capítulo no trae anuncio, se pierde una página real · causa: anuncio del sitio · posible bug (comprobado en 3 capítulos). La vía principal (vista móvil) no trae el anuncio ni pierde páginas; el respaldo solo entra si la móvil llega vacía. El lector lo avisa: en ese caso `pages` devuelve `title` = «Aviso: se quitó un anuncio al final; puede faltar la última página».
- 2026-11-22 · manifest · `nsfw: false` aunque hay series para adultos (la cookie `isAdult=1` las muestra). Contradice la «declaración honesta» de `AGENTS.md` §0, pero se mantiene por decisión del mantenedor: hay más series SFW, la ficha marca `nsfw: true` si tiene Adult, Smut o Mature, y la app ya avisa por cómic NSFW (segundo aviso). Las listas no lo indican · posible bug (decisión aceptada).

## e-hentai

- 2026-11-22 · latest/search · la página N cuesta N peticiones (paginación por cursor `?next=`, sin estado en el módulo) · causa: el sitio quitó `?page=` · abierto (aceptado por el mantenedor; arreglo real = cursor opaco en el contrato de la app).
- 2026-11-22 · todas · veto temporal de IP («temporarily banned») por exceso de cargas; se tipa `RATE_LIMITED` · causa: límite del sitio · abierto (no se alcanzó en la prueba del 2026-11-22: 544 peticiones en ~10 min, de ellas 144 seguidas al dominio principal a ~3,7/s; ver NOTES).
- 2026-11-22 · pages · al agotar la cuota de imágenes el sitio sirve `509.gif`; se tipa `RATE_LIMITED` · causa: límite del sitio · abierto.
- 2026-11-22 · pages · las URL H@H (`*.hath.network`, a veces con puerto) caducan (`keystamp`) · causa: diseño del sitio · abierto (la app no debe cachear las URL mucho tiempo; sin verificar puertos en el visor).
- 2026-11-27 · home · en Hermes `PARSE «sections[0]: «items» debe ser una lista»` (y en FanFox «Cannot read property 'items' of undefined») · causa real: el `await` dentro de una flecha async con parámetros desestructurados devuelve `undefined` en Hermes; el arreglo 0.1.1 (quitar el spread) NO lo resolvía · resuelto en 0.1.2 (bucle `for…of` secuencial); pendiente de confirmar en el teléfono.

## hitomi

- 2026-11-27 · home · en Hermes `PARSE «sections[0]: «items» debe ser una lista»` (y en FanFox «Cannot read property 'items' of undefined») · causa real: el `await` dentro de una flecha async con parámetros desestructurados devuelve `undefined` en Hermes; el arreglo 0.1.1 (quitar el spread) NO lo resolvía · resuelto en 0.1.2 (bucle `for…of` secuencial); pendiente de confirmar en el teléfono.

## mangation

- 2026-11-22 · search · la API de búsqueda (`/public/mangas?q=`) devuelve 5 resultados como máximo y no pagina · causa: límite del sitio · mitigado (búsqueda híbrida: con 5 resultados se recorre la library, ≤10 páginas de 24; si el catálogo pasa de 240 obras, subir `MAX_LIBRARY_PAGES`).
- 2026-11-22 · details/pages/popular/géneros · se leen de `__data.json`, la ruta interna de SvelteKit (formato devalue), no de la API pública · causa: el sitio no expone ficha ni lector en la API · abierto (un despliegue puede cambiar la forma; las pruebas con fixtures no lo detectan).
- 2026-11-22 · latest · «Nuevos» ordena por alta de la serie, no por capítulo actualizado · causa: la API solo admite `sort=newest|oldest` · abierto.
- 2026-11-22 · search · el filtro de género no se combina con tipo/demografía/estado/orden (`/genre/<slug>` no los acepta) · causa: límite del sitio · abierto (+18 sí se aplica en local).
- 2026-11-27 · home · en Hermes `PARSE «sections[0]: «items» debe ser una lista»` · causa real: el `await` dentro de una flecha async con parámetros desestructurados devuelve `undefined` en Hermes (la 0.1.1 solo quitó el spread y no bastó) · resuelto en 0.1.2 (bucle `for…of` secuencial); la búsqueda de 0.1.1 (`const extra = await …`) se mantiene. Pendiente de confirmar en el teléfono.

### Posibles bugs (mangation)

- 2026-11-22 · listas · las novelas (`type: novela`) se excluyen sin verificar: hoy no hay ninguna en el catálogo · posible bug (si aparecen con imágenes, quitar el filtro `isComic`).
- 2026-11-22 · todas · tras ~45 peticiones seguidas el DNS local dejó de resolver el dominio y la conexión por IP falló durante un rato · causa: sin determinar (red local o corte del sitio) · posible bug.
- 2026-11-27 · details · el capítulo salía «Capítulo 103: Capítulo 103.00» porque el módulo anteponía la numeración y la app también · resuelto en 0.1.3 (el título es el del sitio; la app antepone «Capítulo N» y no lo repite si ya viene numerado).

## visormanga

- 2026-11-26 · pages · capítulos viejos con el lector cargado pero sin imágenes (`servers-all` vacío, `all_imgs_url = []`) daban `PARSE` «El capítulo no trae imágenes» · causa: el sitio no tiene imágenes para esos capítulos · **resuelto** en 0.1.1: `NOT_FOUND` «El sitio no tiene imágenes para este capítulo».
- 2026-11-26 · pages/portadas · el CDN de imágenes `v2.imgvtmo.com` (todo `imgvtmo.com`) está caído para todos: el DNS público lo resuelve a un aparcamiento de Porkbun (207.207.210.x) y el TLS falla; la app muestra «No se pudo cargar la página» en cada imagen · causa: dominio del sitio aparcado · **abierto, del sitio** (el módulo no cambia hosts ni inventa URLs; solo se documenta). 2026-11-27: sigue caído; **retirado de `index.json`** por decisión del mantenedor (código y paquetes se quedan en el repo); se vuelve a publicar cuando el CDN regrese.


## ikigai

- 2026-12-04 · pages · los capítulos fallaban con `PARSE`: las imágenes ya no van como `<img>` · se leen del estado Qwik · resuelto.
- 2026-12-04 · pages · capítulos adultos respondían 302 hacia otro dominio · se sigue solo hacia `ADULT` · resuelto.
- 2026-12-04 · home/popular · se listaban novelas, que no se pueden leer · resuelto.
- 2026-12-04 · search/filters · dependen de hashes de funciones de servidor fijos; un despliegue del sitio puede cambiarlos · abierto.
- 2026-12-04 · search · el filtro Contenido sin texto recorta la página recibida: puede mostrar menos de 20 o ninguna con `hasNext` · el servidor no filtra por clasificación · abierto.
- 2026-12-04 · details · `nsfw` se deduce de los géneros; algunas obras marcadas adultas en el sitio salen `false` · la ficha no trae esa marca · abierto.
# Komiwa: exploración (2026-12-04)

- El HTML sanitizado de un capítulo anuncia 25 páginas pero solo expone tres imágenes. Mitigado para el capítulo observado: la API devuelve 25 y el módulo rechaza respuestas incompletas. Los dominios de otros capítulos siguen **sin verificar**.
- `Fetcher` de Scrapling falla al importar `patchright` incluso después de instalar las dependencias fijadas de `tools/`. El parser local sí funciona; la navegación automatizada sigue bloqueada.
