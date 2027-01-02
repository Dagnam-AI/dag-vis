/**
 * The colours of the fourteen kinds of component, on dark and on light. A kind keeps its
 * colour everywhere it is shown, so they are data here and nothing else defines them.
 */

/** A background the art is drawn for. */
export type Theme = "dark" | "light";

/** The colours of one category on one background. */
export interface CategoryColours {
  /** Lines, icons and pictures. */
  colour: string;
  /** The ground of a badge; "transparent" for the dashed category. */
  fill: string;
  /** Words on `fill`. */
  ink: string;
  /** The colour behind a card of the category, mixed in at `tint` percent. */
  wash: string;
  tint: number;
  /** The line around a card. */
  edge: string;
  /** A switch in the category's colour. */
  switch: { bar: string; lit: string; on: string; off: string };
}

/** One category: its label, the plain name of its colour, its icon and its colours. */
export interface CategoryToken {
  label: string;
  name: string;
  /** The name of the icon in the Lucide set. */
  icon: string;
  /** Drawn with a dashed line: a container of other components. */
  dashed?: boolean;
  dark: CategoryColours;
  light: CategoryColours;
}

const TOKENS = {
  layer: {
    label: "Layer",
    name: "blue",
    icon: "layers",
    dark: {
      colour: "#2e6bff",
      fill: "#2e6bff",
      ink: "#ffffff",
      wash: "#2b6aff",
      tint: 34,
      edge: "#1f4396",
      switch: { bar: "#1a3673", lit: "#1d3f8c", on: "#265ad2", off: "#89b1ff" },
    },
    light: {
      colour: "#2e6bff",
      fill: "#2e6bff",
      ink: "#ffffff",
      wash: "#2e6bff",
      tint: 18.49,
      edge: "#7ca8ff",
      switch: { bar: "#bcd5ff", lit: "#b1cdff", on: "#84aeff", off: "#244dac" },
    },
  },
  input: {
    label: "Input",
    name: "cyan",
    icon: "log-in",
    dark: {
      colour: "#45dbff",
      fill: "#45dbff",
      ink: "#0a0a0a",
      wash: "#00a4c4",
      tint: 34,
      edge: "#1a6274",
      switch: { bar: "#194a57", lit: "#1a5a6b", on: "#158099", off: "#9ad0e0" },
    },
    light: {
      colour: "#009ae8",
      fill: "#45dbff",
      ink: "#0a0a0a",
      wash: "#45dbff",
      tint: 40.86,
      edge: "#80c2f3",
      switch: { bar: "#90e7ff", lit: "#78e3ff", on: "#32c5f7", off: "#1a618f" },
    },
  },
  output: {
    label: "Output",
    name: "magenta",
    icon: "log-out",
    dark: {
      colour: "#f02fc2",
      fill: "#f02fc2",
      ink: "#0a0a0a",
      wash: "#f02fc2",
      tint: 34,
      edge: "#8e2773",
      switch: { bar: "#682155", lit: "#802568", on: "#b32b91", off: "#fd9bdd" },
    },
    light: {
      colour: "#f02fc2",
      fill: "#f02fc2",
      ink: "#0a0a0a",
      wash: "#f02fc2",
      tint: 20.65,
      edge: "#fd8eda",
      switch: { bar: "#ffc1eb", lit: "#ffb7e7", on: "#fc87d8", off: "#942978" },
    },
  },
  dataset: {
    label: "Dataset",
    name: "yellow",
    icon: "database",
    dark: {
      colour: "#ffd60a",
      fill: "#ffd60a",
      ink: "#0a0a0a",
      wash: "#ddbc00",
      tint: 34,
      edge: "#82701b",
      switch: { bar: "#5b4f1a", lit: "#71621b", on: "#96801b", off: "#ecdfa5" },
    },
    light: {
      colour: "#bd8800",
      fill: "#ffd60a",
      ink: "#0a0a0a",
      wash: "#ffd60a",
      tint: 41.29,
      edge: "#d7b57b",
      switch: { bar: "#ffe47f", lit: "#ffdf62", on: "#edc006", off: "#815e16" },
    },
  },
  attention: {
    label: "Attention",
    name: "purple",
    icon: "brain",
    dark: {
      colour: "#9a2bf2",
      fill: "#9a2bf2",
      ink: "#ffffff",
      wash: "#9f00ff",
      tint: 34,
      edge: "#5f1b96",
      switch: { bar: "#481b71", lit: "#581b8b", on: "#7f16cb", off: "#c591ff" },
    },
    light: {
      colour: "#9a2bf2",
      fill: "#9a2bf2",
      ink: "#ffffff",
      wash: "#9a2bf2",
      tint: 17.35,
      edge: "#be8bfc",
      switch: { bar: "#e0c9ff", lit: "#dbc0ff", on: "#c599fd", off: "#6a28a4" },
    },
  },
  activation: {
    label: "Activation",
    name: "orange",
    icon: "zap",
    dark: {
      colour: "#ff8800",
      fill: "#ff8800",
      ink: "#0a0a0a",
      wash: "#db7200",
      tint: 34,
      edge: "#824716",
      switch: { bar: "#603615", lit: "#764116", on: "#a95a11", off: "#eeb58e" },
    },
    light: {
      colour: "#ea6c00",
      fill: "#ff8800",
      ink: "#0a0a0a",
      wash: "#ff8800",
      tint: 28.2,
      edge: "#f7a77b",
      switch: { bar: "#ffc9a0", lit: "#ffc08f", on: "#ff963d", off: "#874317" },
    },
  },
  embedding: {
    label: "Embedding",
    name: "lavender",
    icon: "hash",
    dark: {
      colour: "#b3a0ff",
      fill: "#b3a0ff",
      ink: "#0a0a0a",
      wash: "#9872ff",
      tint: 34,
      edge: "#5b4796",
      switch: { bar: "#44366e", lit: "#524188", on: "#7559c2", off: "#c2b3ff" },
    },
    light: {
      colour: "#9775ff",
      fill: "#b3a0ff",
      ink: "#0a0a0a",
      wash: "#b3a0ff",
      tint: 32.03,
      edge: "#bbacff",
      switch: { bar: "#d4cdff", lit: "#cec4ff", on: "#b39fff", off: "#5b4a97" },
    },
  },
  model: {
    label: "Model",
    name: "sand",
    icon: "boxes",
    dark: {
      colour: "#c9b28a",
      fill: "#c9b28a",
      ink: "#0a0a0a",
      wash: "#c9b28a",
      tint: 34,
      edge: "#776a54",
      switch: { bar: "#554c3d", lit: "#695e4a", on: "#8e7e63", off: "#e3d9c6" },
    },
    light: {
      colour: "#a68c6c",
      fill: "#c9b28a",
      ink: "#0a0a0a",
      wash: "#c9b28a",
      tint: 37.71,
      edge: "#c7b6a2",
      switch: { bar: "#ddceb4", lit: "#d7c5a7", on: "#bca47f", off: "#5e5040" },
    },
  },
  normalization: {
    label: "Normalization",
    name: "teal",
    icon: "activity",
    dark: {
      colour: "#10a8a0",
      fill: "#10a8a0",
      ink: "#0a0a0a",
      wash: "#00a9a1",
      tint: 34,
      edge: "#1a6560",
      switch: { bar: "#1a4c49", lit: "#1a5c58", on: "#16857f", off: "#9bd2cd" },
    },
    light: {
      colour: "#00a199",
      fill: "#10a8a0",
      ink: "#0a0a0a",
      wash: "#10a8a0",
      tint: 24.73,
      edge: "#82c5bf",
      switch: { bar: "#afdbd7", lit: "#a0d4d0", on: "#62bcb5", off: "#1b5f5a" },
    },
  },
  recurrent: {
    label: "Recurrent",
    name: "plum",
    icon: "repeat",
    dark: {
      colour: "#9f377f",
      fill: "#9f377f",
      ink: "#ffffff",
      wash: "#9f377f",
      tint: 34,
      edge: "#60264d",
      switch: { bar: "#502140", lit: "#5f264c", on: "#973579", off: "#cf96b9" },
    },
    light: {
      colour: "#9f377f",
      fill: "#9f377f",
      ink: "#ffffff",
      wash: "#9f377f",
      tint: 17.13,
      edge: "#c884ae",
      switch: { bar: "#e7c5d9", lit: "#e3bbd3", on: "#cf93b8", off: "#6e2b58" },
    },
  },
  pooling: {
    label: "Pooling",
    name: "brown",
    icon: "combine",
    dark: {
      colour: "#a06235",
      fill: "#a06235",
      ink: "#ffffff",
      wash: "#b15700",
      tint: 34,
      edge: "#6a3711",
      switch: { bar: "#552d11", lit: "#663511", on: "#9e4f08", off: "#d8a586" },
    },
    light: {
      colour: "#a06235",
      fill: "#a06235",
      ink: "#ffffff",
      wash: "#a06235",
      tint: 19.41,
      edge: "#c59c81",
      switch: { bar: "#e1cabc", lit: "#dcc1b0", on: "#c69d83", off: "#6e4529" },
    },
  },
  regularization: {
    label: "Regularization",
    name: "pink",
    icon: "shield-check",
    dark: {
      colour: "#ffb0cc",
      fill: "#ffb0cc",
      ink: "#0a0a0a",
      wash: "#c77594",
      tint: 34,
      edge: "#764859",
      switch: { bar: "#593744", lit: "#6c4252", on: "#9d5d75", off: "#e2b4c4" },
    },
    light: {
      colour: "#db6c98",
      fill: "#ffb0cc",
      ink: "#0a0a0a",
      wash: "#ffb0cc",
      tint: 47.14,
      edge: "#eda5be",
      switch: { bar: "#ffc1d7", lit: "#ffb5cf", on: "#ed8cb0", off: "#7f4259" },
    },
  },
  utility: {
    label: "Utility",
    name: "slate",
    icon: "settings-2",
    dark: {
      colour: "#75829a",
      fill: "#75829a",
      ink: "#0a0a0a",
      wash: "#75829a",
      tint: 34,
      edge: "#484f5d",
      switch: { bar: "#393e48", lit: "#434a58", on: "#657084", off: "#b3bac7" },
    },
    light: {
      colour: "#75829a",
      fill: "#75829a",
      ink: "#0a0a0a",
      wash: "#75829a",
      tint: 22.24,
      edge: "#a7b0c0",
      switch: { bar: "#cacfd9", lit: "#c0c7d2", on: "#9ca6b8", off: "#4b5361" },
    },
  },
  block: {
    label: "Block",
    name: "white, dashed",
    icon: "box",
    dashed: true,
    dark: {
      colour: "#f4f4f5",
      fill: "transparent",
      ink: "#fafafa",
      wash: "#8f8f90",
      tint: 34,
      edge: "#565657",
      switch: { bar: "#424243", lit: "#505052", on: "#747479", off: "#c2c2c8" },
    },
    light: {
      colour: "#3f3f46",
      fill: "transparent",
      ink: "#0a0a0a",
      wash: "#3f3f46",
      tint: 9.18,
      edge: "#828287",
      switch: { bar: "#d8d8da", lit: "#d2d2d5", on: "#aeaeb3", off: "#4f4f55" },
    },
  },
} satisfies Record<string, CategoryToken>;

/** The name of a category. */
export type Category = keyof typeof TOKENS;

/** The fourteen categories. */
export const CATEGORIES: Readonly<Record<Category, CategoryToken>> =
  Object.freeze(TOKENS);

/** Green and red mean right and wrong; no category uses red, green or lime. */
export const VERDICTS: Readonly<
  Record<Theme, { right: string; wrong: string }>
> = Object.freeze({
  dark: { right: "#22c55e", wrong: "#ff6467" },
  light: { right: "#16a34a", wrong: "#e7000b" },
});

/** The colours that belong to no category. */
export interface Neutrals {
  ground: string;
  line: string;
  text: string;
  label: string;
  quiet: string;
  value: string;
  chip: string;
}

export const NEUTRALS: Readonly<Record<Theme, Neutrals>> = Object.freeze({
  light: {
    ground: "#ffffff",
    line: "#0a0a0a",
    text: "#0a0a0a",
    label: "#55555e",
    quiet: "#62626b",
    value: "#27272a",
    chip: "#ffffffa0",
  },
  dark: {
    ground: "#080808",
    line: "#ffffff",
    text: "#fafafa",
    label: "#b4b4ba",
    quiet: "#a1a1a6",
    value: "#e4e4e7",
    chip: "#00000040",
  },
});
