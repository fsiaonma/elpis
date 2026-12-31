import { posix } from 'node:path';

export const sourceFile = /\.(?:[cm]?[jt]sx?|vue)$/i;

interface Reference {
  specifier?: string;
  line: number;
}

// Vue 的 walk 接受未声明类型的语法树。只读取直接导入需要的语法节点。
interface SyntaxNode {
  type: string;
  loc?: { start: { line: number } };
  source?: SyntaxNode;
  value?: string;
  decorators?: SyntaxNode[];
  expression?: SyntaxNode;
  body?: { body?: SyntaxNode[] };
  expressions?: unknown[];
  quasis?: { value: { cooked?: string } }[];
  moduleReference?: { expression?: { value?: string } };
  callee?: SyntaxNode;
  name?: string;
  object?: SyntaxNode;
  property?: SyntaxNode;
  meta?: SyntaxNode;
  argument?: SyntaxNode;
  arguments?: SyntaxNode[];
}

function literal(node?: SyntaxNode) {
  if (node?.type === 'StringLiteral') return node.value;
  if (node?.type === 'TemplateLiteral' && node.expressions?.length === 0) return node.quasis?.[0]?.value.cooked;
  return undefined;
}

/** 只在生成或重扫时加载已随 Vue 安装的 SFC 与脚本解析器。 */
export function parseReferences(file: string, text: string, onEntry?: (method: string, path: string | undefined, line: number) => void) {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { babelParse, parse, walk } = require('vue/compiler-sfc') as typeof import('vue/compiler-sfc');
  const references: Reference[] = [];
  let nonRelative = 0;
  function script(content: string, lang: string, firstLine: number) {
    // 只有类型声明文件允许 export const name: T 省略初始值。
    const typescript: ['typescript', { dts: boolean }] = ['typescript', { dts: /\.d\.[cm]?ts$/i.test(file) }];
    const ast = babelParse(content, {
      sourceType: 'unambiguous',
      // JSX 与 TypeScript 的尖括号断言不能在普通 .ts 文件中混用。
      plugins: [
        'decorators-legacy',
        ...(lang.includes('ts') ? [typescript] : []),
        ...(lang.endsWith('x') || lang === 'js' ? ['jsx' as const] : []),
      ],
    });
    walk(ast.program, {
      enter(node: SyntaxNode) {
        if (!node.loc) return;
        const line = firstLine + node.loc.start.line - 1;
        if (onEntry && (node.type === 'ClassDeclaration' || node.type === 'ClassExpression')) {
          const controller = node.decorators?.find(d => d.expression?.callee?.name === 'Controller');
          const part = (d: SyntaxNode) => d.expression?.arguments?.length ? literal(d.expression.arguments[0]) : '';
          const prefix = controller && part(controller);
          for (const member of node.body?.body ?? []) {
            for (const decorator of member.decorators ?? []) {
              const verb = decorator.expression?.callee?.name;
              if (!verb || !/^(Get|Post|Put|Delete|Patch|Options|Head|All)$/.test(verb)) continue;
              const tail = part(decorator);
              const path = prefix === undefined || tail === undefined ? undefined
                : '/' + [prefix,tail].join('/').split('/').filter(Boolean).join('/');
              onEntry(verb.toUpperCase(),path,firstLine + (decorator.loc?.start.line ?? 1) - 1);
            }
          }
        }
        let specifier: string | undefined;
        if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(node.type)) {
          specifier = node.source?.value;
        } else if (node.type === 'TSImportEqualsDeclaration') {
          specifier = node.moduleReference?.expression?.value;
        } else if (node.type === 'TSImportType' || node.type === 'ImportExpression') {
          specifier = literal(node.argument ?? node.source);
          if (!specifier) references.push({ line });
        } else if (node.type === 'CallExpression' || node.type === 'OptionalCallExpression') {
          const loader = node.callee;
          if (onEntry) {
            const method = loader?.type === 'MemberExpression' && ['router','app'].includes(loader.object?.name ?? '')
                ? loader.property?.name : undefined;
            if (method && /^(get|post|put|delete|patch|options|head)$/i.test(method)) {
              onEntry(method.toUpperCase(), literal(node.arguments?.[0]), line);
            }
          }
          if (loader?.type === 'Import' || (loader?.type === 'Identifier' && loader.name === 'require')) {
            specifier = literal(node.arguments?.[0]);
            if (!specifier) references.push({ line });
          } else if (loader?.type === 'MemberExpression') {
            // 不展开 Vite glob 或 Webpack context，避免将模式猜成具体的调用方。
            const { object, property } = loader;
            if ((object?.meta?.name === 'import' && property?.name === 'glob')
              || (object?.name === 'require' && property?.name === 'context')) references.push({ line });
          }
        }
        if (!specifier) return;
        if (/^\.\.?\//.test(specifier)) references.push({ specifier, line });
        else nonRelative++;
      },
    });
  }

  if (file.endsWith('.vue')) {
    const { descriptor, errors } = parse(text, { filename: file, sourceMap: false });
    if (errors.length) throw new Error('Invalid component');
    for (const block of [descriptor.script, descriptor.scriptSetup]) {
      if (!block) continue;
      const lang = block.lang || 'js';
      if (block.src || !/^[jt]sx?$/.test(lang)) throw new Error('Unsupported component script');
      script(block.content, lang, block.loc.start.line);
    }
  } else {
    script(text, posix.extname(file).slice(1), 1);
  }
  return { references, nonRelative };
}

// 只在本次已纳入的文件中匹配相对路径。不调用 Node 模块加载器或应用提供的解析器。
function resolveImport(from: string, specifier: string, files: ReadonlySet<string>) {
  const base = posix.join(posix.dirname(from), specifier);
  if (files.has(base)) return [base];
  const ext = posix.extname(base);
  if (ext === '.js' || ext === '.mjs' || ext === '.cjs' || ext === '.jsx') {
    const stem = base.slice(0, -ext.length);
    const suffixes = ext === '.js' ? ['.ts', '.tsx'] : [ext.replace('j', 't')];
    return suffixes.map(s => stem + s).filter(file => files.has(file));
  }
  const extensions = ['.ts', '.tsx', '.js', '.jsx', '.mts', '.mjs', '.cts', '.cjs', '.vue'];
  const candidates = (stem: string) => extensions.map(s => stem + s).filter(file => files.has(file));
  const direct = candidates(base);
  return direct.length ? direct : candidates(posix.join(base, 'index'));
}

export function directImports(target: string, files: ReadonlySet<string>, references: (file: string) => ReturnType<typeof parseReferences>) {
  const imports: { from: string; line: number; claimId: string }[] = [];
  let dynamic = 0;
  let nonRelative = 0;
  let unresolved = 0;
  const review: { kind: 'dynamic' | 'unresolved'; file: string; line: number }[] = [];
  for (const from of Array.from(files).sort()) {
    const parsed = references(from);
    nonRelative += parsed.nonRelative;
    const lines = new Set<number>();
    for (const { specifier, line } of parsed.references) {
      const candidates = specifier ? resolveImport(from, specifier, files) : [];
      if (candidates.length > 1 && candidates.includes(target)) {
        throw Object.assign(new Error('Ambiguous import'), { code: 'AMBIGUOUS_IMPORT' });
      }
      if (candidates.length !== 1) {
        if (specifier) unresolved++;
        else dynamic++;
        if (review.length < 16) review.push({ kind: specifier ? 'unresolved' : 'dynamic', file: from, line });
        continue;
      }
      if (from === target || candidates[0] !== target) continue;
      lines.add(line);
    }
    for (const line of Array.from(lines).sort((a, b) => a - b)) {
      imports.push({ from, line, claimId: 'dep-' + (imports.length + 1) });
    }
  }
  return { imports, dynamic, nonRelative, unresolved, review };
}
