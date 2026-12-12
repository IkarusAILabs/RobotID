// packages/ui lint config: the shared root config plus the product-name guard
// (design_system.md §2A.2 / §9.3: the product name lives only in the brand token).
import root from "../../eslint.config.mjs";

const NAME_MESSAGE =
  "Do not hard-code the product name. Use brand.productName from src/tokens/brand.ts.";
const FORMER_NAME_MESSAGE = "The former provisional name must not appear in UI copy.";

export default [
  ...root,
  {
    files: ["**/*.{ts,tsx,js,mjs}"],
    ignores: ["**/brand.ts", "tests/**", "**/*.test.{ts,tsx}", "eslint.config.mjs"],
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
];
