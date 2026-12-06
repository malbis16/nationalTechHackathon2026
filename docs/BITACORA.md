# Bitácora del proyecto — Ponte Pilas

Registro de los cambios del proyecto, en orden, con el motivo de cada decisión.
Proyecto presentado al hackathon NationalTech 2026 (Santa Cruz de la Sierra, Bolivia).
Todo el trabajo se hizo el 5 de diciembre de 2026.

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

---

## Estado actual

- App ciudadana web, adaptable a móvil e instalable (PWA).
- Funciones: campañas, mapa de puntos, registro de entregas y recojos con código de seguimiento, voluntariado, perfil con modo noche, asistente con IA y mensajes de impacto.
- **Datos de ejemplo:** los puntos de acopio, las campañas y las coordenadas son ilustrativos; las entregas se guardan en el dispositivo.
- **Pendiente:** configurar `GEMINI_API_KEY` para activar la IA (sin ella responden las reglas). Un backend y las notificaciones quedaron fuera del alcance del MVP.
- **Calidad:** cada etapa se verificó con lint, verificación de tipos, pruebas unitarias (Vitest), build de producción y pruebas en el navegador (escritorio y móvil).
