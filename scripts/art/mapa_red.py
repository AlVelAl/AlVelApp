"""Red de carreteras del mapa voxel: ordena las casillas de carretera que salen de OpenStreetMap
para que formen una red coherente.

- Cada casilla guarda sus salidas en bits: 1 = i-, 2 = i+, 4 = j-, 8 = j+.
- Una salida solo vale si la casilla vecina también sale hacia ella, o si da a un pueblo
  o fuera del territorio (ahí nacen y mueren los coches: son «puertas»).
- Fuera los ramales cortos sin salida; los finales sueltos se enganchan a la carretera o al
  pueblo más cercano; los pueblos sin carretera reciben una carretera local.
- Cada tramo entre cruces tiene un solo tipo (autovía, carretera o carretera local), y en los
  cruces de autovía o de cuatro salidas se pone una rotonda.
- Las carreteras no suben ni bajan más de un escalón de una casilla a la siguiente.
"""
from collections import deque

import numpy as np
from scipy import ndimage

DIRS = ((1, -1, 0, 2), (2, 1, 0, 1), (4, 0, -1, 8), (8, 0, 1, 4))   # bit, di, dj, bit de vuelta
OPP = {1: 2, 2: 1, 4: 8, 8: 4}
STEP = {1: (-1, 0), 2: (1, 0), 4: (0, -1), 8: (0, 1)}


def bits_between(a, b):
    di, dj = b[0] - a[0], b[1] - a[1]
    for bit, (si, sj) in STEP.items():
        if (si, sj) == (di, dj):
            return bit
    return 0


def ordenar_red(conn, cls, inside, town_mask, occ, water, L, log, K=4, autovia_fija=None):
    NI, NJ = conn.shape
    portal_ok = town_mask | ~inside       # casillas a las que una carretera puede «salir»

    def ok(a, b):
        return 0 <= a < NI and 0 <= b < NJ

    def links(i, j):
        out = []
        c = conn[i, j]
        for bit, di, dj, rb in DIRS:
            a, b = i + di, j + dj
            if c & bit and ok(a, b) and conn[a, b] & rb and not portal_ok[a, b]:
                out.append((a, b))
        return out

    def portals(i, j):
        out = []
        c = conn[i, j]
        for bit, di, dj, rb in DIRS:
            a, b = i + di, j + dj
            if c & bit and (not ok(a, b) or portal_ok[a, b]):
                out.append(bit)
        return out

    def clean_bits():
        for i, j in np.argwhere(conn > 0):
            c = int(conn[i, j])
            for bit, di, dj, rb in DIRS:
                a, b = i + di, j + dj
                if c & bit and ok(a, b) and not portal_ok[a, b] and not conn[a, b] & rb:
                    c &= ~bit & 15
            conn[i, j] = c
        conn[~inside | town_mask | water] = 0

    clean_bits()

    # Autovía: OSM trae las dos calzadas, y donde se separan salen «rombos» y vueltas.
    # En cada vuelta formada solo por autovía se quita el tramo que va más alto (por la montaña).
    def quitar_bucles_autovia():
        quitados = 0
        aut = (conn > 0) & (cls == 3)
        def vec(c):
            return [n for n in links(*c) if aut[n]]
        for _ in range(80):
            padre = {}
            hallado = None
            for s0 in map(tuple, np.argwhere(aut)):
                if s0 in padre:
                    continue
                padre[s0] = None
                cola = [s0]
                k_ = 0
                while k_ < len(cola) and hallado is None:
                    c = cola[k_]; k_ += 1
                    for n in vec(c):
                        if n not in padre:
                            padre[n] = c; cola.append(n)
                        elif padre[c] != n:
                            hallado = (c, n)
                            break
                if hallado:
                    break
            if not hallado:
                break
            u, v = hallado
            def subir(x):
                r = [x]
                while padre[r[-1]] is not None:
                    r.append(padre[r[-1]])
                return r
            pu, pv = subir(u), subir(v)
            sv = set(pv)
            lca = next(x for x in pu if x in sv)
            ciclo = pu[:pu.index(lca) + 1] + pv[:pv.index(lca)][::-1]
            if len(ciclo) > 600:
                aut[u] = False      # vuelta enorme: no se toca
                continue
            # trozos del ciclo entre cruces (casillas con 3 o más salidas de autovía)
            n_ = len(ciclo)
            cruces = [k for k, c in enumerate(ciclo) if len(vec(c)) >= 3]
            if len(cruces) < 2:
                # vuelta suelta (enlace en redondo): se quita la mitad que no sale a ningún sitio
                arco = ciclo[1:n_ // 2]
            else:
                arcos = []
                for a_, b_ in zip(cruces, cruces[1:] + [cruces[0] + n_]):
                    arcos.append([ciclo[k % n_] for k in range(a_ + 1, b_)])
                arcos = [x for x in arcos if x]
                if not arcos:
                    aut[u] = False
                    continue
                if autovia_fija is not None:
                    libres = [x for x in arcos if not any(autovia_fija[c] for c in x)]
                    arcos = libres or arcos
                arco = max(arcos, key=lambda x: (float(np.mean([L[c] for c in x])), len(x)))
            for c in arco:
                for bit, di, dj, rb in DIRS:
                    a2, b2 = c[0] + di, c[1] + dj
                    if ok(a2, b2):
                        conn[a2, b2] &= ~rb & 15
                conn[c] = 0
                aut[c] = False
            quitados += len(arco)
        clean_bits()
        return quitados

    def prune(maxlen=3 * K):
        pruned = 0
        for _ in range(4):
            changed = False
            for i, j in np.argwhere(conn > 0):
                if not conn[i, j] or portals(i, j) or len(links(i, j)) != 1:
                    continue
                chain = [(i, j)]
                prev, cur = None, (i, j)
                while len(chain) <= maxlen + 1:
                    nx = [c for c in links(*cur) if c != prev]
                    if len(nx) != 1:
                        break
                    prev, cur = cur, nx[0]
                    if len(links(*cur)) != 2 or portals(*cur):
                        break
                    chain.append(cur)
                to_town = portals(*cur) and len(links(*cur)) == 1
                if to_town:
                    chain.append(cur)
                if len(chain) <= maxlen and (len(links(*cur)) >= 3 or to_town):
                    for a, b in chain:
                        conn[a, b] = 0
                    pruned += len(chain)
                    changed = True
            clean_bits()
            if not changed:
                break
        return pruned

    pruned = prune()

    # 2. finales sueltos: se enganchan a lo más cercano (carretera o pueblo) si está a mano
    def bfs_link(start, max_d, avoid_self):
        prev = {start: None}
        dq = deque([(start, 0)])
        while dq:
            c, d = dq.popleft()
            if c != start and c not in avoid_self:
                if conn[c] or town_mask[c] or not inside[c]:
                    return c, prev
            if d >= max_d:
                continue
            for bit, di, dj, rb in DIRS:
                n = (c[0] + di, c[1] + dj)
                if not ok(*n) or n in prev:
                    continue
                if water[n] or (occ[n] and not town_mask[n]):
                    continue
                if abs(int(L[n]) - int(L[c])) > 2 and inside[n] and not town_mask[n]:
                    continue
                prev[n] = c
                dq.append((n, d + 1))
        return None, prev

    def lay(path, rk):
        for a, b in zip(path[:-1], path[1:]):
            bit = bits_between(a, b)
            if inside[a] and not town_mask[a]:
                conn[a] |= bit
                cls[a] = max(cls[a], rk) if cls[a] else rk
            if inside[b] and not town_mask[b]:
                conn[b] |= OPP[bit]
                cls[b] = max(cls[b], rk) if cls[b] else rk

    linked = dropped = 0
    for i, j in np.argwhere(conn > 0):
        if not conn[i, j] or portals(i, j) or len(links(i, j)) != 1:
            continue
        # el propio tramo no cuenta como destino
        own = set()
        prev, cur = None, (i, j)
        for _ in range(8 * K):
            own.add(cur)
            nx = [c for c in links(*cur) if c != prev]
            if len(nx) != 1:
                break
            prev, cur = cur, nx[0]
        end, prev_map = bfs_link((i, j), (5 if len(own) < 8 * K else 9) * K, own)
        if end is not None:
            path = []
            c = end
            while c is not None:
                path.append(c)
                c = prev_map[c]
            path.reverse()
            lay(path, int(cls[i, j]) or 1)
            linked += 1
        elif len(own) < 6 * K:
            for c in own:
                if len(links(*c)) <= 2:
                    conn[c] = 0
            dropped += 1
    clean_bits()

    # 3. pueblos sin carretera: una carretera local hasta la más cercana
    lab, n_towns = ndimage.label(town_mask)
    has_road = set()
    for i, j in np.argwhere(conn > 0):
        for bit, di, dj, rb in DIRS:
            a, b = i + di, j + dj
            if conn[i, j] & bit and ok(a, b) and lab[a, b]:
                has_road.add(int(lab[a, b]))
    new_roads = 0
    local = np.zeros((NI, NJ), bool)
    for t in range(1, n_towns + 1):
        if t in has_road:
            continue
        cells = np.argwhere(lab == t)
        # sale por la casilla de su borde más cercana al centro de la carretera más próxima
        ring = ndimage.binary_dilation(lab == t, iterations=1) & ~town_mask & inside & ~water & (occ == 0)
        starts = [tuple(c) for c in np.argwhere(ring)]
        if not starts:
            continue
        best = None
        for st in starts[:: max(1, len(starts) // 12)]:
            prev = {st: None}
            dq = deque([(st, 0)])
            while dq:
                c, d = dq.popleft()
                if conn[c] and c != st:
                    if best is None or d < best[0]:
                        best = (d, c, prev)
                    break
                if d >= 8 * K or (best and d >= best[0]):
                    continue
                for bit, di, dj, rb in DIRS:
                    n = (c[0] + di, c[1] + dj)
                    if ok(*n) and n not in prev and inside[n] and not water[n] and not town_mask[n] \
                            and occ[n] == 0 and abs(int(L[n]) - int(L[c])) <= 2:
                        prev[n] = c
                        dq.append((n, d + 1))
        if best is None:
            continue
        d, end, prev = best
        path = []
        c = end
        while c is not None:
            path.append(c)
            c = prev[c]
        path.reverse()
        st = path[-1]
        # la carretera entra al pueblo
        for bit, di, dj, rb in DIRS:
            a, b = st[0] + di, st[1] + dj
            if ok(a, b) and lab[a, b] == t:
                conn[st] |= bit
                break
        lay(path, 1)
        for c in path:
            if inside[c] and not town_mask[c]:
                local[c] = True
        new_roads += 1
    clean_bits()

    # 3b. vueltas cortas (cuadraditos y lazos de menos de 8 casillas): fuera el lado más flojo
    def alt_path(a, b, maxd):
        prev = {a}
        dq = deque([(a, 0)])
        while dq:
            c, d = dq.popleft()
            if d >= maxd:
                continue
            for n in links(*c):
                if (c == a and n == b) or n in prev:
                    continue
                if n == b:
                    return True
                prev.add(n)
                dq.append((n, d + 1))
        return False
    cut = 0
    edges = []
    for i, j in np.argwhere(conn > 0):
        for n in links(i, j):
            if (i, j) < n:
                edges.append((min(int(cls[i, j]), int(cls[n])), (i, j), n))
    edges.sort()
    for _, a, b in edges:
        if not (conn[a] & bits_between(a, b)):
            continue
        if alt_path(a, b, 15):
            conn[a] &= ~bits_between(a, b) & 15
            conn[b] &= ~bits_between(b, a) & 15
            cut += 1
    clean_bits()
    # carreteras paralelas pegadas (las dos calzadas de una autovía, o una vieja junto a la nueva)
    def chains_list():
        jn = np.zeros((NI, NJ), bool)
        for i, j in np.argwhere(conn > 0):
            jn[i, j] = len(links(i, j)) != 2
        seen = np.zeros((NI, NJ), bool)
        out = []
        for i, j in np.argwhere((conn > 0) & ~jn):
            if seen[i, j]:
                continue
            comp = [(i, j)]; seen[i, j] = True; k_ = 0
            while k_ < len(comp):
                c = comp[k_]; k_ += 1
                for n in links(*c):
                    if not seen[n] and not jn[n]:
                        seen[n] = True; comp.append(n)
            out.append(comp)
        return out
    par = 0
    for _ in range(3):
        chs = chains_list()
        cid = -np.ones((NI, NJ), np.int32)
        for k_, ch in enumerate(chs):
            for c in ch:
                cid[c] = k_
        removed = False
        for k_ in sorted(range(len(chs)), key=lambda t: (max(int(cls[c]) for c in chs[t]), len(chs[t]))):
            ch = chs[k_]
            if len(ch) < 3 or any(not conn[c] for c in ch):
                continue
            mine = set(ch)
            touch = 0
            for c in ch:
                lk = set(links(*c))
                for bit, di, dj, rb in DIRS:
                    n = (c[0] + di, c[1] + dj)
                    if ok(*n) and conn[n] and n not in mine and n not in lk and cid[n] != k_:
                        touch += 1
                        break
            if touch >= 0.6 * len(ch) and len(ch) <= 20 * K:
                for c in ch:
                    conn[c] = 0
                par += len(ch)
                removed = True
        clean_bits()
        if not removed:
            break
    log("paralelas quitadas", par)
    pruned += prune(10 * K)
    # trozos sueltos que no llevan a ningún pueblo ni salen del mapa
    seen_ = set()
    lost = 0
    for i, j in np.argwhere(conn > 0):
        if (i, j) in seen_:
            continue
        comp = [(i, j)]; seen_.add((i, j)); k_ = 0; has_portal = False
        while k_ < len(comp):
            c = comp[k_]; k_ += 1
            if portals(*c):
                has_portal = True
            for n in links(*c):
                if n not in seen_:
                    seen_.add(n); comp.append(n)
        if not has_portal and len(comp) < 12 * K:
            for c in comp:
                conn[c] = 0
            lost += len(comp)
    log("vueltas cortas quitadas", cut, "trozos sueltos", lost)

    # 4. un solo tipo por tramo (entre cruces)
    deg = np.zeros((NI, NJ), np.int8)
    for i, j in np.argwhere(conn > 0):
        deg[i, j] = bin(int(conn[i, j])).count("1")
    seen = np.zeros((NI, NJ), bool)
    junction = (deg >= 3)
    for i, j in np.argwhere((conn > 0) & ~junction):
        if seen[i, j]:
            continue
        comp = []
        dq = [(i, j)]
        seen[i, j] = True
        while dq:
            c = dq.pop()
            comp.append(c)
            for n in links(*c):
                if not seen[n] and not junction[n]:
                    seen[n] = True
                    dq.append(n)
        vals = [int(cls[c]) for c in comp if cls[c]]
        rk = max(set(vals), key=vals.count) if vals else 1
        # una autovía de verdad: tramo largo; si es corto, carretera
        if rk == 3 and len(comp) < 3 * K and not (autovia_fija is not None and any(autovia_fija[c] for c in comp)):
            rk = 2
        if autovia_fija is not None and sum(bool(autovia_fija[c]) for c in comp) * 2 >= len(comp):
            rk = 3
        for c in comp:
            cls[c] = rk
    log("autovía: vueltas quitadas", quitar_bucles_autovia(), "ramales", prune(10 * K))
    # los tramos de autovía añadidos a mano se quedan siempre, unidos a la autovía que tocan
    if autovia_fija is not None:
        for i, j in np.argwhere(autovia_fija):
            if not inside[i, j] or town_mask[i, j]:
                continue
            for bit, di, dj, rb in DIRS:
                a2, b2 = i + di, j + dj
                if not ok(a2, b2):
                    continue
                if autovia_fija[a2, b2] or portal_ok[a2, b2] or (conn[a2, b2] and cls[a2, b2] == 3):
                    conn[i, j] |= bit
                    if not portal_ok[a2, b2]:
                        conn[a2, b2] |= rb
            cls[i, j] = 3
    # cruces: rotonda si hay autovía o cuatro salidas entre carreteras
    rot = 0
    glorieta = np.zeros((NI, NJ), bool)
    for i, j in np.argwhere(junction):
        nb = [int(cls[n]) for n in links(i, j)]
        top = max(nb) if nb else int(cls[i, j]) or 1
        cls[i, j] = min(top, 2) if top < 3 else 3
        if top == 3 or (deg[i, j] == 4 and top >= 2):
            glorieta[i, j] = True
            rot += 1
    # dos rotondas pegadas: se queda una
    for i, j in np.argwhere(glorieta):
        for n in ((i + 1, j), (i, j + 1)):
            if ok(*n) and glorieta[n]:
                glorieta[n] = False

    # 5. pendientes suaves: de una casilla de carretera a la siguiente, como mucho un escalón
    road = conn > 0
    for _ in range(40):
        moved = 0
        for i, j in np.argwhere(road):
            for n in links(i, j):
                d = int(L[i, j]) - int(L[n])
                if d > 1:
                    L[i, j] -= 1
                    L[n] += 1 if d > 2 else 0
                    moved += 1
        if not moved:
            break

    log("red de carreteras: ramales quitados", pruned, "finales enganchados", linked, "quitados", dropped,
        "pueblos conectados", new_roads, "rotondas", int(glorieta.sum()))
    local &= conn > 0
    return glorieta, local


def mask_of(c):
    """Bits de la rejilla → máscara de las baldosas de Miguel (NE=1 SE=2 SO=4 NO=8) y su nombre."""
    m = (8 if c & 1 else 0) | (2 if c & 2 else 0) | (1 if c & 4 else 0) | (4 if c & 8 else 0)
    sides = "-".join(n for b, n in ((1, "NE"), (2, "SE"), (4, "SO"), (8, "NO")) if m & b)
    return m, sides
