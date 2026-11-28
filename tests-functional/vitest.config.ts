import { defineConfig } from "vitest/config";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");
const HERE = __dirname;

export default defineConfig({
  resolve: { alias: { "@": SRC } },
  root: ROOT, // raíz del repo para que la cobertura mapee src/ correctamente
  test: {
    environment: "node",
    include: ["tests-functional/unit/**/*.test.ts"],
    setupFiles: [path.join(HERE, "unit/setup.ts")],
    reporters: ["default", ["junit", { outputFile: path.join(HERE, "reports/junit-unit.xml") }], ["json", { outputFile: path.join(HERE, "reports/unit-results.json") }]],
    coverage: {
      provider: "custom",
      customProviderModule: path.join(HERE, "node_modules/@vitest/coverage-v8/dist/index.js"),
      reportsDirectory: path.join(HERE, "reports/coverage"),
      reporter: ["text", "text-summary", "html", "json-summary", "lcov"],
      // Módulos críticos bajo prueba de caja blanca (los de mayor V(G) + seguridad)
      include: [
        "src/app/api/step-executions/**/route.ts",
        "src/app/api/process-runs/[[]id[]]/finish/route.ts",
        "src/app/api/orders/[[]id[]]/status/route.ts",
        "src/app/api/users/route.ts",
        "src/app/api/auth/login/route.ts",
        "src/lib/consumption.ts",
        "src/lib/availability.ts",
        "src/lib/code-sequences.ts",
        "src/lib/session.ts",
        "src/utils/responses.ts",
        "src/proxy.ts",
      ],
    },
  },
});
