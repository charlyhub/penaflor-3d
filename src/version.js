// Va dentro de la pagina publicada (lo mete vite.config.js) y no en el programa: asi funciona aunque el navegador haya guardado una pagina vieja que ya no encuentra su programa.
// Pregunta que version hay en la web; si es otra, recarga. A quien ya esta paseando no se le corta: le sale un boton.
(() => {
  const V = '__VERSION__', $ = i => document.getElementById(i); let ult = 0, quita
  const mira = async ya => {
    if (!ya && Date.now() - ult < 6e4) return; ult = Date.now()
    try {
      const r = await fetch('./version.txt?' + Date.now(), { cache: 'no-store' }); if (!r.ok) return
      const v = (await r.text()).trim(); if (!/^[\w.-]{5,80}$/.test(v) || v === V) return
      await fetch('./', { cache: 'reload' }); let hecho = v; try { hecho = sessionStorage.getItem('version'); sessionStorage.setItem('version', v) } catch { /* sin memoria: solo el boton, para no recargar sin fin */ }
      if (!$('inicio').hidden && hecho !== v) return location.reload()
      if (document.querySelector('#cc') || !$('nota').hidden) { ult = 0; return }      // en plena carrera o escribiendo un aviso, mas tarde
      $('nueva').hidden = false; clearTimeout(quita); quita = setTimeout(() => { $('nueva').hidden = true }, 2e4)
    } catch { /* sin conexion: se sigue con la que hay */ }
  }
  addEventListener('error', e => { if (e.target.tagName === 'SCRIPT') mira(true) }, true)
  addEventListener('DOMContentLoaded', () => { $('nueva').onclick = () => location.reload(); mira(true) })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) mira() }); addEventListener('pageshow', e => { if (e.persisted) mira() }); setInterval(() => { if (!document.hidden) mira() }, 6e5)
})()
