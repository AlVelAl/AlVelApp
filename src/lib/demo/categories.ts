import type { Category } from "../types";

type Def = [slug: string, es: string, en: string];
const tree: [Def, Def[]][] = [
  [["producto", "Producto", "Product"], [
    ["alimentacion", "Alimentación", "Food"],
    ["plantas-semillas", "Plantas y semillas", "Plants and seeds"],
    ["ganado", "Ganado", "Livestock"],
    ["maquinaria-aperos", "Maquinaria y aperos", "Machinery and tools"],
    ["insumos", "Insumos", "Farm inputs"],
    ["artesania", "Artesanía", "Crafts"],
    ["otros-producto", "Otros", "Other"],
  ]],
  [["servicio", "Servicio", "Service"], [
    ["trabajos-agricolas", "Trabajos agrícolas", "Farm work"],
    ["asesoramiento", "Asesoramiento", "Advice"],
    ["formacion", "Formación", "Training"],
    ["turismo", "Turismo", "Tourism"],
    ["transporte", "Transporte", "Transport"],
    ["construccion-oficios", "Construcción y oficios", "Building and trades"],
    ["otros-servicio", "Otros", "Other"],
  ]],
  [["empleo", "Empleo", "Jobs"], [
    ["trabajo-finca", "Trabajo en finca", "Farm jobs"],
    ["transformacion", "Transformación y almacén", "Processing and warehouse"],
    ["otros-empleo", "Otros", "Other"],
  ]],
  [["otros", "Otros", "Other"], []],
];

export const demoCategories: Category[] = tree.map(([[slug, es, en], subs], i) => ({
  id: slug,
  slug,
  name: { es, en },
  position: i,
  subcategories: subs.map(([s, ses, sen], j) => ({
    id: s,
    category_id: slug,
    slug: s,
    name: { es: ses, en: sen },
    position: j,
    active: true,
  })),
}));
