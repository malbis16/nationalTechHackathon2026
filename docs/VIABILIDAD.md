# Viabilidad y sostenibilidad — Ponte Pilas

> Los campos marcados **[por definir]** los completará el equipo en la siguiente etapa, tras ganar la ronda nacional de NationalTech 2026. Los precios de Gemini se tomaron de la
> [página oficial de precios](https://ai.google.dev/gemini-api/docs/pricing) el 6 de diciembre de 2026 y cambian
> con frecuencia: confirmarlos antes de presentar.

## 1. Quién usa la herramienta

| Usuario | Qué hace en Ponte Pilas | Estado |
|---|---|---|
| **Vecino** | Pregunta al asistente, registra la entrega o pide recojo, sigue su código y ve su impacto. | Hecho (web y móvil, español e inglés, instalable). |
| **Operador del punto de acopio** | Recibe el residuo, valida lo que dijo la IA y marca "Recibida en el punto". | En la demo se simula con un botón. Falta su pantalla. |
| **Recolector** | Ve los recojos programados con dirección y ubicación, y los marca en camino y recogidos. | Simulado. Falta su pantalla. |
| **Gestor autorizado** | Recibe los residuos de los puntos para su tratamiento final. | Fuera de la app; solo se registra la entrega. |
| **Alcaldía / empresa de aseo** | Administra puntos, horarios y campañas; ve cifras agregadas por barrio. | Hoy los puntos están en el código. Falta un panel. |

## 2. Arquitectura actual y cómo crece

**Hoy (piloto):** Next.js en un solo servicio. El servidor solo tiene dos rutas de IA (`/api/assistant` y `/api/impact`);
los datos del vecino (perfil y entregas) viven en su dispositivo. Por eso el piloto casi no tiene costo de servidor y no
guarda datos personales, pero el seguimiento solo funciona en el dispositivo donde se registró la entrega.

| Etapa | Qué se agrega | Para qué |
|---|---|---|
| 1. Piloto en un barrio | Lo actual + puntos reales | Validar que los vecinos lo usan y medir entregas. |
| 2. Servicio municipal | Base de datos (PostgreSQL), pantallas de operador y recolector, panel de la Alcaldía, límite de consultas por usuario | Seguimiento real entre vecino, punto y recolector; datos por barrio. |
| 3. Ciudad completa | Avisos por WhatsApp, proveedor de mapas propio o de pago, réplicas del servidor | Más usuarios y menos dependencia de servicios gratuitos. |

**Puntos a cuidar al crecer**
- **Mapa:** hoy usa los servidores públicos de OpenStreetMap, cuya política no permite uso intensivo. En producción hace
  falta un proveedor de mapas (de pago o propio).
- **IA:** el nivel gratuito tiene límites por minuto y por día. Cuando se agotan, la app responde con las reglas básicas
  (no se cae), pero en producción corresponde el nivel de pago.
- **Abuso:** falta limitar cuántas consultas puede hacer cada usuario por minuto.

## 3. Costos

### IA (Gemini)

Tokens por consulta, estimados a partir de los textos que envía la app (unos 3,5 caracteres por token):

| Llamada | Entrada (tokens) | Salida (tokens) |
|---|---|---|
| Asistente, solo texto | ~450 (instrucciones ~300 + esquema + descripción) | ~200 |
| Asistente, con foto | ~450 + la foto (la app la reduce a 1024 px) | ~200 |
| Mensaje de impacto | ~500 (instrucciones ~335 + cifras) | ~80 |

Los modelos recientes de Gemini "piensan" antes de responder y esos tokens se cobran como salida; hay que medirlos en la
respuesta de la API (`usageMetadata`) durante el piloto.

Precios de pago publicados para los modelos Flash: entre **US$ 0,30 y 1,50 por millón de tokens de entrada** y entre
**US$ 2,50 y 7,50 por millón de salida**, según el modelo. Con esos rangos:

| | Precio bajo | Precio alto |
|---|---|---|
| Una consulta de texto | US$ 0,0006 | US$ 0,0022 |
| 1.000 consultas | US$ 0,6 | US$ 2,2 |
| Un mensaje de impacto | US$ 0,0004 | US$ 0,0014 |
| Escenario: 5.000 vecinos activos × 2 consultas al mes (10.000 consultas + 20.000 mensajes de impacto) | ~US$ 13 / mes | ~US$ 50 / mes |

Lo que ya baja el costo: los mensajes de impacto se guardan en el dispositivo y no se vuelven a pedir; las fotos se reducen
antes de enviarse; las reglas básicas responden sin costo cuando no hay IA o no hay conexión.

### Infraestructura

| Concepto | Piloto | Producción |
|---|---|---|
| Alojamiento web (por ejemplo Vercel) | Plan gratuito | Plan de pago **[por definir proveedor y precio vigente]** |
| Base de datos | No hace falta | PostgreSQL administrado **[por definir]** |
| Mapas | OpenStreetMap público | Proveedor de mapas **[por definir]** |
| Dominio | **[por definir]** | **[por definir]** |

## 4. Modelo de sostenibilidad

Ponte Pilas es un servicio público: el vecino no paga.

- **Convenio con la Alcaldía o la empresa de aseo**, que ya financia la gestión de residuos y gana datos por barrio para
  planificar campañas y recojos.
- **Empresas que venden pilas, aparatos o aceite**, como parte de su responsabilidad sobre los residuos de sus productos
  (revisar qué exige la normativa boliviana de residuos).
- **Gestores autorizados**, que reciben material separado y en mejores condiciones.

## 5. Mantenimiento después del evento

**Responsable: [por definir: el equipo, la Alcaldía o una institución aliada].**

| Tarea | Frecuencia | Cómo |
|---|---|---|
| Actualizar puntos, horarios y campañas | Cada semana | Hoy en `data.ts`; en la etapa 2, desde el panel de la Alcaldía. |
| Revisar la IA | Cada cambio de modelo o de instrucciones | `npm run eval:ia` con los mismos casos de prueba; el modelo se cambia con `GEMINI_MODEL`, sin tocar código. |
| Vigilar el consumo de la API y rotar la clave | Cada mes | Panel de Google AI Studio. |
| Actualizar dependencias y pasar las pruebas | Cada mes | `npm test`, `npm run lint`, `npm run build`. |
| Recoger dudas de vecinos que la IA no resolvió | Continuo | Agregarlas como casos nuevos de la evaluación. |
