# WasteFlow

Smart Surplus & Organic Waste Allocation — MVP de hackathon (Santa Cruz de la Sierra).

Evalúa lotes de excedentes alimentarios y residuos orgánicos con un motor de reglas
determinista, compara operadores elegibles y coordina su asignación. La IA interpreta
descripciones y explica resultados; las reglas tienen la última palabra.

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
  app/[locale]/     Rutas por idioma (es, en): dashboard, lots, operators, allocation, tracking
  app/api/          Endpoints de IA (etapa 5)
  components/       UI por módulo (layout, ui, dashboard, lots, ...)
  features/         Lógica de dominio sin React, Gemini ni localStorage
  lib/i18n/         Configuración de idiomas y diccionarios (messages/es.json, en.json)
  lib/storage/      Adaptador de persistencia (localStorage)
  data/             Datos de demostración (ficticios)
  types/            Tipos compartidos
```

Todos los textos de la interfaz viven en `src/lib/i18n/messages/`. Una prueba verifica que
ambos idiomas tengan las mismas claves.
