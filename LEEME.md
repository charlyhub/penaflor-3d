# Peñaflor de Hornija en 3D

- **Verlo:** abre `paseo.html` con doble clic.
- **Moverse:** 1 andar, 2 correr, 3 bici, 4 dron. Con Mayúsculas vas más deprisa mientras la pulsas.
- **Dron:** espacio o E suben; Q o C bajan. En el móvil, las dos flechas de la derecha. Al elegir otro modo, aterriza en la calle más cercana.
- **Señalar fallos guardando en `notas/`:** hace falta Node. Una vez: `npm install`. Después: `npm run dev` y abre la dirección que salga.
  Con `paseo.html` a secas, la nota se descarga y hay que moverla a `notas/`.
- **Medidas de cada pared:** un archivo por calle en `datos/fachadas/`. **Material, color y altura de cada casa:** `datos/fachadas/muros.json`.
- **Rehacer:** `python herramientas/04_escena.py . datos/original/foto-aerea` y `npm run build` (necesita numpy, shapely y opencv).
- **Versiones:** el historial está en git, solo en este ordenador. `paseo.html`, las fotos, las notas y los datos originales quedan fuera.
- **Nombres de las calles:** `datos/calles.json` (se rehace con `herramientas/05_calles.py`). **Peñas:** `datos/penas.json`; para situar una, añadir `["nombre", x, y]` en `sitios`. **Árboles, farolas, bancos y fuente:** `datos/mobiliario.json`.

- `datos/bajada.json`: caminos y carreteras de fuera del pueblo, piscina, torre y árboles de la bajada.
- `datos/triana.json`: calle Triana en dos alturas, con su muro y escaleras.
- `datos/tapias.json`: tapias y portones de los patios.
- `datos/escuela.json`: valla y patio de la escuela. `datos/ajustes.json`: calles que el Catastro dibuja demasiado estrechas.
- `datos/parque.json`: parque del Cristo, fuente y báscula. `datos/faroles.json`: faroles de pared.
