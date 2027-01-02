import js from "@eslint/js";
import eslintConfigPrettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

// One-directional layering: core <- brand <- gradient/pattern
// <- scene (which also takes the field TYPES) <- node (which also takes field and export), with field (core only), export (core only: the DOM-free
// encoders, imported by animate and node), animate (core, scene, field, export)
// and react (core, animate, field, gradient, component-art) beside them as separate entry points,
// and film and component-art (core only). The
// root barrel, animate and node import field; the ALLOWED map and these lists widen
// together when another layer does. Each layer
// lists what it must NOT import; tests/structure.test.ts asserts the same map
// from the import graph, so a rule edited here without the test fails loudly.
// `browserSafe` layers additionally may not touch Node built-ins, Node globals
// or the native rasteriser (dependency weight rule). Both
// constraints live in ONE no-restricted-imports entry per layer because eslint
// keeps only the last matching config for a rule.
const forbid = (layer, groups, browserSafe = true, typeOnly = []) => ({
  files: [`src/${layer}/**/*.ts`, `src/${layer}/**/*.tsx`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          ...groups.map((g) => ({
            group: [`**/${g}/**`, `**/${g}`],
            message: `src/${layer} must not import from src/${g} (layer order: core <- brand <- gradient,pattern <- scene <- node; field, film, component-art, animate and react are separate entries).`,
          })),
          ...typeOnly.map((g) => ({
            group: [`**/${g}/**`, `**/${g}`],
            allowTypeImports: true,
            message: `src/${layer} may only import types from src/${g}.`,
          })),
          {
            group: ["**/motion/**", "**/motion"],
            message: `src/${layer} must not import from motion/ (motion consumes the library, never the reverse).`,
          },
          ...(browserSafe
            ? [
                {
                  group: ["node:*", "@resvg/resvg-js"],
                  message: "Browser-safe layers cannot use Node APIs.",
                },
              ]
            : []),
        ],
      },
    ],
    ...(browserSafe
      ? {
          "no-restricted-globals": [
            "error",
            "process",
            "Buffer",
            "require",
            "__dirname",
          ],
        }
      : {}),
  },
});

export default tseslint.config(
  {
    ignores: [
      "dist/**",
      "coverage/**",
      "node_modules/**",
      "bin/**",
      "demo/dist/**",
      "motion/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/restrict-template-expressions": [
        "error",
        { allowNumber: true },
      ],
    },
  },
  forbid("core", [
    "component-art",
    "film",
    "brand",
    "gradient",
    "pattern",
    "scene",
    "field",
    "export",
    "animate",
    "react",
    "node",
  ]),
  forbid("brand", [
    "component-art",
    "film",
    "gradient",
    "pattern",
    "scene",
    "field",
    "export",
    "animate",
    "react",
    "node",
  ]),
  forbid("gradient", [
    "component-art",
    "film",
    "pattern",
    "scene",
    "field",
    "export",
    "animate",
    "react",
    "node",
  ]),
  forbid("pattern", [
    "component-art",
    "film",
    "gradient",
    "scene",
    "field",
    "export",
    "animate",
    "react",
    "node",
  ]),
  // scene -> core, brand, gradient, pattern, and the TYPES of field (the FlowFieldSpec of `coverField`).
  forbid(
    "scene",
    ["component-art", "film", "export", "animate", "react", "node"],
    true,
    ["field"],
  ),
  // field -> core only (the DOM-free field renderer and its spec).
  forbid("field", [
    "component-art",
    "film",
    "brand",
    "gradient",
    "pattern",
    "scene",
    "export",
    "animate",
    "react",
    "node",
  ]),
  // export -> core only: the DOM-free encoders (crc32, zip, GIF, limits). The
  // third-party encoders load only through this layer, never from the root.
  forbid("export", [
    "component-art",
    "film",
    "brand",
    "gradient",
    "pattern",
    "scene",
    "field",
    "animate",
    "react",
    "node",
  ]),
  // animate -> core, scene (ribbonCurves), field (the live field effect), export
  // (the encoders). The structure test's ALLOWED map and these lists widen together.
  forbid("animate", [
    "component-art",
    "film",
    "brand",
    "gradient",
    "pattern",
    "react",
    "node",
  ]),
  // react -> core, animate, component-art, field (the FieldSpec type of <VisBackground effect="field">, the renderField frames of <FieldPresetPicker>), gradient.
  forbid("react", ["film", "brand", "pattern", "scene", "export", "node"]),
  // film -> core only: a film is its picture at every second, and its sound the same.
  forbid("film", [
    "component-art",
    "brand",
    "gradient",
    "pattern",
    "scene",
    "field",
    "export",
    "animate",
    "react",
    "node",
  ]),
  // component-art -> core only: pictures of components as parts and keyframes, no DOM and no Node.
  forbid("component-art", [
    "film",
    "brand",
    "gradient",
    "pattern",
    "scene",
    "field",
    "export",
    "animate",
    "react",
    "node",
  ]),
  {
    // Loops over samples. Every index is inside the bounds of its own loop, which
    // the type checker cannot see; a check at each of them would run 48,000 times a second.
    files: ["fft", "loudness", "mix", "sound"].map(
      (name) => `src/film/${name}.ts`,
    ),
    rules: { "@typescript-eslint/no-non-null-assertion": "off" },
  },
  // node -> core, brand, gradient, pattern, scene, field (the CPU frames it exports), export, film.
  forbid("node", ["component-art", "animate", "react"], false),
  {
    // The root barrel is browser-safe and DOM-free: nothing from node/, react/ or animate/, no Node APIs.
    files: ["src/index.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "./node/*",
                "./node",
                "./react/*",
                "./react",
                "./animate/*",
                "./animate",
                "./export/*",
                "./export",
                "./film/*",
                "./film",
                "./component-art/*",
                "./component-art",
              ],
              message:
                "The root barrel stays browser-safe and DOM-free and loads no third-party code: export, film, component-art, animate, react and node are separate.",
            },
            {
              group: ["**/motion/**", "**/motion"],
              message:
                "The root barrel must not import from motion/ (motion consumes the library, never the reverse).",
            },
            {
              group: ["node:*", "@resvg/resvg-js"],
              message: "Browser-safe layers cannot use Node APIs.",
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        "process",
        "Buffer",
        "require",
        "__dirname",
      ],
    },
  },
  {
    files: [
      "tests/**/*.ts",
      "tests/**/*.tsx",
      "eslint.config.js",
      "vitest.config.ts",
    ],
    rules: { "@typescript-eslint/no-non-null-assertion": "off" },
  },
  {
    files: ["eslint.config.js", "scripts/*.mjs"],
    ...tseslint.configs.disableTypeChecked,
  },
  eslintConfigPrettier,
);
