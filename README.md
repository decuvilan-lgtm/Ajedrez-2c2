# Ajedrez 2C2 — reconstrucción web

Reconstrucción independiente en HTML, CSS y JavaScript del proyecto Godot original. El repositorio Godot permanece intacto: [gavilandavid89-pixel/Ajedrez-2c2](https://github.com/gavilandavid89-pixel/Ajedrez-2c2).

## Implementado en esta etapa

- Tablero interactivo con movimientos legales, selección, casillas posibles, último movimiento y orientación.
- Modos locales 2C2 y 1C1 con alternancia de asientos 2C2, relojes locales, historial de jugadas, deshacer y acciones de equipo.
- Perfil local (nombre y avatar) y almacenamiento de partidas en el navegador.
- Historial local de partidas guardadas y apertura en modo repetición de solo lectura.
- Panel de revisión básica que identifica capturas, jaques y mate a partir de la notación de la partida.
- Interfaz responsive con tema carbón, madera, crema y dorado.

## Limitaciones conocidas

Esto sigue siendo una reconstrucción en progreso, no una paridad completa con Godot:
- El motor chess.js 0.10.3 se carga desde CDN; requiere conexión para iniciar.
- El almacenamiento usa localStorage: los datos permanecen en ese navegador/dispositivo y no se sincronizan.
- El reloj, las acciones 2C2, chat y estado son locales; no existe servidor autoritativo.
- El cambio de asiento sigue siendo una propuesta visual, y el acuerdo de tablas no implementa el consentimiento completo de los cuatro asientos.
- La repetición abre la partida guardada y muestra su secuencia completa; falta navegación paso a paso y controles avanzados de reproducción.
- El panel de análisis es descriptivo y heurístico; no equivale al motor Stockfish ni a las categorías de evaluación del proyecto original.
- Siguen pendientes bots/Stockfish, NEXUS SOLO/TEAM, resultados competitivos, perfiles remotos, estadísticas, amigos, clubes, copas, matchmaking, salas privadas, reconexión y sincronización online.
- Los assets originales (piezas, avatares, emotes y demás recursos) aún no se han portado por completo.
- No se han ejecutado todavía pruebas reales de navegador ni pruebas visuales en Android. No se debe considerar validado hasta hacerlo.

## Ejecutar

Publicar la raíz del repositorio en un hosting estático y abrir `index.html`. Para el motor de reglas se usa cdnjs.

## Repositorios

- Fuente Godot: https://github.com/gavilandavid89-pixel/Ajedrez-2c2
- Reconstrucción web: https://github.com/decuvilan-lgtm/Ajedrez-2c2
- Auditoría de alcance: [RECONSTRUCTION_AUDIT.md](./RECONSTRUCTION_AUDIT.md)
