"""Ríos con agua todo el año (trazado aproximado), en (lat, lng).

El cauce exacto sale del relieve (mapa.py); esta lista solo dice qué cauces llevan
agua de verdad. El resto se dibujan como ramblas secas, que es lo que son casi
todos los cauces del Altiplano (el Almanzora incluido).
"""
RIVERS = [
    # Castril: de la sierra al embalse del Portillo y al Negratín
    [(37.93, -2.78), (37.87, -2.78), (37.82, -2.775), (37.796, -2.779), (37.74, -2.775), (37.68, -2.77), (37.64, -2.80), (37.60, -2.83), (37.585, -2.85)],
    # Guardal: embalse de San Clemente, Castilléjar, Benamaurel
    [(37.93, -2.58), (37.88, -2.62), (37.852, -2.637), (37.80, -2.65), (37.75, -2.66), (37.716, -2.645), (37.66, -2.67), (37.608, -2.703), (37.585, -2.76), (37.578, -2.80)],
    # Huéscar (Barbata)
    [(37.86, -2.54), (37.81, -2.55), (37.76, -2.60), (37.716, -2.645)],
    # Orce y Galera
    [(37.72, -2.47), (37.735, -2.55), (37.716, -2.645)],
    # Baza
    [(37.42, -2.75), (37.49, -2.77), (37.54, -2.78), (37.578, -2.80)],
    # Guadix y Fardes
    [(37.20, -3.10), (37.30, -3.135), (37.35, -3.16), (37.42, -3.13), (37.50, -3.10), (37.56, -3.05), (37.58, -2.97)],
    [(37.28, -3.30), (37.30, -3.26), (37.33, -3.20), (37.35, -3.16)],
    # Gor
    [(37.37, -2.97), (37.45, -2.93), (37.55, -2.92)],
    # Guadiana Menor, desde la presa del Negratín
    [(37.575, -2.93), (37.60, -3.00), (37.65, -3.05), (37.70, -3.10)],
    # Argos: Caravaca, Cehegín, embalse del Argos, Calasparra
    [(38.02, -2.00), (38.08, -1.92), (38.10, -1.86), (38.09, -1.80), (38.13, -1.76), (38.17, -1.73), (38.22, -1.70)],
    # Quípar
    [(37.99, -2.02), (38.03, -1.93), (38.05, -1.85), (38.07, -1.75), (38.12, -1.68), (38.18, -1.63)],
    # Alhárabe y Benamor (Moratalla)
    [(38.25, -2.05), (38.20, -1.93), (38.19, -1.89), (38.20, -1.80), (38.22, -1.72)],
    # Segura, junto a Calasparra
    [(38.30, -1.85), (38.26, -1.75), (38.24, -1.70), (38.22, -1.62)],
]

# Embalses reales: (lat, lng, radio en km) para quedarse solo con el agua que sí está
EMBALSES = [
    (37.57, -2.87, 7.0),    # Negratín
    (37.852, -2.637, 3.0),  # San Clemente
    (37.807, -2.769, 2.0),  # El Portillo
    (37.297, -3.261, 3.0),  # Francisco Abellán
    (38.17, -1.73, 2.0),    # Argos
    (38.20, -1.63, 2.5),    # Alfonso XIII
]
