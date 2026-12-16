# Ajedrez 2C2 Web — auditoría de reconstrucción completa

Fecha de auditoría: 2026-12-16  
Fuente: `gavilandavid89-pixel/Ajedrez-2c2`, carpeta `ajedrez_2c2_v161/`, rama `main`.  
Destino: `decuvilan-lgtm/Ajedrez-2c2`, rama `main`.

## 1. Alcance real de la fuente

El árbol de la carpeta Godot contiene 933 elementos. No es un tablero aislado: incluye escenas, lógica de dominio, servicios, sistemas globales, recursos gráficos, fuentes, motor de ajedrez, documentación histórica y suites de pruebas.

La reconstrucción web debe reproducir la funcionalidad existente y distinguir cuidadosamente:
- **Implementado localmente en Godot**: se puede portar como comportamiento real.
- **Preparado visual/arquitectónicamente**: se debe conservar como preparación, sin fingir que ya funciona online.
- **Pendiente de backend/dispositivo**: no se debe presentar como servicio real hasta implementarlo y probarlo.

## 2. Inventario funcional que no se debe omitir

### Partidas y reglas
- Ajedrez 2c2 cooperativo con cuatro asientos y rotación de turno A → B → C → D.
- Ajedrez 1c1 online (flujo UX ya preparado), 1c1 local y VS IA.
- Reglas legales, selección/movimiento, capturas, promoción, jaque, mate, tablas y resultados.
- Relojes: uno por equipo en 2c2; uno por lado en 1c1. Solo corre el reloj del turno activo.
- Orientación/rotación del tablero según modo y jugador.
- Cambio de posición de jugadores 2c2 gratuito.
- Herramientas de equipo: Sugerir, Cuestionar, Cambio, chat, emotes, Tablas y Rendirse; cooldown de 2 s para Sugerir y Cuestionar.
- Perfiles por asiento, identidad, avatares, estado y cabeceras de jugador.
- Menús contextuales y resultados de partida.

### Modos y bots
- Configuración de bots y perfiles de dificultad.
- Bot local con fuerza objetivo aproximada, aleatoriedad/ruido y profundidad de evaluación.
- Integración de Stockfish y análisis de partida; disponibilidad condicionada por plataforma/engine.
- Las funciones de equipo 2c2 no deben aparecer en VS IA ni contaminar el 1c1.

### Historial, replay y análisis
- Historial de partidas.
- Replay limpio: reproduce la partida sin coach, motor ni clasificaciones activas.
- Acción explícita «Analizar partida» desde replay.
- Análisis separado: motor, coach, variantes, mejores jugadas y clasificación de movimientos cuando haya datos.
- Categorías visuales existentes centralizadas; la UI no debe inventar evaluaciones.
- Datos de jugadores, Nexus, relojes y movimientos en el replay.
- Estudio/historial y visualización compartida del tablero cuando corresponda.

### Cuenta, identidad y personalización
- Cuenta/perfil local, nombre y avatar.
- ID interno estable separado del nombre visible (nombre limitado a 10 caracteres).
- Estadísticas individuales y de pareja, rachas e historial.
- Apariencia: tema de tablero y conjunto de piezas mediante identificadores independientes.
- Ajustes persistentes: vibración, coordenadas, confirmación de rendición y reducción de movimiento.
- Recursos de avatar, emotes, piezas clásicas y skin Graphite Gold; fuentes Inter.

### Competitivo / NEXUS
- NEXUS-SOLO independiente para 1c1.
- NEXUS-TEAM para 2c2, con fuerza individual y estado por pareja exacta.
- Incertidumbre, volatilidad, forma, inactividad y versión de modelo.
- Pareja canónica (A+B y B+A son la misma pareja); parejas distintas conservan estados distintos.
- Pareja actual, mejor pareja (mínimo de evidencia) y rankings.
- Copas, ligas, temporadas preparadas, rachas y estadísticas.
- Rankings individuales y de parejas; copas de temporada e históricas.
- No mostrar Elo como sustituto de Nexus.
- Desafíos amistosos/sociales no deben modificar ratings ni copas competitivas.

### Social
- Amigos y solicitudes.
- Clubes: explorar/buscar, crear, detalle, miembros, chat y desafíos amistosos.
- Emotes rápidos (12 recursos).
- Chat de partida y chat de club.
- Revancha y flujo social post-partida.
- Cuenta, navegación principal y pantalla «Más»/ajustes.

### Online: alcance honesto
La fuente documenta la UX y contratos para:
- Partida pública, sala privada, crear/unirse, código de seis caracteres, enlace y QR.
- Selección de 10, 15 o 20 minutos; la configuración pertenece al anfitrión.
- Matchmaking con expansión de rango por rating como simulación local.
- Política de desconexión/reconexión, periodo de gracia y supervisión.
Pero el README y ONLINE_FLOW.md indican que **el backend real todavía no está conectado**: matchmaking real, salas reales, transporte, sincronización autoritativa de jugadas/relojes y reconexión de red están pendientes. La web no debe etiquetar esos flujos como online real sin construir y probar un backend.

## 3. Arquitectura fuente identificada

- `core/`: contexto de partida, eventos globales, eventos visuales del tablero, layout responsive, navegación, tema, almacenamiento, audio y supervisión.
- `domain/chess/`: estado, reglas, movimientos, ciclo de vida, bots y funciones sociales de partida.
- `domain/online/`: sesiones de vista, delegación de control, supervisor y política de desconexión.
- `domain/competitive/`: NEXUS, contexto competitivo, matchmaking y telemetría.
- `domain/player/`: datos, perfiles, persistencia, ranking, personalización e historial.
- `domain/replay/`: replay, revisión, análisis táctico y layout.
- `domain/social/`: amigos, clubes, chat y revancha.
- `domain/auth/`: autenticación y sincronización de cuenta.
- `domain/bots/`: controlador, datos, calibración y Stockfish.
- `domain/supervision/`: agentes QA, diario, exportación y observación.
- `ui/screens/`, `ui/components/`, `scenes/`: pantallas y componentes de interfaz.
- `assets/`: avatares, emotes, piezas, fuentes y tema.
- `tests/`: contratos, reglas, bots, Nexus, social, responsive, replay, eventos, almacenamiento y QA visual.

## 4. Requisitos visuales obligatorios

- Estética carbón/madera/crema/dorado; usar los assets originales, no sustituirlos por glifos Unicode si existe el PNG correspondiente.
- Tablero cuadrado, centrado y con casillas cuadradas; nunca deformarlo para llenar pantallas panorámicas.
- Vertical: tablero aprovecha el ancho disponible con márgenes pequeños; HUD se adapta sin tapar casillas.
- Horizontal: tablero maximiza tamaño respetando altura; raíles laterales para jugadores/relojes/acciones.
- Partida y replay comparten geometría/escala del tablero.
- Análisis se distingue del replay, pero no desplaza el tablero arbitrariamente; coach arriba en móvil y lateral solo cuando haya espacio.
- Piezas, animaciones y resaltados deben usar un sistema visual global compartido.
- Accesible por tacto y ratón; controles con objetivos táctiles cómodos y sin depender de hover.
- Responsive para móviles y tablets, en vertical y horizontal.

## 5. Diferencias conocidas del prototipo web previo

El prototipo actual en el repositorio destino es solo una demostración local:
- Tablero estándar y movimientos básicos apoyados en chess.js.
- 2c2 solo alterna asientos locales de forma simplificada.
- No implementa los contratos completos de equipo, bots, Nexus, social, perfil, historial, replay ni análisis.
- No implementa backend online ni persistencia completa.
- Usa piezas Unicode y depende de una librería externa CDN.
Por tanto, no debe confundirse con la reconstrucción ni ampliarse suponiendo que ya representa las reglas del juego original.

## 6. Estado real de la reconstrucción web (actualización 2026-12-16)\n\n### Portado parcialmente\n- Módulos iniciales de partida local, tablero y HUD (`src/domain/match-controller.js`, `src/ui/board-view.js`, `src/ui/match-view.js`).\n- Perfil local con nombre/avatar y persistencia de partidas en `localStorage` (`src/domain/local-store.js`).\n- Listado de historial local y apertura de una partida guardada en modo de solo lectura.\n- Panel descriptivo inicial de análisis basado en SAN (capturas, jaques y mate); no es Stockfish ni clasifica calidad de jugadas.\n- Guardado manual y al salir/cambiar de partida; almacenamiento limitado al navegador/dispositivo.\n\n### Aún no portado o no validado\n- Navegación paso a paso del replay, promoción elegible, reglas y protocolos completos 2C2, bots, Stockfish, NEXUS, pantallas sociales/competitivas y assets originales.\n- No hay sincronización ni backend online.\n- No se han ejecutado pruebas automatizadas en navegador ni validación visual en Android.\n\n## 7. Plan de ejecución por etapas

1. **Auditoría y mapa de paridad**: leer escenas/scripts/recursos y mapear cada función con su fuente y estado (local, preparado, pendiente).
2. **Fundación web**: módulos, estado canónico, navegación, almacenamiento, eventos globales y contratos de servicios.
3. **Motor y partida local**: reglas completas, turnos 2c2, 1c1 local, reloj, acciones de equipo, resultados.
4. **UI principal**: inicio, setup, partida y HUD responsive con assets originales.
5. **Bots y análisis**: dificultad, motor disponible en navegador, historial, replay limpio y análisis separado.
6. **Cuenta/competitivo**: identidad, perfil, personalización, NEXUS, copas y rankings locales.
7. **Social**: amigos, clubes, chat, emotes y revancha.
8. **Online real**: solo después de definir/implementar backend autoritativo, autenticación, salas, matchmaking, reloj, reconexión y seguridad.
9. **QA y publicación**: pruebas unitarias/contratos, flujos completos, responsive vertical/horizontal, regresión y GitHub Pages.

## 8. Criterio de finalización

No se declarará completa la reconstrucción por tener una página que carga o un tablero que mueve piezas. Cada elemento del inventario debe quedar marcado como:
- Portado y probado.
- Portado con limitación documentada.
- Pendiente de backend/servicio externo.
- No aplicable (con justificación basada en la fuente).

La fuente Godot se mantiene intacta. Los cambios de reconstrucción se realizan en el repositorio web separado.


## 7. Portabilidad añadida en esta iteración

Se incorporó `src/domain/club-service.js`, cotejado con `domain/social/clubs_service.gd` y `domain/social/club_chat_service.gd` como fuentes de alcance. El servicio implementa catálogo paginado y búsqueda, detalle visto, creación local, membresía pública, acceso por NEXUS, acceso por invitación, solicitudes, aprobación/rechazo, invitaciones, asignación de roles y expulsión mediante `ClubAuthority`. Conserva el máximo de 50 miembros y persistencia local versionada. Se añadieron pruebas para los flujos principales. Se añadió también `src/domain/club-chat-service.js`, portando el límite de 80 mensajes, mensajes y emotes, desafíos amistosos 1C1/2C2, aceptación de participantes, asignación de dos jugadores por equipo, cancelación, partidas observables y cierre con datos de replay. Los desafíos marcan explícitamente que no afectan NEXUS ni copas. Estos estados son locales en memoria; faltan UI y transporte de red, y ninguna función se presenta como online real.
