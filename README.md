# Ponte Pilas

Acopio y recojo ciudadano de residuos especiales (pilas, electrónicos, focos, aceite usado)
en Santa Cruz de la Sierra — MVP de hackathon. Web para escritorio, adaptable a móvil e
instalable como app (PWA).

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

## Scripts

| Comando             | Descripción                                 |
| ------------------- | ------------------------------------------- |
| `npm run dev`       | Servidor de desarrollo en `localhost:3000`  |
| `npm run build`     | Build de producción                         |
| `npm run lint`      | ESLint                                      |
| `npm run typecheck` | Genera tipos de rutas y ejecuta `tsc`       |
| `npm test`          | Pruebas unitarias (Vitest)                  |

## Estructura

```
src/
  app/[locale]/           Portada por idioma (es, en): la app de Ponte Pilas y el enlace de seguimiento
  app/api/                Asistente (/api/assistant) y mensajes de impacto (/api/impact) con Gemini
  app/manifest.ts         Manifiesto de la PWA (íconos en public/brand)
  components/ponte-pilas/ App ciudadana: campañas, mapa de puntos, entregas con seguimiento,
                          asistente, impacto, voluntariado y perfil
  components/layout/      Registro del service worker (public/sw.js)
  lib/gemini.ts           Llamada a Gemini desde el servidor
  lib/i18n/               Idiomas y metadatos (messages/es.json, en.json)
  proxy.ts                Redirige las rutas sin idioma a /es o /en
```

Los datos de campañas y puntos son de ejemplo (`components/ponte-pilas/data.ts`); las
preferencias del usuario y las entregas se guardan en localStorage.
