# Alvelapp · Plan de la Fase 2: Tablón completo

*1 de diciembre de 2026. A la espera del visto bueno de Miguel.*

Objetivo: que el tablón funcione como un tablón de verdad, con contacto por correo, denuncias y moderación, y anuncios que caducan y se renuevan.

Parte ya quedó hecha en la Fase 1: las categorías se editan desde el panel, los distintivos los asigna el equipo, hay un límite de 5 anuncios al día y el equipo puede ocultar anuncios.

## Qué voy a construir

### 1. Contacto por correo
- En la ficha del anuncio, un botón **Contactar** abre un formulario corto: tu mensaje y, si quieres, tu teléfono.
- El mensaje le llega al anunciante por correo. **Quien escribe nunca ve el correo del anunciante.**
- Para que el anunciante pueda responder, el correo sale con "responder a" la dirección de quien escribe. Se le avisa a quien escribe antes de enviar (ver decisión 1).
- Hace falta cuenta para contactar. Límite de mensajes al día por persona para evitar el spam.
- Se guarda un registro mínimo (quién escribió a qué anuncio y cuándo, sin el texto) por si hay abusos.

### 2. Denuncias y moderación
- Botón **Denunciar** en cada anuncio, con motivo (fraude, contenido ofensivo, no es del territorio, otro) y un comentario opcional.
- **Cola de revisión** en el panel, con un contador de denuncias pendientes. Desde cada denuncia el equipo puede: descartarla, ocultar el anuncio o bloquear a la persona.
- Ocultado automático cuando un anuncio acumula varias denuncias, hasta que el equipo lo revise (ver decisión 3).

### 3. Bloquear usuarios
- El equipo puede bloquear y desbloquear cuentas desde el panel, con un motivo.
- Una cuenta bloqueada no puede publicar ni contactar, y sus anuncios dejan de verse. Se aplica en la base de datos, no solo en la app.

### 4. Caducidad y renovación
- Los anuncios caducados ya desaparecen solos del tablón.
- En Mi espacio: **Renovar** (otros 30, 60 o 90 días), **Editar** y **Pausar**.
- Un correo de aviso unos días antes de que caduque, con un botón para renovar. Se envía una vez al día con una tarea automática de Vercel (gratis).

### 5. Distintivos y destacados
- Los anuncios de empresas homologadas 4R o certificadas salen **primero dentro de su categoría** cuando se filtra por ella, con un marco especial.
- Filtro "Solo socios / empresas verificadas".

### 6. Ajustes del tablón en el panel (admin)
- Límite de anuncios al día, límite de mensajes al día y número de denuncias para el ocultado automático, editables sin tocar código.
- Reordenar subcategorías.

### 7. Pruebas
- Ampliar la prueba de permisos de la base de datos (hoy 20 comprobaciones) con bloqueos, denuncias y contacto.
- Datos de ejemplo: algunas denuncias y anuncios a punto de caducar para enseñar el panel.

## Lo que necesito de Miguel

1. **Cuenta de Resend** (gratis, 3.000 correos al mes) para enviar los correos. Te daré los pasos. La clave de Resend es secreta: la pondrás tú en Vercel, nunca en el chat.
2. **Subdominio de AlVelAl** (tipo app.alvelal.org). Sin él, los correos solo pueden llegarte a ti. Puedo construirlo todo igualmente y probarlo contigo; cuando llegue el subdominio, solo hay que conectarlo.
3. Las decisiones de abajo.

## Decisiones

| # | Pregunta | Mi recomendación |
|---|---|---|
| 1 | Para que el anunciante pueda responder, ¿vale que vea el correo de quien le escribe? | Sí, avisando antes de enviar. Es lo más sencillo y no hace falta chat. |
| 2 | ¿Cuántos mensajes al día puede enviar una persona? | 10 |
| 3 | ¿Con cuántas denuncias se oculta solo un anuncio hasta que lo revise el equipo? | 3 |
| 4 | ¿Cuántos días antes de caducar se avisa por correo? | 5 días |
| 5 | Límite de anuncios al día: ¿dejamos 5? | Sí |

Lo que **no** entra en esta fase: AlVelAl y Productos (Fase 3, incluido el puente "Productos regenerativos relacionados"), el mapa (Fases 4 y 5) y el área de socio con documentos (Fase 6).
