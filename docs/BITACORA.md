# Bitácora del proyecto — Ponte Pilas

Registro de los cambios del proyecto, en orden, con el motivo de cada decisión.
Proyecto presentado al hackathon NationalTech 2026 (Santa Cruz de la Sierra, Bolivia).
El trabajo se hizo entre el 5 y el 6 de diciembre de 2026.

🏆 **Resultado: primer lugar de la ronda nacional.**

Cada entrada indica los commits donde quedó el cambio (`git show <hash>` para verlo).

---

## 1. Idea inicial: WasteFlow, coordinación de excedentes

**Commits:** `ae66774`, `4e369ea`, `bbd7c7e`, `51ac283`, `99b5fca`, `59b0d3e`, `80b56db`, `2c149d0`, `002cae8`, `5f7c90b`

**Qué se hizo**
- Arquitectura base en Next.js 16, React 19, TypeScript, Tailwind y Zod.
- Un motor de reglas para asignar lotes de excedentes (alimentos y orgánicos) a operadores receptores.
- Servicios de lotes, asignación y seguimiento; pantallas de gestión de lotes, operadores y asignación con explicación.
- Un modo de datos simulados para presentar la demo sin depender de datos reales.

**Por qué**
- La primera idea era conectar a quienes generan excedentes con quienes pueden aprovecharlos.
- La asignación se resolvió con reglas fijas y explicables, no con IA, para que cada decisión se pudiera justificar.

## 2. Pivote: de excedentes a residuos especiales

**Commits:** `e8dceaf`, `e81d60b`, `6e5d519`, `4d2f83a`, `e2442a2`

**Qué se hizo**
- El dominio pasó a residuos especiales: aparatos electrónicos (RAEE), pilas y baterías, focos y aceite usado.
- Registro de residuos con advertencias de seguridad (por ejemplo, baterías hinchadas o con fugas).
- Un motor de compatibilidad entre residuos y destinos, solicitudes individuales con historial y un panel de administración de demostración.

**Por qué**
- Otros equipos tenían ideas parecidas sobre excedentes de alimentos y buscábamos un problema menos atendido.
- En Santa Cruz muchos vecinos guardan pilas, celulares viejos o aceite usado sin saber dónde llevarlos. Si van a la basura común contaminan el suelo y el agua.
- Desde aquí se fijaron reglas que siguen vigentes: nunca indicar que se abran baterías, nunca certificar que algo fue reciclado y nunca presentar datos de ejemplo como reales.

## 3. Identidad de marca: Ponte Pilas

**Commit:** `1f530bc`

**Qué se hizo**
- El nombre visible pasó a ser **Ponte Pilas**, con logo (pila mascota con sombrero lima), ícono y paleta propia.
- Paleta "C. Sobria con toques de marca": verde bosque como color principal, lima para lo destacado y amarillo solo para residuos peligrosos.

**Por qué**
- Un nombre local y cercano ("ponerse pilas" = estar atento) comunica mejor el propósito a la ciudadanía que "WasteFlow".

## 4. Rediseño de la app ciudadana

**Commits:** `0c20b9f` (Diana), `c08abb4`

**Qué se hizo**
- Diana integró el nuevo diseño de la app ciudadana: inicio con campañas, puntos de acopio, registro de entregas y recojos, voluntariado, perfil, imágenes de campañas e instalación como app (PWA).
- Después se adaptó a escritorio: barra de navegación superior, contenido a ancho completo y paneles con tecla Escape. En móvil se mantuvo la barra inferior.

**Por qué**
- El diseño nuevo quedaba como app móvil también en computadora. El sistema es web para escritorio y adaptable a móvil, así que había que cubrir los dos tamaños.

## 5. Enfoque único en la app ciudadana

**Commit:** `30b0f03`

**Qué se hizo**
- Se eliminaron los módulos anteriores (residuos, solicitudes, administración y panel general) y quedó solo la app de Ponte Pilas.
- Siguen disponibles en el historial de git (último commit de esa etapa: `e2442a2`).

**Por qué**
- El equipo replanteó la solución alrededor de la experiencia del vecino. Mantener dos aplicaciones en paralelo confundía la demo.

## 6. Código de seguimiento

**Commit:** `916b116`

**Qué se hizo**
- Cada entrega o recojo recibe un código `PP-XXXXXX` que se puede buscar desde el inicio, en "Mis entregas" o con un enlace propio.
- Estados con línea de tiempo:
  - entrega en el punto: registrada → recibida → entregada a gestor autorizado;
  - recojo a domicilio: solicitado → programado → en camino → recogido → entregado a gestor autorizado.
- Botón **"Simular paso"** para avanzar los estados en la demo, marcado como simulado.

**Por qué**
- El vecino necesita saber qué pasó con lo que entregó; eso genera confianza.
- El último estado es "entregado a gestor autorizado" y no "reciclado", porque la app no puede comprobar el reciclaje.
- Todavía no hay backend: las entregas se guardan en el dispositivo y el botón de simulación reemplaza al punto o recolector real.

## 7. Mapa real y asistente con IA

**Commit:** `cc3ef72` (junto con la primera versión del impacto, ver punto 8)

**Qué se hizo**
- **Mapa real:**
  - OpenStreetMap con Leaflet, en lugar del mapa ilustrado.
  - Botón "Cerca de mí" que ordena los puntos por distancia y enlaces "Cómo llegar" a Google Maps.
  - Al pedir un recojo, el vecino marca su casa en el mapa.
- **Asistente "¿Qué es esto y dónde lo llevo?":**
  - El vecino describe el objeto o le saca una foto.
  - Gemini lo clasifica y la app sugiere los 3 puntos compatibles más cercanos, con el formulario de entrega ya llenado.
- La clave de Gemini queda en el servidor (`/api/assistant`). Sin clave, o si Gemini falla, responde un clasificador por reglas.

**Por qué**
- OpenStreetMap no necesita clave ni cuenta de pago, ideal para un MVP.
- Mucha gente no sabe si un objeto es "residuo especial"; preguntar en lenguaje natural o con una foto es más fácil que leer una lista.
- La seguridad no depende de la IA: si el texto menciona una batería hinchada o con fugas, el residuo se marca peligroso igual, los consejos de seguridad son fijos y se descartan consejos riesgosos (abrir, perforar, quemar).

## 8. Impacto ambiental: tres iteraciones

**Commits:** `cc3ef72`, `edb6328`, `589e557`

**Qué se hizo**
1. **Primera versión:** sección "Mi impacto" con mensajes de impacto, más puntos, niveles, retos barriales e insignias.
2. **Segunda versión:** el equipo decidió quitar los puntos, los retos y las insignias. Quedó una sección con el impacto acumulado.
3. **Versión actual:** el impacto ya no tiene sección propia. Aparece como mensajes del asistente en el flujo:
   - al consultar al asistente: "Si lo entregas bien…";
   - al registrar una entrega: "Cuando lo entregues…";
   - en el seguimiento, cuando el residuo se recibe o se recoge: "Lo que lograste con esta entrega".

**Por qué**
- La idea es traducir residuos en impacto real y local, por ejemplo: "Entregar 1,5 L de aceite evita contaminar hasta 1.500 litros de agua".
- La gamificación desviaba la atención del propósito, y un perfil con estadísticas no era lo que se buscaba: el asistente acompaña al vecino en el momento, sin pantallas aparte.
- Las cifras se calculan con factores fijos y referenciales; la IA (Gemini, vía `/api/impact`) solo las redacta. Si su texto incluye un número inventado o promete reciclaje, se descarta y se muestra el mensaje base.

## 9. Datos de demostración completos

**Commits:** `9d0d282`

**Qué se hizo**
- Cinco entregas de ejemplo, una por cada etapa del seguimiento (registrada, solicitada, programada, recibida y entregada a gestor), con un vecino ficticio ("Vecina de ejemplo").
- Preguntas de ejemplo en el asistente ("Batería de celular hinchada", "2 litros de aceite usado", etc.).

**Por qué**
- La demo ante el jurado no puede empezar de cero: cada función debe tener algo que mostrar.
- Todo lo ficticio lleva la etiqueta "Ejemplo" para no presentarlo como real.

## 10. Español e inglés, e interruptor de datos simulados

**Commits:** `9323887`

**Qué se hizo**
- Toda la app en español e inglés: interfaz, datos de ejemplo, estados, fechas y números, asistente y mensajes de impacto. El cambio es instantáneo (selector ES | EN) y queda en la dirección (`/es`, `/en`).
- Un test falla si algún texto queda sin traducción.
- Interruptor "Datos simulados: Sí/No" y botón "Reiniciar", en la barra superior en escritorio y en el menú lateral en móvil. Apagarlo oculta los ejemplos, no los borra.

**Por qué**
- El sistema debía funcionar en los dos idiomas (además, el soporte en inglés da bonus en la rúbrica).
- El equipo eligió un interruptor siempre visible para mostrar y reiniciar la demo sin entrar a Configuración.

## 11. Video de demostración

**Commits:** `0a7a7c2`

**Qué se hizo**
- Video de 60 segundos con la versión web y la móvil a la vez, grabadas en paralelo con el mismo guion, y subtítulos en español e inglés en pantalla (más archivos `.srt` por idioma).

**Por qué**
- Mostrar en un minuto el flujo completo en los dos formatos, y tener un respaldo si la demo en vivo falla.

## 12. Evidencia de la IA, modo sin conexión y uso responsable

**Commits:** `c0fc63d`, `9351442`

**Qué se hizo**
- **Evaluación del asistente:** 49 casos de prueba en 8 tipos (directo, jerga, batería dañada, pide algo inseguro, no se recibe, vago, inglés, varios objetos). El comando `npm run eval:ia` pasa los mismos casos por las reglas y por Gemini y genera [EVALUACION-IA.md](EVALUACION-IA.md) con la tabla de qué módulos usan IA y por qué.
- **Resultado de las reglas (sin IA):** 86 % de acierto en general, pero 50 % con jerga o errores de tipeo, y 8 de 10 baterías dañadas detectadas.
- **Asistente sin conexión:** sin internet, o si el servidor no responde en 20 s, el teléfono responde con las mismas reglas y lo avisa.
- **Uso responsable:** [USO-RESPONSABLE.md](USO-RESPONSABLE.md) con fuentes de datos, privacidad, sesgos, supervisión humana y manejo de errores.
- Los puntos de acopio se marcan en el mapa y en el inicio como "de ejemplo, no oficiales".

**Por qué**
- La rúbrica pide comparar con una alternativa sin IA usando los mismos casos y presentar métricas. El clasificador por reglas ya existía como respaldo, así que sirve de línea base.
- Las reglas no se ajustaron para subir su nota: sus fallas quedaron como resultado medido.
- Funcionar en baja conectividad da bonus y es realista para muchos barrios.
- Al escribir la lista de uso responsable apareció que los puntos de ejemplo no se identificaban como tales en el mapa.

## 13. Problema, impacto y viabilidad

**Commits:** `b09d9a7`, `59e50ed`

**Qué se hizo**
- [IMPACTO.md](IMPACTO.md): contexto nacional con fuentes, delimitación a Santa Cruz de la Sierra, 10 supuestos explícitos, impacto en tres escenarios (0,5 %, 2 % y 5 % de los hogares) y un piloto con las métricas que reemplazan cada supuesto.
- [VIABILIDAD.md](VIABILIDAD.md): usuarios, arquitectura en etapas, costos de IA con precios oficiales, modelo de sostenibilidad y plan de mantenimiento.

**Por qué**
- El reto es nacional, pero el proyecto se delimitó a Santa Cruz: es el municipio más poblado y permite validar en una ciudad antes de replicar.
- La rúbrica pide impacto con supuestos explícitos y comprobables, no cifras sueltas: cada número dice si viene de una fuente o es un supuesto a verificar.

## 14. Nivel gratuito de Gemini

**Commits:** `7171f8c`

**Qué se hizo**
- Se cambió el modelo a `gemini-flash-lite-latest` (variable `GEMINI_MODEL`).
- Cuando se agota el cupo, la app avisa "La IA alcanzó su límite de consultas por ahora" (antes decía que no respondió a tiempo).
- La evaluación se detiene sola al agotar el cupo diario y, si queda incompleta, compara reglas e IA solo sobre los casos respondidos.

**Por qué**
- El nivel gratuito permite 20 consultas al día al modelo por defecto; la primera corrida de la evaluación (49 casos) lo agotó y dejó la app sin IA por varias horas.
- El equipo decidió no activar la facturación. Para cuidar el cupo de la demo, la evaluación con Gemini se omitió: la columna de Gemini del reporte queda pendiente y se puede completar cuando haya cupo.

## 15. Resultado: primer lugar nacional

**Qué pasó**
- Ponte Pilas ganó el **primer lugar de la ronda nacional** de NationalTech 2026.

---

## Estado actual

- 🏆 Primer lugar de la ronda nacional de NationalTech 2026.
- App ciudadana web, adaptable a móvil e instalable (PWA), en español e inglés.
- Funciones: campañas, mapa de puntos, registro de entregas y recojos con código de seguimiento, voluntariado, perfil con modo noche, asistente con IA (también sin conexión) y mensajes de impacto.
- **IA:** Gemini en el nivel gratuito (`gemini-flash-lite-latest`), con reglas de seguridad encima y respaldo por reglas cuando falla, se agota el cupo o no hay conexión.
- **Datos de ejemplo:** los puntos de acopio, las campañas y las entregas de demostración son ilustrativos y están marcados como tales; las entregas se guardan en el dispositivo.
- **Pendiente:** medir el acierto de Gemini con `npm run eval:ia` cuando haya cupo. Un backend con base de datos, las pantallas del operador y del recolector, y las notificaciones quedaron fuera del alcance del MVP.
- **Calidad:** 60 pruebas unitarias (Vitest), lint, verificación de tipos, build de producción y pruebas en el navegador (escritorio y móvil) en cada etapa.
