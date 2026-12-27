import type { BrandData } from "../brand/presets.js";

/** The colours a splash is drawn in: CSS variables in the page, `#rrggbb` in a launch image. */
export interface SplashInk {
  /** Page background. */
  bg: string;
  /** Page foreground: the wordmark and the mark. */
  fg: string;
  /** Hairlines and resting cells. */
  line: string;
  /** The wordmark's suffix. */
  accent: string;
  /** Four signal colours. */
  signal: readonly [string, string, string, string];
  /** `font-family` of the wordmark. */
  font: string;
  /** Whose name, mark and faces. */
  brand: BrandData;
  /** The display face is the one the brand's metrics measure, so text can be placed by width. */
  loaded: boolean;
}

/** One stacked drawing. Layers animate as whole boxes, so the browser's compositor can move them while the app boots. */
export interface SplashLayer {
  /** `front` is the centred `FRONT` box; `back` is the `BACK` square, scaled to cover the screen. */
  box: "front" | "back";
  /** SVG children in the units of the box. The drawing at rest is also the reduced-motion and launch picture. */
  body: string;
  /** CSS `animation` value; its keyframes start and end at rest. */
  animation?: string;
  /** SVG shape (box units) the layer is seen through while it moves. */
  window?: string;
}

export interface SplashArt {
  layers: readonly SplashLayer[];
  /** The `@keyframes` the layers name. */
  keyframes: string;
}

/** The centred box, in units: 6:5, at most `FRONT.max` px wide. */
export const FRONT = { width: 480, height: 400, max: 640 } as const;
/** The covering square, in units. Turned a quarter on a portrait screen, so flows run along the long side. */
export const BACK = 1000;
