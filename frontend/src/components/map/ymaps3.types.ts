/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Минимальные типы для Yandex Maps v3 API.
 * Загружается через script tag — доступен как window.ymaps3.
 */
export declare namespace ymaps3 {
  const ready: Promise<void>;

  class YMap {
    constructor(container: HTMLElement, options: { location: { center: [number, number]; zoom: number } });
    addChild(child: any): void;
    removeChild(child: any): void;
    destroy(): void;
    update(options: { location?: { center?: [number, number]; zoom?: number } }): void;
    get bounds(): [[number, number], [number, number]] | null;
    get zoom(): number;
    on(event: string, handler: (...args: any[]) => void): void;
    off(event: string, handler: (...args: any[]) => void): void;
  }

  class YMapDefaultSchemeLayer {
    constructor(options: Record<string, unknown>);
  }

  class YMapDefaultFeaturesLayer {
    constructor(options: Record<string, unknown>);
  }

  class YMapMarker {
    constructor(options: { coordinates: [number, number]; draggable?: boolean }, element: HTMLElement);
  }

  class YMapListener {
    constructor(options: {
      onUpdate?: (event: { location: { center: [number, number]; zoom: number } }) => void;
      onClick?: (object: unknown, event: { coordinates: [number, number] }) => void;
    });
  }
}
