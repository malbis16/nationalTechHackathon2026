# Ponte Pilas

> 🏆 **Primer lugar de la ronda nacional — NationalTech 2026 (Bolivia)**

Acopio y recojo ciudadano de residuos especiales (pilas, electrónicos, focos, aceite usado)
en Santa Cruz de la Sierra — MVP de hackathon. Web para escritorio, adaptable a móvil e
instalable como app (PWA).

- **Bilingüe:** toda la app, el asistente y sus mensajes en español e inglés (selector ES | EN).
- **Asistente con IA (Gemini)** con reglas de seguridad encima y respaldo por reglas, incluso sin conexión.
- **Datos simulados para la demo:** interruptor "Sí/No" y botón "Reiniciar" (barra superior en escritorio,
  menú lateral en móvil). Todo lo ficticio lleva la etiqueta "Ejemplo".

## Documentación del proyecto

- [Bitácora de cambios](docs/BITACORA.md): qué se hizo en cada etapa y por qué.
- [Declaración de uso de IA](docs/USO-DE-IA.md): herramientas usadas y límites de la IA en la app.
- [Evaluación del asistente: reglas vs. IA](docs/EVALUACION-IA.md): casos de prueba y métricas (`npm run eval:ia`)
- [Uso responsable de datos e IA](docs/USO-RESPONSABLE.md): fuentes, privacidad, sesgos y supervisión humana.
- [Problema e impacto](docs/IMPACTO.md): contexto nacional, delimitación a Santa Cruz y supuestos de impacto.
- [Viabilidad y sostenibilidad](docs/VIABILIDAD.md): usuarios, arquitectura, costos y mantenimiento.
- [Equipo y aportes](docs/EQUIPO.md): qué aportó cada integrante.

## Requisitos

- Node.js 24+
- npm 11+

## Configuración de la IA (opcional)

Copia `.env.example` a `.env.local` y pon tu clave de Google AI Studio en `GEMINI_API_KEY`;
luego reinicia `npm run dev`. Sin clave, el asistente y los mensajes de impacto responden con
reglas básicas.

- **Modelo:** `GEMINI_MODEL` (por defecto `gemini-flash-latest`). Para el nivel gratuito usamos
  `gemini-flash-lite-latest`: responde rápido y tiene su propio cupo.
- **Nivel gratuito:** tiene un límite de consultas por día y por modelo (20 en `gemini-flash-latest`
  con nuestra cuenta). Al agotarse, la app responde con reglas y avisa que la IA llegó a su límite.
- **Sin conexión:** si no hay internet o el servidor no responde en 20 s, el teléfono responde con las
  mismas reglas.

## Scripts

| Comando             | Descripción                                 |
| ------------------- | ------------------------------------------- |
| `npm run dev`       | Servidor de desarrollo en `localhost:3000`  |
| `npm run build`     | Build de producción                         |
| `npm run lint`      | ESLint                                      |
| `npm run typecheck` | Genera tipos de rutas y ejecuta `tsc`       |
| `npm test`          | Pruebas unitarias (Vitest)                  |
| `npm run eval:ia`   | Evaluación del asistente: reglas vs. Gemini con los mismos casos (usa cupo de la API; se detiene si se agota) |

## Estructura

```
src/
  app/[locale]/           Portada por idioma (es, en): la app de Ponte Pilas y el enlace de seguimiento
  app/api/                Asistente (/api/assistant) y mensajes de impacto (/api/impact) con Gemini
  app/manifest.ts         Manifiesto de la PWA (íconos en public/brand)
  components/ponte-pilas/ App ciudadana: campañas, mapa de puntos, entregas con seguimiento,
                          asistente, impacto, voluntariado y perfil
    i18n.ts, i18n-en.ts   Textos en inglés (la clave es el texto en español) y lang-context.tsx
    evaluation/           Casos de prueba, métricas y reporte de la evaluación de la IA
  components/layout/      Registro del service worker (public/sw.js)
  lib/gemini.ts           Llamada a Gemini desde el servidor
  lib/assistant-ai.ts     Clasificación con Gemini, compartida por la API y la evaluación
  lib/i18n/               Idiomas y metadatos (messages/es.json, en.json)
  proxy.ts                Redirige las rutas sin idioma a /es o /en
scripts/eval-ia.eval.ts   Evaluación reglas vs. Gemini (npm run eval:ia), genera docs/EVALUACION-IA.md
docs/                     Bitácora, IA, evaluación, uso responsable, impacto, viabilidad, equipo y video
```

Los datos de campañas y puntos son de ejemplo (`components/ponte-pilas/data.ts`); las
preferencias del usuario y las entregas se guardan en localStorage.
