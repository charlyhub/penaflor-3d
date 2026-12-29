# Peñaflor de Hornija en 3D

Un paseo en tres dimensiones por **Peñaflor de Hornija** (Valladolid): sus calles, plazas, casas, la iglesia, el ayuntamiento, el parque del Cristo, la bajada a la piscina y el campo de alrededor.

El pueblo está hecho a partir de datos públicos: parcelas y edificios del Catastro, la foto aérea del PNOA y el relieve del IGN. Las medidas, materiales y colores de cada fachada se han ido ajustando calle a calle, mirando vistas a pie de calle.

Se abre en el navegador, sin instalar nada, y funciona también en el móvil.

![El pueblo visto desde el aire, sobre el valle](capturas/vista-aerea.jpg)

## Qué se puede hacer

- **Pasear por el pueblo** de cuatro maneras:
  - `1` andar
  - `2` correr
  - `3` bici
  - `4` dron: espacio o `E` suben, `Q` o `C` bajan. Al elegir otro modo, el dron aterriza en la calle más cercana.

  Mantén pulsada `Mayúsculas` para ir más deprisa. En el móvil se maneja con los botones de la pantalla. Con el botón *Mapa* se ve dónde estás y se puede saltar a otro sitio.
- **Cambiar la hora y el tiempo**: de día o de noche, con los faroles encendidos, y con cielo despejado, lluvia o nieve.
- **Conducir un coche teledirigido** (botón *Coche*): circuitos por las calles con puertas, tiempos, coche fantasma, retos, estrellas, repetición de la vuelta, mapa del circuito, faros, sonido y un tractor.
- **Señalar fallos**: desde el paseo se puede apuntar lo que no está bien, con una captura de pantalla, para corregirlo después.

## Capturas

### Por las calles

| | |
| --- | --- |
| ![Calle empedrada junto a la iglesia, con un ciprés](capturas/calle-junto-a-la-iglesia.jpg) | ![Pórtico de la iglesia, con sus columnas y rejas](capturas/portico-de-la-iglesia.jpg) |
| Junto a la iglesia, donde empieza el paseo | El pórtico de la iglesia |
| ![Ayuntamiento con sus banderas y el jardín de la plaza](capturas/ayuntamiento.jpg) | ![Ayuntamiento de noche, iluminado por un farol](capturas/ayuntamiento-de-noche.jpg) |
| El ayuntamiento y la plaza | El mismo sitio por la noche |

### Desde el dron

| | |
| --- | --- |
| ![Tejados del pueblo vistos desde el dron, con la plaza del ayuntamiento](capturas/dron-sobre-la-plaza.jpg) | ![El pueblo cubierto de nieve mientras nieva](capturas/nevando.jpg) |
| Sobre la plaza del ayuntamiento | Un día de nieve |

### El coche teledirigido

| | |
| --- | --- |
| ![Menú para elegir circuito: la vuelta a la iglesia, el salto de Triana y la vuelta grande](capturas/circuitos.jpg) | ![Tractor teledirigido corriendo por una calle, con el marcador y el mapa del circuito](capturas/coche-teledirigido.jpg) |
| Tres circuitos para elegir | En carrera, con el tiempo y el mapa del circuito |

## Cómo verlo

Abre `paseo.html` con doble clic. Es un único archivo que lleva dentro todo el pueblo.

`paseo.html` no se guarda en el repositorio porque pesa mucho. Si no lo tienes, créalo como se explica en el siguiente apartado.

## Cómo trabajar en el proyecto

Hace falta [Node.js](https://nodejs.org/).

```bash
npm install      # solo la primera vez
npm run dev      # abre el pueblo en el navegador; las notas de fallos se guardan en notas/
npm run build    # crea paseo.html
npm run web      # crea la versión web, en partes, para publicarla en internet
```

Para volver a generar la escena desde los datos originales hace falta Python con `numpy`, `shapely` y `opencv`:

```bash
python herramientas/04_escena.py . datos/original/foto-aerea
npm run build
```

## Cómo está organizado

| Carpeta o archivo | Qué contiene |
| --- | --- |
| `src/` | El programa del paseo (Three.js): mundo, materiales, ambiente, dron y texturas. |
| `src/carreras/` | El juego del coche teledirigido. |
| `datos/` | Fachadas, calles, mobiliario, peñas, tapias, faroles, parque, escuela, la calle Triana, la bajada… |
| `herramientas/` | Programas que preparan los datos: casas, plano, texturas, escena, calles y circuitos. |
| `publicar/` | La versión web para colgar en internet. |
| `capturas/` | Las imágenes de este README. |
| `LEEME.md` | Notas rápidas de uso y de qué hay en cada archivo de datos. |
| `FUENTES.md` | De dónde sale cada dato, con sus licencias. |
| `DUDAS.md` | Cosas pendientes de comprobar. |

Las fotos, las notas, las copias y los datos originales se quedan en el ordenador y no se suben al repositorio.

## Fuentes y licencias

- Edificios y parcelas: Dirección General del Catastro, servicio INSPIRE.
- Foto aérea y relieve: PNOA y modelo digital del terreno del IGN, CC-BY 4.0 scne.es.
- Posición de los molinos eólicos: Junta de Castilla y León (IDECyL, «Renovables CyL: instalaciones puntual»), consultada el 29-12-2026.
- Las vistas a pie de calle se han usado solo para mirar y medir. No se ha guardado ni usado ninguna de esas imágenes en el proyecto.
- Texturas y escudo: dibujos propios.
- [Three.js](https://threejs.org/), licencia MIT.

La lista completa está en [FUENTES.md](FUENTES.md).

---

Creado por **Carlos Merino**, el nieto de Fausto y Severina.
