// Projection and artwork shared by every diagram. Coordinates are in board space.
export const colors = [
  ['#65b6ff', '#bce7ff', '#2463cd', '#143979', '#081e43'],
  ['#ab98ff', '#e2d8ff', '#6f51e5', '#3c309d', '#211750'],
  ['#4edccf', '#bcfff1', '#078c99', '#0d5867', '#073040'],
  ['#9eb8e1', '#e7f2ff', '#476a9c', '#294267', '#101f3c'],
];
const mono = "Menlo, 'SF Mono', Consolas, monospace";
const s = 0.405;
export function canvas(w, h) {
  const out = [],
    defs = [];
  const add = (v) => out.push(v);
  const group = (t) => add('<g transform="' + t + '">');
  const end = () => add('</g>');
  const path = (d, c, width = 1, opacity = 1, fill = 'none', extra = '') =>
    add(`<path d="${d}" fill="${fill}" stroke="${c}" stroke-width="${width}" opacity="${opacity}" ${extra}/>`);
  const dot = (x, y, r, c, o = 1) => add(`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o}"/>`);
  const oval = (x, y, rx, ry, c, stroke = 'none', o = 1) =>
    add(`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke="${stroke}" opacity="${o}"/>`);
  const rect = (x, y, width, height, r, fill, stroke = 'none', op = 1) =>
    add(
      `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${r}" fill="${fill}" stroke="${stroke}" opacity="${op}"/>`,
    );
  const label = (x, y, val, size = 20, c = '#dae4f5', wt = 400, code = false, ls = 0, anchor = 'start') =>
    add(
      `<text x="${x}" y="${y}" fill="${c}" font-size="${size}" font-weight="${wt}" letter-spacing="${ls}" text-anchor="${anchor}"${code ? ' font-family="' + mono + '"' : ''}>${escape(val)}</text>`,
    );
  const escape = (val) => String(val).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const ref = (n) => 'url(#' + n + ')';
  function paint(n, cols, type = 'linearGradient', attrs = 'x2="1" y2="1"') {
    defs.push(
      `<${type} id="${n}" ${attrs}>${cols.map(([c, o = 1], j) => `<stop offset="${j / (cols.length - 1)}" stop-color="${c}" stop-opacity="${o}"/>`).join('')}</${type}>`,
    );
  }
  function radial(n, c, op) {
    paint(
      n,
      [
        [c, op],
        [c, op * 0.4],
        [c, 0],
      ],
      'radialGradient',
      '',
    );
  }
  paint('bg', [['#0a1220'], ['#080f1c'], ['#090f1b']]);
  radial('pool', '#244d9c', 0.24);
  colors.forEach(([a, b, c, d, e], i) => {
    radial('blur' + i, a, 0.65);
    paint('board' + i, [[d], [e], [e], [d, 0.95]]);
    paint(
      'edge' + i,
      [
        [b, 0.95],
        [a, 0.55],
        [c, 0.9],
        [a, 0.9],
        [b, 0.95],
      ],
      'linearGradient',
      'x2="1" y2="0"',
    );
    paint('side' + i, [[e], [d], [c, 0.88]], 'linearGradient', 'x2="1" y2=".2"');
    paint('front' + i, [[c, 0.96], [d], [e]], 'linearGradient', 'x2="1" y2=".5"');
    paint('top' + i, [[b], [a], [c]]);
    paint('glass' + i, [
      [c, 0.88],
      [d, 0.86],
      [e, 0.9],
      [c, 0.92],
    ]);
  });
  defs.push(
    '<pattern id="lattice" width="82" height="33.21" patternUnits="userSpaceOnUse"><path d="M0 0L82 33.21M0 33.21L82 0" stroke="#89a4d5" stroke-width=".75" opacity=".13"/><circle cx="41" cy="16.605" r="1.1" fill="#83a8da" opacity=".24"/></pattern>',
  );
  rect(0, 0, w, h, 0, ref('bg'));
  function field(x, y, rx, ry) {
    const id = 'grid' + defs.length;
    defs.push(
      '<radialGradient id="' +
        id +
        'Fade"><stop offset=".5" stop-color="white"/><stop offset="1" stop-color="black"/></radialGradient><mask id="' +
        id +
        '"><ellipse cx="' +
        x +
        '" cy="' +
        y +
        '" rx="' +
        rx +
        '" ry="' +
        ry +
        '" fill="url(#' +
        id +
        'Fade)"/></mask>',
    );
    oval(x, y, rx, ry, ref('pool'));
    add('<rect width="100%" height="100%" fill="url(#lattice)" mask="url(#' + id + ')"/>');
  }
  function stroke(points, c, sw = 1, op = 1, dash = '') {
    path(
      'M' + points.map((pt) => pt.join(' ')).join('L'),
      c,
      sw,
      op,
      'none',
      dash ? 'stroke-dasharray="' + dash + '"' : '',
    );
  }
  function spark(x, y, i, r = 3) {
    const [a, b] = colors[i];
    dot(x, y, r * 4, ref('blur' + i), 0.9);
    dot(x, y, r, a);
    dot(x, y, r * 0.52, b);
  }
  function slab(i, x, y, r, t, cap = 'board', shine = false) {
    const [a, b] = colors[i],
      q = r * s;
    group(`translate(${x} ${y})`);
    path(`M${-r} 0v${t}L0 ${t + q}V${q}Z`, a, 0.75, 1, ref('side' + i));
    path(`M0 ${q}v${t}L${r} ${t}V0Z`, a, 0.75, 1, ref('front' + i));
    const shape = `M${-r} 0L0 ${-q}L${r} 0L0 ${q}Z`;
    path(shape, ref('edge' + i), shine ? 1.65 : 1, 1, ref(cap + i));
    if (shine)
      stroke(
        [
          [-r, 0],
          [0, q],
          [r, 0],
        ],
        b,
        1.15,
        0.95,
      );
    end();
  }
  function board(i) {
    const [a, b, , , e] = colors[i];
    oval(0, 20, 277, 128, ref('blur' + i), 'none', 0.23);
    slab(i, 0, 11, 207, 7);
    slab(i, 0, 4, 216, 7);
    slab(i, 0, 0, 225, 8, 'board', true);
    for (const f of [-1, 1]) {
      group('scale(' + f + ' 1)');
      for (let k = 0; k < 3; k++) {
        const r = 210 - k * 6;
        stroke(
          [
            [0, -r * s],
            [r, 0],
            [0, r * s],
          ],
          a,
          0.7,
          [0.38, 0.12, 0.18][k],
        );
      }
      for (let k = 0; k < 22; k++) {
        let dx = 14 + k * 8.8;
        const dy = (225 - dx) * s + 3;
        if (k >= 6 && k <= 13)
          stroke(
            [
              [dx, dy],
              [dx + 2, dy - 0.8],
            ],
            b,
            1.7,
            0.78,
          );
        else if (k < 5)
          stroke(
            [
              [dx, dy],
              [dx + 5, dy - 2],
            ],
            e,
            2.1,
            0.72,
          );
      }
      stroke(
        [
          [149, 34],
          [194, 15.8],
        ],
        b,
        1.35,
        0.88,
      );
      for (let k = 0; k < 4; k++) {
        const off = k * 7;
        stroke(
          [
            [0, 48 + off],
            [34, 34 + off],
            [96, 34 + off - 25],
            [126, 9 + off],
            [149 + off, off - 1 - off * s],
          ],
          a,
          0.95,
          0.34,
        );
        oval(149 + off, off - 1 - off * s, 2.6, 1.3, a, 'none', 0.8);
        stroke(
          [
            [0, -63 + off],
            [58, -40 + off],
            [105, -40 + off],
            [146 - off, -23 + off * 0.58],
          ],
          a,
          0.85,
          0.23,
        );
      }
      for (const [x, y] of [
        [0, 79],
        [196, 0],
        [0, -79],
      ]) {
        oval(x, y, 6, 2.5, e, a, 0.9);
        oval(x, y, 2.7, 1.2, b);
      }
      end();
    }
  }
  function portal(x, y, flip, i, content) {
    const [a, b, c] = colors[i];
    group(`translate(${x} ${y}) scale(${flip} 1)`);
    slab(i, 0, 0, 74, 4);
    stroke(
      [
        [-55, -20],
        [0, 2],
        [36, -12],
      ],
      b,
      1.5,
    );
    group('matrix(1 .405 0 1 -46 -18.63)');
    rect(3, -69, 92, 69, 5, c, a);
    rect(0, -66, 92, 66, 4, ref('glass' + i), b);
    path('M1 -53H91', a, 0.9);
    for (let k = 0; k < 3; k++) dot(9 + k * 6, -59, 1.5, b);
    if (content === 'terminal') path('M30 -39l13 12 -13 12 M49 -15h16', b, 3.4);
    else path('M13 -27h13l6 -10 8 20 8 -29 9 32 6 -13h16', b, 2.8);
    end();
    end();
  }
  function entry() {
    portal(-81, 5, 1, 0, 'terminal');
    portal(81, 5, -1, 0, 'wave');
    const [a, b] = colors[0];
    for (const f of [1, -1]) {
      group('scale(' + f + ' 1)');
      stroke(
        [
          [81, 10],
          [81, 22],
          [26, 44],
          [8, 44],
        ],
        a,
        2,
      );
      spark(81, 10, 0);
      end();
    }
    slab(0, 0, 43, 36, 4, 'glass', true);
    path('M0 0Q10 9 25 10V26Q25 46 0 57Q-25 46 -25 26V10Q-10 9 0 0Z', b, 1.6, 1, ref('glass0'));
    path('M-10 27l7 7 15 -16', b, 3);
  }
  function compute() {
    const [a, b] = colors[1];
    for (const f of [1, -1])
      for (const t of [1, -1]) {
        group(`scale(${f} ${t})`);
        for (let k = 0; k < 8; k++) {
          const startX = 10 + 12 * k,
            startY = (115 - startX) * s,
            run = 14 + (k % 3) * 9;
          stroke(
            [
              [startX, startY],
              [startX + run, startY + run * s],
              [startX + run + 22, startY + run * s],
            ],
            a,
            1,
            0.74,
          );
          oval(startX + run + 22, startY + run * s, 2.8, 1.4, b);
          stroke(
            [
              [startX, startY],
              [startX + 7, startY + 7 * s],
            ],
            b,
            3,
            0.85,
          );
        }
        end();
      }
    oval(0, -5, 160, 80, ref('blur1'));
    slab(1, 0, -10, 115, 12, 'glass');
    slab(1, 0, -17, 106, 6, 'top', true);
    slab(1, 0, -37, 100, 19, 'glass', true);
    slab(1, 0, -39, 85, 2, 'board');
    group('translate(0 -39) scale(1 .56)');
    path('M-35 -4L-2 -33L36 0L2 30L-35 -4M-35 -4L36 0', b, 4, 0.95);
    for (const [x, y] of [
      [-35, -4],
      [-2, -33],
      [36, 0],
      [2, 30],
    ]) {
      dot(x, y, 10, a);
      dot(x, y, 5, b);
    }
    end();
  }
  function tool(x, y, k) {
    const [, b, , , e] = colors[2];
    group(`translate(${x} ${y})`);
    slab(2, 0, -2, 55, 5, 'glass');
    slab(2, 0, -34, 43, 30, 'top', true);
    group('translate(0 -34) scale(1 .52)');
    path(
      [
        'M-8 -11l-12 11 12 11 M8 -11l12 11 -12 11 M4 -14l-8 28',
        'M-14 0h26M0 0v-15M0 0v15',
        'M-15 -5l15 -10 15 10 -15 10zM-15 5l15 10 15 -10',
      ][k],
      e,
      3.3,
    );
    if (k === 1)
      for (const [x, y] of [
        [-15, 0],
        [15, 0],
        [0, -15],
        [0, 15],
      ])
        dot(x, y, 5, e);
    end();
    for (let j = 0; j < 3; j++)
      stroke(
        [
          [12 + j * 6, 9 - j * 2.43],
          [12 + j * 6, 12 - j * 2.43],
        ],
        b,
        2,
        0.83,
      );
    end();
  }
  function tools() {
    for (const f of [1, -1]) {
      group('scale(' + f + ' 1)');
      stroke(
        [
          [0, 36],
          [0, 14],
          [92, -23],
          [100, -20],
        ],
        colors[2][0],
        2,
      );
      end();
    }
    tool(-96, -11, 0);
    tool(96, -11, 2);
    tool(0, 39, 1);
  }
  function store() {
    const [a, b] = colors[3];
    for (let k = 0; k < 3; k++) {
      const y = 9 - k * 16;
      slab(3, 83, y, 65, 12, 'glass', true);
      for (let j = 0; j < 3; j++) dot(30 + 5 * j, y + 11 + 2 * j, 1.35, '#86ffeb');
      stroke(
        [
          [92, y + 29],
          [135, y + 11],
        ],
        a,
        2,
      );
    }
    for (let k = 0; k < 3; k++) {
      const y = 7 - k * 17;
      path('M-131 ' + y + 'v14a50 19 0 0 0 100 0v-14Z', a, 1, 1, ref('side3'));
      oval(-81, y, 50, 19, ref('top3'), b);
      dot(-111, y + 22, 2, b);
    }
    oval(-81, -27, 37, 13, 'none', b, 0.86);
    stroke(
      [
        [-47, 34],
        [0, 53],
        [46, 34],
      ],
      a,
      1.7,
    );
    spark(0, 53, 3);
  }
  function screen(i, kind) {
    const [a, b, c, , e] = colors[i];
    slab(i, 0, 25, 101, 7, 'glass', true);
    group('matrix(1 .27 0 1 -76 -10)');
    for (let j = kind === 'slices' ? 2 : 0; j >= 0; j--)
      rect(j * 15, -81 - j * 8, 152, 106, 6, ref('glass' + i), a);
    path('M0 -61H152', a);
    for (let j = 0; j < 3; j++) dot(10 + j * 8, -71, 1.8, b);
    if (kind === 'console') {
      path('M19 -40l16 12 -16 12m25 0h18', b, 4);
      path('M20 4h61m9 0h35', a, 3);
    } else if (kind === 'signal') {
      for (let y = -48; y < 21; y += 15) path('M10 ' + y + 'h132', b, 0.7, 0.25);
      path('M11 -14h15l9 -15 12 32 17 -51 14 38 11 -16 10 12h39', b, 3);
    } else {
      rect(9, -52, 32, 66, 2, e, a);
      rect(50, -52, 92, 14, 2, c, a);
      for (let j = 0; j < 3; j++) {
        path('M54 ' + (-25 + 15 * j) + 'h50m11 0h23', b, 2.5);
        dot(18, -43 + 15 * j, 2, a);
        path('M24 ' + (-43 + 15 * j) + 'h10', a, 2);
      }
    }
    end();
  }
  function pages(i, search) {
    const [a, b] = colors[i];
    for (let j = 0; j < 3; j++) {
      const y = 27 - j * 23;
      slab(i, 0, y, 118, 5, 'glass', true);
      group('translate(0 ' + y + ') matrix(1 .405 -1 .405 0 -48)');
      for (let k = 0; k < 4; k++) path('M19 ' + (25 + k * 19) + 'h' + [70, 46, 79, 63][k], b, k ? 3 : 7, 0.95);
      end();
    }
    if (search) {
      dot(49, -20, 34, ref('glass' + i));
      oval(49, -20, 34, 34, 'none', b);
      path('M73 5l30 29', a, 10);
      path('M73 5l30 29', b, 4);
    }
  }
  function badge(i, kind) {
    const [a, b, c, , e] = colors[i];
    slab(i, 0, 20, 106, 10, 'glass', true);
    if (kind === 'agent') {
      rect(-70, -63, 140, 97, 31, ref('top' + i), b);
      rect(-54, -44, 108, 58, 24, e, a);
      for (const x of [-22, 22]) rect(x - 6, -28, 12, 24, 6, b);
      path('M0 -64v-17', b, 4);
      spark(0, -88, i, 7);
      for (const x of [-76, 67]) rect(x, -29, 9, 31, 4, c, b);
    } else if (kind === 'chat') {
      path('M-74 -81h148v89h-95l-27 25V8h-26Z', b, 2, 1, ref('glass' + i));
      for (const x of [-29, 0, 29]) dot(x, -35, 6, b);
    } else {
      path('M0 -90Q25 -70 57 -64V-27Q57 14 0 42Q-57 14 -57 -27V-64Q-25 -70 0 -90Z', b, 2, 1, ref('glass' + i));
      if (kind === 'shield') path('M-24 -22l16 16 33 -36', b, 7);
      else {
        path('M-13 -33v-10a13 13 0 0 1 26 0v10', b, 5);
        rect(-23, -33, 46, 36, 4, a, b);
        dot(0, -16, 5, e);
      }
    }
  }
  function network(i, vectors) {
    const [a, b] = colors[i];
    if (vectors) {
      for (let x = -2; x <= 2; x++)
        for (let y = -2; y <= 2; y++) {
          const [u, v] = [(x - y) * 31, (x + y) * 13];
          const z = 15 + ((x * x + 3 * y + 13) % 5) * 13;
          slab(i, u, v + 10 - z, 26, z, 'top', true);
        }
    } else {
      for (const x of [-110, 0, 110]) {
        path('M0 -33L0 -8L' + x + ' 22', b, 3);
        slab(i, x, 12, 44, 14, 'glass', true);
        spark(x, 12, i, 5);
      }
      slab(i, 0, -54, 66, 22, 'top', true);
      oval(0, -54, 23, 10, 'none', a);
    }
  }
  function server(i) {
    const [a, b] = colors[i];
    for (let j = 0; j < 3; j++) {
      const y = 14 - j * 25;
      slab(i, 0, y, 117, 21, 'glass', true);
      for (let k = 0; k < 4; k++) dot(-91 + k * 10, y + 22 + k * 4, 2.2, b);
      stroke(
        [
          [18, y + 51],
          [97, y + 19],
        ],
        a,
        3,
      );
    }
  }
  const components = {
    entry,
    compute,
    tools,
    store,
    server,
    console: (i) => screen(i, 'console'),
    web: (i) => screen(i, 'web'),
    signal: (i) => screen(i, 'signal'),
    slices: (i) => screen(i, 'slices'),
    files: (i) => pages(i, false),
    search: (i) => pages(i, true),
    branch: (i) => network(i, false),
    vectors: (i) => network(i, true),
    shield: (i) => badge(i, 'shield'),
    agent: (i) => badge(i, 'agent'),
    chat: (i) => badge(i, 'chat'),
    lock: (i) => badge(i, 'lock'),
  };
  // Only emit the boards used in this image, with one definition per colour.
  const boards = new Set();
  function model(art, i, x, y, scale, tilt = 1) {
    group('translate(' + x + ' ' + y + ') scale(' + scale + ' ' + scale * tilt + ')');
    if (!boards.has(i)) {
      const start = out.length;
      board(i);
      defs.push('<g id="plate' + i + '">' + out.splice(start).join('') + '</g>');
      boards.add(i);
    }
    add('<use href="#plate' + i + '"/>');
    components[art](i);
    end();
  }
  function render(title, desc) {
    const light = {
      '#eff5ff': '#142649',
      '#b2c1d7': '#354966',
      '#8a9ebc': '#476181',
      '#29364b': '#c4d2ea',
      '#253247': '#c4d2ea',
    };
    const accents = ['#1156a6', '#613eae', '#006d69', '#365579'];
    const rules = colors
      .map(
        ([a, b], i) =>
          'text[fill="' +
          a +
          '"],text[fill="' +
          b +
          '"]{fill:' +
          accents[i] +
          '}svg>path[stroke="' +
          a +
          '"]{stroke:' +
          accents[i] +
          '}',
      )
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Inter, system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif" stroke-linecap="round" stroke-linejoin="round">
<!-- Generated by docs/site/diagrams.mjs -->
<title>${escape(title)}</title>
<desc>${escape(desc)}</desc>
<style>
@media (prefers-color-scheme:light) {
  #bg stop{stop-color:#f3f7ff} #pool stop{stop-color:#a8c6f8}
  ${Object.entries(light)
    .map(([a, b]) => 'text[fill="' + a + '"]{fill:' + b + '}path[stroke="' + a + '"]{stroke:' + b + '}')
    .join('')}
  ${rules}
}
</style>
<defs>${defs.join('\n')}</defs>
${out.join('\n')}
</svg>\n`.replace(/(\d+\.\d{3})\d+/g, '$1');
  }
  return { model, field, render, path, label, stroke, dot, spark, group, end };
}
