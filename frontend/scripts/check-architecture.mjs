import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { resolve, join, relative, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const frontend = fileURLToPath(new URL('../', import.meta.url));
const root = join(frontend, 'src');
const shared = resolve(frontend, '../shared');
const walk = (directory) =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? walk(join(directory, entry.name))
      : [join(directory, entry.name)],
  );
const files = [...walk(root), ...walk(shared)].filter(
  (file) => /\.[jt]sx?$/.test(file) && !file.endsWith('.test.ts'),
);
const fileSet = new Set(files);
const graph = new Map();
const violations = [];
const label = (file) =>
  relative(resolve(frontend, '..'), file).replaceAll('\\', '/');
function targetOf(file, specifier) {
  const path = specifier.startsWith('@/')
    ? join(root, specifier.slice(2))
    : specifier.startsWith('.')
      ? resolve(dirname(file), specifier)
      : null;
  if (!path) return null;
  return (
    [
      path,
      ...['.ts', '.tsx', '.js', '.jsx', '.json', '.css'].map(
        (ext) => path + ext,
      ),
      join(path, 'index.ts'),
      join(path, 'index.tsx'),
    ].find(
      (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
    ) ?? null
  );
}
for (const file of files) {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const owner = relative(root, file).replaceAll('\\', '/');
  const dependencies = new Set();
  const check = (specifier, typeOnly) => {
    const target = targetOf(file, specifier);
    const destination = target
      ? relative(root, target).replaceAll('\\', '/')
      : specifier;
    const uiPackage = /^(?:react(?:\/|$)|react-dom(?:\/|$)|next(?:\/|$))/.test(
      specifier,
    );
    if (
      owner.startsWith('domain/') &&
      (uiPackage || /^(features|components|shell)\//.test(destination))
    )
      violations.push(
        `${label(file)}: domain imports presentation ${specifier}`,
      );
    if (
      owner.startsWith('domain/') &&
      !typeOnly &&
      destination.startsWith('local-db/')
    )
      violations.push(
        `${label(file)}: pure domain imports runtime storage ${specifier}`,
      );
    if (
      /^(lib|local-db)\//.test(owner) &&
      ((!typeOnly && uiPackage) ||
        target?.endsWith('.tsx') ||
        destination.startsWith('features/'))
    )
      violations.push(
        `${label(file)}: infrastructure imports presentation ${specifier}`,
      );
    const feature = owner.match(/^features\/([^/]+)\//)?.[1];
    const other = destination.match(/^features\/([^/]+)\/(.+)$/);
    if (feature && other && feature !== other[1] && other[2].includes('/'))
      violations.push(
        `${label(file)}: cross-feature private import ${specifier}`,
      );
    if (
      file.startsWith(shared + sep) &&
      (uiPackage || target?.startsWith(root + sep))
    )
      violations.push(
        `${label(file)}: shared GIS contract imports application runtime ${specifier}`,
      );
    if (!typeOnly && target && fileSet.has(target)) dependencies.add(target);
  };
  const visit = (node) => {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      const named = clause?.namedBindings;
      const typeOnly =
        !!clause?.isTypeOnly ||
        !!(
          named &&
          ts.isNamedImports(named) &&
          !clause.name &&
          named.elements.every((item) => item.isTypeOnly)
        );
      check(node.moduleSpecifier.text, typeOnly);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const typeOnly =
        node.isTypeOnly ||
        !!(
          node.exportClause &&
          ts.isNamedExports(node.exportClause) &&
          node.exportClause.elements.every((item) => item.isTypeOnly)
        );
      check(node.moduleSpecifier.text, typeOnly);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      check(node.arguments[0].text, false);
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteralLike(node.argument.literal)
    ) {
      check(node.argument.literal.text, true);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  graph.set(file, dependencies);
}
const visited = new Set(),
  active = new Set(),
  stack = [];
function visit(file) {
  if (active.has(file)) {
    violations.push(
      'Runtime import cycle: ' +
        [...stack.slice(stack.indexOf(file)), file].map(label).join(' -> '),
    );
    return;
  }
  if (visited.has(file)) return;
  active.add(file);
  stack.push(file);
  for (const dependency of graph.get(file) ?? []) visit(dependency);
  stack.pop();
  active.delete(file);
  visited.add(file);
}
for (const file of files) visit(file);
if (violations.length) {
  console.error(violations.join('\n'));
  process.exitCode = 1;
} else
  console.log(
    `Architecture: ${files.length} production modules, boundaries and runtime imports PASS.`,
  );
