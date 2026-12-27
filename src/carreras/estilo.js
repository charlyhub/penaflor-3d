export const CSS = `
body.carrera>#mira,body.carrera>#arriba,body.carrera>#mapa,body.carrera>#modos,body.carrera>#tiempo,body.carrera>#palanca,body.carrera>#altura,body.carrera>#calle{display:none!important}
#cc{position:fixed;inset:0;z-index:2;touch-action:none;color:#fff;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;font:600 15px system-ui,sans-serif}
#cc button{touch-action:none}
#cc .top{position:absolute;right:max(12px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));display:flex;gap:10px}
#cc .top button{width:48px;height:48px;padding:0;border-radius:50%;background:#2b262099;border:1.5px solid #fff7}
#cc svg{width:25px;height:25px;margin:auto;display:block;fill:none;stroke:#fff;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
#cc .vel{position:absolute;left:max(16px,env(safe-area-inset-left));top:max(12px,env(safe-area-inset-top));text-shadow:0 1px 3px #000b;line-height:1;pointer-events:none;font-variant-numeric:tabular-nums}
#cc .vel b{font-size:38px;font-weight:700;letter-spacing:-1px}#cc .vel i{display:block;width:104px;height:9px;margin-top:8px;border-radius:5px;background:#2b2620aa;border:1.5px solid #fff9;overflow:hidden}#cc .vel i u{display:block;height:100%;background:#ffb11f;transform-origin:left}
#cc .izq{position:absolute;left:0;bottom:0;width:50%;height:46%}
#cc .guia{position:absolute;left:max(26px,env(safe-area-inset-left));bottom:max(30px,env(safe-area-inset-bottom));width:120px;height:120px;box-sizing:border-box;border-radius:50%;background:#fff4;border:2px solid #fff9;pointer-events:none}
#cc .guia b{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px;border-radius:50%;background:#fffc}
#cc .der{position:absolute;right:max(12px,env(safe-area-inset-right));bottom:max(30px,calc(env(safe-area-inset-bottom) + 14px));width:190px;height:218px}
#cc .der button{position:absolute;padding:0;border-radius:50%;background:#2b262077;border:2px solid #fff9;font-size:14px;color:#fff;pointer-events:none}#cc .der button.on{background:#fff;color:#2b2620}
#cc .ga{right:0;bottom:0;width:104px;height:104px;font-size:16px!important;background:#8a3f26c9!important}#cc .ga.on{background:#fff!important}#cc .de{right:14px;bottom:114px;width:84px;height:84px}#cc .tu{left:8px;bottom:92px;width:66px;height:66px}#cc .fr{left:4px;bottom:0;width:72px;height:72px}
#cc .tu[data-n="0"]{opacity:.5}
#cc .reloj{position:absolute;left:0;right:0;top:calc(max(12px,env(safe-area-inset-top)) + 62px);text-align:center;text-shadow:0 1px 3px #000c;line-height:1.1;pointer-events:none;font-variant-numeric:tabular-nums}#cc .reloj b{display:block;font-size:29px;font-weight:700}#cc .reloj i{font-style:normal;font-size:13px;opacity:.92}#cc .dif{display:block;width:max-content;margin:6px auto 0;font-size:19px;padding:3px 11px;border-radius:6px;opacity:0;transition:opacity .2s;text-shadow:none}#cc .dif.v{opacity:1}#cc .dif.bien{background:#1d7a3e}#cc .dif.mal{background:#b3271c}
#cc .plano{position:absolute;inset:auto;left:max(12px,env(safe-area-inset-left));top:calc(max(12px,env(safe-area-inset-top)) + 66px);width:92px;height:92px;pointer-events:none}
#cc .giro{position:absolute;right:max(14px,env(safe-area-inset-right));top:calc(max(12px,env(safe-area-inset-top)) + 64px);width:70px;padding:8px 0 6px;border-radius:9px;background:#2b262099;text-align:center;font-size:16px;pointer-events:none;font-variant-numeric:tabular-nums}#cc .giro svg{width:36px;height:36px;stroke-width:3;transition:transform .15s}#cc .giro span{display:block;margin-top:3px}
#cc .luces{position:absolute;left:0;right:0;top:27%;text-align:center;font-size:92px;font-weight:800;line-height:1;text-shadow:0 3px 12px #000c;pointer-events:none}
#cc .menu{position:absolute;inset:0;background:#1a1712a8;display:grid;place-items:center;padding:max(14px,env(safe-area-inset-top)) 14px max(14px,env(safe-area-inset-bottom));touch-action:auto;overflow:auto}#cc .menu>div{background:#f6efe2;color:#2b2620;border-radius:10px;padding:18px;width:min(440px,100%);display:grid;gap:10px}#cc .menu h2{font:600 25px/1.15 Georgia,serif;margin:0 0 2px}#cc .lista{display:grid;gap:10px}#cc .lista button{display:grid;grid-template-columns:84px 1fr;gap:14px;align-items:center;text-align:left;background:#fffaf0;color:#2b2620;border:1.5px solid #cdbfa6;padding:10px;touch-action:manipulation}#cc .lista canvas{position:static;width:84px;height:84px;touch-action:manipulation}#cc .lista b{display:block;font-size:17px;line-height:1.2}#cc .lista i{display:block;font-style:normal;font-weight:400;font-size:14px;margin:3px 0}#cc .lista em{font-style:normal;font-size:14px;color:#8a3f26}
#cc.eligiendo>:not(.menu){display:none!important}
#cc .msg{position:absolute;left:0;right:0;top:33%;padding:0 20px;text-align:center;font-size:23px;font-weight:700;text-shadow:0 2px 6px #000c;opacity:0;transition:opacity .25s;pointer-events:none}#cc .msg.v{opacity:1;transition:none}
#cc .pausa{position:absolute;inset:0;background:#1a1712a8;display:grid;place-items:center;padding:20px;touch-action:auto}#cc .pausa>div{background:#f6efe2;color:#2b2620;border-radius:10px;padding:22px;width:min(340px,100%);display:grid;gap:10px}#cc .pausa h2{font:600 25px/1.15 Georgia,serif;margin:0}#cc .pausa p{margin:0 0 4px;font-weight:400;font-size:15px}
body:not(.tactil) #cc .izq,body:not(.tactil) #cc .der{display:none}
@media(max-height:480px){#cc .izq{height:70%}#cc .der{transform:scale(.86);transform-origin:right bottom}}
`
export const HTML = `
<div class="vel"><b>0</b> km/h<i><u></u></i></div>
<div class="top"><button data-a="camara" aria-label="Cambiar de cámara"><svg viewBox="0 0 24 24"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg></button><button data-a="volver" aria-label="Volver a la pista"><svg viewBox="0 0 24 24"><path d="M4 10h10a5.5 5.5 0 0 1 0 11H8M8 5l-5 5 5 5"/></svg></button><button data-a="pausa" aria-label="Pausa"><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg></button></div>
<canvas class="plano" width="230" height="230" aria-hidden="true"></canvas><div class="reloj"><b>0:00,00</b><i></i><span class="dif"></span></div><div class="giro" hidden><svg viewBox="0 0 24 24"><path d="M12 20V5M6 11l6-6 6 6"/></svg><span></span></div><div class="luces" hidden></div>
<div class="msg" role="status"></div>
<div class="izq" aria-hidden="true"><div class="guia"><b></b></div></div>
<div class="der"><button class="ga" data-m="gas">Acelerar</button><button class="de" data-m="derrape">Derrape</button><button class="tu" data-m="turbo">Turbo</button><button class="fr" data-m="freno">Freno</button></div>
<div class="pausa" hidden><div role="dialog" aria-modal="true" aria-label="Pausa"><h2>Pausa</h2><p class="mq"></p><button data-a="seguir">Seguir</button><button class="b" data-a="otra">Empezar otra vez</button><button class="b" data-a="circuitos">Otro circuito</button><button class="b" data-a="salir">Salir y seguir paseando</button></div></div>
<div class="menu" hidden><div role="dialog" aria-label="Elegir circuito"><h2>Elige circuito</h2><div class="lista"></div><button class="b" data-a="salir">Salir y seguir paseando</button></div></div>`
