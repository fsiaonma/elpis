import { posix } from 'node:path';

export const sourceFile = /\.(?:[cm]?[jt]sx?|vue)$/i;

interface Reference {
  specifier: string;
  line: number;
}

// Vue 的 walk 接受未声明类型的语法树。只读取直接导入需要的语法节点。
interface SyntaxNode {
  type: string;
  loc?: { start: { line: number } };
  source?: { value?: string };
  moduleReference?: { expression?: { value?: string } };
  callee?: { type: string; name?: string };
  arguments?: { type: string; value?: string }[];
}

/** 只在主动生成时加载已随 Vue 安装的 SFC 与脚本解析器。 */
export function parseReferences(file: string, text: string): Reference[] {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { babelParse, parse, walk } = require('vue/compiler-sfc') as typeof import('vue/compiler-sfc');
  const references: Reference[] = [];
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
        let specifier: string | undefined;
        if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(node.type)) {
          specifier = node.source?.value;
        } else if (node.type === 'TSImportEqualsDeclaration') {
          specifier = node.moduleReference?.expression?.value;
        } else if (node.type === 'CallExpression' && node.callee?.type === 'Identifier'
          && node.callee.name === 'require' && node.arguments?.length === 1 && node.arguments[0].type === 'StringLiteral') {
          specifier = node.arguments[0].value;
        }
        if (specifier && /^\.\.?\//.test(specifier) && node.loc) {
          references.push({ specifier, line: firstLine + node.loc.start.line - 1 });
        }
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
  return references;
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

export function directImports(target: string, files: ReadonlySet<string>, references: (file: string) => Reference[]) {
  const imports: { from: string; line: number; claimId: string }[] = [];
  for (const from of Array.from(files).sort()) {
    const lines = new Set<number>();
    for (const { specifier, line } of references(from)) {
      const candidates = resolveImport(from, specifier, files);
      if (from === target || !candidates.includes(target)) continue;
      if (candidates.length > 1) throw Object.assign(new Error('Ambiguous import'), { code: 'AMBIGUOUS_IMPORT' });
      lines.add(line);
    }
    for (const line of Array.from(lines).sort((a, b) => a - b)) {
      imports.push({ from, line, claimId: 'dep-' + (imports.length + 1) });
    }
  }
  return imports;
}
