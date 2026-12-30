// punta de cada vehiculo con y sin la marcha larga, sin turbo y con turbo
require('./car.cjs')(async p=>{p.setDefaultTimeout(500000);await p.evaluate(()=>document.querySelector('#coche').click());await p.waitForFunction('window.__p.carrera');
console.log(await p.evaluate(()=>{const C=__p.carrera.prueba,o=[];for(const id of ['trueno','chispas','cosechadora','camion','utilitario','deportivo']){C.ponTractor(id);let best=[0,0];C.carga('pueblo');C.corre();const T=C.tr.mini;
for(const tu of [0,1])for(const cir of ['pueblo','triana']){C.carga(cir);C.corre();const R=C.hazRobot(C.pista,{retraso:.1,turbo:false,brio:4,tope:30});C.robot((M,c)=>{R(M,c);M.turbo=!!tu&&c.larga>0});for(let i=0;i<120*110&&C.estado().vueltas<1;i++){C.c.turbo=1;C.fisica();best[tu]=Math.max(best[tu],C.c.vel)}}
o.push(id+' antes '+(T.crucero*3.6).toFixed(0)+' / turbo '+(T.tope*3.6).toFixed(0)+' · larga '+(best[0]*3.6).toFixed(1)+' / turbo '+(best[1]*3.6).toFixed(1))}return o.join('\n')}))},true)
