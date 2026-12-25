# Dudas y cosas sin comprobar

Aquí se apunta todo lo que no se ve en ninguna fuente y se ha hecho sencillo.

## Decisiones tomadas por defecto (se pueden cambiar)
- Zona: todo el casco.
- Para quién: solo el dueño del proyecto. No se publica nada.
- Calle de prueba (fase 2): plaza de Santa María, alrededor de la iglesia (71), y una calle que salga de ella.

## Del plano (fase 1)
- Cada número es un edificio del Catastro. Incluye naves, corrales y almacenes, no solo viviendas.
- Hay tejados en la foto aérea que no tienen edificio en el Catastro. Falta repasarlos uno a uno.
- Edificios sin plantas sobre el suelo según el Catastro: 401, 432.
- Marcados por el Catastro como en mal estado o en ruina: 42, 87, 258, 333, 381, 382, 394, 405, 407, 410, 413, 422, 435.
- El ayuntamiento es el edificio 188 (visto en Street View de septiembre de 2025: balcón, banderas y escudo). La iglesia (71) se ha reconocido por su forma en la foto aérea.
- Las dos fotos de Wikimedia son de 2008: puede haber cambios desde entonces.
- Las plantas del Catastro no dan metros ni forma del tejado. Para eso hace falta el LiDAR.

## Pendiente
- LiDAR 2025: archivos 334-4620 y 335-4620.

## De la prueba (fase 2, calle Hospital)
- El edificio 62 está en el Catastro y en la foto aérea de 2023, pero en Street View de septiembre de 2025 parece un solar vallado. Se ha dejado como solar.
- Entre la 183 y la 177 hay una casa (parcela 5098207UM3159N) que no tiene edificio en el Catastro. Se ha hecho unida a la 183.
- La 183 figura con una planta, pero su fachada tiene dos.
- Huecos y alturas medidos desde Street View (septiembre de 2025) con las paredes del Catastro como regla. Error probable: 20-30 cm; más en las zonas altas de la iglesia. Falta contrastarlo con el LiDAR.
- Pendientes y fondos de los tejados: a ojo con la foto aérea.
- Casas sin puertas ni ventanas: aún sin mirar. Su altura sale del número de plantas y su color es inventado.
- Lado norte de la iglesia, traseras y patios: sin ver, hechos sencillos.
- Suelo llano en la calle de prueba: el relieve oficial marca más o menos 1 m de desnivel en la zona.
- Pavimento de la calle Mayor y de las calles del fondo: supuesto.

## Del pueblo entero (fase 3)
- Sin LiDAR, las alturas salen de medir aleros en Street View (error probable: 50-70 cm). Donde no se pudo, se usa la mediana de lo medido: 4,0 m con una planta, 6,2 m con dos y 8,6 m con tres.
- Se probó a medir alturas con la inclinación de los tejados en la foto aérea. No es fiable y se descartó.
- Color y material de pared sin ver (color neutro): 1-7, 9, 12-13, 16, 19-25, 28-30, 34, 37-40, 56, 58, 69-70, 76-78, 84, 87, 90, 92-93, 100, 102-103, 113-119, 122-125, 127, 132-138, 140-148, 152-156, 161, 172-173, 175, 181-182, 185, 187-189, 193, 195-196, 198, 201-203, 205-207, 213, 216, 218, 222-228, 230-244, 251, 257, 261, 270-272, 275-278, 281, 284-287, 289, 291, 293-299, 311-312, 316, 318, 323, 329-331, y todas las naves de las afueras (332 en adelante).
- Color y material de tejado: sacados de la foto aérea de 2023. El sentido de las aguas es una deducción: alero hacia la calle, salvo que la foto diga otra cosa.
- El color de la pared visible se ha puesto en toda la casa, también en laterales y traseras que no se han visto.
- Street View de la zona de la calle Rafael Cavestany (casas 31-33 y 149-151) es de 2012: puede haber cambiado.
- Relieve: el dato oficial da un punto cada 5 m y sin decimales, y mezclaba las calles del borde con la ladera (salían inclinadas hacia fuera hasta un 26 %). Desde la versión 0.7 cada calle es llana a lo ancho y toma la cota de su lado firme. Las cotas se compararon con la altura que da Google en 17 puntos: diferencia de 0 a 2,5 m. Falta el LiDAR para afinarlas.
- Tapias y muretes: puestos en el borde de las parcelas, con altura supuesta (2,2 m y 0,9 m).
- Pavimento: adoquín en la plaza de la iglesia y en la del Salvador; en el resto, cemento. Solo se ha visto en parte.
- Las calles de las afueras se ven, pero todavía no se pueden pasear.

## De la calle Mayor (fase 4)
- 36 edificios con puertas, ventanas y balcones medidos en Street View (septiembre de 2025). Error probable: 20-30 cm cerca y hasta 50 cm en lo alto.
- El ayuntamiento (188) sale naranja en la foto de Wikimedia de 2008 y con la piedra vista en 2025. Se ha hecho como en 2025. La fachada a la plaza se midió desde lejos; el escudo, el reloj y las banderas se dejan para la fase 6.
- La numeración del Catastro no siempre coincide con las fachadas: la 130 son tres fachadas distintas (adobe, ocre y blanca con verde) y el garaje de la 118 cae en la 117.
- Sin ver o a medias: las casas 106 y 175, la parte izquierda de la 181 y de la 165, y casi toda la 91. Tienen menos huecos de los reales.
- Laterales de las esquinas: solo se ha hecho el de la 107. Los demás siguen lisos.
- No se han puesto rótulos, toldos, mesas ni coches.
- Aceras: ancho supuesto de 1 m, vistas solo en parte. Faroles: los siete que se vieron.

## De la plaza del ayuntamiento y las calles que salen de ella (fase 4)
- 25 edificios medidos en Street View (septiembre de 2025). En la plaza, error probable de 20-40 cm.
- En las calles estrechas la posición de la cámara falla hasta 1-2 m. La distancia a la pared se corrigió hasta que puertas y ventanas daban tamaños normales: ahí los huecos pueden estar corridos hasta 1 m. Afecta a 171 (lado de Cantarranas), 172, 173, 185, 195, 196, 250, 251, 252, 253, 254, 262 y 268.
- Vistos solo en parte: el resto de la fachada de la 250, de la 254, de la 172 y de la 262, y casi toda la 269. Tienen menos huecos de los reales.
- La furgoneta y los coches tapaban parte de la 169 y de la 168.
- Jardín: tres árboles, dos farolas, dos bancos, dos papeleras, dos jardineras y la fuente, situados cruzando varias vistas (error probable: 50 cm). La altura de árboles y farolas es aproximada. La segunda jardinera se vio a medias.
- En la foto aérea de 2023 parece haber otro árbol junto a la farola norte; en las vistas de 2025 no está. No se ha puesto.
- La fuente es sencilla: el detalle queda para la fase 6, igual que el escudo, el reloj y las banderas del ayuntamiento.
- La tapia de la 266 tiene pintadas con nombres de quintos: no se han puesto.
- Adoquín: el dibujo de franjas claras del suelo no se ha hecho.

## De la plaza del Salvador y sus calles (fase 4)
- Hasta ahora se la llamaba aquí «plaza de Cantarranas». En el Catastro es la plaza del Salvador; la calle Cantarranas pasa por su lado norte.
- 22 edificios medidos en Street View (septiembre de 2025). Error probable de 20-40 cm en la plaza y de hasta 1 m a lo largo de la fachada en las calles estrechas (278, 282, 277, 286, 287, 288, 290, 300, 301).
- Iglesia del Salvador, en ruinas: el Catastro solo da la parcela, no el edificio. La planta de la torre y de la cabecera se ha deducido cruzando vistas y la foto aérea (error probable: 1 m). Altura de la torre: unos 11,9 m; muro norte: 5,3 m; espadaña: 9,7 m.
- No se han visto el muro sur de la ruina, el interior ni lo que hay detrás: hechos sencillos y con altura supuesta.
- Existe un plano de la iglesia de 1996 en la Biblioteca Digital de Castilla y León. No se ha descargado. Serviría para la fase 6.
- Las vallas verdes apiladas contra el muro norte parecen provisionales: no se han puesto.
- Tapias de la 284, la 285, la 210 y la 264: siguen con altura y material supuestos. La de la 264 es de bloque en la realidad.
- Casas vistas solo en parte: 206, 277, 282, 289, 300 y el lateral de la 264.
- No se han puesto rótulos, placas, pintadas ni coches.

## De los nombres de las calles
- Salen de las direcciones del Catastro, que pueden ser antiguas. Falta comprobar con las placas: General Franco, avenida y travesía de José Antonio, y Valdematilla (Google la llama Triana).
- El límite entre dos calles es aproximado: manda el portal más cercano.

## De las peñas
- Los nombres salen de programas de fiestas de 2018 a 2024: puede faltar alguna o haber desaparecido otra. No se sabe dónde está cada local.

## De las calles San Juan, Sol y Unión (fase 4)
- 34 edificios vistos en Street View (septiembre de 2025). Son calles de 3 a 5 m: algún hueco puede estar corrido hasta 1 m.
- En estas calles solo se ven unos 5-8 m de pared en cada parada. Lo que quedó entre medias está liso: sobre todo en la 255, la 257, la 260, la 282, la 328 y la 329.
- En la calle Cervantes hay una casa nueva, blanca con piedra, que no tiene edificio en el Catastro. No se ha hecho. Tampoco se han mirado aún las casas 239, 240, 319, 320, 322 y 323.
- Falta la casita con puerta azul entre la 282 y la 280, y la tapia de bloque y ladrillo de la calle Unión: en su sitio hay una tapia de piedra supuesta.
- La cuesta de Valdematilla (Triana) y sus muros de contención son aproximados: ahí el suelo puede tener más de 1 m de error.

## Del norte: León, Fuente, Santa María, San Antón, Isabel la Católica, General Franco, Ronda de Sanchuelo y final de Hospital (fase 4)
- 78 edificios vistos en Street View. Casi todo es de septiembre de 2025; el callejón entre Fuente y León (casas 50, 51, 57 y 58) es de julio de 2013 y la Rinconada (42, 43 y 46) de septiembre de 2012: pueden haber cambiado.
- Son calles de 3 a 5 m: algún hueco puede estar corrido hasta 1 m.
- Colocados a ojo, contando los que se ven pero sin medida buena: huecos de la 41; ventanas altas de la 51, 68, 83, 85 y 86; planta baja de la 67; anejo de la 82; garaje y ventana de la 11 hacia Santa María; puertas de la 6.
- Paredes que no se han visto y están lisas: lado norte de la 41, 42, 43 y 44; lados de atrás de la 12, 13 y 45; lado norte de la 5; lateral de la 16.
- La casa 86 tiene un porche abierto con barandilla y escalera: se ha puesto cerrado, como un portón. La 16 tiene porches con arcos: también están cerrados.
- La casa 61 enseña el hastial a la calle León; el tejado está puesto al revés.
- Entre la 5 y la 6 hay garajes y una casa nueva de piedra que no salen en el Catastro. No se han hecho: hay una tapia supuesta.
- Portones y vallas de los patios (Santa María entre 100 y 101, Hospital entre 76 y 77 y junto a la 65, León delante de la 66): hay una tapia de piedra supuesta. Se harán con las tapias.
- No se han puesto la parra de la 13, las hiedras de la 46, bancos, farolas ni el crucero del final de la calle Fuente.
- En la calle Isabel la Católica hay una placa de «calle Paco el de la Criolla»: no se sabe si es un nombre oficial. No se ha puesto.
- Google llama «Almendral» al final de la calle Fuente y «Rinconada» a la plazuela junto a la 43. El Catastro no: falta ver las placas.
