# Despegue

App para buscar trabajo entre dos personas: muestra ofertas ya puntuadas, permite decidir qué hacer con cada una y arma el CV correcto para cada tipo de cargo.

[Ver la demostración](https://joaquinvapasten.github.io/despegue/#/demo) (datos inventados, no pide cuenta)

## Cómo funciona

- **Este repositorio es público y solo tiene el código.** No contiene datos de nadie.
- **Los datos viven en otro repositorio, privado.** La app los lee y los guarda con la API de GitHub, y cada cambio queda como un commit que se puede revisar o deshacer.
- **No hay servidor ni librerías externas.** Son archivos estáticos en GitHub Pages.

## Qué hace

**Ofertas.** Cada una lleva un puntaje de 0 a 100 por persona: requisitos (40), interés (20), condiciones (20) y probabilidad (20), con lo que calza y lo que falta. Se pueden preparar, descartar con una razón, marcar como enviadas y seguir hasta la entrevista. La app no envía postulaciones.

**CV.** Cada logro se escribe una sola vez en un perfil maestro. Cada versión del CV elige cuáles lleva, y GitHub Actions compila el PDF con LaTeX.

## Seguridad

- La llave de GitHub se guarda cifrada en el dispositivo (AES-GCM, con una clave derivada por PBKDF2). La clave se pide al abrir la app y no se guarda en ninguna parte.
- Conviene que la llave sirva solo para el repositorio de datos, con permiso de «Contents», y que tenga fecha de vencimiento.
- La página solo puede conectarse con `api.github.com` y no ejecuta código de terceros.
- El texto de los avisos se muestra siempre como texto, nunca como HTML.

## Repositorio de datos

| Archivo | Contenido |
|---|---|
| `datos/ofertas.json` | Personas y ofertas, con puntaje, estado e historial |
| `perfil/<persona>.json` | Perfil maestro |
| `cv/<persona>/<versión>.json` | Qué entradas lleva cada versión del CV |
| `salida/` | PDF compilados y `indice.json`, que indica de qué archivos salió cada uno |

El formato exacto está en [`app/js/demo.js`](app/js/demo.js).

## Desarrollo

```
npm test
python -m http.server -d app
```

Las reglas están en `app/js/nucleo.js`, separadas de la pantalla y de la red. Al subir cambios a `main`, GitHub corre las pruebas y publica la carpeta `app/`.

Tipografía: [Archivo](https://github.com/Omnibus-Type/Archivo), licencia SIL OFL 1.1.
