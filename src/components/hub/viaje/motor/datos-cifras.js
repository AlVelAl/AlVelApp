import { DATOS } from "./datos";
/* Cifras de la infografía «Impacto 2015-2025». Para actualizar una, cambia aquí su «valor».
   formato: int, K (miles) o M (millones de €). x, y: sitio en 960×540.
   El rótulo de cada una está en messages/<idioma>.json → viaje.cifras.<id>. */
DATOS.cifras = [
  {"id": "mejora_manejo", "valor": 11560, "formato": "int", "x": 70, "y": 44},
  {"id": "analisis_suelo", "valor": 370, "formato": "int", "x": 196, "y": 72},
  {"id": "personas_asociadas", "valor": 606, "formato": "int", "x": 314, "y": 40},
  {"id": "invertidos", "valor": 7.5, "formato": "M", "x": 446, "y": 34, "ancho": 110},
  {"id": "personas_apoyadas", "valor": 401, "formato": "int", "x": 584, "y": 36, "ancho": 200},
  {"id": "empresas_asociadas", "valor": 86, "formato": "int", "x": 690, "y": 72},
  {"id": "agroturismo", "valor": 26, "formato": "int", "x": 808, "y": 32, "ancho": 104},
  {"id": "evaluaciones", "valor": 127, "formato": "int", "x": 892, "y": 116, "ancho": 130},
  {"id": "casos_negocio", "valor": 4, "formato": "int", "x": 66, "y": 150, "ancho": 116},
  {"id": "maquinaria", "valor": 76, "formato": "int", "x": 206, "y": 176},
  {"id": "eventos", "valor": 6000, "formato": "int", "x": 772, "y": 170},
  {"id": "certificacion", "valor": 3, "formato": "int", "x": 886, "y": 218},
  {"id": "zona_natural", "valor": 267, "formato": "int", "x": 84, "y": 262},
  {"id": "plantas", "valor": 294, "formato": "K", "x": 232, "y": 300},
  {"id": "semillas", "valor": 799, "formato": "K", "x": 392, "y": 286},
  {"id": "explotaciones", "valor": 419, "formato": "int", "x": 602, "y": 296},
  {"id": "ha_influenciadas", "valor": 42000, "formato": "int", "x": 760, "y": 276}];
