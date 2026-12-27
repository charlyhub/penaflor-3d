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
#cc .guia{position:absolute;left:max(20px,env(safe-area-inset-left));bottom:max(54px,calc(env(safe-area-inset-bottom) + 34px));width:142px;height:62px;border-radius:31px;background:#2b262055;border:1.5px solid #fff7;pointer-events:none}
#cc .guia b{position:absolute;left:50%;top:50%;width:50px;height:50px;margin:-25px;border-radius:50%;background:#fffc}
#cc .guia svg{position:absolute;top:19px;width:20px;height:20px;opacity:.85}#cc .guia svg:first-child{left:9px}#cc .guia svg:nth-child(2){right:9px}
#cc .der{position:absolute;right:max(12px,env(safe-area-inset-right));bottom:max(30px,calc(env(safe-area-inset-bottom) + 14px));width:190px;height:218px}
#cc .der button{position:absolute;padding:0;border-radius:50%;background:#2b262077;border:2px solid #fff9;font-size:14px;color:#fff;pointer-events:none}#cc .der button.on{background:#fff;color:#2b2620}
#cc .ga{right:0;bottom:0;width:104px;height:104px;font-size:16px!important;background:#8a3f26c9!important}#cc .ga.on{background:#fff!important}#cc .de{right:14px;bottom:114px;width:84px;height:84px}#cc .tu{left:8px;bottom:92px;width:66px;height:66px}#cc .fr{left:4px;bottom:0;width:72px;height:72px}
#cc .tu[data-n="0"]{opacity:.5}
#cc .msg{position:absolute;left:0;right:0;top:19%;text-align:center;font-size:23px;font-weight:700;text-shadow:0 2px 6px #000c;opacity:0;transition:opacity .25s;pointer-events:none}#cc .msg.v{opacity:1;transition:none}
#cc .pausa{position:absolute;inset:0;background:#1a1712a8;display:grid;place-items:center;padding:20px;touch-action:auto}#cc .pausa>div{background:#f6efe2;color:#2b2620;border-radius:10px;padding:22px;width:min(340px,100%);display:grid;gap:10px}#cc .pausa h2{font:600 25px/1.15 Georgia,serif;margin:0}#cc .pausa p{margin:0 0 4px;font-weight:400;font-size:15px}
body:not(.tactil) #cc .izq,body:not(.tactil) #cc .der{display:none}
@media(max-height:480px){#cc .izq{height:70%}#cc .der{transform:scale(.86);transform-origin:right bottom}}
`
export const HTML = `
<div class="vel"><b>0</b> km/h<i><u></u></i></div>
<div class="top"><button data-a="camara" aria-label="Cambiar de cámara"><svg viewBox="0 0 24 24"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg></button><button data-a="volver" aria-label="Volver a la pista"><svg viewBox="0 0 24 24"><path d="M4 10h10a5.5 5.5 0 0 1 0 11H8M8 5l-5 5 5 5"/></svg></button><button data-a="pausa" aria-label="Pausa"><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg></button></div>
<div class="msg" role="status"></div>
<div class="izq" aria-hidden="true"><div class="guia"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg><b></b></div></div>
<div class="der"><button class="ga" data-m="gas">Acelerar</button><button class="de" data-m="derrape">Derrape</button><button class="tu" data-m="turbo">Turbo</button><button class="fr" data-m="freno">Freno</button></div>
<div class="pausa" hidden><div role="dialog" aria-modal="true" aria-label="Pausa"><h2>Pausa</h2><p class="mq"></p><button data-a="seguir">Seguir</button><button class="b" data-a="otra">Empezar otra vez</button><button class="b" data-a="salir">Salir y seguir paseando</button></div></div>`
