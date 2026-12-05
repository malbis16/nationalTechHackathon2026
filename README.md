# Ponte Pilas

Acopio y recojo ciudadano de residuos especiales (pilas, electrónicos, focos, aceite usado)
en Santa Cruz de la Sierra — MVP de hackathon. Web para escritorio, adaptable a móvil e
instalable como app (PWA).

## Requisitos

- Node.js 24+
- npm 11+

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
  app/[locale]/           Portada por idioma (es, en): la app de Ponte Pilas
  app/manifest.ts         Manifiesto de la PWA (íconos en public/brand)
  components/ponte-pilas/ App ciudadana: campañas, puntos, entregas, voluntariado, perfil
  components/layout/      Registro del service worker (public/sw.js)
  lib/i18n/               Idiomas y metadatos (messages/es.json, en.json)
  proxy.ts                Redirige las rutas sin idioma a /es o /en
```

Los datos de campañas y puntos son de ejemplo (`components/ponte-pilas/data.ts`); las
preferencias del usuario se guardan en localStorage.
