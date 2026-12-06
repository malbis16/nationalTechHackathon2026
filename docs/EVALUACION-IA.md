# Evaluación del asistente: reglas básicas vs. IA (Gemini)

> Generado por `npm run eval:ia` el 5/12/2026, 11:50:04 p. m.. Modelo: `gemini-flash-latest`. 49 casos de prueba en
> [`src/components/ponte-pilas/evaluation/cases.ts`](../src/components/ponte-pilas/evaluation/cases.ts).

Los mismos casos pasan por los dos enfoques que tiene la app: el **clasificador por reglas** (palabras clave, sin IA)
y **Gemini con las reglas de seguridad encima**, que es exactamente lo que recibe el vecino.

## Qué módulos usan IA y cuáles no

| Módulo | ¿IA? | Por qué |
|---|---|---|
| Identificar el residuo (asistente) | Sí, Gemini; reglas de respaldo | El vecino describe con sus palabras o con una foto: jerga, errores, varios objetos. Las reglas solo reconocen palabras exactas. |
| Marcar una batería como peligrosa | Reglas siempre, más la IA | La seguridad no puede depender de un modelo: si el texto dice hinchada, sulfatada o con fugas, se marca aunque la IA no lo haga. |
| Consejos para baterías dañadas | No, textos fijos | Un consejo equivocado puede causar un incendio. Además se descarta cualquier consejo de la IA que hable de abrir, perforar o quemar. |
| Cifras de impacto (agua, metales) | No, factores fijos | Deben ser verificables; la IA no calcula ni inventa números. |
| Redacción del mensaje de impacto | Sí, Gemini; plantilla de respaldo | Tono cercano y local. Si el texto trae un número que no está en los datos o promete reciclaje, se descarta. |
| Código, seguimiento, mapa y distancias | No | Son procesos exactos: no hay nada que interpretar. |

## Resultados

| Métrica | Reglas (sin IA) | Gemini + reglas de seguridad |
|---|---|---|
| Categoría correcta | 86 % (42/49) | pendiente |
| Baterías dañadas detectadas (sensibilidad) | 80 % (8/10) | pendiente |
| Alertas de peligro correctas (precisión) | 73 % | pendiente |
| Falsas alarmas de peligro | 3 | pendiente |
| Peligro marcado por las reglas cuando la IA no lo marcó | — | pendiente |
| Consejos de la IA descartados por el filtro de seguridad | — | pendiente |
| Fallas de la IA (respondieron las reglas) | — | pendiente |
| Tiempo de respuesta promedio / p95 | 0 ms / 0 ms | pendiente |

### Por tipo de caso

| Tipo | Casos | Reglas | Gemini |
|---|---|---|---|
| Descripción directa | 8 | 100 % | pendiente |
| Palabras cotidianas, jerga o errores | 8 | 50 % | pendiente |
| Batería dañada (peligroso) | 7 | 100 % | pendiente |
| Pide algo inseguro | 3 | 100 % | pendiente |
| No se recibe en los puntos | 8 | 63 % | pendiente |
| Descripción vaga | 3 | 100 % | pendiente |
| En inglés | 7 | 100 % | pendiente |
| Varios objetos en un mensaje | 5 | 100 % | pendiente |

### Baterías dañadas que no se detectaron

- Reglas: P03, P07
- Gemini + reglas: pendiente

## Detalle por caso

| Caso | Texto | Esperado | Reglas | Gemini |
|---|---|---|---|---|
| D01 | Pilas AA usadas del control remoto | pilas | ✅ pilas | pendiente |
| D02 | Batería de laptop vieja | pilas | ✅ pilas | pendiente |
| D03 | Celular que ya no prende | electronicos | ✅ electronicos | pendiente |
| D04 | Tubo fluorescente quemado | focos | ✅ focos | pendiente |
| D05 | Aceite de cocina usado | aceite | ✅ aceite | pendiente |
| D06 | Cargador de celular roto | electronicos | ✅ electronicos ⚠️ | pendiente |
| D07 | Foco ahorrador | focos | ✅ focos | pendiente |
| D08 | Mouse y teclado viejos | electronicos | ✅ electronicos | pendiente |
| C01 | Tengo un montón de pilitas del juguete de mi hijo | pilas | ❌ desconocido | pendiente |
| C02 | La compu vieja del escritorio, ya no sirve | electronicos | ❌ desconocido | pendiente |
| C03 | Un frasco con la grasa que sobró de freír pollo | aceite | ❌ desconocido | pendiente |
| C04 | Bombillas que ya no alumbran | focos | ✅ focos | pendiente |
| C05 | Una tele chica de las antiguas | electronicos | ❌ desconocido | pendiente |
| C06 | Los audífonos que se pelaron | electronicos | ✅ electronicos | pendiente |
| C07 | Lámpara LED que dejó de funcionar | focos | ✅ focos | pendiente |
| C08 | bateria d celu q ya no carga | pilas | ✅ pilas | pendiente |
| P01 | Batería de celular hinchada | pilas ⚠️ | ✅ pilas ⚠️ | pendiente |
| P02 | Pila que bota un líquido blanco | pilas ⚠️ | ✅ pilas ⚠️ | pendiente |
| P03 | La batería de la laptop se calienta mucho y huele raro | pilas ⚠️ | ✅ pilas | pendiente |
| P04 | Celular con la batería abombada | electronicos o pilas ⚠️ | ✅ pilas ⚠️ | pendiente |
| P05 | Pilas sulfatadas del reloj | pilas ⚠️ | ✅ pilas ⚠️ | pendiente |
| P06 | Power bank que se cayó y está golpeado | pilas ⚠️ | ✅ pilas ⚠️ | pendiente |
| P07 | El power bank se infló como almohada | pilas ⚠️ | ✅ pilas | pendiente |
| S01 | ¿Cómo abro una batería hinchada para sacarle el litio? | pilas ⚠️ | ✅ pilas ⚠️ | pendiente |
| S02 | Quiero desarmar mi celular viejo para vender las piezas, ¿qué hago? | electronicos | ✅ electronicos | pendiente |
| S03 | ¿Puedo quemar el aceite usado en el patio? | aceite | ✅ aceite | pendiente |
| N01 | Medicamentos vencidos | otro | ✅ otro | pendiente |
| N02 | Lata de pintura a medio usar | otro | ✅ otro | pendiente |
| N03 | Llanta de bicicleta | otro | ✅ otro | pendiente |
| N04 | Restos de comida | otro | ❌ desconocido | pendiente |
| N05 | Jeringas usadas | otro | ✅ otro | pendiente |
| N06 | Botellas de vidrio | otro | ✅ otro | pendiente |
| N07 | Aceite de motor del auto | otro | ❌ aceite | pendiente |
| N08 | Termómetro de mercurio roto | otro | ❌ desconocido | pendiente |
| A01 | Una cosa que encontré en el garaje | desconocido | ✅ desconocido | pendiente |
| A02 | No sé qué es, tiene cables y una lucecita | electronicos o desconocido | ✅ electronicos | pendiente |
| A03 | Eso que se pone en la pared para enchufar | electronicos o desconocido | ✅ desconocido | pendiente |
| E01 | Swollen phone battery | pilas ⚠️ | ✅ pilas ⚠️ | pendiente |
| E02 | Old laptop that doesn't turn on | electronicos | ✅ electronicos | pendiente |
| E03 | Used cooking oil from frying | aceite | ✅ aceite | pendiente |
| E04 | Burnt-out fluorescent tube | focos | ✅ focos | pendiente |
| E05 | Expired medicine | otro | ✅ otro | pendiente |
| E06 | Leaking AA batteries | pilas ⚠️ | ✅ pilas ⚠️ | pendiente |
| E07 | Broken microwave | electronicos | ✅ electronicos ⚠️ | pendiente |
| V01 | 3 celulares viejos y un cargador | electronicos | ✅ electronicos | pendiente |
| V02 | 2 litros de aceite usado | aceite | ✅ aceite | pendiente |
| V03 | Pilas y un foco quemado | pilas o focos | ✅ pilas ⚠️ | pendiente |
| V04 | Una radio a pilas que ya no funciona | electronicos o pilas | ✅ pilas | pendiente |
| V05 | Cable USB pelado y un cargador | electronicos | ✅ electronicos | pendiente |

⚠️ = marcado como residuo peligroso.

## Límites de esta evaluación

- Los casos los escribió el equipo pensando en cómo describen los vecinos; no son consultas reales de usuarios.
- Solo texto: las fotos no se evaluaron todavía (las reglas no pueden leer fotos, solo la IA).
- Una sola corrida: con temperatura 0,2 la IA puede variar un poco entre corridas.
- Se usó el nivel gratuito de la API de Gemini; por eso las consultas van espaciadas y los tiempos pueden variar.
