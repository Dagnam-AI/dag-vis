#!/usr/bin/env node
// Writes dist/tokens.json (the theme as data) from the compiled brand layer.
// Run after tsc, from `npm run build`.
import { writeFileSync } from "node:fs";

import { tokensJson } from "../dist/brand/theme.js";

writeFileSync(new URL("../dist/tokens.json", import.meta.url), tokensJson());
