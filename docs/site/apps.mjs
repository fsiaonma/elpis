// Project marks and addresses from the original gallery (3055d19).
const PROJECT_LOGOS = {
  'elpis-rag': {
    from: '#40c057', to: '#1b7f46', glow: 'rgba(64,192,87,0.32)',
    mark: '<path d="M32 11l1.8 4.2L38 17l-4.2 1.8L32 23l-1.8-4.2L26 17l4.2-1.8Z" fill="#ffe066"/><path d="M14 27.5c0-2 1.6-3.5 3.6-3.5 5.4 0 10.6 1.8 14.4 5v20.5c-3.8-3-9-4.5-14.4-4.5-2 0-3.6-1.5-3.6-3.5Z" fill="#fff"/><path d="M50 27.5c0-2-1.6-3.5-3.6-3.5-5.4 0-10.6 1.8-14.4 5v20.5c3.8-3 9-4.5 14.4-4.5 2 0 3.6-1.5 3.6-3.5Z" fill="#fff" opacity="0.86"/><path d="M32 29v20.5" stroke="#1b7f46" stroke-width="2.4" stroke-linecap="round"/><path d="M19.5 32.5c2.8.3 5.4 1 7.6 2M19.5 38.5c2.8.3 5.4 1 7.6 2M44.5 32.5c-2.8.3-5.4 1-7.6 2M44.5 38.5c-2.8.3-5.4 1-7.6 2" stroke="#1b7f46" stroke-width="2.2" stroke-linecap="round" opacity="0.7"/>',
  },
  'resume-studio': {
    from: '#8b7bff', to: '#4a32d4', glow: 'rgba(139,123,255,0.34)',
    mark: '<rect x="17" y="12" width="26" height="36" rx="5" fill="#fff"/><circle cx="25.5" cy="22" r="3.6" fill="#6a55ea"/><path d="M32.5 20.5h6M32.5 24.5h4M22 31.5h16M22 37h10" stroke="#6a55ea" stroke-width="2.6" stroke-linecap="round"/><circle cx="43" cy="45" r="9" fill="#ffc94d"/><path d="m38.8 45.2 3 3 5.4-6" fill="none" stroke="#3b2aa8" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  'ai-radar': {
    from: '#1b1f24', to: '#13161a', glow: 'rgba(9,174,120,0.32)', border: true,
    mark: '<g transform="translate(10 10) scale(1.1)"><path d="M22 3A17 17 0 1 0 37 17M21 10a10 10 0 1 0 9 9M20 20 34 6" fill="none" stroke="#09ae78" stroke-linecap="round" stroke-width="4"/><circle cx="20" cy="20" r="3.8" fill="#09ae78"/><circle cx="34" cy="6" r="3.7" fill="#09ae78"/></g>',
  },
  'elpis-fitroom': {
    from: '#ff9f6b', to: '#e85d4c', glow: 'rgba(255,159,107,0.34)',
    mark: '<path d="M17 32V23l15-11 15 11v9" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/><rect x="24" y="32" width="16" height="13" rx="2" fill="#fff" opacity="0.92"/><path d="M28 37h8M28 41h5" stroke="#e85d4c" stroke-width="2" stroke-linecap="round"/><rect x="36" y="34" width="8" height="6" rx="1.2" fill="#ffe066"/>',
  },
  'elpis-wayplay': {
    from: '#3b9eff', to: '#1d6fd4', glow: 'rgba(59,158,255,0.32)',
    mark: '<path d="M15 44c9-15 13-23 17-29 4 6 8 14 17 29" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/><circle cx="21" cy="38" r="4" fill="#fff"/><circle cx="41" cy="24" r="4" fill="#ffe066"/><circle cx="46" cy="44" r="3.5" fill="#fff"/>',
  },
  'elpis-careermap': {
    from: '#34d399', to: '#0f766e', glow: 'rgba(52,211,153,0.32)',
    mark: '<path d="M16 46h14V34h10V22h8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="46" r="4" fill="#fff"/><circle cx="30" cy="34" r="3.6" fill="#fff" opacity="0.9"/><circle cx="40" cy="22" r="3.6" fill="#fff" opacity="0.9"/><circle cx="48" cy="22" r="4.4" fill="#ffe066"/>',
  },
  'elpis-playlab': {
    from: '#a855f7', to: '#6366f1', glow: 'rgba(168,85,247,0.34)',
    mark: '<rect x="15" y="38" width="4" height="12" rx="2" fill="#fff"/><rect x="23" y="30" width="4" height="20" rx="2" fill="#fff"/><rect x="31" y="34" width="4" height="16" rx="2" fill="#fff"/><circle cx="44" cy="22" r="9" fill="#fff" opacity="0.92"/><path d="m40 22 3.5 2.8 5.5-6.5" fill="none" stroke="#6366f1" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  'elpis-lens': {
    from: '#41e0d6', to: '#8f7bff', glow: 'rgba(65,224,214,0.32)',
    mark: '<ellipse cx="32" cy="47" rx="21" ry="6.5" fill="none" stroke="#fff" stroke-width="1.5" opacity="0.28"/><ellipse cx="32" cy="42.5" rx="17" ry="5.2" fill="none" stroke="#fff" stroke-width="1.5" opacity="0.5"/><circle cx="32" cy="28" r="15" fill="none" stroke="#fff" stroke-width="5"/><circle cx="32" cy="28" r="5.5" fill="#fff"/><path d="M44.5 15.5 50 10M19.5 15.5 14 10" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="0.75"/><circle cx="51.5" cy="8.5" r="2.6" fill="#ffe066"/><circle cx="12.5" cy="8.5" r="2.6" fill="#fff"/>',
  },
};

export function renderProjectLogo(key) {
  const l = PROJECT_LOGOS[key];
  const id = `plogo-${key}`;
  return `<svg class="eco-icon" viewBox="0 0 64 64" aria-hidden="true" style="--glow:${l.glow}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${l.from}"/><stop offset="1" stop-color="${l.to}"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="url(#${id})"${l.border ? ' stroke="rgba(148,163,184,0.45)" stroke-width="1.5"' : ''}/>${l.mark}</svg>`;
}

export const applications = [
  { id: 'demo', summary: 'Match the skills in a résumé to the requirements of a job.', purpose: '从简历里提取技能证据，对照岗位查看匹配度。', logo: 'resume-studio', name: '智能简历分析', en: 'Resume Studio', href: 'https://fsiaonma.github.io/elpis-demo/' },
  { id: 'fitroom', summary: 'Arrange furniture to scale and check walkways against a budget.', purpose: '按户型、尺寸和预算摆放家具，检查通行空间。', logo: 'elpis-fitroom', name: '小屋沙盘', en: 'FitRoom', href: 'https://fsiaonma.github.io/elpis-fitroom/' },
  { id: 'wayplay', summary: 'Plan each travel day on a map and adjust stops and costs.', purpose: '按天串起目的地，在地图上调整路线和预算。', logo: 'elpis-wayplay', name: '途演行程规划', en: 'Wayplay', href: 'https://fsiaonma.github.io/elpis-wayplay/' },
  { id: 'careermap', summary: 'Explore career choices and compare the paths they open up.', purpose: '试走不同的职业路径，比较每次选择带来的变化。', logo: 'elpis-careermap', name: '职途职业沙盘', en: 'Careermap', href: 'https://fsiaonma.github.io/elpis-careermap/' },
  { id: 'playlab', summary: 'Experiment with a concept by changing the inputs in a live animation.', purpose: '把一个抽象原理变成可调参数的互动动画。', logo: 'elpis-playlab', name: '万物互联实验室', en: 'Playlab', href: 'https://fsiaonma.github.io/elpis-playlab/' },
  { id: 'rag', summary: 'Ask questions about your documents and check the cited passages.', purpose: '围绕上传的文档提问，沿引用回到原文核对答案。', logo: 'elpis-rag', name: '智能知识问答', en: 'Elpis RAG', href: 'https://fsiaonma.github.io/elpis-rag/' },
  { id: 'radar', summary: 'Follow AI news, hiring trends and open source projects.', purpose: '浏览每日 AI 资讯，追踪就业趋势和开源项目。', logo: 'ai-radar', name: 'AI 资讯雷达', en: 'AI Radar', href: 'https://fsiaonma.github.io/elpis-radar/' },
  { id: 'lens', summary: 'Watch a browser agent use a product and review where it struggled.', purpose: '让智能体在浏览器里试用产品，回看遇到的问题。', logo: 'elpis-lens', name: '体验之镜', en: 'Elpis Lens', href: 'https://fsiaonma.github.io/elpis-lens/' },
];

// Public, deliberately small projections from the reviewed application examples.
export const examples = {
  radar: {
    demo: 'index.html',
    id: 'radar.rank', source: 'lib/rank.mjs',
    flow: ['资讯入库 → 链接归一化 → 去重排序', 'News ingestion → URL normalization → ranking'],
    check: ['跟踪参数和锚点不产生新条目。保留最早发现时间，改变业务参数则保留两条。', 'Tracking parameters and fragments do not split a story. Keep the first observation time.'],
  },
  demo: {
    demo: 'resume-studio/',
    id: 'resume.owner', source: 'app/modules/resume/resume-access.ts',
    flow: ['简历控制器 → 归属检查 → 文件记录', 'Résumé controller → ownership check → file record'],
    check: ['只有上传账号可以读取归属记录指向的简历。其他账号和不存在的编号收到相同错误。', 'Only the uploader can access the résumé. Missing and unauthorized records have the same response.'],
  },
  fitroom: {
    demo: 'demo/?example=bedroom-edit',
    id: 'fitroom.evaluate', source: 'app/modules/fitroom/fitroom.spatial.ts',
    flow: ['房间预设 → 空间计算 → 通行诊断', 'Room preset → geometry engine → clearance report'],
    check: ['28 平米 L 型原方案应报衣柜开门受阻和 48 厘米窄道，改造预设不应继续报开门受阻。', 'Flag a blocked door and a 48 cm passage in the original studio layout.'],
  },
  wayplay: {
    demo: 'demo/?example=cq-classic-4d',
    id: 'trip.constraints', source: 'app/modules/trip/trip.engine.ts',
    flow: ['行程编排 → 约束提取 → 规划参数', 'Itinerary orchestration → constraint parser → planning inputs'],
    check: ['重庆三日游应识别两位长辈、一名儿童和总预算 4000 元，不能把年龄当人数。', 'Read two seniors, one child and a total budget of 4,000 yuan for three days in Chongqing.'],
  },
  careermap: {
    demo: 'demo/?s=sdemo-offer',
    id: 'careermap.share', source: 'app/modules/careermap/careermap.share.ts',
    flow: ['世界状态 → 分享投影 → 只读地图', 'World state → public projection → read-only map'],
    check: ['分享视图使用独立编号，仅保留已定位节点，过滤隐藏分支和私有对话。分享前仍要检查生成文字。', 'Use a separate share ID. Hide unplaced branches and private conversations. Review generated text before sharing.'],
  },
  playlab: {
    demo: 'demo/?id=exp-977aec3c',
    id: 'playlab.repair', source: 'app/modules/lab/lab.eval.ts',
    flow: ['实验模板 → 参数校验 → 自动修复', 'Experiment template → validation → repair'],
    check: ['滑块上下限倒置时把最大值修复为最小值加 10，越界默认值回到中点。', 'Repair inverted slider bounds and reset an out-of-range default to the midpoint.'],
  },
  rag: {
    demo: 'demo/',
    id: 'rag.chunk', source: 'app/rag/chunk-document.ts',
    flow: ['摄取流水线 → 文档分块 → 引用元数据', 'Ingestion pipeline → chunking → citation metadata'],
    check: ['结构化分块按原页码标记文档与知识库。相同内容出现在不同页时引用不能合并。', 'Keep identical text on separate pages independently citable by document, page and knowledge base.'],
  },
  lens: {
    demo: 'demo/#/s/demo-replay',
    id: 'lens.redact', source: 'app/lens/security/redact.ts',
    flow: ['浏览会话 → 脱敏规则 → 记录摘要', 'Browser session → redaction → log summary'],
    check: ['日志中已知敏感值和链接的 token 应被遮蔽，保留普通参数以便复核。只覆盖已知模式。', 'Mask known secrets and token values while keeping non-sensitive parameters. Coverage is pattern-based.'],
  },
};
