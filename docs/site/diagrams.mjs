// The gallery and the stand-alone SVGs share text and layout. Narrow screens
// stack parallel branches and turn the execution path into a vertical one.
import { flows } from './flows.mjs';
import { writeFile } from 'node:fs/promises';

const icons = {
  database: 'M4 8a12 5 0 1 0 24 0 12 5 0 1 0-24 0M4 8v16a12 5 0 0 0 24 0V8M4 16a12 5 0 0 0 24 0',
  terminal: 'M3 6h26v20H3z M8 12l5 4-5 4m9 0h6',
  chat: 'M4 5h24v18H15l-7 5v-5H4z M10 12h12m-12 5h7',
  layers: 'M2 10l14-7 14 7-14 7z M2 16l14 7 14-7M2 22l14 7 14-7',
  branch: 'M8 6v20m0-9c0-7 16 1 16-11 M5 3h6v6H5z M21 3h6v6h-6z M5 23h6v6H5z',
  check: 'M4 16a12 12 0 1 0 24 0 12 12 0 1 0-24 0 M10 16l4 4 8-9',
  lock: 'M6 14h20v14H6z M10 14V9a6 6 0 0 1 12 0v5 M16 19v4',
};

function diagram(name, compact) {
  const width = compact ? 380 : 1120;
  const edge = compact ? 16 : 36;
  const inner = width - 2 * edge;
  const half = compact ? inner : 508;
  const parts = [];
  const add = element => parts.push('  ' + element);
  const panel = (x, y, w, h, color = 'line') =>
    add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="var(--card)" stroke="var(--${color})" stroke-opacity="${color === 'line' ? 1 : .5}" stroke-width="1.5"/>`);
  const text = (x, y, value, size = 18, color = 'ink', weight = 400, center = false) =>
    add(`<text x="${x}" y="${y}" font-size="${compact ? Math.max(15, size - 3) : size}" font-weight="${weight}" fill="var(--${color})"${center ? ' text-anchor="middle"' : ''}>${value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</text>`);
  const line = (d, arrow = false) =>
    add(`<path d="${d}" stroke="var(--wire)" stroke-width="2" fill="none"${arrow ? ' marker-end="url(#tip)"' : ''}/>`);
  const icon = (id, x, y, color) =>
    add(`<path d="${icons[id]}" transform="translate(${x} ${y})" fill="none" stroke="var(--${color})" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`);
  const pair = (top, h, draw) => {
    draw(edge, top, 0);
    draw(compact ? edge : 576, compact ? top + h + 14 : top, 1);
    return top + (compact ? 2 * h + 14 : h);
  };
  const merge = y => {
    if (compact) line(`M190 ${y}v25`, true);
    else {
      line(`M290 ${y}v10q0 10 10 10h520q10 0 10-10v-10`);
      line(`M560 ${y + 20}v19`, true);
    }
    return y + (compact ? 30 : 44);
  };
  // All coordinates below use the same design space as the overview diagrams.
  function drawFlow(flow) {
    const gap = compact ? 14 : 24;
    const stride = compact ? 25 : 29;
    let y = edge;
    function heading(symbol, label, color = 'blue') {
      if (y !== edge) y += compact ? 25 : 34;
      icon(symbol, edge, y, color);
      text(edge + 44, y + 24, label, 22, 'ink', 700);
      y += 52;
    }
    function note(symbol, label) {
      y += 22;
      icon(symbol, edge, y, symbol === 'lock' ? 'amber' : 'green');
      text(edge + 44, y + 23, label, 19, 'ink', 600);
      y += 32;
    }
    function tiles(items, linked) {
      const step = items.length === 3 ? 360 : 540;
      const w = compact ? inner : step - 32;
      const h = (compact ? 60 : 76) + stride * Math.max(...items.map(item => item.length - 2));
      items.forEach(([color, label, ...body], i) => {
        const x = edge + (compact ? 0 : i * step);
        panel(x, y, w, h, linked ? 'line' : color);
        text(x + 19, y + (compact ? 33 : 41), (linked ? '0' + (i + 1) + '   ' : '') + label, 21, color, 700);
        body.forEach((detail, j) => text(x + 19, y + (compact ? 66 : 82) + j * stride,
          detail, 18, !j ? 'ink' : 'muted', !j ? 550 : 400));
        if (linked && i < items.length - 1) {
          line(compact ? `M190 ${y + h}v25` : `M${x + w} ${y + h / 2}h27`, true);
        }
        if (compact && i < items.length - 1) y += h + (linked ? 30 : gap);
      });
      y += h;
    }
    function path(items, color = 'blue') {
      tiles(items.map(item => [color, ...item]), true);
    }
    function row(items) {
      if (previousRow === y) y += gap;
      tiles(items, false);
      previousRow = y;
    }
    let previousRow;
    function down() {
      line(`M${width / 2} ${y}v${compact ? 25 : 37}`, true);
      y += compact ? 30 : 42;
    }
    function converge(count) {
      if (compact) return down();
      if (count === 2) y = merge(y);
      else {
        line(`M200 ${y}v10q0 10 10 10h700q10 0 10-10v-10`);
        down();
      }
    }
    function split(count = 2) {
      if (compact) return down();
      const x = count === 2 ? 290 : 200;
      line(`M560 ${y}v20M${x} ${y + 20}H${width - x}`);
      for (const cx of count === 2 ? [x, width - x] : [x, 560, width - x]) {
        line(`M${cx} ${y + 20}v19`, true);
      }
      y += 44;
    }
    function bar(color, label, left, right) {
      const h = compact ? 120 : 108;
      panel(edge, y, inner, h, color);
      text(edge + 20, y + 37, label, 21, color, 700);
      text(edge + 20, y + 72, left, 18);
      text(compact ? edge + 20 : 596, y + (compact ? 98 : 72), right, 18, 'muted');
      y += h;
    }
    function lanes(items) {
      const offsets = [];
      let h = 90;
      items[0][3].forEach((_, i) => {
        offsets.push(h);
        h += 15 + stride * Math.max(...items.map(item => item[3][i].length));
      });
      y = pair(y, h - 7, (x, top, i) => {
        const [color, symbol, label, rows] = items[i];
        panel(x, top, half, h - 7, color);
        icon(symbol, x + 18, top + 18, color);
        text(x + 61, top + 41, label, 22, color, 700);
        line(`M${x + 32} ${top + offsets[0]}V${top + offsets.at(-1)}`);
        rows.forEach(([title, ...lines], j) => {
          const cy = top + offsets[j];
          add(`<circle cx="${x + 32}" cy="${cy}" r="6" fill="var(--card)" stroke="var(--${color})" stroke-width="3"/>`);
          text(x + 52, cy + 6, title, 20, 'ink', 650);
          lines.forEach((str, k) => text(x + 52, cy + 6 + (k + 1) * stride, str, 18, 'muted'));
        });
      });
    }
    function layers(groups) {
      groups.forEach(([symbol, label, color, nodes]) => {
        heading(symbol, label, color);
        if (!compact) return row(nodes.map(node => [color, ...node]));
        panel(edge, y, inner, 268, color);
        nodes.forEach(([name, first, last], i) => {
          const top = y + 30 + i * 84;
          text(edge + 18, top, name, 20, color, 650);
          text(edge + 18, top + 24, first, 18);
          text(edge + 18, top + 46, last, 18, 'muted');
        });
        y += 268;
      });
    }
    function loop() {
      const start = y;
      y += 26;
      if (compact) {
        line(`M190 ${start}v21`, true);
        panel(edge, y, inner, 144, 'blue');
        text(edge + 20, y + 32, 'tool_calls · 进入工具循环', 21, 'blue', 700);
        text(edge + 20, y + 65, 'execute   并行执行工具', 19);
        text(edge + 20, y + 94, 'observe   回填结果，再次 plan', 19);
        text(edge + 20, y + 122, '无工具调用或达到上限时退出', 18, 'muted');
        y += 162;
      } else {
        line(`M920 ${start}v22`, true);
        panel(396, y, 328, 92, 'blue');
        panel(756, y, 328, 92, 'blue');
        line(`M756 ${y + 46}h-27`, true);
        text(776, y + 35, 'execute · 并行调用', 21, 'blue', 700);
        text(776, y + 67, '按 tool_calls 分发任务', 18, 'muted');
        text(416, y + 35, 'observe · 回填结果', 21, 'blue', 700);
        text(416, y + 67, '将结果交还模型', 18, 'muted');
        line(`M560 ${y + 92}v14q0 10 10 10h520q12 0 12-12V${start - 55}q0-12-12-12h-2`, true);
        icon('branch', edge, y + 10, 'blue');
        text(edge + 44, y + 34, '循环决策', 21, 'blue', 700);
        text(edge, y + 68, '回到 plan，直到回答或达到上限', 18, 'muted');
        y += 148;
      }
    }
    function sequence() {
      heading('branch', 'POST /api/ai/agent/run/stream');
      if (compact) {
        path([
          ['前端 → AiController', '发起流式请求'],
          ['AiController → 编排器', '调用 streamRun()'],
          ['编排器 → LLM 与工具', '循环执行，不超过 maxIterations'],
        ]);
        heading('chat', 'SSE · 发送给前端的事件', 'green');
        row([
          ['green', '执行摘要', 'step · plan  模型决策', 'step · skill / tool  并行执行', 'step · observe  回填结果'],
          ['green', '会话提交后', 'delta · { content }  获准回答', 'step · final  最终步骤', 'done · 成功摘要'],
        ]);
      } else {
        const xs = [132, 414, 696, 978];
        const messages = [
          [0,1,'POST · 请求'], [1,2,'streamRun()'], [2,3,'plan · LLM 决策'],
          [2,0,'step · plan'], [2,3,'execute · 并行工具'], [2,0,'step · skill / tool'],
          [2,0,'step · observe'], [2,3,'plan · 无工具调用'],
          [2,0,'会话提交后发送 delta · { content }'], [2,0,'step · final'], [2,0,'done · 成功摘要'],
        ];
        ['前端','AiController','Orchestrator','LLM / Tool'].forEach((name,i) => {
          const x = xs[i];
          panel(x - 96, y, 192, 56, 'blue');
          text(x, y + 35, name, 21, 'blue', 700, true);
          add(`<path d="M${x} ${y + 56}v${messages.length * 44 + 20}" stroke="var(--wire)" stroke-dasharray="5 5" opacity=".55"/>`);
        });
        y += 56;
        messages.forEach(([from,to,label]) => {
          y += 44;
          const outgoing = from < to;
          const mid = (xs[from] + xs[to]) / 2;
          const color = outgoing ? 'blue' : 'green';
          if (!outgoing) add(`<rect x="${mid - 16}" y="${y - 34}" width="32" height="30" fill="var(--bg)"/>`);
          text(mid, y - 11, label, 18, color, 600, true);
          add(`<path d="M${xs[from]} ${y}H${xs[to]}" stroke="var(--${color})" stroke-width="2"${outgoing ? '' : ' stroke-dasharray="7 5"'} marker-end="url(#tip)"/>`);
        });
        text(839, y - 58, '循环上限 · maxIterations', 18, 'muted', 500, true);
      }
      note('check', '前端用 fetch + ReadableStream 读取');
      note('lock', 'Trace 保存状态需要单独确认');
    }
    flow.draw({heading, note, path, row, bar, lanes, layers, converge, split, down, loop, sequence});
    return y + edge;
  }

  let height, title;
  if (flows[name]) {
    title = flows[name].title;
    height = drawFlow(flows[name]);
  } else if (name === 'architecture') {
    title = 'Elpis 3.0 · 编程助手维护代码，应用内 Agent 处理请求';
    const lanes = [
      ['blue', 'terminal', '编程助手', '开发时', [
        ['读业务约定', 'Context · 规则、实现和测试'],
        ['查调用影响', 'RepoMap · 重扫声明范围'],
        ['验证改动', '运行测试，按需用 Observe 和 Eval 复核'],
      ]],
      ['green', 'chat', '应用内 Agent', '运行时', [
        ['接收请求', '内置 HTTP 通过 ai.access 授权'],
        ['选择动作', 'LangGraph · 规划、执行、观察'],
        ['调用业务', 'Skill 或 Tool 按授权范围执行'],
      ]],
    ];
    const bottom = pair(edge, compact ? 280 : 300, (x, y, i) => {
      const [color, symbol, actor, phase, rows] = lanes[i];
      panel(x, y, half, compact ? 280 : 300, color);
      icon(symbol, x + 22, y + 20, color);
      text(x + 66, y + 45, actor, 26, color, 700);
      text(x + half - (compact ? 72 : 90), y + 43, phase, 18, color, 600);
      line(`M${x + 37} ${y + 91}v${compact ? 132 : 144}`);
      rows.forEach(([label, detail], j) => {
        const cy = y + 91 + j * (compact ? 66 : 72);
        add(`<circle cx="${x + 37}" cy="${cy}" r="6" fill="var(--card)" stroke="var(--${color})" stroke-width="3"/>`);
        text(x + 60, cy + 6, label, 21, 'ink', 650);
        text(x + 60, cy + 32, detail, 18, 'muted');
      });
    });
    const y = merge(bottom);
    panel(edge, y, inner, compact ? 152 : 120, 'violet');
    icon('layers', edge + 22, y + 20, 'violet');
    text(edge + 66, y + 45, '应用定义业务能力与访问规则', 24, 'violet', 700);
    text(edge + 24, y + 82, 'Capability 记录规则和代码位置', 20);
    text(compact ? edge + 24 : 600, y + (compact ? 118 : 82), 'Core 绑定服务与 Skill 共用的处理函数', 20);
    const base = y + (compact ? 174 : 144);
    text(edge + 8, base + 21, '全栈应用', 20, 'ink', 700);
    text(edge + (compact ? 90 : 124), base + 21, 'Vite + Vue  ·  NestJS  ·  TypeScript', 19, 'muted');
    text(compact ? edge + 8 : 600, base + (compact ? 51 : 21), 'Sandbox 仅在显式调用时隔离已登记任务', 18, 'muted');
    text(edge + 8, base + (compact ? 87 : 56), 'aiRuntime: false 关闭内置运行时', 18, 'blue', 600);
    text(compact ? edge + 8 : 600, base + (compact ? 114 : 56), '编程助手仍可查规则、查影响、跑测试', 18, 'muted');
    height = base + (compact ? 140 : 88);
  } else if (name === 'maintenance') {
    title = '编程助手如何检查一次库存改动';
    icon('branch', edge, edge, 'blue');
    text(edge + 44, edge + 24, '修改库存字段，怎样检查影响？', 23, 'ink', 700);
    const steps = [
      ['查规则', 'Context', '从 stock.read 找到约定', '成本字段必须留在服务端'],
      ['查影响', 'RepoMap', 'impact stock.read --strict', '重扫 src，核对 stock.skill.js'],
      ['改代码', '回归测试', '先测字段范围，再修改实现', '运行 node check.js 验证服务'],
    ];
    steps.forEach(([action, tool, first, second], i) => {
      const x = compact ? edge : edge + i * 360;
      const y = edge + 54 + (compact ? i * 156 : 0);
      panel(x, y, compact ? inner : 328, compact ? 126 : 172);
      text(x + 20, y + 36, '0' + (i + 1) + '    ' + action, 21, 'blue', 700);
      text(x + (compact ? 130 : 148), y + 36, tool, 19, 'muted', 600);
      text(x + 20, y + (compact ? 72 : 91), first, 19, 'ink', 600);
      text(x + 20, y + (compact ? 100 : 130), second, 18, 'muted');
      if (i < 2) line(compact ? `M190 ${y + 126}v25` : `M${x + 328} ${y + 86}h27`, true);
    });
    const y = edge + (compact ? 526 : 268);
    icon('check', edge, y, 'green');
    text(edge + 44, y + 24, '涉及 Agent 时，再核对执行和回答', 22, 'ink', 700);
    const bottom = pair(y + 55, compact ? 128 : 146, (x, top, i) => {
      panel(x, top, half, compact ? 128 : 146, 'green');
      text(x + 22, top + 38, i ? 'Eval  ·  对照独立预期' : 'Observe  ·  还原实际执行', 21, 'green', 700);
      text(x + 22, top + 76, i ? '工具读到 7，回答却只说“已完成”' : '按 runId 查授权范围内的 Trace', 19);
      text(x + 22, top + 105, i ? '回答仍不合格，应说明 A1 库存为 7' : '核对版本、执行步骤与实际取数记录', 18, 'muted');
    });
    height = bottom + edge;
  } else {
    title = '库存查询 · 普通服务与 Agent Skill 共用一次绑定';
    const top = pair(edge, 92, (x, y, i) => {
      const color = i ? 'green' : 'blue';
      panel(x, y, half, 92, color);
      icon(i ? 'chat' : 'terminal', x + 20, y + 28, color);
      text(x + 68, y + 37, i ? '应用内 Agent' : '普通服务', 22, color, 700);
      text(x + 68, y + 67, i ? '通过 read-stock Skill 查询 A1' : '调用库存服务查询 A1', 18, 'muted');
    });
    const y = merge(top);
    panel(edge, y, inner, compact ? 360 : 240, 'violet');
    text(width / 2, y + 42, 'stock.invoke(input, caller)', 24, 'violet', 700, true);
    text(width / 2, y + 73, '应用单独提供可信的 caller', 19, 'muted', 400, true);
    const steps = [['parse', '提取商品号 A1'], ['authorize', '核对仓库和读取权限'], ['execute', '读取北仓库存'], ['present', '仅返回商品号与数量']];
    steps.forEach(([key, label], i) => {
      const x = compact ? edge + 14 : 60 + i * 260;
      const cy = y + (compact ? 98 + i * 66 : 105);
      add(`<rect x="${x}" y="${cy}" width="${compact ? 320 : 220}" height="${compact ? 46 : 102}" rx="10" fill="var(--tint)"/>`);
      text(x + (compact ? 12 : 110), cy + (compact ? 29 : 39), key, 21, 'violet', 700, !compact);
      text(x + (compact ? 116 : 110), cy + (compact ? 29 : 74), label, 18, 'ink', 400, !compact);
      if (i < 3) line(compact ? `M190 ${cy + 46}v16` : `M${x + 220} ${cy + 51}h34`, true);
    });
    const base = y + (compact ? 380 : 266);
    for (const i of [0, 1]) {
      const x = compact ? edge : edge + i * 540;
      const cy = base + (compact ? i * 76 : 0);
      const color = i ? 'green' : 'amber';
      icon(i ? 'check' : 'lock', x + 7, cy, color);
      text(x + 50, cy + 22, i ? '授权通过' : '拒绝访问', 20, color, 700);
      text(x + 50, cy + 51, i ? '返回 A1 和数量 7，隐藏成本' : '在 authorize 停止，读取 0 次', 18, 'muted');
    }
    height = base + (compact ? 153 : 86);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" font-family="system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif">
  <!-- Generated by docs/site/diagrams.mjs -->
  <title>${title}</title>
  <style>
    svg { --bg:#f2f6fe; --card:#fff; --line:#c6d5eb; --ink:#162844; --muted:#435979; --wire:#8198b9; --blue:#175bc4; --green:#007663; --violet:#6341c1; --amber:#ae470d; --tint:#f0edff }
    @media (prefers-color-scheme:dark) {
      svg { --bg:#101b2f; --card:#16253c; --line:#364c6c; --ink:#f1f6ff; --muted:#bacce5; --wire:#829dc1; --blue:#81b8ff; --green:#5ee2c1; --violet:#c2aeff; --amber:#ffb47e; --tint:#2b3052 }
    }
  </style>
  <defs><marker id="tip" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3 0 6Z" fill="var(--wire)"/></marker></defs>
  <rect width="100%" height="100%" fill="var(--bg)"/>
${parts.join('\n')}
</svg>
`;
}

export async function buildDiagrams() {
  for (const name of ['architecture', 'maintenance', 'core', ...Object.keys(flows)]) {
    for (const compact of [false, true]) {
      const file = name + (compact ? '-compact' : '') + '.svg';
      await writeFile(new URL('../assets/' + file, import.meta.url), diagram(name, compact));
    }
  }
}
