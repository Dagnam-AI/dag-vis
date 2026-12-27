// The package root is an explicit allow-list, not `export *`: a name added to a
// sub-barrel for internal or test use does not become public by accident, and
// names can be added after 0.1.0 but never removed. tests/index.test.ts pins
// the runtime names.

// core
export {
  VisError,
  createRng,
  fmt,
  mix,
  parseColor,
  ramp,
  toCss,
  toHex,
  toVec3,
  withAlpha,
} from "./core/index.js";
export type { Rgba, Rng, Size } from "./core/index.js";

// brand
export {
  DAGNAM_TOKENS,
  DAGNAM_LOGO,
  DAGNAM_LOGO_ICON_WEIGHT,
  DAGNAM_BRAND,
  NEUTRAL_BRAND,
  defineBrand,
  readFont,
  PALETTES,
  APP_ICON_PRESETS,
  APP_ICON_SHAPES,
  appIconSvg,
  logoSvg,
  palette,
} from "./brand/index.js";
export type {
  AppIconLook,
  AppIconLookOptions,
  AppIconPreset,
  AppIconShape,
  AppIconSvgOptions,
  LogoSvgOptions,
  Brand,
  BrandFonts,
  BrandSpec,
  Face,
  FontInfo,
  FontMetrics,
  Logo,
  PaletteName,
} from "./brand/index.js";

// gradient
export {
  BLENDS,
  FREEFORM_PALETTES,
  animatedGradientCss,
  freeformPalette,
  freeformRandom,
  gradient,
  gradientSvg,
} from "./gradient/index.js";
export type {
  AnimatedOptions,
  AuroraSpec,
  BandedSpec,
  Blend,
  ConicSpec,
  FlutedSpec,
  FreeformPoint,
  FreeformSpec,
  GlowPoint,
  GlowsSpec,
  GradientBase,
  GradientResult,
  GradientSpec,
  LayersSpec,
  LinearSpec,
  MeshPoint,
  MeshSpec,
  Overlay,
  RadialSpec,
  Stop,
} from "./gradient/index.js";

// pattern
export { pattern } from "./pattern/index.js";
export type {
  ContoursSpec,
  DagMeshSpec,
  DotsSpec,
  GridSpec,
  LinesSpec,
  NoiseSpec,
  PatternBase,
  PatternResult,
  PatternSpec,
  StripesSpec,
} from "./pattern/index.js";

// scene
export {
  FONT_FAMILY,
  SHARE_KINDS,
  SHARE_LAYOUTS,
  brandBackground,
  brandBackgroundLayers,
  COVER_LOOKS,
  COVER_LOOK_INFO,
  COVER_PALETTES,
  coverContrast,
  coverField,
  coverLayers,
  coverLook,
  coverSpec,
  coverSvg,
  measureText,
  ogCard,
  parseCoverChoices,
  parseCoverInput,
  ribbon,
  ribbonCurves,
  shareCard,
  SPLASH_NAMES,
  splashHtml,
  splashSvg,
  wrapText,
} from "./scene/index.js";
export type {
  BrandBackgroundOptions,
  CoverArt,
  CoverBrandOptions,
  CoverChoices,
  CoverGlow,
  CoverInput,
  CoverLayers,
  CoverLook,
  CoverLookGroup,
  CoverLookInfo,
  CoverLookInput,
  CoverLookName,
  CoverPalette,
  CoverPaletteInfo,
  CoverScrim,
  CoverSvgOptions,
  CoverTexture,
  CoverZone,
  OgBackground,
  OgCardOptions,
  RibbonOptions,
  RibbonSvgOptions,
  ShareCardOptions,
  ShareCover,
  ShareKind,
  ShareKindName,
  ShareLayout,
  SplashHtmlOptions,
  SplashName,
  SplashOptions,
  SplashStillOptions,
  SplashTheme,
  Weight,
} from "./scene/index.js";

// field: the DOM-free still renderer, the presets and randomFlow. The noise, the samplers and the shader
// text stay internal; the animated field is the `@dagnam/vis/animate` entry.
export {
  FLOW_PRESET_NAMES,
  FLOW_SHAPES,
  fieldPresetCatalog,
  fieldPresetNames,
  fieldPresets,
  flowPresets,
  parseFieldPreset,
  randomFlow,
  renderField,
} from "./field/index.js";
export type {
  FieldHighlight,
  FieldPresetInfo,
  FieldPresetName,
  FieldSpec,
  FlowFieldSpec,
  FlowMood,
  FlowPresetName,
  FlowShape,
  FluidFieldPoint,
  FluidFieldSpec,
  FlutedFieldDirection,
  FlutedFieldSpec,
  FieldFrame,
  RandomFlowOptions,
  RenderFieldOptions,
} from "./field/index.js";
