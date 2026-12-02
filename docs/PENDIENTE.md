# Pendiente de Alvelapp

Dudas abiertas y tareas que dependen de Miguel. Cuando se resuelve una, pasa a [DECISIONES.md](DECISIONES.md).

## Decisiones de arranque
Las 8 resueltas el 1-12-2026 (ver DECISIONES.md).

## Tareas de Miguel

| Tarea | Coste | Estado |
|---|---|---|
| Crear organización de GitHub y conectarla a Claude | Gratis | Hecho (organización AlVelAl) |
| Crear el proyecto privado `alvelapp` dentro de la organización | Gratis | Hecho (AlVelAl/alvelapp, conectado) |
| Enviar el logo de AlVelAl en buena calidad | — | Hecho (guardado en assets/logo/) |
| Pedir a AlVelAl un subdominio para la app (tipo app.alvelal.org) | Gratis | Pendiente |
| Crear cuenta de Supabase y pasar la dirección y la clave pública | Gratis | Hecho |
| Pegar `supabase/pegar-en-supabase.sql` en el editor SQL de Supabase y desactivar «Confirm email» | — | Hecho |
| Crear cuenta de Vercel | Gratis (Hobby) | Hecho |
| Importar el proyecto en Vercel con las dos claves y pasar el enlace | — | Hecho |
| Registrarse en la app y hacerse admin con `supabase/hacerme-admin.sql` | — | Hecho |
| Dar el visto bueno para empezar a construir la Fase 1 | — | Hecho |
| Crear cuenta de Resend (correos) | Gratis | Hecho. Falta verificar el subdominio |

## Fase 2 (tablón completo): construida, falta activarla

Plan en [PLAN_FASE2.md](PLAN_FASE2.md). Construida el 1-12-2026. Para activarla, Miguel:

| Paso | Estado |
|---|---|
| Pegar `supabase/pegar-fase2.sql` en el editor SQL de Supabase | Hecho (2-12-2026, lo ejecutó Claude) |
| Crear cuenta de Resend (gratis) y una API key | Hecho |
| En Vercel, añadir SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY y CRON_SECRET, y volver a desplegar | Hecho |
| Probar: escribir a un anuncio, denunciar, renovar y pausar | Pendiente |
| Dar el visto bueno a la Fase 2 | Pendiente |

Sin subdominio propio, Resend solo entrega correos al correo con el que se creó la cuenta de Resend.

## Ajustes y avisos: construidos, falta probarlos

Pedidos por Miguel el 2-12-2026. Base de datos ya actualizada en Supabase (`supabase/pegar-ajustes-avisos.sql`, lo ejecutó Claude). Falta que Miguel lo pruebe y dé el visto bueno. Los avisos al móvil (push) quedan para más adelante.

## Servicios y avisos de AlVelAl en el inicio: hecho y activado (2-12-2026)

- ✓ `supabase/pegar-avisos-alvelal.sql` ejecutado en Supabase (lo hizo Claude con permiso de Miguel): 3 avisos de ejemplo, ninguno enviado a la campanita.
- Rellenar en el panel (Configuración) el correo, teléfono y redes de la asociación.
- Mandar el logo oficial de la certificación ecorregenerativa si se quiere usar en su burbuja.
- Contar qué es el CIAR y qué ofrece, para escribir su ficha.
- Ejecutar en Supabase `supabase/pegar-avisos-destacados.sql` (0005: destacar avisos y anuncios en el inicio). Hasta entonces el rectángulo muestra los 3 últimos avisos y los botones de destacar del panel no hacen nada.

## Dudas para más adelante

- ¿Hay más código o diseños de Alvelapp/Alvelopedia en algún otro sitio aparte del prototipo del lienzo?
- `TERRITORIO_ALVELAL_DEF.geojson` (contorno del territorio): lo aportará Miguel, hace falta en la Fase 4.
- Revisar a mano el logo pixel provisional (sobre todo las dos P).
- Uso del plan gratuito de Vercel: vale para el piloto; para el lanzamiento oficial de AlVelAl habrá que pasar a uno de pago o a otra alternativa.
- Textos legales: las plantillas irán marcadas "PENDIENTE DE REVISIÓN LEGAL" hasta que las revise AlVelAl.
- Nombres de las categorías de socio y sus ventajas (Fase 6).
