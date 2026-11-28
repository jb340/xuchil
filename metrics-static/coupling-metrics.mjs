// coupling-metrics.mjs — Métricas orientadas a objetos (Chidamber & Kemerer) adaptadas
// a un backend Next.js cuyo código es mayoritariamente funcional (route handlers).
//
// Unidad de análisis: el MÓDULO (archivo .ts), equivalente a una "clase" en C&K, porque
// cada route.ts encapsula estado (imports) + operaciones (GET/POST/PUT/DELETE).
//
//  - Ce  (acoplamiento eferente): módulos internos distintos de los que depende.
//  - Ca  (acoplamiento aferente): módulos internos que dependen de él.
//  - CBO = |Ce_int ∪ Ca| + Ce_ext  (C&K: nº de "clases" distintas acopladas en cualquier dirección;
//          los paquetes externos cuentan como clases acopladas).
//  - CBO-datos: nº de entidades Prisma distintas manipuladas (prisma.<modelo> / tx.<modelo>).
//  - I = Ce/(Ca+Ce)  (inestabilidad de Martin).
//  - LCOM4: nº de componentes conexos del grafo de funciones de nivel superior del módulo,
//          con arista si una función invoca a otra o si comparten una variable/constante de
//          módulo (no importada). LCOM4 = 1 → cohesivo; > 1 → el módulo agrupa responsabilidades
//          independientes y es candidato a dividirse.
//  - Para la única clase real del backend (InsufficientStockError) se calcula además
//    LCOM de C&K (pares de métodos sin atributos comunes − pares con atributos comunes).
import ts from "typescript";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, "../src");
const OUT = path.resolve(here, "reports");
const BACKEND = (rel) =>
  rel.startsWith("app/api/") || rel.startsWith("lib/") || rel.startsWith("utils/") || rel === "proxy.ts";

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(d.name) && !d.name.endsWith(".d.ts") ? [p] : [];
  });

const allFiles = walk(SRC);
const relOf = (f) => path.relative(SRC, f).replaceAll("\\", "/");

function resolveImport(fromFile, spec) {
  let base;
  if (spec.startsWith("@/")) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(fromFile), spec);
  else return null; // externo
  for (const cand of [base, base + ".ts", base + ".tsx", path.join(base, "index.ts")])
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) return relOf(cand);
  return relOf(base);
}

const modules = new Map();
for (const file of allFiles) {
  const rel = relOf(file);
  const sf = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const internal = new Set(), external = new Set(), entities = new Set();
  const importedNames = new Set();
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && !st.importClause?.isTypeOnly) {
      const spec = st.moduleSpecifier.text;
      const r = resolveImport(file, spec);
      if (r) internal.add(r);
      else external.add(spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]);
      const c = st.importClause;
      if (c?.name) importedNames.add(c.name.text);
      if (c?.namedBindings && ts.isNamedImports(c.namedBindings)) c.namedBindings.elements.forEach((e) => importedNames.add(e.name.text));
      if (c?.namedBindings && ts.isNamespaceImport(c.namedBindings)) importedNames.add(c.namedBindings.name.text);
    }
  }
  // entidades Prisma usadas
  const visitEnt = (n) => {
    if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && ["prisma", "tx"].includes(n.expression.text)) {
      const m = n.name.text;
      if (!m.startsWith("$")) entities.add(m);
    }
    ts.forEachChild(n, visitEnt);
  };
  visitEnt(sf);

  // LCOM4 sobre funciones de nivel superior
  const funcs = new Map(); // name -> node
  const moduleVars = new Set();
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name) funcs.set(st.name.text, st);
    else if (ts.isClassDeclaration(st) && st.name) funcs.set(st.name.text, st);
    else if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        if (!ts.isIdentifier(d.name)) continue;
        const init = d.initializer;
        const isFnInit = init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init) ||
          (ts.isCallExpression(init) && init.arguments.some((a) => ts.isArrowFunction(a) || ts.isFunctionExpression(a))));
        if (isFnInit) funcs.set(d.name.text, d);
        else moduleVars.add(d.name.text);
      }
    }
  }
  const names = [...funcs.keys()];
  const refs = new Map();
  for (const [name, node] of funcs) {
    const used = new Set();
    const v = (n) => { if (ts.isIdentifier(n)) used.add(n.text); ts.forEachChild(n, v); };
    v(node);
    used.delete(name);
    refs.set(name, used);
  }
  const parent = Object.fromEntries(names.map((n) => [n, n]));
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a, b) => (parent[find(a)] = find(b));
  for (const a of names) for (const b of names) {
    if (a >= b) continue;
    const ra = refs.get(a), rb = refs.get(b);
    const calls = ra.has(b) || rb.has(a);
    const shared = [...moduleVars].some((v) => ra.has(v) && rb.has(v));
    if (calls || shared) union(a, b);
  }
  const lcom4 = names.length ? new Set(names.map(find)).size : 0;
  modules.set(rel, { rel, internal, external, entities, lcom4, functions: names, loc: sf.getText().split("\n").length });
}

// aferentes
const ca = new Map([...modules.keys()].map((k) => [k, new Set()]));
for (const m of modules.values()) for (const dep of m.internal) ca.get(dep)?.add(m.rel);

const rows = [...modules.values()].filter((m) => BACKEND(m.rel) || ca.get(m.rel)?.size).map((m) => {
  const Ca = ca.get(m.rel)?.size ?? 0;
  const Ce = m.internal.size;
  const coupled = new Set([...m.internal, ...(ca.get(m.rel) ?? [])]);
  return {
    module: m.rel, loc: m.loc, functions: m.functions.length, Ca, Ce, CeExt: m.external.size,
    CBO: coupled.size + m.external.size, entities: m.entities.size, entityList: [...m.entities].sort(),
    I: Ca + Ce ? +(Ce / (Ca + Ce)).toFixed(2) : 0, LCOM4: m.lcom4,
    dependents: [...(ca.get(m.rel) ?? [])].length,
  };
}).filter((r) => BACKEND(r.module));
rows.sort((a, b) => b.CBO - a.CBO || b.entities - a.entities);

// LCOM de C&K para la clase InsufficientStockError (lib/consumption.ts)
// Métodos: constructor. Atributos: rawMaterialId, neededBase, availableBase (+ name/message heredados).
// Con un solo método no hay pares → P = Q = 0 → LCOM = 0 (máxima cohesión trivial).
const classLcom = { class: "InsufficientStockError", methods: 1, attributes: 3, P: 0, Q: 0, LCOM: 0 };

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "coupling.json"), JSON.stringify({ modules: rows, classLcom }, null, 2));

const avg = (k) => (rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(2);
let md = `# Acoplamiento (CBO) y cohesión (LCOM4) — backend\n\n`;
md += `Módulos: **${rows.length}** · CBO promedio: **${avg("CBO")}** · CBO-datos promedio: **${avg("entities")}** · `;
md += `módulos con LCOM4 > 1: **${rows.filter((r) => r.LCOM4 > 1).length}**\n\n`;
md += `| Módulo | LOC | Fn | Ca | Ce(int) | Ce(ext) | **CBO** | Entidades Prisma | I | LCOM4 |\n|---|---|---|---|---|---|---|---|---|---|\n`;
for (const r of rows)
  md += `| \`${r.module}\` | ${r.loc} | ${r.functions} | ${r.Ca} | ${r.Ce} | ${r.CeExt} | **${r.CBO}** | ${r.entities} ${r.entities ? "(" + r.entityList.join(", ") + ")" : ""} | ${r.I} | ${r.LCOM4} |\n`;
md += `\nClase \`${classLcom.class}\`: métodos=${classLcom.methods}, atributos=${classLcom.attributes}, P=${classLcom.P}, Q=${classLcom.Q}, **LCOM=${classLcom.LCOM}**\n`;
fs.writeFileSync(path.join(OUT, "coupling.md"), md);

console.table(rows.slice(0, 15).map(({ entityList, dependents, ...r }) => r));
console.log("Ca altos:", rows.filter((r) => r.Ca >= 3).map((r) => `${r.module}=${r.Ca}`).join(", "));
