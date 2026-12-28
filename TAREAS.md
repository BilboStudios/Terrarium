# Tareas

Lista inicial de la fase 1: que el mundo funcione.

Este archivo solo sirve para crear las issues de GitHub, una por tarea y en este orden, antes de abrir ninguna pull request. Así el número de cada issue coincide con el de su tarea. Después se borra, y las issues son la única lista.

## 1. Esqueleto del proyecto
- **Etiquetas:** aprobada, tipo:logica, nivel:media
- **Depende de:** nada
- **Qué:** proyecto TypeScript con las carpetas `sim`, `web` y `herramientas`, tests y comprobación automática en cada push.
- **Hecha si:** un único comando pasa tipos y tests, y el README explica cómo arrancar.

## 2. Reloj y azar
- **Etiquetas:** aprobada, tipo:logica, nivel:facil
- **Depende de:** #1
- **Qué:** tiempo del mundo en pasos de 10 minutos, 144 por día y 24 días por año, y un generador de azar con semilla cuyo estado se guarda.
- **Hecha si:** la misma semilla da siempre la misma secuencia, también al guardar a mitad y continuar.

## 3. Mapa
- **Etiquetas:** aprobada, tipo:logica, nivel:facil
- **Depende de:** #2
- **Qué:** cuadrícula generada con semilla, con hierba, agua y arbustos. Los arbustos dan comida limitada que vuelve a crecer.
- **Hecha si:** hay comida accesible desde cualquier punto de salida y los arbustos se agotan y se recuperan.

## 4. Estado y guardado
- **Etiquetas:** aprobada, tipo:logica, nivel:media
- **Depende de:** #3
- **Qué:** el mundo entero se guarda y se carga desde un archivo con versión, con sistema de migraciones.
- **Hecha si:** avanzar 10 días seguidos da exactamente lo mismo que avanzar 5, guardar, cargar y avanzar otros 5.

## 5. Registro de sucesos
- **Etiquetas:** aprobada, tipo:logica, nivel:media
- **Depende de:** #4
- **Qué:** cada suceso guarda momento, tipo, participantes, suceso que lo causó e interés de 0 a 100.
- **Hecha si:** dado un suceso, se puede recuperar toda su cadena de causas.

## 6. Habitantes y movimiento
- **Etiquetas:** aprobada, tipo:logica, nivel:media
- **Depende de:** #4
- **Qué:** 50 habitantes con edad, sexo, rasgos de carácter y posición, que encuentran camino por el mapa.
- **Hecha si:** llegan a destinos accesibles sin cruzar el agua y no se bloquean con destinos imposibles.

## 7. Decidir qué hacer
- **Etiquetas:** aprobada, tipo:logica, nivel:dificil
- **Depende de:** #5, #6
- **Qué:** sistema que puntúa las acciones disponibles y elige una entre las mejores, con algo de azar. Las acciones se registran por separado.
- **Hecha si:** se añade una acción de prueba sin tocar las demás, y se puede consultar por qué se eligió cada una.

## 8. Hambre y sueño
- **Etiquetas:** aprobada, tipo:logica, nivel:media
- **Depende de:** #7
- **Qué:** necesidades que suben con el tiempo, con las acciones de buscar comida, comer y dormir. El hambre prolongada mata.
- **Hecha si:** con comida suficiente nadie muere de hambre en 5 años, y sin comida mueren todos y queda registrada la causa.

## 9. Caerse bien o mal
- **Etiquetas:** aprobada, tipo:logica, nivel:dificil
- **Depende de:** #8
- **Qué:** relación de cada habitante hacia los que conoce, que cambia al convivir, compartir comida o disputársela. No tiene por qué ser mutua.
- **Hecha si:** las relaciones cambian las decisiones, por ejemplo con quién se comparte comida, y los cambios fuertes se registran.

## 10. Nacer, envejecer y morir
- **Etiquetas:** aprobada, tipo:logica, nivel:dificil
- **Depende de:** #9
- **Qué:** parejas adultas que se llevan bien pueden tener hijos, con un embarazo de 18 días. Los hijos heredan parte del carácter y dependen de otros al principio. La vejez aumenta la probabilidad de morir.
- **Hecha si:** la población se renueva durante 100 años y los parentescos son correctos.

## 11. Prueba de 100 años
- **Etiquetas:** aprobada, tipo:revision, nivel:media
- **Depende de:** #10
- **Qué:** comando que simula 100 años con muchas semillas y resume población, nacimientos, causas de muerte y extinciones.
- **Hecha si:** compara dos versiones y falla si las extinciones o la población se salen de los límites configurados.

## 12. Primer equilibrio
- **Etiquetas:** aprobada, tipo:revision, nivel:dificil
- **Depende de:** #11
- **Qué:** ajustar la configuración, con llegada ocasional de forasteros.
- **Hecha si:** en 200 semillas, entre un 2 % y un 8 % se extingue antes de 100 años y ninguna crece sin control.

## 13. Vista desde arriba
- **Etiquetas:** aprobada, tipo:arte, nivel:media
- **Depende de:** #6
- **Qué:** página con el mapa y los habitantes en pixel art mínimo, con zoom, pausa y velocidad, que reproduce una simulación grabada.
- **Hecha si:** va fluida con 200 habitantes en un móvil normal, y la página no contiene reglas del mundo.

## 14. Ficha de habitante
- **Etiquetas:** aprobada, tipo:logica, nivel:media
- **Depende de:** #10, #13
- **Qué:** al pulsar en alguien se ve qué hace y por qué, su familia, sus relaciones y su vida en orden.
- **Hecha si:** cada ficha tiene su enlace y también funciona con los muertos.

## 15. Primer periódico
- **Etiquetas:** aprobada, tipo:texto, nivel:media
- **Depende de:** #10
- **Qué:** noticias con plantillas a partir de los sucesos más interesantes de cada año.
- **Hecha si:** cada noticia enlaza con sus sucesos, no contiene ningún dato que no esté registrado y las plantillas no se repiten seguidas.

## 16. Sistema de tareas
- **Etiquetas:** aprobada, tipo:logica, nivel:dificil
- **Depende de:** #1
- **Qué:** comando `npm run tarea` que usa la herramienta `gh`, con filtros `--nivel` y `--tipo`. Busca la primera issue abierta con la etiqueta `aprobada`, sin asignar y con sus dependencias cerradas; la reserva comentando `/cojo`, espera a que se confirme y crea la rama `tarea/N`. Una automatización de GitHub atiende `/cojo` de uno en uno y asigna la issue si está libre y la persona no tiene otra. Otra automatización diaria libera las que lleven 7 días sin avances.
- **Hecha si:** dos personas que piden la misma tarea a la vez no se la quedan las dos, funciona desde un fork, y el texto de los comentarios nunca se ejecuta ni se inserta en un comando.

## Fin de la fase 1

Lo decidimos nosotros: simular 100 años, leer el periódico y ver si nos hace gracia. Si no, se arregla eso antes de publicar nada.
