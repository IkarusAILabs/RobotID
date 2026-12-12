// Shared ESLint config for packages and tools. apps/web extends it with Next rules.
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/node_modules/**", "**/.next/**", "**/dist/**", "**/coverage/**", "supabase/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
);
