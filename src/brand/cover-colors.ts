/** The built-in cover colour sets, as data: the scene layer draws with them, a brand names one. */

/** One colour set of the covers: six colours that a cover runs through in order. */
export interface CoverPaletteInfo {
  /** The value of a cover's `palette`. */
  name: string;
  /** What an editor shows. */
  label: string;
  /** Six `#rrggbb` colours, next to each other in the order a cover blends them. */
  colors: readonly string[];
}

const info = (
  name: string,
  label: string,
  ...colors: string[]
): CoverPaletteInfo => ({ name, label, colors });

/** The colour sets, in the order an editor lists them. `ember` is a red, Dagnam's. */
export const COVER_PALETTES: readonly CoverPaletteInfo[] = [
  info(
    "prism",
    "Prism",
    "#3a1cff",
    "#8a3dff",
    "#ff4fa3",
    "#ff8238",
    "#ffd04a",
    "#7ce7ff",
  ),
  info(
    "lagoon",
    "Lagoon",
    "#0a3bd6",
    "#0091ff",
    "#00d0d8",
    "#5ff0b4",
    "#d6f96b",
    "#ffe9a0",
  ),
  info(
    "sunset",
    "Sunset",
    "#5a17c9",
    "#c21fb5",
    "#ff2d6b",
    "#ff6b35",
    "#ffb238",
    "#ffe9a8",
  ),
  info(
    "orchard",
    "Orchard",
    "#00705e",
    "#17b36b",
    "#a6e34b",
    "#ffe14d",
    "#ff9a3c",
    "#ff5a5f",
  ),
  info(
    "candy",
    "Candy",
    "#6a5cff",
    "#a98bff",
    "#ff8fd8",
    "#ffb3a8",
    "#ffe0a3",
    "#a8f0e0",
  ),
  info(
    "cobalt",
    "Cobalt",
    "#0b1fb8",
    "#2467ff",
    "#5fb2ff",
    "#c3e4ff",
    "#ffb08a",
    "#ff5c35",
  ),
  info(
    "rose",
    "Rose",
    "#7a0b5c",
    "#d11a7f",
    "#ff5f9e",
    "#ffa9bf",
    "#ffd9c4",
    "#ff8e4f",
  ),
  info(
    "reef",
    "Reef",
    "#0e4a5a",
    "#1597a5",
    "#8fe0d0",
    "#ffe6b8",
    "#ff8b3d",
    "#d42a1e",
  ),
  info(
    "aurora",
    "Northern lights",
    "#1b1464",
    "#0f6d8f",
    "#12c48b",
    "#8af5a0",
    "#b9a2ff",
    "#7a3ff2",
  ),
  info(
    "citrus",
    "Citrus",
    "#0b7a4b",
    "#6cc51d",
    "#d9ee2f",
    "#ffd21f",
    "#ff9d0a",
    "#ff5a1f",
  ),
  info(
    "grape",
    "Grape",
    "#2d0b6b",
    "#6a1fd0",
    "#a64bff",
    "#e08cff",
    "#ffc2ec",
    "#7f8cff",
  ),
  info(
    "glacier",
    "Glacier",
    "#123a7a",
    "#2f7fd6",
    "#6cc7f2",
    "#b8f0f5",
    "#e3dcff",
    "#9a8cf0",
  ),
  info(
    "ember",
    "Ember",
    "#5c0a12",
    "#b3121d",
    "#ef4444",
    "#ff7a45",
    "#ffb36b",
    "#ffe2c2",
  ),
];
