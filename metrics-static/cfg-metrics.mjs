// cfg-metrics.mjs — Complejidad ciclomática de McCabe por construcción explícita del
// Grafo de Flujo de Control (CFG) usando la API del compilador de TypeScript.
//
// Para cada función del backend (src/app/api, src/lib, src/proxy.ts, src/utils) se construye
// el CFG y se reporta:  N (nodos), E (aristas), P (componentes conexos = 1),
//                       V(G) = E − N + 2P   y   V(G) = π + 1  (π = nodos predicado).
// Ambas fórmulas deben coincidir; el script lo verifica (columna "ok").
//
// Política de nodos predicado (igual a la regla `complexity` de ESLint):
//   if, ?:, case (no default), for/for-in/for-of/while/do, catch,
//   &&, ||, ??, &&=, ||=, ??=, encadenamiento opcional ?. y valores por defecto de parámetros.
// Las funciones anidadas (callbacks) se miden como funciones independientes.
//
// Uso:  node cfg-metrics.mjs            → reports/complexity.json, reports/complexity.md,
//                                          reports/cfg/*.md (diagramas Mermaid del Top-3)
import ts from "typescript";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, "../src");
const OUT = path.resolve(here, "reports");
const BACKEND = (rel) =>
  rel.startsWith("app/api/") || rel.startsWith("lib/") || rel.startsWith("utils/") || rel === "proxy.ts";

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return walk(p);
    return /\.(ts|tsx)$/.test(d.name) && !d.name.endsWith(".d.ts") ? [p] : [];
  });
}

// ---------------------------------------------------------------- CFG builder
class Graph {
  constructor(sf) {
    this.sf = sf;
    this.nodes = [];
    this.edges = [];
    this.predicates = [];
    this.entry = this.add("start", "INICIO");
    this.exit = this.add("end", "FIN");
  }
  add(kind, label, node) {
    const id = this.nodes.length;
    const line = node ? this.sf.getLineAndCharacterOfPosition(node.getStart(this.sf)).line + 1 : null;
    this.nodes.push({ id, kind, label, line });
    if (kind === "pred") this.predicates.push({ id, line, label });
    return id;
  }
  link(froms, to, label) {
    for (const f of froms) this.edges.push({ from: f, to, label });
  }
}

const isFn = (n) =>
  ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) ||
  ts.isMethodDeclaration(n) || ts.isConstructorDeclaration(n) || ts.isGetAccessor(n) || ts.isSetAccessor(n);

const snippet = (sf, node, max = 38) =>
  node.getText(sf).replace(/\s+/g, " ").replace(/["`]/g, "'").slice(0, max);

/** Recorre una expresión (sin entrar a funciones anidadas) y agrega nodos predicado
 *  en orden de evaluación. Devuelve los nodos "salida" de la expresión. */
function exprFlow(g, expr, preds) {
  if (!expr) return preds;
  let cur = preds;
  const visit = (n) => {
    if (isFn(n)) return; // callback: se mide aparte
    if (ts.isBinaryExpression(n)) {
      const op = n.operatorToken.kind;
      const shortCircuit = [
        ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken,
        ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken,
      ].includes(op);
      if (shortCircuit) {
        visit(n.left);
        const d = g.add("pred", `${ts.tokenToString(op)} : ${snippet(g.sf, n.left, 28)}`, n);
        g.link(cur, d);
        const r = g.add("stmt", `eval: ${snippet(g.sf, n.right, 28)}`, n.right);
        g.link([d], r, "evalúa");
        cur = [r];
        visit(n.right);
        const j = g.add("join", "", n);
        g.link(cur, j);
        g.link([d], j, "corto");
        cur = [j];
        return;
      }
    }
    if (ts.isConditionalExpression(n)) {
      visit(n.condition);
      const d = g.add("pred", `?: ${snippet(g.sf, n.condition, 30)}`, n);
      g.link(cur, d);
      const t = g.add("stmt", snippet(g.sf, n.whenTrue, 28), n.whenTrue);
      g.link([d], t, "V");
      cur = [t];
      visit(n.whenTrue);
      const tEnd = cur;
      const f = g.add("stmt", snippet(g.sf, n.whenFalse, 28), n.whenFalse);
      g.link([d], f, "F");
      cur = [f];
      visit(n.whenFalse);
      const j = g.add("join", "", n);
      g.link([...tEnd, ...cur], j);
      cur = [j];
      return;
    }
    if ((ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) || ts.isCallExpression(n)) && n.questionDotToken) {
      ts.forEachChild(n, visit);
      const d = g.add("pred", `?. ${snippet(g.sf, n, 30)}`, n);
      g.link(cur, d);
      const r = g.add("stmt", "acceso definido", n);
      g.link([d], r, "≠null");
      const j = g.add("join", "", n);
      g.link([r], j);
      g.link([d], j, "null");
      cur = [j];
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(expr);
  return cur;
}

/** Construye el flujo de una sentencia. ctx = { breakTargets, continueTargets } (pilas). */
function stmtFlow(g, s, preds, ctx) {
  if (!s || preds.length === 0) return preds; // código inalcanzable
  const K = ts.SyntaxKind;
  switch (s.kind) {
    case K.Block:
      return s.statements.reduce((p, st) => stmtFlow(g, st, p, ctx), preds);
    case K.IfStatement: {
      let cur = exprFlow(g, s.expression, preds);
      const d = g.add("pred", `if ${snippet(g.sf, s.expression)}`, s);
      g.link(cur, d);
      const thenStart = g.add("stmt", "then", s.thenStatement);
      g.link([d], thenStart, "V");
      const thenOut = stmtFlow(g, s.thenStatement, [thenStart], ctx);
      let elseOut;
      if (s.elseStatement) {
        const elseStart = g.add("stmt", "else", s.elseStatement);
        g.link([d], elseStart, "F");
        elseOut = stmtFlow(g, s.elseStatement, [elseStart], ctx);
      } else elseOut = [d];
      const out = [...thenOut, ...elseOut];
      if (out.length === 0) return [];
      const j = g.add("join", "", s);
      // la arista F directa (sin else) se etiqueta
      for (const o of thenOut) g.link([o], j);
      for (const o of elseOut) g.link([o], j, s.elseStatement ? undefined : "F");
      return [j];
    }
    case K.SwitchStatement: {
      let cur = exprFlow(g, s.expression, preds);
      const sw = g.add("stmt", `switch ${snippet(g.sf, s.expression, 25)}`, s);
      g.link(cur, sw);
      const exit = g.add("join", "fin switch", s);
      const brk = { kind: "switch", target: exit, sources: [] };
      ctx.breaks.push(brk);
      let testPred = [sw];
      let fallthrough = [];
      let defaultClause = null;
      for (const clause of s.caseBlock.clauses) {
        if (ts.isDefaultClause(clause)) { defaultClause = clause; continue; }
      }
      // Cadena de pruebas case; el default se evalúa al final (semántica JS)
      const bodies = [];
      for (const clause of s.caseBlock.clauses) {
        if (ts.isDefaultClause(clause)) { bodies.push({ clause, start: null }); continue; }
        const d = g.add("pred", `case ${snippet(g.sf, clause.expression, 25)}`, clause);
        g.link(testPred, d);
        const start = g.add("stmt", `cuerpo case ${snippet(g.sf, clause.expression, 20)}`, clause);
        g.link([d], start, "V");
        bodies.push({ clause, start });
        testPred = [d];
      }
      let defaultStart = null;
      if (defaultClause) {
        defaultStart = g.add("stmt", "default", defaultClause);
        g.link(testPred, defaultStart, "F");
      }
      for (const b of bodies) {
        const start = b.start ?? defaultStart;
        g.link(fallthrough, start); // caída sin break
        fallthrough = b.clause.statements.reduce((p, st) => stmtFlow(g, st, p, ctx), [start]);
      }
      ctx.breaks.pop();
      const ins = [...fallthrough, ...brk.sources, ...(defaultClause ? [] : testPred)];
      for (const i of ins) g.link([i], exit, !defaultClause && testPred.includes(i) ? "F" : undefined);
      return ins.length ? [exit] : [];
    }
    case K.ForStatement: case K.ForOfStatement: case K.ForInStatement: case K.WhileStatement: case K.DoStatement: {
      let cur = preds;
      if (s.kind === K.ForStatement && s.initializer) cur = exprFlow(g, s.initializer, cur);
      if (s.kind === K.ForOfStatement || s.kind === K.ForInStatement) cur = exprFlow(g, s.expression, cur);
      const label = s.kind === K.ForOfStatement ? `for…of ${snippet(g.sf, s.expression, 26)}`
        : s.kind === K.ForInStatement ? `for…in` : s.kind === K.WhileStatement ? `while ${snippet(g.sf, s.expression, 26)}`
        : s.kind === K.DoStatement ? `do…while` : `for ${snippet(g.sf, s.condition ?? s, 26)}`;
      const exit = g.add("join", "fin ciclo", s);
      const head = g.add("pred", label, s);
      const brk = { kind: "loop", target: exit, sources: [], cont: head, contSources: [] };
      ctx.breaks.push(brk);
      const bodyStart = g.add("stmt", "cuerpo ciclo", s.statement);
      if (s.kind === K.DoStatement) {
        g.link(cur, bodyStart);
        const bodyOut = stmtFlow(g, s.statement, [bodyStart], ctx);
        g.link([...bodyOut, ...brk.contSources], head);
        g.link([head], bodyStart, "V");
      } else {
        g.link(cur, head);
        g.link([head], bodyStart, "V");
        let bodyOut = stmtFlow(g, s.statement, [bodyStart], ctx);
        if (s.kind === K.ForStatement && s.incrementor) bodyOut = exprFlow(g, s.incrementor, bodyOut);
        g.link([...bodyOut, ...brk.contSources], head);
      }
      ctx.breaks.pop();
      g.link([head], exit, "F");
      g.link(brk.sources, exit);
      return [exit];
    }
    case K.BreakStatement: {
      const t = [...ctx.breaks].reverse().find(() => true);
      if (t) t.sources.push(...preds);
      return [];
    }
    case K.ContinueStatement: {
      const t = [...ctx.breaks].reverse().find((b) => b.kind === "loop");
      if (t) t.contSources.push(...preds);
      return [];
    }
    case K.ReturnStatement: case K.ThrowStatement: {
      const cur = exprFlow(g, s.expression, preds);
      const n = g.add("stmt", `${s.kind === K.ReturnStatement ? "return" : "throw"} ${s.expression ? snippet(g.sf, s.expression, 26) : ""}`, s);
      g.link(cur, n);
      g.link([n], g.exit);
      return [];
    }
    case K.TryStatement: {
      // Modelo estándar de McCabe para manejo de excepciones: un único nodo predicado
      // "¿se lanzó excepción en el try?" que bifurca entre el cuerpo normal y el catch.
      let out;
      if (s.catchClause) {
        const d = g.add("pred", `try/catch ${s.catchClause.variableDeclaration ? snippet(g.sf, s.catchClause.variableDeclaration, 20) : ""}`, s.catchClause);
        g.link(preds, d);
        const tryStart = g.add("stmt", "try", s);
        g.link([d], tryStart, "sin excepción");
        const tryOut = stmtFlow(g, s.tryBlock, [tryStart], ctx);
        const cStart = g.add("stmt", "bloque catch", s.catchClause);
        g.link([d], cStart, "excepción");
        const catchOut = stmtFlow(g, s.catchClause.block, [cStart], ctx);
        out = [...tryOut, ...catchOut];
        if (out.length) {
          const j = g.add("join", "fin try", s);
          g.link(out, j);
          out = [j];
        }
      } else {
        const tryStart = g.add("stmt", "try", s);
        g.link(preds, tryStart);
        out = stmtFlow(g, s.tryBlock, [tryStart], ctx);
      }
      if (s.finallyBlock) out = stmtFlow(g, s.finallyBlock, out, ctx);
      return out;
    }
    case K.LabeledStatement:
      return stmtFlow(g, s.statement, preds, ctx);
    case K.FunctionDeclaration: case K.ClassDeclaration: case K.InterfaceDeclaration: case K.TypeAliasDeclaration:
      return preds;
    default: {
      // Sentencia simple (expresión, declaración de variable, etc.)
      const n = g.add("stmt", snippet(g.sf, s, 34), s);
      g.link(preds, n);
      return exprFlow(g, s, [n]);
    }
  }
}

/** Fusiona nodos secuenciales (A→B, A con una sola salida y B con una sola entrada).
 *  No altera E − N (cada fusión elimina 1 nodo y 1 arista). */
function compact(g) {
  // eliminar nodos de unión huérfanos (p. ej. fin de un switch cuyos case retornan todos)
  const touched = new Set(g.edges.flatMap((e) => [e.from, e.to]));
  g.nodes = g.nodes.filter((n) => touched.has(n.id) || n.kind === "start");
  let changed = true;
  while (changed) {
    changed = false;
    const out = new Map(), inn = new Map();
    g.nodes.forEach((n) => { out.set(n.id, []); inn.set(n.id, []); });
    g.edges.forEach((e, i) => { out.get(e.from).push(i); inn.get(e.to).push(i); });
    for (const e of g.edges) {
      const a = g.nodes.find((n) => n.id === e.from), b = g.nodes.find((n) => n.id === e.to);
      if (!a || !b || a.id === b.id) continue;
      if (["pred", "start", "end"].includes(a.kind) || ["pred", "start", "end"].includes(b.kind)) continue;
      if (out.get(a.id).length !== 1 || inn.get(b.id).length !== 1) continue;
      // fusionar b dentro de a
      a.label = [a.label, b.label].filter(Boolean).join(" ; ").slice(0, 60);
      a.kind = "stmt";
      g.edges = g.edges.filter((x) => x !== e).map((x) => (x.from === b.id ? { ...x, from: a.id } : x));
      g.nodes = g.nodes.filter((n) => n.id !== b.id);
      changed = true;
      break;
    }
  }
}

function analyzeFunction(sf, fn, name) {
  const g = new Graph(sf);
  let cur = [g.entry];
  // valores por defecto de parámetros (AssignmentPattern en ESLint)
  for (const p of fn.parameters ?? []) {
    const defaults = [];
    const collect = (b) => {
      if (b.initializer) defaults.push(b);
      if (ts.isObjectBindingPattern(b.name ?? b) || ts.isArrayBindingPattern(b.name ?? b))
        (b.name ?? b).elements.forEach((el) => ts.isBindingElement(el) && collect(el));
    };
    collect(p);
    for (const b of defaults) {
      const d = g.add("pred", `default ${snippet(sf, b, 28)}`, b);
      g.link(cur, d);
      const a = g.add("stmt", "asigna default", b);
      g.link([d], a, "undefined");
      const j = g.add("join", "", b);
      g.link([a], j);
      g.link([d], j, "definido");
      cur = [j];
    }
  }
  const ctx = { breaks: [] };
  let out;
  if (fn.body && ts.isBlock(fn.body)) out = stmtFlow(g, fn.body, cur, ctx);
  else {
    // arrow con cuerpo expresión
    const n = g.add("stmt", `=> ${snippet(sf, fn.body, 30)}`, fn.body);
    g.link(cur, n);
    out = exprFlow(g, fn.body, [n]);
  }
  g.link(out, g.exit);
  compact(g);
  const N = g.nodes.length, E = g.edges.length, P = 1;
  const pi = g.nodes.filter((n) => n.kind === "pred").length;
  const line = sf.getLineAndCharacterOfPosition(fn.getStart(sf)).line + 1;
  return { name, line, N, E, P, vEdges: E - N + 2 * P, predicates: pi, vPred: pi + 1, graph: g };
}

function fnName(fn, sf) {
  if (fn.name) return fn.name.getText(sf);
  let p = fn.parent;
  if (ts.isVariableDeclaration(p)) return p.name.getText(sf);
  if (ts.isPropertyAssignment(p)) return p.name.getText(sf);
  if (ts.isCallExpression(p)) {
    const callee = p.expression.getText(sf).split("(")[0].slice(-30);
    return `callback de ${callee}()`;
  }
  return "<anónima>";
}

const results = [];
for (const file of walk(SRC)) {
  const rel = path.relative(SRC, file).replaceAll("\\", "/");
  if (!BACKEND(rel)) continue;
  const sf = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const stack = [];
  const visit = (n) => {
    if (isFn(n) && n.body) {
      const own = fnName(n, sf);
      const name = stack.length ? `${stack.at(-1)} › ${own}` : own;
      results.push({ file: rel, ...analyzeFunction(sf, n, name) });
      stack.push(name);
      ts.forEachChild(n, visit);
      stack.pop();
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}

results.sort((a, b) => b.vPred - a.vPred);
fs.mkdirSync(path.join(OUT, "cfg"), { recursive: true });

const plain = results.map(({ graph, ...r }) => ({ ...r, ok: r.vEdges === r.vPred }));
fs.writeFileSync(path.join(OUT, "complexity.json"), JSON.stringify(plain, null, 2));

const risk = (v) => (v <= 10 ? "Bajo" : v <= 20 ? "Moderado" : v <= 40 ? "Alto" : "Muy alto");
const avg = plain.reduce((s, r) => s + r.vPred, 0) / plain.length;
let md = `# Complejidad ciclomática del backend (CFG explícito)\n\n`;
md += `Funciones analizadas: **${plain.length}** · V(G) promedio: **${avg.toFixed(2)}** · `;
md += `máximo: **${plain[0].vPred}** · funciones con V(G) > 10: **${plain.filter((r) => r.vPred > 10).length}** · `;
md += `consistencia E−N+2P = π+1 en **${plain.filter((r) => r.ok).length}/${plain.length}** funciones.\n\n`;
md += `| # | Archivo | Función | Línea | N | E | π | V(G)=E−N+2P | V(G)=π+1 | Riesgo |\n|---|---|---|---|---|---|---|---|---|---|\n`;
plain.forEach((r, i) => {
  md += `| ${i + 1} | \`${r.file}\` | \`${r.name}\` | ${r.line} | ${r.N} | ${r.E} | ${r.predicates} | ${r.vEdges} | ${r.vPred} | ${risk(r.vPred)} |\n`;
});
fs.writeFileSync(path.join(OUT, "complexity.md"), md);

// Diagramas + tabla de predicados de las 3 funciones más densas
const top = results.slice(0, 3);
top.forEach((r, i) => {
  const g = r.graph;
  const esc = (s) => (s || "").replace(/[\[\]{}()<>|#;"]/g, " ").replace(/\s+/g, " ").trim();
  let m = "flowchart TD\n";
  for (const n of g.nodes) {
    const txt = esc(`${n.line ? "L" + n.line + ": " : ""}${n.label}`) || "•";
    if (n.kind === "pred") m += `  n${n.id}{"${txt}"}\n`;
    else if (n.kind === "start" || n.kind === "end") m += `  n${n.id}(["${txt}"])\n`;
    else if (n.kind === "join" && !n.label) m += `  n${n.id}(("•"))\n`;
    else m += `  n${n.id}["${txt}"]\n`;
  }
  for (const e of g.edges) m += `  n${e.from} -->${e.label ? `|${esc(e.label)}|` : ""} n${e.to}\n`;
  m += "  classDef p fill:#fde68a,stroke:#b45309;\n";
  m += `  class ${g.nodes.filter((n) => n.kind === "pred").map((n) => "n" + n.id).join(",")} p;\n`;
  const preds = g.nodes.filter((n) => n.kind === "pred").sort((a, b) => a.line - b.line);
  let doc = `# CFG ${i + 1}: \`${r.name}\` — \`src/${r.file}\` (línea ${r.line})\n\n`;
  doc += `| Métrica | Valor |\n|---|---|\n| Nodos N | ${r.N} |\n| Aristas E | ${r.E} |\n| Componentes P | ${r.P} |\n`;
  doc += `| **V(G) = E − N + 2P** | ${r.E} − ${r.N} + 2·${r.P} = **${r.vEdges}** |\n| Nodos predicado π | ${r.predicates} |\n| **V(G) = π + 1** | ${r.predicates} + 1 = **${r.vPred}** |\n\n`;
  doc += `## Nodos predicado\n\n| # | Línea | Decisión |\n|---|---|---|\n`;
  preds.forEach((p, k) => (doc += `| P${k + 1} | ${p.line} | \`${p.label.replace(/\|/g, "\\|")}\` |\n`));
  doc += `\n## Grafo de flujo de control (nodos secuenciales fusionados; rombos = predicados)\n\n\`\`\`mermaid\n${m}\`\`\`\n`;
  fs.writeFileSync(path.join(OUT, "cfg", `top${i + 1}.md`), doc);
});

console.table(plain.slice(0, 12).map(({ file, name, N, E, predicates, vEdges, vPred, ok }) => ({ file, name, N, E, π: predicates, vEdges, vPred, ok })));
console.log(`avg V(G)=${avg.toFixed(2)}  funciones=${plain.length}  inconsistencias=${plain.filter((r) => !r.ok).length}`);
