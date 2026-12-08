import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // As telas buscam dados em useEffect (padrão de cliente deste projeto); a regra abaixo,
    // nova no React Compiler, acusa esse padrão sem haver problema real.
    rules: { "react-hooks/set-state-in-effect": "off" },
  },
  {
    // O ponto de entrada do container carrega o servidor CommonJS gerado pelo Next.
    files: ["servidor.js"],
    languageOptions: { sourceType: "commonjs" },
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    "backend/**",
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
