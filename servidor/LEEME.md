# Servidor de las carreras con amigos
Reparte las posiciones entre los jugadores de cada sala. Funciona en el plan gratis de Cloudflare. No guarda nada de nadie: cada sala se borra a las tres horas sin uso.

## Ponerlo en marcha (una vez)
1. Sube el proyecto a GitHub: `git push origin main gh-pages`.
2. En Cloudflare: **Workers & Pages → Create application → GitHub**. Da permiso solo al repositorio `penaflor-3d` y elígelo.
3. Rellena: nombre `penaflor-salas`, rama `main`, orden de publicación `npx wrangler deploy`, carpeta raíz (*root directory*) `servidor`. Pulsa **Save and Deploy**.
4. En el Worker: **Settings → Variables and Secrets → Add**, tipo **Secret**, nombre `CLAVE`, valor: una palabra que inventes, de letras y números. Guarda y publica.
5. Abre la dirección `https://penaflor-salas.….workers.dev`. Tiene que salir `{"bien":true,"clave":true}`.
6. Esa dirección va en `src/carreras/red.js`, en `SERVIDOR`.

## Enlaces
- Para crear salas: `https://charlyhub.github.io/penaflor-3d/#amigos=TU_CLAVE`. No la escribas en ningún archivo del proyecto: el repositorio es público.
- Para entrar en una sala basta el enlace que se manda desde ella, `#sala=CODIGO`; en «Pillar en bici», `#pillar=CODIGO`.
- Para cerrar el paso a quien tenga la clave, cámbiala en el paso 4.

## Probarlo en el ordenador
`wrangler dev` con `CLAVE=prueba` en `.dev.vars`, y `node prueba.mjs` (carreras) o `node prueba-pillar.mjs` (pillar en bici).
