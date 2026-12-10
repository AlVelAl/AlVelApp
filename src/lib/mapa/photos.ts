/**
 * Fotos reales del territorio (Wikimedia Commons, licencias libres; el autor
 * y la licencia de cada una están en su página «page»). Se enlazan, no se copian.
 * Si una foto no carga, la ficha muestra la ilustración en su lugar.
 * PENDIENTE: cambiarlas por fotos propias de AlVelAl cuando las haya.
 */
export type MapPhoto = { src: string; page: string; caption: string };

export const MAP_PHOTOS: Record<string, MapPhoto> = {
  "almendros": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Almendros_en_flor_V.jpg/800px-Almendros_en_flor_V.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Almendros_en_flor_V.jpg",
    "caption": "Almendros en flor"
  },
  "almendros2": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6d/Almond_Landscape.jpg/800px-Almond_Landscape.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Almond_Landscape.jpg",
    "caption": "Paisaje de almendros"
  },
  "ovejas": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/65/Reba%C3%B1o_de_ovejas%2C_Xert%2C_Castell%C3%B3n.JPG/800px-Reba%C3%B1o_de_ovejas%2C_Xert%2C_Castell%C3%B3n.JPG",
    "page": "https://commons.wikimedia.org/wiki/File:Reba%C3%B1o_de_ovejas%2C_Xert%2C_Castell%C3%B3n.JPG",
    "caption": "Rebaño de ovejas"
  },
  "colmenas": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d2/Top_Bar_Bee_Hive.jpg/800px-Top_Bar_Bee_Hive.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Top_Bar_Bee_Hive.jpg",
    "caption": "Colmena"
  },
  "cortijo": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/Hoya_de_Guadix_1.JPG/800px-Hoya_de_Guadix_1.JPG",
    "page": "https://commons.wikimedia.org/wiki/File:Hoya_de_Guadix_1.JPG",
    "caption": "Hoya de Guadix"
  },
  "vina": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Bullasv.jpg/800px-Bullasv.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Bullasv.jpg",
    "caption": "Bullas"
  },
  "maria": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Castillo_V%C3%A9lez-Blanco.JPG/800px-Castillo_V%C3%A9lez-Blanco.JPG",
    "page": "https://commons.wikimedia.org/wiki/File:Castillo_V%C3%A9lez-Blanco.JPG",
    "caption": "Vélez-Blanco y la sierra de María"
  },
  "velez": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6c/V%C3%A9lez_Blanco%2C_en_Almer%C3%ADa_%28Espa%C3%B1a%29.jpg/800px-V%C3%A9lez_Blanco%2C_en_Almer%C3%ADa_%28Espa%C3%B1a%29.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:V%C3%A9lez_Blanco%2C_en_Almer%C3%ADa_%28Espa%C3%B1a%29.jpg",
    "caption": "Vélez-Blanco"
  },
  "sagra": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/62/SIERRA_DE_LA_SAGRA_%28GRANADA%29.jpg/800px-SIERRA_DE_LA_SAGRA_%28GRANADA%29.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:SIERRA_DE_LA_SAGRA_%28GRANADA%29.jpg",
    "caption": "Sierra de la Sagra"
  },
  "sagra2": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8b/La_Sagra.jpg/800px-La_Sagra.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:La_Sagra.jpg",
    "caption": "La Sagra"
  },
  "castril": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e5/Castril_5.jpg/800px-Castril_5.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Castril_5.jpg",
    "caption": "Castril"
  },
  "baza": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/79/The_Sierra_de_Baza_with_Baza_in_the_Foreground_-_panoramio_%28banner_eswikivoyage%29.jpg/800px-The_Sierra_de_Baza_with_Baza_in_the_Foreground_-_panoramio_%28banner_eswikivoyage%29.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:The_Sierra_de_Baza_with_Baza_in_the_Foreground_-_panoramio_%28banner_eswikivoyage%29.jpg",
    "caption": "Sierra de Baza y Baza"
  },
  "sierrabaza": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/SierraBaza2.JPG/800px-SierraBaza2.JPG",
    "page": "https://commons.wikimedia.org/wiki/File:SierraBaza2.JPG",
    "caption": "Sierra de Baza"
  },
  "guadix": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8c/Cuevas_en_Guadix.jpg/800px-Cuevas_en_Guadix.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Cuevas_en_Guadix.jpg",
    "caption": "Cuevas de Guadix"
  },
  "guadix2": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Casas-cueva_de_Guadix.jpg/800px-Casas-cueva_de_Guadix.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Casas-cueva_de_Guadix.jpg",
    "caption": "Casas-cueva de Guadix"
  },
  "negratin": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/77/Embalse_del_Negrat%C3%ADn%2C_Granada.jpg/800px-Embalse_del_Negrat%C3%ADn%2C_Granada.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Embalse_del_Negrat%C3%ADn%2C_Granada.jpg",
    "caption": "Embalse del Negratín"
  },
  "jabalcon": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Cerro_jabalcon.jpg/800px-Cerro_jabalcon.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Cerro_jabalcon.jpg",
    "caption": "Cerro Jabalcón"
  },
  "huescar": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3c/Hu%C3%A9scar_1976_05.jpg/800px-Hu%C3%A9scar_1976_05.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Hu%C3%A9scar_1976_05.jpg",
    "caption": "Huéscar"
  },
  "caravaca": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/Caravaca_de_la_Cruz_Murcia_Espana.jpg/800px-Caravaca_de_la_Cruz_Murcia_Espana.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Caravaca_de_la_Cruz_Murcia_Espana.jpg",
    "caption": "Caravaca de la Cruz"
  },
  "olivar": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Paisaje_de_olivar_24J_05.jpg/800px-Paisaje_de_olivar_24J_05.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Paisaje_de_olivar_24J_05.jpg",
    "caption": "Paisaje de olivar"
  },
  "lavanda": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b5/Lavender_field_-_panoramio.jpg/800px-Lavender_field_-_panoramio.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Lavender_field_-_panoramio.jpg",
    "caption": "Campo de lavanda"
  },
  "nevada": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d9/Sierra_Nevada_4_v03.jpg/800px-Sierra_Nevada_4_v03.jpg",
    "page": "https://commons.wikimedia.org/wiki/File:Sierra_Nevada_4_v03.jpg",
    "caption": "Sierra Nevada"
  }
};

export function photoFor(key: string | null | undefined): MapPhoto | null {
  return key ? MAP_PHOTOS[key] ?? null : null;
}
