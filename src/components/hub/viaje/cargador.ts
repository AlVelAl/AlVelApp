import { VIAJE } from "./config";

/**
 * Carga de fotogramas por escenas: descarga los archivos (pocos KB cada uno) de las escenas que
 * se piden, y decodifica con createImageBitmap solo los que están cerca del que se ve, guardando
 * como mucho CACHE_FOTOGRAMAS decodificados (los más antiguos se liberan).
 */
export class Cargador {
  private blobs = new Map<string, Blob>();
  private pedidos = new Set<string>();
  private cola: string[] = [];
  private activas = 0;
  private bitmaps = new Map<string, ImageBitmap>(); // orden de uso (LRU)
  private decodificando = new Set<string>();
  private grupos = new Map<string, string[]>(); // nombre → urls
  private vivos = new Set<string>(); // grupos que se mantienen descargados
  private cerrado = false;
  /** Se llama cuando hay un fotograma nuevo listo para pintar. */
  onListo: () => void = () => {};

  /** Mantiene descargados exactamente estos grupos (escenas o bucles); los demás se sueltan. */
  mantener(grupos: Record<string, string[]>) {
    const nuevos = new Set(Object.keys(grupos));
    for (const g of this.vivos) {
      if (nuevos.has(g)) continue;
      for (const u of this.grupos.get(g) ?? []) {
        this.blobs.delete(u);
        this.pedidos.delete(u);
        const b = this.bitmaps.get(u);
        if (b) {
          b.close();
          this.bitmaps.delete(u);
        }
      }
      this.grupos.delete(g);
    }
    this.cola = this.cola.filter((u) => this.pedidos.has(u));
    for (const [g, urls] of Object.entries(grupos)) {
      if (this.vivos.has(g)) continue;
      this.grupos.set(g, urls);
      for (const u of urls) this.pedir(u, false);
    }
    this.vivos = nuevos;
    this.bombear();
  }

  private pedir(u: string, urgente: boolean) {
    if (this.blobs.has(u)) return;
    if (this.pedidos.has(u)) {
      if (urgente) {
        const i = this.cola.indexOf(u);
        if (i > 0) {
          this.cola.splice(i, 1);
          this.cola.unshift(u);
        }
      }
      return;
    }
    this.pedidos.add(u);
    if (urgente) this.cola.unshift(u);
    else this.cola.push(u);
  }

  private bombear() {
    while (!this.cerrado && this.activas < VIAJE.DESCARGAS && this.cola.length) {
      const u = this.cola.shift()!;
      if (!this.pedidos.has(u)) continue;
      this.activas++;
      fetch(u)
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
        .then((b) => {
          if (this.pedidos.has(u)) {
            this.blobs.set(u, b);
            this.onListo();
          }
        })
        .catch(() => this.pedidos.delete(u))
        .finally(() => {
          this.activas--;
          this.bombear();
        });
    }
  }

  /** Pide que estos fotogramas estén decodificados (el primero, el más urgente). */
  querer(urls: string[]) {
    for (const u of urls) {
      if (this.bitmaps.has(u)) {
        const b = this.bitmaps.get(u)!;
        this.bitmaps.delete(u);
        this.bitmaps.set(u, b);
        continue;
      }
      const blob = this.blobs.get(u);
      if (!blob) {
        this.pedir(u, true);
        continue;
      }
      if (this.decodificando.has(u)) continue;
      this.decodificando.add(u);
      createImageBitmap(blob)
        .then((bm) => {
          this.decodificando.delete(u);
          if (this.cerrado || !this.blobs.has(u)) return bm.close();
          this.bitmaps.set(u, bm);
          while (this.bitmaps.size > VIAJE.CACHE_FOTOGRAMAS) {
            const [k, viejo] = this.bitmaps.entries().next().value as [string, ImageBitmap];
            viejo.close();
            this.bitmaps.delete(k);
          }
          this.onListo();
        })
        .catch(() => this.decodificando.delete(u));
    }
    this.bombear();
  }

  /** ¿Ya está descargado (aunque no decodificado)? */
  tiene(u: string) {
    return this.blobs.has(u);
  }

  get(u: string) {
    return this.bitmaps.get(u);
  }

  cerrar() {
    this.cerrado = true;
    for (const b of this.bitmaps.values()) b.close();
    this.bitmaps.clear();
    this.blobs.clear();
    this.cola = [];
  }
}
