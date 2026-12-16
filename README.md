# Ajedrez 2C2 — reconstrucción web

Reconstrucción independiente en HTML, CSS y JavaScript del proyecto Godot original. El repositorio Godot permanece intacto: [gavilandavid89-pixel/Ajedrez-2c2](https://github.com/gavilandavid89-pixel/Ajedrez-2c2).

## Estado funcional actual

- Tablero interactivo con movimientos legales, selección, destinos legales, último movimiento y orientación.
- Modos locales 2C2 y 1C1 con rotación de asientos, relojes locales, historial de jugadas y deshacer.
- Acciones locales de equipo: sugerir, cuestionar, propuesta de cambio, chat, tablas y rendición. Algunas siguen siendo una primera implementación y no sustituyen el protocolo completo del original.
- Perfil local (nombre y avatar) y almacenamiento local de partidas.
- Historial local con apertura de partidas guardadas.
- Repetición independiente de solo lectura, con navegación al inicio/final, movimiento anterior/siguiente y barra de posición.
- Revisión descriptiva de la partida; no es todavía el análisis táctico completo del proyecto original.
- Interfaz responsive con tema carbón, madera, crema y dorado.

## Organización del código

```
index.html
styles.css
src/
  app.js                  # composición de la aplicación y eventos de UI
  domain/
    local-store.js        # persistencia local y validación de datos
    match-controller.js   # estado y reglas de flujo de partida
    replay-session.js     # reconstrucción y navegación de repetición
    team-control-policy.js # política pura de delegación temporal 2C2
    nexus-rating.js        # fórmulas NEXUS V2 individual y por pareja
    friends-service.js     # solicitudes y lista local de amistades
    club-authority.js      # jerarquía de roles, cupos y permisos de clubes\n    club-service.js        # catálogo, membresía, solicitudes, invitaciones y creación local\n    club-chat-service.js   # chat, emotes, desafíos amistosos 1C1/2C2 y partidas observables
  ui/
    board-view.js         # render e interacción del tablero
    match-view.js         # presentación de partida
tests/
  replay-session.test.js  # pruebas del dominio de repetición
  local-store.test.js     # pruebas de persistencia local
  team-control-policy.test.js # pruebas de delegación 2C2
  ui-contract.test.js       # integridad de referencias DOM
  nexus-rating.test.js     # cálculos NEXUS V2 y separación de parejas
  match-controller.test.js # turnos, relojes, resultados y tablas
  friends-service.test.js  # solicitudes y persistencia de amistades
  club-authority.test.js   # permisos y jerarquía de clubes\n  club-service.test.js    # catálogo, acceso y ciclo de membresía de clubes\n  club-chat-service.test.js # chat, desafíos, equipos y replay de partidas amistosas
.github/workflows/
  web-checks.yml          # validación automática en GitHub Actions
```

Regla de organización: el dominio no debe depender de elementos HTML; la UI presenta y envía acciones al dominio; `app.js` conecta ambas capas. Los módulos nuevos deben tener una responsabilidad concreta y evitar duplicar estado.

## Comprobaciones

Con Node.js 20 o superior:

- `npm run check` — comprobación sintáctica de módulos JavaScript.
- `npm test` — pruebas automatizadas del módulo de repetición.

GitHub Actions ejecuta ambas comprobaciones en cada push a `main` y en pull requests. Que el workflow exista no significa que ya haya pasado: revisar la pestaña Actions para conocer el resultado de cada ejecución.

## Limitaciones conocidas

Esto sigue siendo una reconstrucción en progreso, no una paridad completa con Godot:

- El motor chess.js 0.10.3 se carga desde CDN; requiere conexión para iniciar.
- El almacenamiento usa localStorage: los datos permanecen en ese navegador/dispositivo y no se sincronizan.
- El reloj, las acciones 2C2, chat y estado son locales; no existe servidor autoritativo. Los relojes se restauran al deshacer y las tablas locales requieren voto de todos los asientos.
- La política pura de delegación temporal 2C2 ya está portada y probada como módulo aislado; falta conectarla a un servicio online autoritativo. Las tablas locales requieren consentimiento de todos los asientos. El cambio de asientos sigue siendo una propuesta y todavía no intercambia posiciones.
- El análisis actual es descriptivo; no equivale a Stockfish, coach, variantes ni categorías del proyecto original.
- Las fórmulas NEXUS V2 individual y por pareja ya están portadas y probadas como dominio aislado; aún falta integrarlas con perfiles, historial de resultados y rankings. Los estados locales de amistades/solicitudes, las reglas de autoridad de clubes y el servicio local de catálogo/membresía (acceso público, NEXUS, invitación, solicitudes, aprobación, roles y creación) ya están portados y probados como módulos aislados. Todavía no hay envío de solicitudes a usuarios remotos ni persistencia compartida de clubes. Siguen pendientes bots/Stockfish, perfiles remotos, estadísticas completas, interfaz social, copas, matchmaking, salas privadas, reconexión y sincronización online.
- Los assets originales (piezas, avatares, emotes y demás recursos) aún no se han portado por completo.
- Las pruebas actuales cubren el módulo de repetición; todavía faltan pruebas de integración, navegador y visuales en Android.

## Ejecutar

Publicar la raíz del repositorio en un hosting estático y abrir `index.html`. Para el motor de reglas se usa cdnjs.

## Repositorios

- Fuente Godot: https://github.com/gavilandavid89-pixel/Ajedrez-2c2
- Reconstrucción web: https://github.com/decuvilan-lgtm/Ajedrez-2c2
- Auditoría de alcance: [RECONSTRUCTION_AUDIT.md](./RECONSTRUCTION_AUDIT.md)
