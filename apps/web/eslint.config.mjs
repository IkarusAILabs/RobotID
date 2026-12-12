// apps/web lint config: Next's flat configs (core-web-vitals + typescript) plus the
// product-name guard from design_system.md §2A.2 / §9.3.
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const NAME_MESSAGE =
  "Do not hard-code the product name. Use brand.productName from @platform/ui.";
const FORMER_NAME_MESSAGE = "The former provisional name must not appear in UI copy.";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
  {
    // The Node.js entry file is plain CommonJS run directly by Node, not part of the Next build.
    files: ["server.js"],
    languageOptions: {
      sourceType: "commonjs",
      globals: { require: "readonly", process: "readonly", console: "readonly", __dirname: "readonly" },
    },
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  {
    files: ["**/*.{ts,tsx,js,jsx,mjs}"],
    ignores: ["e2e/**", "e2e-integration/**", "**/*.test.{ts,tsx}", "eslint.config.mjs"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "Literal[value=/RobotID|ROBOTID/]", message: NAME_MESSAGE },
        { selector: "TemplateElement[value.raw=/RobotID|ROBOTID/]", message: NAME_MESSAGE },
        { selector: "JSXText[value=/RobotID|ROBOTID/]", message: NAME_MESSAGE },
        { selector: "Literal[value=/DEFENDER/]", message: FORMER_NAME_MESSAGE },
        { selector: "TemplateElement[value.raw=/DEFENDER/]", message: FORMER_NAME_MESSAGE },
        { selector: "JSXText[value=/DEFENDER/]", message: FORMER_NAME_MESSAGE },
      ],
    },
  },
]);
