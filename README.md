# Alvelapp

La app gratuita de la comunidad de AlVelAl (agricultura regenerativa del Altiplano de Granada, Los Vélez y el Noroeste de Murcia).

- **Qué es y hacia dónde va:** [docs/VISION.md](docs/VISION.md)
- **Decisiones tomadas:** [docs/DECISIONES.md](docs/DECISIONES.md)
- **Dudas abiertas:** [docs/PENDIENTE.md](docs/PENDIENTE.md)
- **Arte que hace falta:** [docs/ASSETS.md](docs/ASSETS.md)

## Piezas

| Pieza | Para qué |
|---|---|
| Next.js + React + TypeScript | Las pantallas de la app (web instalable en el móvil) |
| Tailwind | Estilos. La paleta está en `src/app/globals.css` |
| next-intl | Español e inglés. Todos los textos están en `messages/es.json` y `messages/en.json` |
| Supabase | Cuentas, base de datos con permisos y fotos. Estructura en `supabase/migrations/` |
| Vercel | Publica la app con un enlace |

Sin las claves de Supabase la app arranca en **modo demostración**: se ve todo con datos ficticios, pero no se pueden crear cuentas ni publicar.

## Dónde está cada cosa

```
messages/            textos en español e inglés
src/app/[locale]/    una carpeta por pantalla (tablon, mi-espacio, admin…)
src/components/      piezas reutilizables (hub, barra inferior, pantalla de carga…)
src/components/pixel iconos y dibujos pixel art hechos con código
src/lib/data.ts      cómo se leen los datos (Supabase o datos de ejemplo)
src/lib/demo/        datos de ejemplo ficticios y lista de municipios
supabase/            base de datos: estructura, permisos y datos de ejemplo
```

## Para programadores

```bash
cp .env.example .env.local   # y rellena las dos claves públicas de Supabase
npm install
npm run dev                  # http://localhost:3000
npm run build && npm run lint
npm run seed:generate        # regenera supabase/seed.sql a partir de src/lib/demo
```

Los permisos se aplican en la base de datos (Row Level Security), en `supabase/migrations/0001_base.sql`. Para montar una base de datos nueva, pega `supabase/pegar-en-supabase.sql` en el editor SQL de Supabase; para pasar de la Fase 1 a la 2, `supabase/pegar-fase2.sql`. Ambos se regeneran con `npm run seed:generate`. `supabase/tests/permisos.sql` comprueba los permisos (todo debe salir OK).

Variables de entorno en `.env.example`. Las secretas (`SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `CRON_SECRET`) solo van en Vercel. El aviso de caducidad es un Vercel Cron diario (`vercel.json` → `/api/cron/caducidad`).
