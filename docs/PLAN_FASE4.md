# Fase 4: mapa vivo del territorio

Pedido por Miguel el 10-12-2026. Pantalla `/mapa`.

## Qué hay

- **Mapa ilustrado en pixel art con perspectiva casi isométrica** de las 5 comarcas (82 municipios), con el relieve real (datos de elevación abiertos), montañas, ríos y embalses, pueblos, cortijos, carreteras y bosques. Colores del menú de inicio.
- **Tres zonas**: natural (sierras, bosque, espacios protegidos), mixta (dehesas, almendros con monte, laderas, zonas erosionadas) y económica (cultivos: almendro, olivo, viña, aromáticas, cereal, regadío). Se pueden encender y apagar.
- **Vivo**: rebaños con pastor y perro, cabras, tractores con polvo, coches por las carreteras, gente en los pueblos, águilas, pájaros, abejas junto a las fincas apícolas y humo de chimeneas. Se puede apagar (y se apaga solo si el móvil pide «menos movimiento»).
- **Cosas de la leyenda de AlVelAl** (fincas, ganaderas, apícolas, empresas, viveros, banco de semillas, maquinaria, CIAR, cursos, plantaciones, restauraciones…): al tocarlas sale un globo con foto, qué es y un botón **Saber más** que abre su ficha.
- **Noticias en el mapa**: al publicar una noticia en el panel se puede elegir tipo de mapa (plantación, restauración, evento…) y marcar el sitio; aparece en el mapa 30 días.
- **Proyectos y empresas 4R** salen también en su pueblo.
- **Cuatro barras de objetivos** (natural, económico, social, inspiración) con número, meta y logros, editables en Panel > Mapa.
- **Avatares**: cada socio puede elegir un muñeco en Mi espacio y aparecer paseando cerca de su pueblo (si quiere).
- **Panel > Mapa**: objetivos y puntos (añadir, editar, ocultar, borrar; elegir sitio tocando el mapa).

## Datos

- Los 331 puntos de ejemplo salen del mapa resumen de AlVelAl 2026 (posición aproximada). Las fincas llevan nombres de ejemplo.
- Base de datos: `supabase/pegar-mapa.sql` (migración 0009 + puntos de ejemplo). Se puede ejecutar más de una vez.
- Ilustración: `scripts/art/mapa.py` (relieve + usos del suelo), `mapa_sprites.py` (iconos, animales, avatares), `mapa_puntos.py` (puntos).
