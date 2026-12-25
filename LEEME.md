# Peñaflor de Hornija en 3D

- **Verlo:** abre `paseo.html` con doble clic.
- **Señalar fallos guardando en `notas/`:** hace falta Node. Una vez: `npm install`. Después: `npm run dev` y abre la dirección que salga.
  Con `paseo.html` a secas, la nota se descarga y hay que moverla a `notas/`.
- **Medidas de cada pared:** `datos/fachadas/calle-hospital.json`. **Material, color y altura de cada casa:** `datos/fachadas/muros.json`.
- **Rehacer:** `python herramientas/04_escena.py . datos/original/foto-aerea` y `npm run build` (necesita numpy, shapely y opencv).
