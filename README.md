# Ajedrez 2C2 — reconstrucción web

Esta es una reconstrucción independiente del proyecto Godot original. El código fuente Godot permanece intacto en [gavilandavid89-pixel/Ajedrez-2c2](https://github.com/gavilandavid89-pixel/Ajedrez-2c2).

## Estado de la entrega

Se inició la separación modular del prototipo:
- `src/domain/match-controller.js`: estado local de partida, alternancia de asientos, relojes de equipo, acciones y registro de mensajes.
- `src/ui/board-view.js`: renderizado e interacción del tablero.
- `src/ui/match-view.js`: presentación del estado y movimientos.
- `src/app.js`: navegación y conexión de controles.
- `RECONSTRUCTION_AUDIT.md`: alcance, inventario funcional y plan de paridad con Godot.

La aplicación ofrece una base local para 2C2 y 1C1, reloj por equipo, historial, deshacer, giro del tablero, sugerir/cuestionar con cooldown local, propuesta de cambio de asiento, oferta básica de tablas, rendición y chat local.

## Limitaciones que siguen pendientes

Esto **todavía no es la reconstrucción completa**. No se debe presentar como terminada ni como online:
- El motor chess.js 0.10.3 se carga desde CDN; sin conexión no arranca el tablero.
- El reloj y el estado son locales y no autoritativos.
- El chat, las sugerencias, las preguntas y el cambio de asiento solo existen en la sesión del navegador; no hay sincronización con compañeros.
- El acuerdo de tablas es una simplificación local, no reproduce todavía el protocolo completo de aprobación por compañeros.
- La propuesta de cambio de asiento todavía no cambia efectivamente la asignación.
- Faltan el motor/bots del proyecto, NEXUS real, perfiles persistentes, estadísticas, amigos, clubes, copas, matchmaking, salas privadas, reconexión, historial persistente, replay, análisis/coach y portado completo de assets.
- No se han ejecutado todavía pruebas de navegador automatizadas ni pruebas de regresión visual en móvil/tablet.

## Ejecutar

Servir la raíz del repositorio con cualquier servidor estático y abrir `index.html`. El motor chess.js se obtiene de cdnjs.

## Fuente y documentación

- Proyecto Godot: https://github.com/gavilandavid89-pixel/Ajedrez-2c2
- Auditoría: [RECONSTRUCTION_AUDIT.md](./RECONSTRUCTION_AUDIT.md)
