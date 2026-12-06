# Problema e impacto — Ponte Pilas

> Las cifras con fuente se citan al final. Las que dicen **supuesto** son estimaciones del equipo, escritas a propósito
> para que el jurado pueda revisarlas y para medirlas en un piloto. Los campos **[definir]** los completa el equipo.

## 1. El problema

### En Bolivia (el reto nacional)

**Reto de la hackathon: De la basura al recurso: gestionar mejor los residuos de Bolivia.**

- Bolivia tiene 11.312.620 habitantes según el Censo 2024 (INE).
- Los residuos de aparatos eléctricos y electrónicos (RAEE) se estiman entre **30.000 y 50.000 toneladas al año**,
  de 2 a 5 kg por persona (UMSA; Los Tiempos, 2017). Son estimaciones antiguas y no coinciden entre sí: no hay un registro
  nacional actualizado.
- La prensa señala la falta de normativa específica para la basura electrónica, y la OPS advierte sobre los riesgos para
  la salud del reciclaje informal de RAEE, donde trabajan mujeres y niños.
- Pilas, focos con mercurio y aceite de cocina usado son residuos especiales: no deberían ir a la basura común ni al
  desagüe, pero la mayoría de los hogares no sabe dónde llevarlos.

### Delimitación: Santa Cruz de la Sierra

Elegimos Santa Cruz de la Sierra porque es el municipio más poblado del país (1.606.671 habitantes según los resultados
preliminares del Censo 2024, cifra cuestionada por la Alcaldía, que estima más) y porque su basura ya está bajo presión:

- El relleno de Normandía llegó a recibir entre 900 y 1.300 toneladas diarias, y la ciudad habilitó un nuevo complejo
  en San Miguel de los Junos con capacidad para unas 1.700 toneladas por día (prensa local y documentos judiciales; cifras
  de distintos años).
- Lo que un vecino tira a la basura común termina mezclado en esas toneladas: una pila o un foco roto contamina más que
  su peso, y el aceite que va al desagüe tapa el alcantarillado.

### Qué le pasa hoy a un vecino

1. Tiene pilas, un celular viejo, focos o aceite usado y **no sabe si son "especiales" ni dónde se reciben**.
2. Si busca, la información está dispersa (campañas puntuales, redes sociales) y **no sabe horarios ni si el punto está abierto**.
3. Si tiene una **batería hinchada**, no sabe que es peligrosa ni cómo transportarla.
4. Termina guardándolo años en un cajón o tirándolo a la basura común.

Ponte Pilas ataca esos cuatro pasos: el asistente identifica el residuo y avisa si es peligroso, el mapa muestra el punto
abierto más cercano, el registro da un código de seguimiento y el asistente le cuenta al vecino lo que logró.

## 2. Supuestos

| # | Supuesto | Valor | Tipo |
|---|---|---|---|
| S1 | Habitantes del municipio de Santa Cruz de la Sierra | 1.606.671 | Fuente: INE, Censo 2024 (preliminar) |
| S2 | Personas por hogar | 3,6 | **Supuesto** (verificar con el Censo 2024) |
| S3 | Hogares (S1 ÷ S2) | ~446.300 | Cálculo |
| S4 | RAEE que genera una persona al año | 2 kg | Fuente: UMSA (se usa el valor bajo del rango 2–5 kg) |
| S5 | Parte del RAEE de un hogar usuario que llega a un punto gracias a la app | 30 % | **Supuesto** |
| S6 | Aceite de cocina usado que entrega un hogar usuario al año | 6 L (medio litro al mes) | **Supuesto** |
| S7 | Pilas que entrega un hogar usuario al año | 20 | **Supuesto** |
| S8 | Agua que puede contaminar 1 L de aceite | hasta 1.000 L | Referencia de campañas ambientales (la app la muestra como "referencial") |
| S9 | Entregas por hogar usuario al año | 3 | **Supuesto** |
| S10 | Tiempo que ahorra cada entrega (buscar dónde, llamar, viajes a un punto cerrado) | 15 min | **Supuesto** (medir en piloto) |

## 3. Impacto estimado en un año

Tres escenarios según cuántos hogares de Santa Cruz usen Ponte Pilas:

| | Conservador (0,5 %) | Medio (2 %) | Ambicioso (5 %) |
|---|---|---|---|
| Hogares usuarios | 2.231 | 8.926 | 22.315 |
| RAEE que llega a gestor autorizado | 4,8 t | 19,3 t | 48,2 t |
| Aceite usado fuera del desagüe | 13.389 L | 53.556 L | 133.889 L |
| Agua que se evita contaminar (hasta) | 13,4 millones de L | 53,6 millones de L | 133,9 millones de L |
| Pilas fuera de la basura común | 44.630 | 178.519 | 446.298 |
| Horas que ahorran los vecinos | 1.674 h | 6.694 h | 16.736 h |
| Costo de IA estimado (1 consulta + 2 mensajes de impacto por entrega; ver [viabilidad](VIABILIDAD.md)) | ~US$ 1–3 / mes | ~US$ 3–11 / mes | ~US$ 8–28 / mes |

Cómo se calcula (por hogar usuario y por año):
- RAEE = 3,6 personas × 2 kg × 30 % = **2,16 kg**
- Aceite = **6 L**, y agua protegida = 6 L × 1.000 = **hasta 6.000 L**
- Pilas = **20**
- Tiempo = 3 entregas × 15 min = **45 min**

**Lectura honesta:** frente a las cientos de toneladas diarias de la ciudad, el peso es chico. El valor está en *qué* se
separa: residuos con metales pesados, mercurio y grasas que hacen mucho daño en pequeñas cantidades. Además, cada entrega
queda registrada, lo que da a la Alcaldía datos por barrio que hoy no tiene.

## 4. Impacto que no se mide en kilos

- **Seguridad:** las baterías dañadas se marcan como peligrosas y se transportan aisladas, lo que reduce el riesgo de
  incendio en camiones y rellenos.
- **Inclusión:** funciona en web y móvil, sin cuenta, en español e inglés y sin conexión (con respuestas básicas).
- **Educación:** cada consulta explica por qué ese residuo es especial y qué evita entregarlo bien.
- **Datos para decidir:** entregas por barrio y tipo de residuo para planificar campañas y puntos nuevos.

## 5. Cómo validarlo (piloto)

Un piloto de 4 a 8 semanas en uno o dos barrios **[definir barrio y punto aliado]** permite cambiar los supuestos por
datos medidos:

| Métrica | Cómo se mide | Supuesto que reemplaza |
|---|---|---|
| Hogares que registran al menos una entrega | Códigos de seguimiento únicos | Adopción (0,5–5 %) |
| Entregas recibidas de verdad en el punto | Confirmación del operador | S9 |
| Kilos y litros recibidos por tipo | Pesaje en el punto | S5, S6, S7 |
| Aciertos de la IA según el operador | El operador confirma o corrige la categoría | Evaluación con casos de prueba |
| Tiempo para encontrar un punto | Encuesta corta al entregar | S10 |

## Fuentes

- INE — Censo de Población y Vivienda 2024: [Bolivia supera los 11,3 millones de habitantes](https://elpais.bo/nacional/20240830_bolivia-supera-los-11-3-millones-de-habitantes.html); [Santa Cruz, el departamento más poblado](https://eju.tv/?p=4314546); [Censo 2024: Bolivia tiene 11.312.620 habitantes](https://eju.tv/?p=4316195).
- Relleno sanitario: [Auto Nº 04/2015, Tribunal Agroambiental](https://bolivia.vlex.com/vid/auto-n-04-2015-907109549); [Nuevo relleno sanitario de Santa Cruz](https://eju.tv/?p=1168147); [Ultimátum para cerrar Normandía](https://eju.tv/?p=579709).
- RAEE: [Contabilidad de RAEE, UMSA](https://repositorio.umsa.bo/handle/123456789/14485); [Los Tiempos: Cochabamba genera 6.500 toneladas de basura electrónica al año](https://www.lostiempos.com/actualidad/cochabamba/20170908/cochabamba-genera-6500-toneladas-basura-electronica-al-ano); [OPS: reciclaje informal de basura electrónica en Bolivia](https://www.paho.org/es/noticias/29-10-2021-mujeres-ninos-que-trabajan-reciclaje-informal-basura-electronica-bolivia-estan); [BID: gestión de RAEE en La Paz, Cochabamba y Santa Cruz](https://www.iadb.org/es/proyecto/BO-T1272).
- Aceite y alcantarillado: [Bogotá: qué pasa si botas el aceite por el alcantarillado](https://bogota.gov.co/en/node/45380).
