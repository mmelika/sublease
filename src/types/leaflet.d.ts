declare module "leaflet" {
  export type LatLngExpression = [number, number];
  export type LatLngBoundsExpression = LatLngExpression[];

  export interface FitBoundsOptions {
    padding?: [number, number];
  }

  export interface LayerOptions {
    attribution?: string;
  }

  export type InteractiveLayerOptions = LayerOptions;

  export interface PathOptions extends InteractiveLayerOptions {
    color?: string;
    fillColor?: string;
    fillOpacity?: number;
    weight?: number;
  }

  export interface CircleMarkerOptions extends PathOptions {
    radius?: number;
  }

  export type CircleOptions = CircleMarkerOptions;

  export interface TileLayerOptions extends LayerOptions {
    url?: string;
  }

  export interface MapOptions {
    center?: LatLngExpression;
    scrollWheelZoom?: boolean;
    zoom?: number;
  }

  export interface LeafletEventHandlerFnMap {
    [key: string]: (...args: unknown[]) => void;
  }

  export class Evented {}

  export class Layer extends Evented {}

  export class FeatureGroup extends Layer {}

  export class Path extends Layer {}

  export class Popup extends Layer {}

  export class Tooltip extends Layer {}

  export class Map {
    fitBounds(bounds: LatLngBoundsExpression, options?: FitBoundsOptions): this;
    setView(center: LatLngExpression, zoom?: number): this;
  }

  export class Circle<T = unknown> extends Path {
    readonly __shape?: T;
  }

  export class CircleMarker<T = unknown> extends Path {
    readonly __shape?: T;
  }

  export class TileLayer extends Layer {}

  export function latLngBounds(points: LatLngBoundsExpression): LatLngBoundsExpression;
}
