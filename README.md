# Ajedrez 2c2 — versión web

Reconstrucción independiente en HTML, CSS y JavaScript del proyecto original desarrollado con Godot. Esta versión vive en la raíz del repositorio; el repositorio Godot de origen no se modifica.

## Primera entrega

- Interfaz responsive para móvil, tablet y escritorio.
- Tablero interactivo con selección de piezas y destinos legales.
- Motor de reglas estándar mediante chess.js 0.10.3, cargado desde cdnjs.
- Reglas de ajedrez estándar delegadas al motor: movimientos legales, enroque, captura al paso, promoción, jaque, mate y tablas.
- Modo local 2c2 con alternancia de los dos asientos de cada equipo por turno de color.
- Modo local 1c1, historial, deshacer y giro del tablero.

## Ejecutar

Abrir `index.html` mediante un servidor estático o activar GitHub Pages en la rama `main`. La biblioteca chess.js se carga desde CDN, por lo que se necesita conexión a Internet para cargar el motor.

## Arquitectura prevista

La entrega inicial usa tres archivos para mantener el prototipo sencillo:
- `index.html`: estructura y pantallas.
- `styles.css`: sistema visual adaptable.
- `app.js`: estado de partida, turnos y coordinación de interfaz.

El siguiente refactor debe separar `src/core`, `src/domain/chess`, `src/domain/teams`, `src/services` y `src/ui`.

## Pendiente para una conversión completa

Esta primera entrega es una base jugable local, no una conversión completa de todas las funciones de Godot. Aún no implementa cuentas, matchmaking/servidor, sincronización, clubes, chat, bots, Nexus persistente, replay ni análisis. La delegación de turnos, desconexiones y autoridad online deben portarse respetando los contratos originales antes de habilitar partidas online.

## Proyecto fuente

https://github.com/gavilandavid89-pixel/Ajedrez-2c2/tree/main/ajedrez_2c2_v161
