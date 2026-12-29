import { writeFile } from 'node:fs/promises';
import { canvas, colors } from './isometric.mjs';
import { figures } from './flows.mjs';

const ink = '#eff5ff',
  muted = '#b2c1d7',
  sub = '#8a9ebc',
  rule = '#29364b';
const number = (n) => String(n).padStart(2, '0');

// Wrap between words and Chinese characters. Keep closing punctuation on its line.
function wrap(value, limit) {
  const lines = [];
  let line = '',
    used = 0;
  const measure = (str) => Array.from(str).reduce((size, c) => size + (/^[\x00-\x7F]$/.test(c) ? 0.61 : 1), 0);
  // Balance short final lines, favouring natural breaks in prose.
  const total = measure(value);
  const target = Math.min(limit, total / Math.ceil(total / limit) + 1);
  const breaks = Array.from(value.matchAll(/[。，]/g), (m) => m.index + 1)
    .map((i) => [value.slice(0, i).trim(), value.slice(i).trim()])
    .filter((parts) => parts.every((t) => t.length && measure(t) <= limit))
    .sort((a, b) => Math.abs(measure(a[0]) - target) - Math.abs(measure(b[0]) - target));
  if (total > limit && breaks.length) return breaks[0];
  for (const word of value.match(/[a-zA-Z0-9_.:/#?{}$*<>-]+|./gu)) {
    const units = measure(word);
    if (
      line &&
      (used + units > limit ||
        (used >= target - 3 && /[。，]$/.test(line) && total - used > 4) ||
        (used >= target && total - used <= limit && total > limit)) &&
      !'。，、）,'.includes(word)
    ) {
      lines.push(line.trim());
      line = '';
      used = 0;
    }
    line += word;
    used += units;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function illustration(figure, index, mobile) {
  const width = mobile ? 380 : 1320;
  const gap = mobile ? 19 : 60;
  // Place rows first so portrait text controls the intrinsic image size.
  let y = mobile ? 82 : 124;
  const queue = [];
  const place = (height, draw) => {
    const top = y;
    queue.push(() => draw(top));
    y += height;
  };
  const description = [];
  function layout() {
    if (figure.type === 'sequence') return sequence();
    if (figure.type === 'mapping') return mapping();
    if (figure.type === 'stack') return stack();
    for (const [i, row] of figure.rows.entries()) {
      switch (row.type) {
        case 'section':
          place(mobile ? 55 : 75, (top) => {
            const base = top + (mobile ? 33 : 46);
            label(gap, base, row.title, mobile ? 17 : 24, ink, 600);
            stroke(
              [
                [gap, top + 3],
                [width - gap, top + 3],
              ],
              rule,
            );
          });
          break;
        case 'note': {
          const lines = row.lines.flatMap((line) => wrap(line, mobile ? 21 : 60));
          place(30 + lines.length * (mobile ? 23 : 33), (top) => {
            stroke(
              [
                [gap, top + 5],
                [width - gap, top + 5],
              ],
              rule,
            );
            lines.forEach((line, j) =>
              label(gap, top + (mobile ? 31 : 42) + j * (mobile ? 23 : 33), line, mobile ? 15 : 19, muted),
            );
          });
          break;
        }
        case 'join':
        case 'fork': {
          const merge = row.type === 'join';
          const count = figure.rows[i + (merge ? -1 : 1)].nodes.length;
          place(mobile ? 36 : 60, (top) => branch(count, merge, top));
          break;
        }
        default:
          row.nodes.forEach((n) => description.push([n.title, n.code, ...n.lines].join(' ')));
          if (mobile) portrait(row.nodes, row.type);
          else landscape(row.nodes, row.type);
      }
    }
  }
  function arrow(x1, y1, x2, y2, color) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const l = mobile ? 5 : 8;
    stroke(
      [
        [x1, y1],
        [x2, y2],
      ],
      color,
      mobile ? 1.35 : 1.8,
    );
    const tip = (v) => [x2 - l * Math.cos(a + v), y2 - l * Math.sin(a + v)];
    stroke([tip(0.55), [x2, y2], tip(-0.55)], color, mobile ? 1.35 : 1.8);
  }
  function branch(count, merge, top) {
    if (mobile) {
      const caption = merge ? '汇合' : '分支';
      stroke(
        [
          [gap, top + 16],
          [139, top + 16],
        ],
        rule,
      );
      stroke(
        [
          [241, top + 16],
          [361, top + 16],
        ],
        rule,
      );
      label(202, top + 21, caption, 14, sub, 500, false, 0, 'middle');
      const a = top + (merge ? 6 : 26),
        b = top + (merge ? 26 : 6);
      path('M155 ' + a + 'V' + (top + 16) + 'H173V' + a + ' M164 ' + (top + 16) + 'V' + b, colors[1][0], 1.6);
      return;
    }
    const mid = width / 2,
      step = 1200 / count;
    const a = top + 5,
      b = top + 55,
      half = (a + b) / 2;
    const xs = Array.from({ length: count }, (_, k) => mid + (k - (count - 1) / 2) * step);
    const c = '#849fd1';
    stroke(
      [
        [xs[0], half],
        [xs.at(-1), half],
      ],
      c,
      1.5,
    );
    for (const x of xs) {
      if (merge) {
        stroke(
          [
            [x, a],
            [x, half],
          ],
          c,
          1.5,
        );
        dot(x, a, 2.5, c);
      } else arrow(x, half, x, b, c);
    }
    if (merge) arrow(mid, half, mid, b, c);
    else {
      stroke(
        [
          [mid, a],
          [mid, half],
        ],
        c,
        1.5,
      );
      dot(mid, a, 2.5, c);
    }
  }
  function landscape(nodes, type) {
    const count = nodes.length;
    if (count === 1) {
      const [n] = nodes;
      const lines = n.lines.flatMap((t) => wrap(t, 34));
      const height = Math.max(210, 128 + lines.length * 34);
      place(height, (top) => {
        const cy = top + height / 2;
        field(280, cy, 315, 139);
        model(n.art, n.color, 274, cy, 0.88);
        const [a, b] = colors[n.color];
        stroke(
          [
            [453, cy],
            [493, cy],
            [527, cy - 32],
            [563, cy - 32],
          ],
          a,
          1.4,
        );
        spark(453, cy, n.color);
        dot(563, cy - 32, 3, a);
        const base = cy - (lines.length * 34 + 42) / 2 + 10;
        label(590, base, n.title, 28, ink, 600);
        label(590, base + 41, n.code, 21, b, 400, true);
        lines.forEach((t, j) => label(590, base + 82 + j * 34, t, 20, muted));
      });
      return;
    }
    const step = 1200 / count;
    const r = count === 2 ? 182 : count === 3 ? 139 : 104;
    const lines = nodes.map((n) => n.lines.flatMap((line) => wrap(line, (step - 35) / 20)));
    const height = 2 * r * 0.49 + 166 + Math.max(...lines.map((l) => l.length)) * 33;
    const loop = type === 'loop';
    place(height + (loop ? 62 : 0), (top) => {
      const cy = top + r * 0.49 + 16;
      field(660, cy, 795, r * 0.88);
      nodes.forEach((n, k) => {
        const x = 60 + (k + 0.5) * step;
        const [a, b] = colors[n.color];
        model(n.art, n.color, x, cy, r / 225);
        if (type !== 'parallel' && k < count - 1) arrow(x + r + 15, cy, x + step - r - 15, cy, a);
        let base = cy + r * 0.49 + 43;
        label(x, base, n.title, 26, ink, 600, false, 0, 'middle');
        label(x, base + 39, n.code, 20, b, 400, true, 0, 'middle');
        lines[k].forEach((line, j) => label(x, base + 83 + j * 33, line, 20, muted, 400, false, 0, 'middle'));
      });
      if (loop) {
        const y0 = top + height - 8;
        path('M1060 ' + y0 + 'v23q0 10 -10 10H270q-10 0 -10 -10v-16', colors[1][0], 1.7);
        arrow(260, y0 + 18, 260, y0, colors[1][0]);
      }
    });
  }
  function portrait(nodes, type, tags) {
    const startLoop = y;
    const loop = type === 'loop';
    nodes.forEach((n, k) => {
      const lines = n.lines.flatMap((t) => wrap(t, loop ? 19 : 21));
      const code = wrap(n.code, loop ? 13 : 14.4);
      const codeLines = tags ? wrap(n.code.replaceAll('  ', ' '), 22) : code;
      const height = 126 + (codeLines.length - 1) * 21 + lines.length * 24 + (tags ? 26 : 0);
      place(height, (top) => {
        const x = loop ? 38 : 19,
          cy = top + 48;
        field(x + 65, cy, 101, 65);
        model(n.art, n.color, x + 64, cy, 0.302);
        const [a, b] = colors[n.color];
        label(x + 148, top + 32, n.title, 18, ink, 600);
        if (tags) label(x + 148, top + 57, number(k + 1) + ' / ' + tags[k], 12, a, 400, true, 0.4);
        else code.forEach((line, j) => label(x + 148, top + 57 + j * 21, line, 14, b, 400, true));
        let base = top + 100;
        if (tags) {
          codeLines.forEach((t, j) => label(x, base + j * 21, t, 15, b, 400, true));
          base += codeLines.length * 21 + 5;
        } else base += (code.length - 1) * 21;
        lines.forEach((line, j) => label(x, base + j * 24, line, 16, muted));
        if (k < nodes.length - 1) {
          if (type === 'parallel')
            stroke(
              [
                [x, top + height - 4],
                [361, top + height - 4],
              ],
              rule,
            );
          else arrow(x + 64, top + height - 13, x + 64, top + height + 8, a);
        }
      });
    });
    if (loop) {
      const length = y - startLoop;
      place(16, (top) => {
        const back = colors[1][0];
        path('M102 ' + (top - 12) + 'H26q-9 0 -9 -9V' + (top - length + 57) + 'q0 -9 9 -9h12', back, 1.35);
        arrow(31, top - length + 48, 41, top - length + 48, back);
      });
    }
  }
  function stack() {
    const layers = figure.layers;
    for (const n of layers) description.push([n.title, n.code, ...n.lines].join(' '));
    if (mobile) {
      portrait(layers, 'stack', figure.tags);
      return;
    }
    const runtime = figure.name === 'ai-runtime';
    place(787, () => {
      field(324, 501, 375, 507);
      for (const x of [132, 516])
        stroke(
          [
            [x, 221],
            [x, 797],
          ],
          '#7486a7',
          0.85,
          0.38,
          '4 6',
        );
      for (let i = 3; i >= 0; i--) {
        const cy = 223 + i * 190;
        const n = layers[i],
          [a, b] = colors[i];
        model(n.art, i, 324, cy, 1, 0.915);
        if (i)
          for (const x of [159, 489]) {
            stroke(
              [
                [x, cy + 13],
                [x, cy - 142],
              ],
              a,
              1.4,
              0.68,
              '3 5',
            );
            spark(x, cy + 13, i, 3.5);
            for (const j of [0, 7]) path('M' + (x - 4) + ' ' + (cy - 37 + j) + 'l4 4 4 -4', b, 1.65);
          }
        stroke(
          [
            [529, cy + 3],
            [566, cy + 3],
            [605, cy - 50],
            [649, cy - 50],
          ],
          a,
          1.2,
          0.78,
        );
        spark(529, cy + 3, i, 3.8);
        dot(649, cy - 50, 3.5, a);
        label(680, cy - 42, number(i + 1), 20, a, 400, true, 1);
        label(728, cy - 42, n.title, 27, ink, 600);
        label(1255, cy - 43, figure.tags[i], 14, a, 400, true, 1.6, 'end');
        if (i < 3)
          stroke(
            [
              [680, cy + 83],
              [1255, cy + 83],
            ],
            rule,
          );
        label(680, cy + (runtime && i === 1 ? 56 : 50), n.lines[0], 20, muted);
        if (!runtime) {
          label(680, cy + 4, n.code, 20, b, 400, true);
          continue;
        }
        const xs = [
          [680, 914, 1139],
          [680, 845, 1051],
          [680, 803, 1050, 1195],
          [680, 883, 1116],
        ][i];
        const words = i === 2 ? ['LLM', 'Skill / Tool', 'MCP', 'Agent'] : n.code.split(i < 2 ? '  →  ' : '  /  ');
        words.forEach((word, k) => label(xs[k], cy + 4, word, 19, b, 400, true));
        const arrows = [
          [
            [819, 888],
            [1041, 1113],
          ],
          [
            [751, 821],
            [949, 1025],
          ],
          [],
          [],
        ];
        for (const [x1, x2] of arrows[i]) arrow(x1, cy - 2, x2, cy - 2, a);
        if (i === 1) path('M1129 424v5q0 6 -6 6H709q-6 0 -6 -6v-4m-5 5 5-5 5 5', a, 1.45);
        for (const x of [[], [], [757, 993, 1144], [807, 1033]][i])
          path('M' + x + ' ' + (cy - 11) + 'v17', '#475e75');
      }
    });
  }
  function sequence() {
    const api = 'POST /api/ai/agent/run/stream';
    const xs = mobile ? [49, 143, 237, 331] : [161, 493, 826, 1159];
    description.push(api, ...figure.messages.map((m) => m[2]));
    place(mobile ? 889 : 955, (top) => {
      label(gap, top + 18, api, mobile ? 15 : 21, colors[0][1], 400, true);
      const cy = top + (mobile ? 83 : 113),
        base = cy + (mobile ? 57 : 93);
      field(width / 2, cy, width * 0.69, mobile ? 60 : 118);
      const step = mobile ? 63 : 58;
      figure.actors.forEach(([name, art], i) => {
        const x = xs[i];
        model(art, [0, 0, 1, 2][i], x, cy, mobile ? 0.16 : 0.57);
        label(
          x,
          base,
          mobile ? ['前端', '接口', '编排器', '模型 / 工具'][i] : name,
          mobile ? 14 : 21,
          ink,
          600,
          false,
          0,
          'middle',
        );
        stroke(
          [
            [x, base + 15],
            [x, base + step * 11 + 45],
          ],
          '#7188ab',
          1.2,
          0.56,
          '4 6',
        );
      });
      figure.messages.forEach(([from, to, msg], k) => {
        const yy = base + (k + 1) * step + (k >= 8 ? 38 : 0);
        const col = to === 0 ? 2 : from === 2 ? 1 : 0;
        const start = xs[from],
          stop = xs[to];
        const [a, b] = colors[col];
        if (k === 8) label(gap, yy - step - 1, '会话提交后', mobile ? 14 : 19, ink, 600);
        const alignRight = mobile && from === 2 && to === 3;
        label(
          alignRight ? stop - 4 : Math.min(start, stop) + 6,
          yy - 11,
          msg,
          mobile ? 14 : 19,
          b,
          400,
          true,
          0,
          alignRight ? 'end' : 'start',
        );
        arrow(start, yy, stop, yy, a);
        spark(start, yy, col, mobile ? 2.7 : 4);
      });
    });
    description.push('会话提交后发送获准内容');
  }
  function mapping() {
    description.push('schemaConfig 中的 record_name 映射到控件与接口。');
    place(mobile ? 220 : 257, (top) => {
      const a = colors[1][0];
      field(width / 2, top + 80, width * 0.6, 130);
      for (const [j, art] of ['files', 'compute', 'web'].entries()) {
        const x = mobile ? 72 + j * 118 : 253 + j * 406;
        const cy = top + (mobile ? 58 : 92);
        model(art, j, x, cy, mobile ? 0.2 : 0.68);
        if (j < 2) arrow(x + (mobile ? 50 : 171), cy, x + (mobile ? 68 : 235), cy, a);
        label(
          x,
          cy + (mobile ? 53 : 114),
          ['字段配置', 'schema-view', '记录管理'][j],
          mobile ? 15 : 23,
          ink,
          550,
          false,
          0,
          'middle',
        );
      }
      if (mobile) {
        label(gap, top + 158, 'schemaConfig  /  record_name', 16, colors[0][1], 400, true);
        label(gap, top + 188, 'api  →  /api/proj/record', 16, colors[2][1], 400, true);
      }
    });
    if (!mobile)
      place(50, (top) => {
        ['schemaConfig  /  record_name', '页面控件', 'api  /  /api/proj/record'].forEach((title, i) =>
          label([60, 537, 900][i], top + 26, title, 20, colors[i][1], 400, true),
        );
      });
    figure.mappings.forEach(([prop, title, req, config]) => {
      description.push(prop + ' ' + title + ' ' + req);
      place(mobile ? 121 : 110, (top) => {
        stroke(
          [
            [gap, top],
            [width - gap, top],
          ],
          rule,
        );
        label(gap, top + (mobile ? 29 : 50), prop, mobile ? 16 : 22, colors[0][1], 400, true);
        arrow(
          mobile ? 222 : 370,
          top + (mobile ? 24 : 45),
          mobile ? 253 : 492,
          top + (mobile ? 24 : 45),
          colors[1][0],
        );
        label(
          mobile ? 361 : 537,
          top + (mobile ? 29 : 50),
          title,
          mobile ? 17 : 22,
          ink,
          600,
          false,
          0,
          mobile ? 'end' : 'start',
        );
        label(mobile ? gap : 537, top + (mobile ? 62 : 81), config, mobile ? 15 : 19, muted, 400, true);
        label(mobile ? gap : 900, top + (mobile ? 94 : 50), req, mobile ? 15 : 20, colors[2][1], 400, true);
      });
    });
  }
  layout();
  const height = Math.ceil(y + (mobile ? 16 : 29));
  const { model, field, render, path, label, stroke, dot, spark, group, end } = canvas(width, height);
  const title = figure.title;
  group(mobile ? 'translate(-12 -4) scale(.54)' : 'translate(0 0)');
  for (let j = 0; j < 3; j++)
    path('M60 ' + (50 + j * 7) + 'l16 7 16 -7', ['#bcd9ff', '#74b5ff', '#4484ff'][j], 2.5);
  path('M60 50l16 -7 16 7', '#bcd9ff', 2.5);
  end();
  label(mobile ? 48 : 112, mobile ? 32 : 68, title, mobile ? 18 : 31, ink, 650);
  label(
    mobile ? 48 : width - gap,
    mobile ? 54 : 64,
    'ELPIS   /   FIG. ' + number(index + 1),
    mobile ? 11 : 16,
    sub,
    400,
    true,
    1.3,
    mobile ? 'start' : 'end',
  );
  stroke(
    [
      [gap, mobile ? 68 : 101],
      [width - gap, mobile ? 68 : 101],
    ],
    '#253247',
  );
  for (const draw of queue) draw();
  return render(title, description.join(' '));
}
export async function buildDiagrams() {
  for (const [index, figure] of figures.entries()) {
    for (const compact of [false, true]) {
      const file = figure.name + (compact ? '-compact' : '') + '.svg';
      await writeFile(new URL('../assets/' + file, import.meta.url), illustration(figure, index, compact));
    }
  }
}
