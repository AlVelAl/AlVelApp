/**
 * Fotos reales del territorio (Wikimedia Commons, licencias libres; el autor
 * y la licencia de cada una están en su página «page»). Se enlazan, no se copian.
 * Si una foto no carga, la ficha muestra la ilustración en su lugar.
 * PENDIENTE: cambiarlas por fotos propias de AlVelAl cuando las haya.
 */
export type MapPhoto = { src: string; page: string; caption: string };

export const MAP_PHOTOS: Record<string, MapPhoto> = {
  "almendros": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Almendros_en_flor_V.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Almendros_en_flor_V.jpg",
    "caption": "Almendros en flor"
  },
  "almendros2": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Almond_Landscape.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Almond_Landscape.jpg",
    "caption": "Paisaje de almendros"
  },
  "ovejas": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Reba%C3%B1o_de_ovejas%2C_Xert%2C_Castell%C3%B3n.JPG?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Reba%C3%B1o_de_ovejas%2C_Xert%2C_Castell%C3%B3n.JPG",
    "caption": "Rebaño de ovejas"
  },
  "colmenas": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Top_Bar_Bee_Hive.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Top_Bar_Bee_Hive.jpg",
    "caption": "Colmena"
  },
  "cortijo": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Hoya_de_Guadix_1.JPG?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Hoya_de_Guadix_1.JPG",
    "caption": "Hoya de Guadix"
  },
  "vina": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Bullasv.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Bullasv.jpg",
    "caption": "Bullas"
  },
  "maria": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Castillo_V%C3%A9lez-Blanco.JPG?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Castillo_V%C3%A9lez-Blanco.JPG",
    "caption": "Vélez-Blanco y la sierra de María"
  },
  "velez": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/V%C3%A9lez_Blanco%2C_en_Almer%C3%ADa_%28Espa%C3%B1a%29.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:V%C3%A9lez_Blanco%2C_en_Almer%C3%ADa_%28Espa%C3%B1a%29.jpg",
    "caption": "Vélez-Blanco"
  },
  "sagra": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/SIERRA_DE_LA_SAGRA_%28GRANADA%29.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:SIERRA_DE_LA_SAGRA_%28GRANADA%29.jpg",
    "caption": "Sierra de la Sagra"
  },
  "sagra2": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/La_Sagra.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:La_Sagra.jpg",
    "caption": "La Sagra"
  },
  "castril": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Castril_5.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Castril_5.jpg",
    "caption": "Castril"
  },
  "baza": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/The_Sierra_de_Baza_with_Baza_in_the_Foreground_-_panoramio_%28banner_eswikivoyage%29.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:The_Sierra_de_Baza_with_Baza_in_the_Foreground_-_panoramio_%28banner_eswikivoyage%29.jpg",
    "caption": "Sierra de Baza y Baza"
  },
  "sierrabaza": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/SierraBaza2.JPG?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:SierraBaza2.JPG",
    "caption": "Sierra de Baza"
  },
  "guadix": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Cuevas_en_Guadix.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Cuevas_en_Guadix.jpg",
    "caption": "Cuevas de Guadix"
  },
  "guadix2": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Casas-cueva_de_Guadix.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Casas-cueva_de_Guadix.jpg",
    "caption": "Casas-cueva de Guadix"
  },
  "negratin": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Embalse_del_Negrat%C3%ADn%2C_Granada.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Embalse_del_Negrat%C3%ADn%2C_Granada.jpg",
    "caption": "Embalse del Negratín"
  },
  "jabalcon": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Cerro_jabalcon.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Cerro_jabalcon.jpg",
    "caption": "Cerro Jabalcón"
  },
  "huescar": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Hu%C3%A9scar_1976_05.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Hu%C3%A9scar_1976_05.jpg",
    "caption": "Huéscar"
  },
  "caravaca": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Caravaca_de_la_Cruz_Murcia_Espana.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Caravaca_de_la_Cruz_Murcia_Espana.jpg",
    "caption": "Caravaca de la Cruz"
  },
  "olivar": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Paisaje_de_olivar_24J_05.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Paisaje_de_olivar_24J_05.jpg",
    "caption": "Paisaje de olivar"
  },
  "lavanda": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Lavender_field_-_panoramio.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Lavender_field_-_panoramio.jpg",
    "caption": "Campo de lavanda"
  },
  "nevada": {
    "src": "https://commons.wikimedia.org/wiki/Special:FilePath/Sierra_Nevada_4_v03.jpg?width=800",
    "page": "https://commons.wikimedia.org/wiki/File:Sierra_Nevada_4_v03.jpg",
    "caption": "Sierra Nevada"
  }
};

export function photoFor(key: string | null | undefined): MapPhoto | null {
  return key ? MAP_PHOTOS[key] ?? null : null;
}
