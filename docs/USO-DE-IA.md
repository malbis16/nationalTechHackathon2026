# Declaración de uso de inteligencia artificial — Ponte Pilas

El equipo usó herramientas de inteligencia artificial durante el proyecto. Aquí se declara
cuáles, para qué y cómo se supervisó su uso. Se separan dos cosas distintas: la IA que nos
ayudó a **construir** el proyecto y la IA que forma parte del **producto**.

## 1. Herramientas de IA usadas para construir el proyecto

| Herramienta | Uso |
| --- | --- |
| **ChatGPT** (OpenAI) | Branding del proyecto, investigación sobre el problema y su contexto, y apoyo en el diseño de la experiencia y la interfaz (UX/UI). |
| **Gemini** (Google) | Investigación de mercado y ayuda para centrar el flujo de la solución: ordenar los pasos del vecino y enfocar la propuesta. |
| **Claude** (Anthropic, vía Claude Code) | Escritura de la mayor parte del código y conexión a las APIs (mapa con OpenStreetMap, Gemini en el servidor). |

**Supervisión humana**
- Las decisiones del producto fueron del equipo:
  - el pivote a residuos especiales;
  - el enfoque en la app ciudadana;
  - el código de seguimiento;
  - quitar los puntos, retos e insignias;
  - mostrar el impacto como mensajes del asistente.
- El código generado se revisó y se probó en cada etapa con lint, verificación de tipos, pruebas unitarias, build de producción y pruebas en el navegador (escritorio y móvil).
- Los commits los hizo el equipo; el historial de git refleja cada cambio (ver [BITACORA.md](BITACORA.md)).

## 2. IA dentro del producto

La app usa la **API de Gemini** (Google), siempre desde el servidor, para dos funciones:

1. **Asistente "¿Qué es esto y dónde lo llevo?"** (`/api/assistant`): clasifica el residuo que el vecino describe o fotografía y explica la categoría en lenguaje sencillo.
2. **Mensajes de impacto** (`/api/impact`): redacta en tono local lo que evita una entrega (por ejemplo, el agua que protege el aceite entregado).

**Límites que pusimos a la IA**
- **La seguridad no depende de la IA.** Si el vecino menciona una batería hinchada, sulfatada o con fugas, el residuo se marca como peligroso aunque la IA no lo detecte. Los consejos de seguridad para baterías dañadas son fijos y se descarta cualquier consejo de abrir, perforar, cortar o quemar.
- **Las cifras no las inventa la IA.** El impacto se calcula con factores fijos y referenciales. Gemini solo redacta el mensaje; si incluye un número que no está en los datos, o promete reciclaje o certificaciones, se descarta y se muestra el mensaje base.
- **Siempre hay una respuesta sin IA.** Sin clave configurada, o si Gemini falla o tarda más de 15 segundos, responden un clasificador por reglas y mensajes base. Sin internet (o si el servidor no responde en 20 segundos), el propio teléfono responde con las mismas reglas y lo avisa; solo las fotos necesitan conexión.
- **Transparencia con el vecino.** La app indica cuándo una sugerencia fue hecha con IA y cuándo con reglas básicas, y aclara que las cifras son referenciales.
- **Datos.** La clave de la API queda en el servidor y nunca llega al navegador. Solo se envía a Gemini la descripción o la foto que el vecino decide mandar.
