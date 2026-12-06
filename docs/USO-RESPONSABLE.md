# Uso responsable de datos e IA — Ponte Pilas

Lista de verificación de la app tal como está hoy, con lo que falta antes de usarla con vecinos reales.
Las cifras de la IA vienen de la [evaluación del asistente](EVALUACION-IA.md).

## 1. Datos: fuentes transparentes y autorizadas

| Dato | Fuente | Cómo se muestra |
|---|---|---|
| Puntos de acopio y campañas | Datos **de ejemplo** creados por el equipo, con ubicaciones aproximadas en barrios reales de Santa Cruz. No son puntos oficiales. | Los afiches dicen "Ejemplo" y el mapa y el inicio aclaran que los puntos son de ejemplo, no oficiales. |
| Entregas de demostración | Ficticias ("Vecina de ejemplo", CI 0000000 SC). | Llevan la etiqueta "Ejemplo". El interruptor "Datos simulados" las muestra u oculta y "Reiniciar" las restablece. |
| Mapa | OpenStreetMap (licencia ODbL). | Con la atribución visible en el mapa. |
| Factores de impacto | Referencias usadas en campañas ambientales (por ejemplo, 1 L de aceite puede contaminar hasta 1.000 L de agua). | Siempre como "cifras referenciales", nunca como medición. |

Ningún dato de terceros se usa sin permiso: no hay datos personales reales, ni bases de la Alcaldía, ni datos de otras apps.

## 2. Privacidad

- **Sin cuentas ni base de datos.** El nombre, el CI, la dirección y la ubicación del vecino se guardan solo en su dispositivo (`localStorage`) y no se envían a ningún servidor.
- **Al asistente solo va lo que el vecino escribe o fotografía**, nunca su nombre, CI ni dirección.
- **Las fotos se reducen** a 1024 px antes de enviarse y no se guardan en ningún lado.
- **La clave de Gemini está solo en el servidor**; el navegador nunca la ve.
- **Nivel gratuito de Gemini.** En el nivel gratuito, Google puede usar el contenido enviado para mejorar sus productos. Para la demo solo se envían descripciones de residuos; en producción se usaría el nivel de pago, que no usa los datos para eso, y se avisaría al vecino.
- **La ubicación es opcional** y solo se pide cuando el vecino toca "Cerca de mí" o "Usar mi ubicación".

## 3. Sesgos y alucinaciones

| Riesgo | Control |
|---|---|
| La IA responde algo que no es una categoría válida | Respuesta con esquema fijo, validada en el servidor. Si no cumple, responden las reglas básicas. |
| La IA no detecta una batería dañada | Las reglas de seguridad tienen la última palabra: si el texto habla de hinchada, sulfatada, con fugas, caliente o golpeada, se marca como peligrosa aunque la IA no lo haga. |
| La IA da un consejo peligroso (abrir, perforar, quemar) | Los consejos para baterías dañadas son textos fijos y se descarta cualquier consejo de la IA que hable de esas acciones. |
| La IA inventa cifras o promete reciclaje | El impacto se calcula sin IA. Si el texto de la IA trae un número que no está en los datos o promete reciclaje o certificación, se descarta y se muestra el mensaje base. |
| La IA no está segura | Se muestra "Poca certeza" y se pide revisar la sugerencia antes de entregar. |
| Sesgo por forma de escribir | La evaluación incluye jerga, errores de tipeo, varios objetos y textos en inglés, y mide cada grupo por separado. |

**Límites conocidos:** la evaluación usa casos escritos por el equipo (no consultas reales) y todavía no incluye fotos. No cubre otras lenguas de Bolivia.

## 4. Supervisión humana

- **La IA solo sugiere.** El vecino ve la categoría, la explicación y el nivel de certeza, y en el formulario puede cambiar el tipo de residuo antes de confirmar.
- **La decisión final la toma una persona:** el operador del punto o el recolector revisa el residuo al recibirlo. Las baterías dañadas se entregan en mano y avisando que están dañadas.
- **Los estados del seguimiento los registra una persona** (punto de acopio o recolector), no la IA. En la demo se simulan con un botón marcado "Modo demo".

## 5. Manejo de errores del modelo

- Si Gemini falla o tarda más de 15 segundos, responden las reglas básicas y la app lo avisa.
- Sin internet, o si el servidor no responde en 20 segundos, el teléfono responde con las mismas reglas y lo avisa. Solo las fotos necesitan conexión.
- La app indica siempre si una respuesta se hizo con IA o con reglas básicas.

## 6. Pendiente antes de usarla con vecinos reales

- Reemplazar los puntos de ejemplo por puntos oficiales, con permiso de quien los administra.
- Pasar al nivel de pago de la API y agregar un aviso de privacidad en la app.
- Evaluar con fotos y con consultas reales de vecinos (anonimizadas).
- Dar al operador del punto una pantalla para registrar lo recibido.
