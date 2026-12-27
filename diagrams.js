// 文章里的图。Markdown 里写 <div class="dg" data-dg="名字">…</div>，这里把它变成动图。
// 没有脚本时会显示 div 里原来的文字。
{
  const GREEN = '#1f8a65', ORANGE = '#c9711a', BLUE = '#4a6fc9', GRAY = '#9aa0aa';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const put = (el, attrs, kids) => {
    for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
    el.append(...kids);
    return el;
  };
  const h = (tag, attrs = {}, ...kids) => put(document.createElement(tag), attrs, kids);
  const s = (tag, attrs = {}, ...kids) => put(document.createElementNS(NS, tag), attrs, kids);
  const fmt = (v, d = 0) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace('-', '−');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---- 控件 ----
  const button = (text, on, cls = 'dg-btn') => {
    const b = h('button', { type: 'button', class: cls }, text);
    b.addEventListener('click', on);
    return b;
  };
  const row = (root) => { const r = h('div', { class: 'dg-row' }); root.append(r); return r; };
  const slider = (root, label, min, max, step, value, show, on) => {
    const out = h('output', {}, show(value));
    const input = h('input', { type: 'range', min, max, step, value });
    input.addEventListener('input', () => { out.textContent = show(+input.value); on(+input.value); });
    root.append(h('label', { class: 'dg-slider' }, h('span', {}, label), input, out));
  };
  const seg = (root, names, on) => {
    const box = h('div', { class: 'dg-seg', role: 'group' });
    const pick = (i) => { [...box.children].forEach((b, j) => b.setAttribute('aria-pressed', i === j)); on(i); };
    names.forEach((n, i) => box.append(button(n, () => pick(i), '')));
    root.append(box);
    return pick;
  };
  const note = (root) => { const p = h('p', { class: 'dg-note' }); root.append(p); return p; };
  const tween = (from, to, draw, ms = 600) => {
    if (still) return draw(to);
    const t0 = performance.now();
    const step = (t) => {
      const k = clamp((t - t0) / ms, 0, 1), e = 1 - (1 - k) ** 3;
      draw(from.map((a, i) => a + (to[i] - a) * e));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  // 自动演示：图在屏幕上时每帧调用 step(dt)，读者一动手就停。
  const auto = (root, step) => {
    let on = !still, seen = false, frame = 0, last = 0;
    const loop = (t) => {
      frame = 0;
      if (!on || !seen) return;
      step(Math.min(t - last, 60));
      last = t;
      frame = requestAnimationFrame(loop);
    };
    const run = () => { if (!frame && on && seen) { last = performance.now(); frame = requestAnimationFrame(loop); } };
    const b = button('', () => set(!on));
    const set = (v) => { on = v; b.textContent = v ? '暂停演示' : '自动演示'; run(); };
    const tail = root.lastElementChild;
    (tail.className === 'dg-row' ? tail : row(root)).append(b);
    set(on);
    for (const type of ['pointerdown', 'keydown']) root.addEventListener(type, (e) => { if (on && e.target.closest('input, button') && !b.contains(e.target)) set(false); });
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { threshold: 0.3 }).observe(root);
  };
  // 让第一个滑块自己来回移动。
  const sweep = (root, ms = 9000) => {
    const input = root.querySelector('input');
    const a = +input.min, b = +input.max;
    let phase = Math.asin(((+input.value - a) / (b - a)) * 2 - 1);
    auto(root, (dt) => {
      if (Math.abs(+input.value - (a + (b - a) * (Math.sin(phase) + 1) / 2)) > (b - a) / 4) phase = Math.asin(((+input.value - a) / (b - a)) * 2 - 1);
      phase += (dt / ms) * 2 * Math.PI;
      const old = input.value;
      input.value = a + ((b - a) * (Math.sin(phase) + 1)) / 2;
      if (input.value !== old) input.dispatchEvent(new Event('input'));
    });
  };
  // 每隔一会儿做下一件事。
  const every = (root, ms, next) => { let w = 0; auto(root, (dt) => { if ((w += dt) > ms) { w = 0; next(); } }); };

  // ---- 坐标图 ----
  let uid = 0;
  const plot = (root, { x, y, xt, yt, xl, yl, H = 270, fx = String, fy = String, alt }) => {
    const W = 480, L = 54, R = 16, T = 26, B = 44;
    const X = (v) => L + ((v - x[0]) / (x[1] - x[0])) * (W - L - R);
    const Y = (v) => H - B - ((v - y[0]) / (y[1] - y[0])) * (H - T - B);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'dg-plot', role: 'img', 'aria-label': alt });
    const id = `dg-clip-${uid++}`;
    svg.append(s('clipPath', { id }, s('rect', { x: L, y: T - 4, width: W - L - R + 6, height: H - T - B + 8 })));
    for (const v of yt) svg.append(
      s('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'grid' }),
      s('text', { x: L - 8, y: Y(v) + 5, 'text-anchor': 'end' }, fy(v)));
    for (const v of xt) svg.append(s('text', { x: X(v), y: H - B + 20, 'text-anchor': 'middle' }, fx(v)));
    svg.append(s('text', { x: W - R, y: H - 5, 'text-anchor': 'end', class: 'axis' }, xl), s('text', { x: 4, y: 14, class: 'axis' }, yl));
    const layer = s('g', { 'clip-path': `url(#${id})` });
    svg.append(layer);
    root.append(svg);
    return {
      svg, X, Y, layer,
      line: (color, width = 2.5, dash) => {
        const p = s('path', { fill: 'none', stroke: color, 'stroke-width': width, 'stroke-dasharray': dash, 'stroke-linejoin': 'round' });
        layer.append(p);
        return (pts) => p.setAttribute('d', pts.map(([a, b], i) => `${i ? 'L' : 'M'}${X(a).toFixed(1)} ${Y(b).toFixed(1)}`).join(''));
      },
      dot: (color) => {
        const c = s('circle', { r: 6, fill: color, stroke: '#fff', 'stroke-width': 2 });
        svg.append(c);
        return (a, b) => { c.setAttribute('cx', X(a)); c.setAttribute('cy', Y(b)); };
      },
      text: (str, a, b, anchor = 'start') => {
        const t = s('text', { x: X(a), y: Y(b), 'text-anchor': anchor, class: 'mark' }, str);
        svg.append(t);
        return t;
      },
    };
  };
  const legend = (root, items) => root.append(h('div', { class: 'dg-legend' },
    ...items.map(([c, t]) => h('span', { style: `--c:${c}` }, t))));

  // 横条：每行一个名字、一根条、一个数。
  const bars = (root) => {
    const box = h('div', { class: 'dg-bars' });
    root.append(box);
    const rows = new Map();
    return (name, value, max, text, color = GRAY) => {
      if (!rows.has(name)) {
        const fill = h('i'), val = h('b');
        box.append(h('div', {}, h('span', {}, name), h('div', { class: 'track' }, fill), val));
        rows.set(name, { fill, val });
      }
      const r = rows.get(name);
      r.fill.style.width = `${clamp((value / max) * 100, 0, 100)}%`;
      r.fill.style.background = color;
      r.val.textContent = text;
    };
  };

  const D = {};

  // ---- 循环图：把 <ol><li><b>短名</b>说明</li></ol> 变成会转的圈 ----
  // 多个 <ol data-name="…"> 可以切换；<ol data-open> 表示首尾不相连。
  D.cycle = (root) => {
    const loops = [...root.querySelectorAll('ol')].map((ol) => ({
      name: ol.dataset.name, open: 'open' in ol.dataset, center: ol.dataset.center ?? '',
      steps: [...ol.children].map((li) => {
        const b = li.querySelector('b');
        const name = b.textContent;
        b.remove();
        return { name, text: li.textContent.trim() };
      }),
    }));
    root.replaceChildren();
    const W = 480, H = 350, cx = 240, cy = 175, rx = 160, ry = 135;
    let loop, nodes, pos = 0, at = 0, playing = false, seen = false, wait = 0, last = 0, goal = 0;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'dg-cycle', role: 'img' });
    const angle = (k) => -Math.PI / 2 + (k / loop.steps.length) * 2 * Math.PI;
    const point = (k) => [cx + rx * Math.cos(angle(k)), cy + ry * Math.sin(angle(k))];
    const arc = (a, b) => {
      let d = '';
      for (let i = 0; i <= 24; i++) { const [px, py] = point(a + ((b - a) * i) / 24); d += `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`; }
      return d;
    };
    const dot = s('circle', { r: 8, fill: ORANGE, stroke: '#fff', 'stroke-width': 2 });
    const title = h('b'), body = h('span'), count = h('small');
    const mark = () => {
      nodes.forEach((g, i) => g.classList.toggle('on', i === at));
      count.textContent = `${at + 1} / ${loop.steps.length}`;
      title.textContent = loop.steps[at].name;
      body.textContent = loop.steps[at].text;
    };
    const place = () => { const [px, py] = point(pos); dot.setAttribute('cx', px); dot.setAttribute('cy', py); };
    const build = (i) => {
      loop = loops[i];
      const n = loop.steps.length;
      svg.replaceChildren();
      svg.setAttribute('aria-label', `${loop.open ? '步骤' : '循环'}：${loop.steps.map((x) => x.name).join('，')}`);
      for (let k = 0; k < (loop.open ? n - 1 : n); k++) {
        svg.append(s('path', { d: arc(k, k + 1), class: 'ring' }));
        const [ax, ay] = point(k + 0.5), [bx, by] = point(k + 0.52);
        svg.append(s('path', { d: 'M-7 -6L6 0L-7 6Z', class: 'tip', transform: `translate(${ax} ${ay}) rotate(${(Math.atan2(by - ay, bx - ax) * 180) / Math.PI})` }));
      }
      svg.append(s('text', { x: cx, y: cy + 6, 'text-anchor': 'middle', class: 'center' }, loop.center), dot);
      nodes = loop.steps.map((step, k) => {
        const [px, py] = point(k), w = step.name.length * 18 + 26;
        const g = s('g', { class: 'node', transform: `translate(${clamp(px, w / 2 + 2, W - w / 2 - 2)} ${py})` },
          s('rect', { x: -w / 2, y: -20, width: w, height: 40, rx: 20 }), s('text', { y: 6, 'text-anchor': 'middle' }, step.name));
        g.addEventListener('click', () => { stop(); jump(k); });
        svg.append(g);
        return g;
      });
      jump(0);
    };
    const jump = (k) => { at = goal = pos = k; wait = 0; mark(); place(); };
    const go = (d) => {
      const n = loop.steps.length;
      if (still || (loop.open && (at + d < 0 || at + d >= n))) return jump((at + d + n) % n);
      if (goal !== pos) jump(at);
      goal = at + d;
      run();
    };
    let frame = 0;
    const run = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
    const tick = (t) => {
      frame = 0;
      const dt = Math.min(t - last, 60);
      last = t;
      if (goal !== pos) {
        const d = Math.sign(goal - pos) * (dt / 900);
        pos = Math.abs(goal - pos) <= Math.abs(d) ? goal : pos + d;
        if (pos === goal) { const n = loop.steps.length; at = goal = pos = (goal + n) % n; wait = 0; mark(); }
        place();
      } else if (playing && seen && (wait += dt) > 2600) go(1);
      if (goal !== pos || (playing && seen)) run();
    };
    const play = button('', () => (playing ? stop() : start()));
    const start = () => { playing = true; play.textContent = '暂停'; run(); };
    const stop = () => { playing = false; play.textContent = '播放'; };
    if (loops.length > 1) seg(root, loops.map((l) => l.name), build)(0); else build(0);
    root.append(svg, h('p', { class: 'dg-step' }, count, title, body));
    row(root).append(button('上一步', () => { stop(); go(-1); }), play, button('下一步', () => { stop(); go(1); }));
    if (still) stop(); else start();
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) run(); }, { threshold: 0.3 }).observe(svg);
  };

  // ---- 静态横条：<ol><li data-v="1654" data-on>社保</li></ol> ----
  D.bars = (root) => {
    const items = [...root.querySelectorAll('li')].map((li) => [li.textContent, +li.dataset.v, 'on' in li.dataset]);
    root.replaceChildren();
    const bar = bars(root), max = Math.max(...items.map((i) => i[1]));
    for (const [n, v, on] of items) bar(n, v, max, v.toLocaleString('en-US'), on ? GREEN : GRAY);
  };

  // ---- 央行资产负债表 ----
  D.balance = (root) => {
    root.replaceChildren();
    const start = { 国债: 100, 外汇: 100, 对银行贷款: 50, 准备金: 120, 现金: 80, 政府存款: 50, 央行票据: 0 };
    const A = ['国债', '外汇', '对银行贷款'], Lb = ['准备金', '现金', '政府存款', '央行票据'];
    const ops = [
      ['买国债', { 国债: 30, 准备金: 30 }, '资产和准备金同时增加：扩表，流动性变多。'],
      ['买外汇', { 外汇: 30, 准备金: 30 }, '和买国债一样：扩表，流动性变多。'],
      ['发央票', { 准备金: -30, 央行票据: 30 }, '总资产没变，准备金少了：这就是冲销。'],
      ['MLF 到期不续', { 对银行贷款: -30, 准备金: -30 }, '资产和准备金同时减少：被动缩表。'],
      ['财政花钱', { 政府存款: -30, 准备金: 30 }, '央行没有操作，准备金却多了：钱从政府户头回到银行。'],
    ];
    let v = { ...start };
    const r = row(root);
    const cols = h('div', { class: 'dg-tacc' });
    const cells = {};
    for (const [name, keys] of [['资产', A], ['负债', Lb]]) {
      const col = h('div', { class: 'col' });
      for (const k of keys) { cells[k] = h('div', { class: k === '准备金' ? 'cell key-cell' : 'cell' }); col.append(cells[k]); }
      cols.append(h('div', {}, h('p', {}, name), col));
    }
    root.append(cols);
    const p = note(root);
    const btns = ops.map(([name, d, why]) => button(name, () => {
      for (const k in d) v[k] += d[k];
      draw(why);
    }));
    r.append(...btns, button('重来', () => { v = { ...start }; draw('点上面的按钮，看两边怎么变。绿色是准备金，也就是银行手里的流动性。'); }));
    const draw = (why) => {
      for (const k in v) {
        cells[k].style.height = `${v[k] * 0.75}px`;
        cells[k].textContent = v[k] >= 20 ? `${k} ${v[k]}` : '';
      }
      const total = A.reduce((t, k) => t + v[k], 0);
      btns.forEach((b, i) => { b.disabled = Object.entries(ops[i][1]).some(([k, d]) => v[k] + d < 0) || total > 370; });
      p.textContent = `总资产 ${total}，准备金 ${v.准备金}。${why}`;
    };
    draw('点上面的按钮，看两边怎么变。绿色是准备金，也就是银行手里的流动性。');
    let k = 0;
    every(root, 2600, () => { r.children[k].click(); k = (k + 1) % r.children.length; });
  };

  // ---- QE 与 YCC ----
  D.qe = (root) => {
    root.replaceChildren();
    const draw = (x) => {
      const free = 0.45 + 0.35 * x;
      const q = Math.max(0, free - 1.05), y = Math.min(free, 1.5), buy = Math.max(0, x - 3);
      rate('QE', q, 4, `${fmt(q, 1)}%`, BLUE); rate('YCC', y, 4, `${fmt(y, 1)}%`, ORANGE);
      size('QE', 3, 8, '3', BLUE); size('YCC', buy, 8, fmt(buy, 1), ORANGE);
      p.textContent = x > 7 ? '抛售很猛：QE 买的量不变，利率失守；YCC 守住了利率，代价是要买很多。'
        : x > 3 ? '抛售增加：QE 下利率跟着上升，YCC 下是购买量跟着上升。' : '抛售很少：市场利率本来就低于上限，YCC 几乎不用出手。';
    };
    slider(root, '市场抛售压力', 0, 10, 0.5, 2, (v) => fmt(v, 1), (v) => draw(v));
    root.append(h('p', { class: 'dg-sub' }, '长期利率')); const rate = bars(root);
    root.append(h('p', { class: 'dg-sub' }, '央行买入量')); const size = bars(root);
    const p = note(root);
    draw(2);
    sweep(root);
  };

  // ---- 收益率曲线 ----
  D.curve = (root) => {
    root.replaceChildren();
    const M = [0.25, 1, 2, 5, 10, 30], names = ['3月', '1年', '2年', '5年', '10年', '30年'];
    const modes = [
      ['正常', [2, 4.2], '短期利率低，长期利率多出一块期限溢价，曲线向上。'],
      ['加息变平', [4, 4.3], '央行加息先抬高短端。长端主要看未来，动得少，曲线变平。'],
      ['倒挂', [5.4, 3.8], '短期利率很高，但市场预期以后会降息，抢着锁定长债，长端反而更低。'],
      ['降息变陡', [1.5, 3.6], '央行真的降息了，短端快速下降，曲线重新变陡。'],
    ];
    const pick = seg(root, modes.map((m) => m[0]), (i) => { tween(now, modes[i][1], draw); p.textContent = modes[i][2]; });
    const g = plot(root, { x: [0, 5], y: [0, 6], xt: [0, 1, 2, 3, 4, 5], yt: [0, 2, 4, 6], fx: (i) => names[i], fy: (v) => `${v}%`, xl: '期限', yl: '收益率', alt: '不同情形下的收益率曲线' });
    const line = g.line(GREEN, 3), dots = M.map(() => g.dot(GREEN));
    let now = [2, 4.2];
    const draw = (v) => {
      now = v;
      const pts = M.map((m, i) => [i, v[0] + (v[1] - v[0]) * (1 - Math.exp(-m / 3))]);
      line(pts); pts.forEach((q, i) => dots[i](...q));
    };
    const p = note(root);
    pick(0);
    let k = 0;
    every(root, 3200, () => pick((k = (k + 1) % modes.length)));
  };

  // ---- 市场利率 = 预期通胀 + 实际利率 ----
  D.fisher = (root) => {
    root.replaceChildren();
    let inflation = 3, rate = 5;
    slider(root, '预期通胀', 0, 10, 0.5, inflation, (v) => `${fmt(v, 1)}%`, (v) => { inflation = v; draw(); });
    slider(root, '市场利率', 0, 10, 0.5, rate, (v) => `${fmt(v, 1)}%`, (v) => { rate = v; draw(); });
    const bar = bars(root), p = note(root);
    const draw = () => {
      const real = rate - inflation;
      bar('市场利率', rate, 10, `${fmt(rate, 1)}%`, BLUE);
      bar('补偿通胀', inflation, 10, `${fmt(inflation, 1)}%`, GRAY);
      bar('实际利率', Math.abs(real), 10, `${fmt(real, 1)}%`, real < 0 ? ORANGE : GREEN);
      p.textContent = `借出 100 元，一年后收回 ${fmt(100 + rate, 1)} 元。原来 100 元的东西，那时要 ${fmt(100 + inflation, 1)} 元。`
        + (real > 0 ? `买完还剩 ${fmt(real, 1)} 元，这才是真赚的。` : real < 0 ? `还差 ${fmt(-real, 1)} 元，拿到了利息，购买力却少了。` : '刚好买回一样多的东西，等于白借。');
    };
    draw();
    sweep(root);
  };

  // ---- 债券价格与利率 ----
  D.bond = (root) => {
    root.replaceChildren();
    const price = (y, n) => { let t = 0; for (let k = 1; k <= n; k++) t += 5 / (1 + y / 100) ** k; return t + 100 / (1 + y / 100) ** n; };
    let y = 5;
    slider(root, '市场利率', 0, 10, 0.25, y, (v) => `${fmt(v, 2)}%`, (v) => { y = v; draw(); });
    const g = plot(root, { x: [0, 10], y: [50, 160], xt: [0, 2, 4, 6, 8, 10], yt: [60, 80, 100, 120, 140, 160], fx: (v) => `${v}%`, xl: '市场利率', yl: '债券价格', alt: '债券价格随市场利率变化' });
    const xs = Array.from({ length: 41 }, (_, i) => i / 4);
    g.line(BLUE)(xs.map((x) => [x, price(x, 2)]));
    g.line(GREEN, 3)(xs.map((x) => [x, price(x, 10)]));
    const a = g.dot(BLUE), b = g.dot(GREEN);
    legend(root, [[GREEN, '10 年期'], [BLUE, '2 年期']]);
    const p = note(root);
    const draw = () => {
      a(y, price(y, 2)); b(y, price(y, 10));
      p.textContent = `票息 5%、面值 100 的债：10 年期值 ${fmt(price(y, 10), 1)}，2 年期值 ${fmt(price(y, 2), 1)}。期限越长，价格对利率越敏感。`;
    };
    draw();
    sweep(root);
  };

  // ---- 一张债券逐年折现：票息 5，面值 100，10 年 ----
  D.pv = (root) => {
    root.replaceChildren();
    slider(root, '市场利率', 0, 10, 0.25, 2, (v) => `${fmt(v, 2)}%`, (v) => draw(v));
    const years = Array.from({ length: 10 }, (_, i) => i + 1);
    const g = plot(root, { x: [0.4, 10.6], y: [0, 5], xt: years, yt: [0, 1, 2, 3, 4, 5], H: 200, xl: '第几年收到', yl: '每年 5 元利息，今天值多少', alt: '十年里每年 5 元利息折成今天的价值' });
    const cols = years.map((t) => {
      const at = { x: g.X(t - 0.32), width: g.X(t + 0.32) - g.X(t - 0.32) };
      const now = s('rect', { ...at, fill: GREEN });
      g.layer.append(s('rect', { ...at, y: g.Y(5), height: g.Y(0) - g.Y(5), fill: '#eceef1' }), now);
      return now;
    });
    legend(root, [[GREEN, '今天的价值'], ['#d3d7dd', '等待的代价']]);
    const bar = bars(root), p = note(root);
    const draw = (y) => {
      const now = years.map((t) => 5 / (1 + y / 100) ** t), interest = now.reduce((a, b) => a + b), face = 100 / (1 + y / 100) ** 10, price = interest + face;
      cols.forEach((c, i) => put(c, { y: g.Y(now[i]), height: g.Y(0) - g.Y(now[i]) }, []));
      bar('10 笔利息', interest, 150, fmt(interest, 1), GREEN);
      bar('到期的 100 元', face, 150, fmt(face, 1), GREEN);
      bar('债券价格', price, 150, fmt(price, 1), ORANGE);
      p.textContent = y < 5 ? `新债每年只付 ${fmt(y, 2)} 元，这张付 5 元，所以比面值 100 贵。` : y > 5 ? `新债每年付 ${fmt(y, 2)} 元，这张只付 5 元，所以要打折才有人买。` : '新债也付 5 元，两张一样好，价格正好是 100。';
    };
    draw(2);
    sweep(root);
  };

  // ---- 票息花掉还是再投资：面值 100，票息 5，10 年 ----
  D.reinvest = (root) => {
    root.replaceChildren();
    slider(root, '再投资利率', 0, 10, 0.5, 5, (v) => `${fmt(v, 1)}%`, (v) => draw(v));
    const years = Array.from({ length: 11 }, (_, i) => i);
    const g = plot(root, { x: [0, 10], y: [100, 180], xt: [0, 2, 4, 6, 8, 10], yt: [100, 120, 140, 160, 180], xl: '第几年', yl: '本金加累计利息（元）', alt: '利息花掉和利息再投资的十年对比' });
    g.line(GRAY, 3)(years.map((t) => [t, 100 + 5 * t]));
    const line = g.line(GREEN, 3), end = g.dot(GREEN);
    g.dot(GRAY)(10, 150);
    legend(root, [[GREEN, '利息再投资'], [GRAY, '利息拿来花掉']]);
    const p = note(root);
    const draw = (r) => {
      let saved = 0;
      const pts = years.map((t) => { if (t) saved = saved * (1 + r / 100) + 5; return [t, 100 + saved]; });
      line(pts);
      end(10, pts[10][1]);
      p.textContent = `利息花掉，10 年一共拿到 150 元。每次都按 ${fmt(r, 1)}% 再投资，一共 ${fmt(pts[10][1], 1)} 元，多出 ${fmt(pts[10][1] - 150, 1)} 元。`;
    };
    draw(5);
    sweep(root);
  };

  // ---- 加息一层层传下去（示意数字） ----
  D.relay = (root) => {
    root.replaceChildren();
    // 名字、加息前、一年后涨多少、第几个月开始动、动得多慢（月）
    const rates = [['政策利率', 4, 1, 0, 0.01], ['3 个月国债', 4, 0.95, 0, 0.3], ['浮动贷款', 7, 1, 0.4, 0.6], ['定期存款', 3, 0.7, 1, 2.5], ['活期存款', 0.3, 0.1, 2, 4], ['10 年期国债', 4.5, 0.15, 0, 1], ['旧固定房贷', 3, 0, 0, 1]];
    const says = [
      [0, '还没加息。灰色是现在的利率。'], [0.2, '央行加息，政策利率马上上去，短期国债几乎同时跟上。'],
      [1.5, '浮动利率贷款按合同重新定价，借钱的人开始多付。'], [4, '定期存款慢慢涨。会比价的储户开始搬钱，银行不得不多给。'],
      [8, '活期存款几乎没动。10 年期国债看的是未来很多年，这里只涨了一点，真实情况可能涨得多，也可能下跌。'], [11, '一年过去，签好的固定利率房贷还是 3%。'],
    ];
    let t = 0, hold = 0;
    const input = h('input', { type: 'range', min: 0, max: 12, step: 0.1, value: 0 }), out = h('output');
    input.addEventListener('input', () => { t = +input.value; draw(); });
    root.append(h('label', { class: 'dg-slider' }, h('span', {}, '加息后第几个月'), input, out));
    const bar = bars(root);
    legend(root, [[GRAY, '加息前'], [ORANGE, '加息后多出来的']]);
    const p = note(root);
    const draw = () => {
      out.textContent = fmt(t, 1);
      for (const [name, base, rise, wait, slow] of rates) {
        const v = base + (t > wait ? rise * (1 - Math.exp(-(t - wait) / slow)) : 0), cut = (base / v) * 100;
        bar(name, v, 8.5, `${fmt(v, 2)}%`, `linear-gradient(90deg, ${GRAY} ${cut}%, ${ORANGE} ${cut}%)`);
      }
      p.textContent = says.filter((x) => x[0] <= t).pop()[1];
    };
    draw();
    auto(root, (dt) => {
      if (t === 0 || t >= 12) { if ((hold += dt) < 1800) return; hold = 0; if (t >= 12) { t = 0; input.value = 0; return draw(); } }
      t = Math.min(12, t + dt * 0.0008);
      input.value = t;
      draw();
    });
  };

  // ---- 历次加息传到哪里 ----
  D.passthru = (root) => {
    root.replaceChildren();
    // 年份、政策利率、3 个月国债、10 年期国债、30 年房贷各涨多少，说明
    const cycles = [
      ['1994', 2.87, 2.79, 1.72, 1.77, '1994 年 1 月到 1995 年 2 月。加了 2.9 个百分点，房贷涨了 1.8 个，传得很足。'],
      ['1999', 1.8, 1.46, 0.51, 1, '1999 年 5 月到 2000 年 7 月。房贷涨了 1 个百分点，超过加息的一半。'],
      ['2004', 4.24, 3.93, 0.37, 0.49, '2004 年 5 月到 2006 年 7 月。加了 4.2 个百分点，房贷只涨 0.5 个，这就是格林斯潘说的谜。'],
      ['2015', 2.28, 2.25, 0.45, 0.52, '2015 年 11 月到 2019 年 1 月。加得很慢，长期利率也动得少。'],
      ['2022', 5.25, 4.97, 2.24, 3.31, '2022 年 2 月到 2023 年 8 月。新房贷涨了 3.3 个百分点，是五次里最多的。但旧的固定房贷不受影响。'],
    ];
    const names = ['政策利率', '3 个月国债', '10 年期国债', '30 年新房贷'];
    const pick = seg(root, cycles.map((c) => c[0]), (i) => {
      k = i;
      names.forEach((n, j) => bar(n, cycles[i][j + 1], 5.5, `+${fmt(cycles[i][j + 1], 1)}`, j ? (j === 1 ? BLUE : ORANGE) : GRAY));
      p.textContent = cycles[i][5];
    });
    const bar = bars(root);
    legend(root, [[GRAY, '央行定'], [BLUE, '短期，几乎全跟'], [ORANGE, '长期，每次不同']]);
    const p = note(root);
    let k = 0;
    pick(0);
    every(root, 5000, () => pick((k + 1) % cycles.length));
  };

  // ---- 历史上的倒挂 ----
  // 10 年期减 3 个月国债收益率（百分之一个百分点，月平均，1953 年 4 月起）。来源 FRED GS10、TB3MS，3 个月已换算成债券等价收益率。
  const SPREAD = '60,85,96,85,87,105,126,121,96,128,148,132,130,160,173,157,143,135,143,153,134,137,146,138,113,128,135,127,103,86,61,61,37,44,47,67,53,41,46,75,68,48,38,44,31,28,17,26,34,47,44,70,48,31,31,34,10,60,149,166,173,200,213,228,182,127,112,101,103,114,120,113,111,141,106,113,97,54,38,28,9,26,43,87,98,99,164,155,145,127,154,151,155,156,131,130,144,137,150,164,160,165,157,141,141,130,125,115,105,112,112,103,110,114,113,103,93,86,94,98,101,94,94,77,61,62,58,52,53,57,54,60,68,64,61,65,61,59,54,43,25,29,19,19,18,23,32,27,32,28,22,26,13,-10,6,16,1,2,20,9,13,-34,-49,-31,-25,-26,-5,17,66,117,140,85,90,77,80,90,60,40,45,43,11,5,4,4,19,13,8,10,-11,-28,-11,10,-12,10,-7,-51,-51,-16,-13,-34,-44,-35,-12,23,68,85,95,81,92,109,125,141,139,169,232,224,188,215,165,118,151,133,136,149,182,249,281,225,239,235,211,203,209,177,162,137,115,90,88,44,22,30,-52,-116,-159,-150,-67,-137,-96,-105,-39,-103,-112,-94,-63,1,-125,-30,19,-4,5,105,173,209,246,269,237,175,176,181,200,242,241,274,278,260,257,256,230,246,249,237,236,242,241,247,260,274,271,237,212,200,176,136,118,130,144,132,138,156,167,174,152,140,110,30,37,-15,-41,-61,-58,-73,-65,-74,-49,-64,-86,-135,-192,-167,-220,-175,-107,-328,-238,129,248,191,162,82,-39,-174,-351,-326,-239,-90,-70,-314,-204,-147,-143,-16,94,207,241,174,28,58,57,98,125,210,406,415,294,220,232,233,233,186,190,190,174,196,215,231,258,261,249,244,241,243,256,319,330,283,182,172,204,265,316,335,295,303,320,312,299,300,296,304,285,230,193,189,141,102,106,138,140,130,148,210,211,175,142,150,150,150,222,279,257,260,254,282,321,301,305,269,239,251,264,264,226,212,197,150,121,93,76,53,33,21,21,13,-16,-13,-6,18,11,-8,-5,31,47,42,75,76,49,59,105,129,132,110,113,168,174,203,223,246,255,253,242,229,241,274,292,314,341,340,364,368,351,356,339,345,367,367,348,354,327,297,304,302,282,270,259,235,224,255,264,271,265,290,320,294,286,286,265,272,266,252,205,191,153,131,125,80,55,71,94,77,61,42,43,52,85,118,143,158,168,158,145,160,141,103,126,141,128,141,159,152,143,103,102,113,93,60,51,36,34,48,56,52,39,37,31,8,47,31,15,27,45,68,78,93,121,112,110,112,112,82,94,119,81,41,17,48,25,-9,-44,-38,-55,-63,-70,-13,9,36,118,169,171,165,153,204,237,275,337,336,316,346,347,340,320,294,261,221,233,280,282,286,271,266,281,248,240,307,348,331,336,335,336,326,313,287,339,368,344,315,277,245,231,208,200,184,158,170,150,124,97,89,74,70,66,57,49,7,3,9,27,27,19,1,-21,-22,-32,-47,-42,-35,-45,-51,-31,-10,37,5,37,54,54,81,104,93,158,223,237,212,221,235,214,254,313,334,239,239,257,261,277,311,354,338,342,328,332,335,354,367,358,358,369,326,308,285,254,250,241,262,315,324,345,331,340,313,296,296,228,197,213,200,197,194,188,209,197,171,153,143,158,161,165,156,165,184,188,187,170,189,225,254,270,279,257,265,283,282,266,267,268,253,256,251,239,251,228,231,218,185,196,201,192,218,234,229,210,215,205,214,201,183,147,160,158,154,137,120,126,134,143,168,197,191,189,173,149,140,119,123,118,115,127,110,106,115,126,111,108,109,97,89,82,83,86,74,41,29,24,12,10,0,-14,-8,-36,-23,3,24,29,21,-5,58,52,54,57,49,55,57,69,78,84,100,122,158,162,160,148,127,123,133,153,151,141,161,160,168,198,190,162,63,22,32,17,-36,-74,-113,-102,-115,-159,-171,-155,-149,-128,-109,-69,-92,-136,-130,-117,-117,-84,-91,-107,-109,-132,-112,-53,-17,1,32,13,-2,-3,6,4,3,4,11,15,22,47,56,45,56,63,80,72,78,87,96,98,75'.split(',').map((v) => v / 100);
  const spreadAt = SPREAD.map((_, i) => 1953 + (3 + i) / 12);
  const ym = (t) => +t.slice(0, 4) + (+t.slice(5) - 1) / 12;
  // NBER 的顶点和谷底
  const RECESSIONS = [['1953-07', '1954-05'], ['1957-08', '1958-04'], ['1960-04', '1961-02'], ['1969-12', '1970-11'], ['1973-11', '1975-03'], ['1980-01', '1980-07'], ['1981-07', '1982-11'], ['1990-07', '1991-03'], ['2001-03', '2001-11'], ['2007-12', '2009-06'], ['2020-02', '2020-04']].map((r) => r.map(ym));
  const INVERSIONS = [
    ['1966', '1965-06', '1968-12', '没有衰退。利差最低 −0.5。美联储 1966 年底开始放松，财政还在扩张，经济只是放慢。'],
    ['1968', '1968-01', '1971-06', '12 个月后衰退。利差最低 −0.5。越战时期通胀上升，货币和财政一起收紧。'],
    ['1973', '1972-06', '1975-12', '5 个月后衰退。利差最低 −1.6。倒挂 6 月开始，石油禁运 10 月才来。'],
    ['1978', '1978-01', '1981-01', '14 个月后衰退。利差最低 −3.3。通胀超过 10%，沃尔克加息，1980 年 3 月又有信贷管制。'],
    ['1980', '1980-03', '1983-06', '9 个月后衰退。利差最低 −3.5，是最深的一次。联邦基金利率一度接近 20%。'],
    ['1989', '1988-06', '1991-12', '13 个月后衰退。利差最低只有 −0.2。经济先放慢，1990 年 8 月油价冲击到来。'],
    ['2000', '1999-06', '2002-06', '8 个月后衰退。利差最低 −0.7。股市下跌，企业削减投资，衰退较浅。'],
    ['2006', '2005-06', '2009-12', '16 个月后衰退。利差最低只有 −0.5，衰退却很深，因为房贷和银行出了问题。'],
    ['2019', '2018-06', '2021-01', '8 个月后衰退，但起因是疫情。利差最低 −0.4，当时的货币政策并不紧。'],
    ['2022', '2021-12', '2026-11', '没有衰退。利差最低 −1.7，连续 25 个月，是最长的一次。通胀回落后，美联储开始降息。'],
  ];
  D.inversions = (root) => {
    root.replaceChildren();
    const views = [['全部', '1953-04', '2026-11', '灰色是衰退，橙色是倒挂。多数灰色前面都有橙色，但 1966 年和 2022 年的橙色后面没有灰色。'], ...INVERSIONS];
    const pick = seg(root, views.map((v) => v[0]), (i) => { k = i; draw(); });
    const box = h('div');
    root.append(box);
    legend(root, [[BLUE, '10 年期减 3 个月'], [ORANGE, '倒挂'], [GRAY, '衰退']]);
    const p = note(root);
    let k = 0;
    const draw = () => {
      const [, from, to, text] = views[k], a = ym(from), b = ym(to);
      box.replaceChildren();
      const xt = k ? Array.from({ length: Math.floor(b) - Math.ceil(a) + 1 }, (_, i) => Math.ceil(a) + i) : [1960, 1970, 1980, 1990, 2000, 2010, 2020];
      const g = plot(box, { x: [a, b], y: [-4, 5], xt, yt: [-4, -2, 0, 2, 4], fy: (v) => fmt(v), xl: '年', yl: '利差（百分点）', alt: k ? `${views[k][0]} 年前后的期限利差和衰退` : '1953 年以来的期限利差和衰退' });
      for (const [s0, s1] of RECESSIONS) if (s1 > a && s0 < b) g.layer.append(s('rect', { x: g.X(s0), y: g.Y(5), width: g.X(s1) - g.X(s0), height: g.Y(-4) - g.Y(5), fill: GRAY, opacity: 0.32 }));
      const pts = SPREAD.map((v, i) => [spreadAt[i], v]).filter(([t]) => t >= a - 0.1 && t <= b + 0.1);
      const below = pts.map(([t, v]) => `L${g.X(t).toFixed(1)} ${g.Y(Math.min(v, 0)).toFixed(1)}`).join('');
      g.layer.append(s('path', { d: `M${g.X(pts[0][0]).toFixed(1)} ${g.Y(0)}${below}L${g.X(pts[pts.length - 1][0]).toFixed(1)} ${g.Y(0)}Z`, fill: ORANGE }));
      g.line('#5d636e', 1)([[a, 0], [b, 0]]);
      g.line(BLUE, k ? 2.5 : 1.5)(pts);
      p.textContent = text;
    };
    pick(0);
    every(root, 5000, () => pick((k + 1) % views.length));
  };

  // ---- 十次倒挂的伴随现象 ----
  D.signals = (root) => {
    root.replaceChildren();
    // 年份、结果、实际政策利率最高值、信用利差最大扩大幅度
    const rows = [['1966', 0, 2.2, 0.22], ['1968', 1, 3.8, 0.7], ['1973', 1, 4.7, 1.27], ['1978', 1, 3.0, 1.38], ['1980', 1, 9.4, 0.77], ['1989', 1, 4.6, 0.48], ['2000', 1, 3.1, 0.68], ['2006', 1, 3.8, 0.6], ['2019', 2, 0.7, 0.66], ['2022', 0, 2.7, 0]];
    const colors = [GREEN, ORANGE, GRAY], ends = ['没衰退', '衰退', '疫情'];
    const modes = [
      ['实际政策利率', 2, 10, 1, '%', '没衰退的两次和疫情那次，恰好是最低的三次。但 2022 年和 1978 年只差 0.3 个百分点，不能当门槛。'],
      ['信用利差扩大', 3, 1.5, 2, '', '单位是百分点。没衰退的两次扩大得最少，2022 年那次完全没有扩大。不过它常在衰退前后才变大，只能用来确认。'],
    ];
    const pick = seg(root, modes.map((m) => m[0]), (i) => {
      k = i;
      const [, col, max, d, unit, text] = modes[i];
      box.replaceChildren();
      const bar = bars(box);
      for (const r of [...rows].sort((a, b) => b[col] - a[col])) bar(`${r[0]} ${ends[r[1]]}`, r[col], max, `${fmt(r[col], d)}${unit}`, colors[r[1]]);
      p.textContent = text;
    });
    const box = h('div'), p = h('p', { class: 'dg-note' });
    root.append(box);
    legend(root, [[ORANGE, '之后衰退'], [GREEN, '之后没有衰退'], [GRAY, '疫情造成的衰退']]);
    root.append(p);
    let k = 0;
    pick(0);
    every(root, 6000, () => pick((k + 1) % modes.length));
  };

  // ---- 公司债：违约概率和利率 ----
  D.creditprice = (root) => {
    root.replaceChildren();
    slider(root, '一年内违约的概率', 0, 15, 0.5, 2, (v) => `${fmt(v, 1)}%`, (v) => draw(v));
    const bar = bars(root);
    legend(root, [[GRAY, '国债利率 5%'], [ORANGE, '补偿违约损失']]);
    const p = note(root);
    const draw = (x) => {
      const add = x * 0.6, y = 5 + add, cut = (5 / y) * 100;
      bar('国债', 5, 15, '5.0%', GRAY);
      bar('公司债至少', y, 15, `${fmt(y, 1)}%`, `linear-gradient(90deg, ${GRAY} ${cut}%, ${ORANGE} ${cut}%)`);
      p.textContent = `${fmt(x, 1)}% 的可能违约，违约后亏掉 60%，平均每年亏 ${fmt(add, 1)}%。` + (x <= 1 ? '接近投资级公司的水平。' : x >= 10 ? '这是高收益债最坏年份的水平。' : '');
    };
    draw(2);
    sweep(root);
  };

  // ---- 各评级的累计违约率（标普，1981 到 2024 年） ----
  D.ratings = (root) => {
    root.replaceChildren();
    const rows = [['AAA', 0, 0.34, 0.67], ['AA', 0.02, 0.28, 0.65], ['A', 0.05, 0.39, 1.03], ['BBB', 0.14, 1.36, 2.86], ['BB', 0.56, 5.75, 10.44], ['B', 2.93, 15.6, 22.02], ['CCC 及以下', 26.12, 46.53, 50.43]];
    const texts = ['一年之内，投资级几乎看不到违约。CCC 级每四家就有一家。', '五年之内，BB 级大约每 17 家有一家违约，BBB 级大约每 74 家有一家。', '十年之内，BBB 级约 3%，BB 级约 10%。只差一格，相差三倍多。'];
    const pick = seg(root, ['1 年内', '5 年内', '10 年内'], (i) => {
      k = i;
      rows.forEach((r, j) => bar(r[0], r[i + 1], 55, `${fmt(r[i + 1], r[i + 1] < 10 ? 2 : 1)}%`, j < 4 ? GREEN : ORANGE));
      p.textContent = texts[i];
    });
    const box = h('div'), bar = bars(box), p = h('p', { class: 'dg-note' });
    root.append(box);
    legend(root, [[GREEN, '投资级'], [ORANGE, '高收益']]);
    root.append(p);
    let k = 0;
    pick(0);
    every(root, 4500, () => pick((k + 1) % 3));
  };

  // ---- 破产后按顺序分钱 ----
  D.payorder = (root) => {
    root.replaceChildren();
    slider(root, '公司剩下的资产', 0, 120, 1, 50, fmt, (v) => draw(v));
    const claims = [['有担保，欠 30', 30, GREEN], ['普通，欠 40', 40, BLUE], ['次级，欠 20', 20, ORANGE]];
    const bar = bars(root), p = note(root);
    const draw = (v) => {
      let left = v;
      for (const [name, owed, color] of claims) {
        const got = Math.min(left, owed);
        left -= got;
        bar(name, got, owed, `${fmt((got / owed) * 100)}%`, color);
      }
      bar('股东', left, 30, `剩 ${fmt(left)}`, GRAY);
      p.textContent = v < 30 ? '连有担保的债主都拿不全，其他人什么也没有。' : v < 70 ? '有担保的拿全了，普通债主只拿回一部分。' : v < 90 ? '普通债主也拿全了，次级债主拿剩下的。' : '欠的债都还清了，剩下的才归股东。';
    };
    draw(50);
    sweep(root);
  };

  // ---- 信用利差：Baa 减 10 年期国债，1953 年 6 月起每季度一个，单位 0.01 个百分点 ----
  const CREDIT = [75,101,115,114,111,109,94,80,73,62,66,64,76,69,78,102,83,101,182,170,158,111,99,86,70,50,59,100,111,121,126,128,115,114,104,111,111,105,106,95,85,76,72,61,68,62,63,57,64,62,40,45,77,91,134,131,113,110,123,111,135,133,120,121,113,89,100,156,141,200,273,276,223,245,245,217,209,154,157,132,123,154,174,141,173,214,320,275,276,218,256,239,203,181,225,166,163,146,130,118,114,100,93,114,147,121,167,170,293,219,230,222,233,160,283,296,262,329,360,310,252,190,192,167,149,183,190,183,224,211,232,272,254,275,286,236,212,189,230,220,208,192,154,131,175,172,198,162,174,175,235,198,168,186,217,171,179,220,204,217,211,198,192,165,155,152,129,150,173,173,178,176,149,152,159,149,153,149,151,167,163,228,258,230,212,228,191,211,238,255,278,295,269,330,296,283,302,353,342,314,286,252,233,228,205,214,192,156,186,183,185,169,167,171,166,171,160,207,255,338,297,362,601,560,378,291,278,254,303,301,281,262,275,329,327,306,340,312,291,289,289,266,248,234,220,227,253,250,277,317,322,324,289,268,234,220,218,210,182,180,192,188,230,227,239,221,202,342,291,268,223,213,192,186,183,216,213,217,197,205,200,178,162,154,151,170,141,165,177,171,176,179,153,148].map((v, i) => [1953.46 + i / 4, v / 100]);
  D.creditspread = (root) => {
    root.replaceChildren();
    const views = [
      ['全部', '1953-06', '2026-09', '多数时候在 1 到 3 个百分点之间。跳得最高的一次是 2008 年 12 月的 6.0。'],
      ['1989', '1986-06', '1993-06', '垃圾债市场崩塌，但 Baa 级只扩大了一点。风险主要在更低的评级里，这条线看不全。'],
      ['2001', '1998-06', '2004-06', '科技泡沫破裂后，安然和世通接连倒下。衰退结束以后利差还在扩大，2002 年 10 月达到 3.8。'],
      ['2008', '2005-06', '2011-06', '2005 年通用和福特降级，几乎看不出波动。2008 年雷曼倒闭后直线上升。'],
      ['2016', '2013-06', '2018-12', '油价大跌，利差在 2016 年 2 月到了 3.6，没有出现衰退。'],
      ['2020', '2018-06', '2023-12', '疫情时一下跳到 3 以上，美联储宣布买公司债后很快回落。'],
    ];
    const pick = seg(root, views.map((v) => v[0]), (i) => { k = i; draw(); });
    const box = h('div');
    root.append(box);
    legend(root, [[ORANGE, '信用利差'], [GRAY, '衰退']]);
    const p = note(root);
    let k = 0;
    const draw = () => {
      const [, from, to, text] = views[k], a = ym(from), b = ym(to);
      box.replaceChildren();
      const xt = k ? Array.from({ length: Math.floor(b) - Math.ceil(a) + 1 }, (_, i) => Math.ceil(a) + i) : [1960, 1970, 1980, 1990, 2000, 2010, 2020];
      const g = plot(box, { x: [a, b], y: [0, 7], xt, yt: [0, 2, 4, 6], fy: (v) => fmt(v), xl: '年', yl: '利差（百分点）', alt: k ? `${views[k][0]} 年前后的信用利差` : '1953 年以来的信用利差' });
      for (const [s0, s1] of RECESSIONS) if (s1 > a && s0 < b) g.layer.append(s('rect', { x: g.X(s0), y: g.Y(7), width: g.X(s1) - g.X(s0), height: g.Y(0) - g.Y(7), fill: GRAY, opacity: 0.32 }));
      g.line(ORANGE, k ? 2.5 : 1.8)(CREDIT.filter(([t]) => t >= a - 0.3 && t <= b + 0.3));
      p.textContent = text;
    };
    pick(0);
    every(root, 5000, () => pick((k + 1) % views.length));
  };

  // ---- 债务比例的走势 ----
  D.debtpath = (root) => {
    root.replaceChildren();
    const v = { r: 5, g: 3, p: 0 };
    const set = (k) => (x) => { v[k] = x; draw(); };
    slider(root, '名义利率 r', 0, 10, 0.5, v.r, (x) => `${fmt(x, 1)}%`, set('r'));
    slider(root, '名义增速 g', 0, 10, 0.5, v.g, (x) => `${fmt(x, 1)}%`, set('g'));
    slider(root, '基本盈余 p', -5, 5, 0.5, v.p, (x) => `${fmt(x, 1)}%`, set('p'));
    const g = plot(root, { x: [0, 30], y: [0, 300], xt: [0, 10, 20, 30], yt: [0, 100, 200, 300], fy: (x) => `${x}%`, xl: '年', yl: '债务 / GDP', alt: '债务占 GDP 比例的三十年走势' });
    g.line(GRAY, 1.5, '4 4')([[0, 100], [30, 100]]);
    const line = g.line(GREEN, 3), p = note(root);
    const draw = () => {
      let d = 100;
      const pts = [[0, d]];
      for (let t = 1; t <= 30; t++) { d = Math.max(0, d * (1 + v.r / 100) / (1 + v.g / 100) - v.p); pts.push([t, d]); }
      line(pts);
      p.textContent = `起点 100%，30 年后 ${fmt(d)}%。` + (d > 110 ? '债务比例在上升。试试提高增速，或者增加盈余。' : d < 90 ? '债务比例在下降。' : '债务比例大致稳定。');
    };
    draw();
    sweep(root);
  };

  // ---- 银行资本 ----
  D.loss = (root) => {
    root.replaceChildren();
    slider(root, '资产损失', 0, 50, 1, 4, (v) => fmt(v), (v) => draw(v));
    const bar = bars(root), p = note(root);
    const draw = (x) => {
      const c = 10 - x;
      bar('资产', 100 - x, 100, fmt(100 - x), GREEN);
      bar('存款等负债', 90, 100, '90', GRAY);
      bar('资本', Math.abs(c), 100, fmt(c), c >= 0 ? BLUE : ORANGE);
      p.textContent = c > 0 ? `损失先由资本吸收，还剩 ${c}。存款人不受影响。`
        : c === 0 ? '资本刚好用完。再亏一点，银行就资不抵债。' : `缺口 ${-c}。资产不够还负债，需要注资，或者让债权人承担损失。`;
    };
    draw(4);
    sweep(root);
  };

  // ---- 外债与汇率 ----
  D.fx = (root) => {
    root.replaceChildren();
    let e = 10, i = 5;
    slider(root, '1 美元兑本币', 10, 100, 5, e, (v) => fmt(v), (v) => { e = v; draw(); });
    slider(root, '美元利率', 2, 20, 1, i, (v) => `${fmt(v)}%`, (v) => { i = v; draw(); });
    const bar = bars(root), p = note(root);
    const draw = () => {
      const interest = (e * i) / 100, share = (interest / 20) * 100;
      bar('外债折本币', e, 100, `${fmt(e)} 亿`, ORANGE);
      bar('每年利息', interest, 100, `${fmt(interest, 1)} 亿`, ORANGE);
      bar('每年税收', 20, 100, '20 亿', GRAY);
      p.textContent = `欠的一直是 1 亿美元。现在利息要用掉税收的 ${fmt(share)}%。` + (share > 60 ? '汇率和利率一起变坏，很快就还不起。' : '');
    };
    draw();
    sweep(root);
  };

  // ---- 美国利率和各国危机 ----
  // 联邦基金利率（%），1970 年 1 月起，每季度第一个月。来源 FRED FEDFUNDS。
  const FED = [8.98,8.1,7.21,6.2,4.14,4.16,5.31,5.2,3.51,4.17,4.55,5.05,5.94,7.12,10.4,10.01,9.65,10.51,12.92,10.06,7.13,5.49,6.1,5.82,4.87,4.82,5.31,5.02,4.61,4.73,5.42,6.47,6.7,6.89,7.81,8.96,10.07,10.01,10.47,13.77,13.82,17.61,9.03,12.81,19.08,15.72,19.04,15.08,13.22,14.94,12.59,9.71,8.68,8.8,9.37,9.48,9.56,10.29,11.23,9.99,8.35,8.27,7.88,7.99,8.14,6.99,6.56,5.85,6.43,6.37,6.58,7.29,6.83,6.87,7.75,8.3,9.12,9.84,9.24,8.84,8.23,8.26,8.15,8.11,6.91,5.91,5.82,5.21,4.03,3.73,3.25,3.1,3.02,2.96,3.06,2.99,3.05,3.56,4.26,4.76,5.53,6.05,5.85,5.76,5.56,5.22,5.4,5.24,5.25,5.51,5.52,5.5,5.56,5.45,5.54,5.07,4.63,4.74,4.99,5.2,5.45,6.02,6.54,6.51,5.98,4.8,3.77,2.49,1.73,1.75,1.73,1.75,1.24,1.26,1.01,1.01,1,1,1.26,1.76,2.28,2.79,3.26,3.78,4.29,4.79,5.24,5.25,5.25,5.25,5.26,4.76,3.94,2.28,2.01,0.97,0.15,0.15,0.16,0.12,0.11,0.2,0.18,0.19,0.17,0.1,0.07,0.07,0.08,0.14,0.16,0.16,0.14,0.15,0.09,0.09,0.07,0.09,0.09,0.09,0.11,0.12,0.13,0.12,0.34,0.37,0.39,0.4,0.65,0.9,1.15,1.15,1.41,1.69,1.91,2.19,2.4,2.42,2.4,1.83,1.55,0.05,0.09,0.09,0.09,0.07,0.1,0.08,0.08,0.33,1.68,3.08,4.33,4.83,5.12,5.33,5.33,5.33,5.33,4.83,4.33,4.33,4.33,4.09,3.64,3.64,3.63,3.88];
  // 1970 到 2017 年每年新发生的货币危机、主权债务危机个数。来源 Laeven 和 Valencia（2020）。
  const CURRENCY = [0,1,5,1,0,5,4,1,5,3,4,10,5,12,10,10,4,6,5,8,10,6,9,8,20,4,6,7,10,7,4,3,5,4,1,1,0,1,3,5,1,0,4,2,3,13,4,0], DEFAULTS = [0,0,0,0,0,0,1,1,3,2,3,6,9,10,4,3,3,0,1,4,2,0,1,0,0,0,0,0,2,3,0,2,4,2,1,0,0,1,3,0,2,0,2,1,1,1,0,2];
  D.emcrises = (root) => {
    root.replaceChildren();
    const eras = [
      ['全部', null, null, '橙色柱子在 1980 年代最密。2004 到 2006 年美国也大幅加息，柱子却几乎没有。'],
      ['1977', 1977, 1981.6, '利率从 4.6% 升到 19%。随后几年，拉美和非洲接连出现货币和债务危机。'],
      ['1994', 1994, 1995.3, '1994 年 12 月墨西哥危机。当年 20 次货币危机里，有 13 个是非洲法郎区国家一起贬值，和美联储关系不大。'],
      ['1999', 1999.4, 2000.6, '土耳其和阿根廷 2001 年出事，主要是国内问题。1997 到 1998 年的亚洲危机发生在这次加息之前。'],
      ['2004', 2004.4, 2006.6, '利率从 1% 升到 5.25%，三年里只有 2 次货币危机、1 次债务危机。'],
      ['2015', 2015.9, 2019, '2015 年的货币危机里有不少商品出口国，当时石油等商品大跌。2018 年轮到阿根廷和土耳其，已经超出这份数据的范围。'],
      ['2022', 2022.2, 2023.6, '一年多加了 5 个多百分点。危机数据只到 2017 年，所以下图是空的，不表示没有危机。'],
    ];
    const pick = seg(root, eras.map((v) => v[0]), (i) => { k = i; draw(); });
    const x = [1970, 2027], xt = [1970, 1980, 1990, 2000, 2010, 2020];
    const a = plot(root, { x, y: [0, 22], xt, yt: [0, 5, 10, 15, 20], fy: (v) => `${v}%`, xl: '', yl: '美国联邦基金利率', H: 210, alt: '1970 年以来的联邦基金利率' });
    const b = plot(root, { x, y: [0, 27], xt, yt: [0, 8, 16, 24], xl: '年', yl: '当年新发生的危机（次）', H: 230, alt: '1970 到 2017 年各年的货币危机和主权债务危机个数' });
    const bands = [a, b].map((g) => { const r = s('rect', { y: 0, height: 400, fill: BLUE, opacity: 0.16 }); g.layer.append(r); return r; });
    a.line(BLUE, 2.5)(FED.map((v, i) => [1970 + i / 4, v]));
    const w = b.X(1971) - b.X(1970) - 1.6;
    CURRENCY.forEach((c, i) => {
      const d = DEFAULTS[i], left = b.X(1970 + i);
      b.layer.append(
        s('rect', { x: left, y: b.Y(c), width: w, height: b.Y(0) - b.Y(c), fill: ORANGE }),
        s('rect', { x: left, y: b.Y(c + d), width: w, height: b.Y(0) - b.Y(d), fill: '#5d636e' }));
    });
    legend(root, [[ORANGE, '货币危机'], ['#5d636e', '主权债务危机'], ['#c8d3ef', '选中的加息周期']]);
    const p = note(root);
    let k = 0;
    const draw = () => {
      const [, from, to, text] = eras[k];
      bands.forEach((r) => { r.setAttribute('x', from ? a.X(from) : 0); r.setAttribute('width', from ? a.X(to) - a.X(from) : 0); });
      p.textContent = text;
    };
    pick(0);
    every(root, 5500, () => pick((k + 1) % eras.length));
  };

  // ---- 1982 年谁倒了 ----
  D.whohit = (root) => {
    root.replaceChildren();
    // 国家、外债/GDP、外债/出口、结果（0 没有重组，1 重组，2 部分例外）
    const rows = [['阿根廷', 31.6, 334.7, 1], ['巴西', 26.1, 298.7, 1], ['智利', 47.6, 290, 1], ['墨西哥', 30.9, 258.8, 1], ['秘鲁', 44.7, 223.5, 1], ['委内瑞拉', 42.1, 134, 1], ['哥伦比亚', 21.9, 182.9, 2], ['菲律宾', 40.6, 214.6, 1], ['印尼', 24.1, 87.1, 0], ['韩国', 27.6, 76.6, 0], ['马来西亚', 27.8, 51.8, 0], ['泰国', 25.7, 103.1, 0]];
    const colors = [GREEN, ORANGE, GRAY];
    const modes = [
      ['外债占 GDP', 1, 50, '两种颜色混在一起。巴西 26%、韩国 28%，一个倒了，一个没倒。只看这个数分不出来。'],
      ['外债相对出口', 2, 350, '换成外债除以年出口，颜色就分开了。还美元债要靠出口赚美元，这个比例更说明问题。'],
    ];
    const pick = seg(root, modes.map((m) => m[0]), (i) => {
      k = i;
      const [, col, max, text] = modes[i];
      box.replaceChildren();
      const bar = bars(box);
      for (const r of [...rows].sort((a, b) => b[col] - a[col])) bar(r[0], r[col], max, `${fmt(r[col])}%`, colors[r[3]]);
      p.textContent = text;
    });
    const box = h('div'), p = h('p', { class: 'dg-note' });
    root.append(box);
    legend(root, [[ORANGE, '重组了外债'], [GREEN, '没有重组'], [GRAY, '部分例外']]);
    root.append(p);
    let k = 0;
    pick(0);
    every(root, 6000, () => pick((k + 1) % modes.length));
  };

  // ---- 三次危机的经过：一步一步走，每步配一两个当时的数字 ----
  // 每步：[时间, 发生了什么, [[名字, 数值, 满格, 显示, 颜色], …]]
  const TIMELINES = {
    1982: [
      ['1973', '油价大涨，产油国的美元存进银行，银行急着放贷。', [['拉美外债（1970 年）', 29, 330, '290 亿', ORANGE]]],
      ['1978', '借钱很便宜，油价和出口都在涨，大家觉得还得起。', [['拉美外债（1978 年）', 159, 330, '1590 亿', ORANGE]]],
      ['1981', '美国猛加息，旧债的浮动利息跟着涨（图里是基准利率）。石油也难卖了。', [['1980 年以前', 10.2, 20, '10.2%', GRAY], ['1981 到 82 年', 15.8, 20, '15.8%', ORANGE]]],
      ['1982.8', '墨西哥关闭外汇市场，告诉 115 家银行暂时还不了本金。', [['拉美外债（1982 年）', 327, 330, '3270 亿', ORANGE]]],
      ['1983', '银行不再给整个地区续贷，巴西等国跟着倒下。', [['要重新安排的债', 239, 330, '2390 亿', ORANGE]]],
      ['1989', '布雷迪计划。拖了七年，银行终于免掉一部分债。', [['免掉的债', 61, 330, '610 亿', GREEN]]],
    ],
    1994: [
      ['1994.3', '总统候选人遇刺，外资开始跑。此时储备还远多于美元挂钩债。', [['外汇储备', 24.4, 30, '244 亿', GREEN], ['美元挂钩债', 3.1, 30, '31 亿', ORANGE]]],
      ['6 月', '储备掉了一截。政府改发美元挂钩债，留住投资者。', [['外汇储备', 17, 30, '约 170 亿', GREEN], ['美元挂钩债', 12.6, 30, '126 亿', ORANGE]]],
      ['9 月', '债超过了储备。表面上汇率还很稳。', [['外汇储备', 17, 30, '约 170 亿', GREEN], ['美元挂钩债', 19.2, 30, '192 亿', ORANGE]]],
      ['12 月', '储备不到债的一半。12 月 20 日贬值，两天后守不住，改为浮动。', [['外汇储备', 10, 30, '约 100 亿', GREEN], ['美元挂钩债', 29.2, 30, '292 亿', ORANGE]]],
      ['1995.1', '美国和 IMF 等凑出救援，盖住马上到期的债。', [['救援额度', 50, 50, '约 500 亿', BLUE], ['美元挂钩债', 29.2, 50, '292 亿', ORANGE]]],
    ],
    1997: [
      ['1996', '外国银行抢着借钱给亚洲。', [['五国私人资金流入', 93, 100, '930 亿', GREEN]]],
      ['1997.6', '泰国公布的储备很多，没说的是大部分已经签了合约，以后要交出去。', [['公布的储备', 33.3, 35, '333 亿', GREEN], ['没公布的合约', 23.4, 35, '234 亿', ORANGE]]],
      ['7 月', '7 月 2 日泰铢放开，当天跌 17%。邻国的货币相继下跌。', [['泰铢，放开前算 100', 100, 100, '100', GRAY], ['放开当天', 83, 100, '83', ORANGE]]],
      ['11 月', '轮到韩国，11 月 17 日 1 美元换 987 韩元。外国银行不肯续借短期贷款。', [['1 美元换韩元', 987, 2000, '987', ORANGE]]],
      ['12 月', '12 月 24 日韩元跌到最低。同一天，各国银行同意一起续借。', [['1 美元换韩元', 1964, 2000, '1964', ORANGE]]],
      ['1998', '汇率稳住了，但这一年经济大幅收缩。', [['泰国经济收缩', 10.2, 15, '约 10%', ORANGE], ['印尼', 13, 15, '约 13%', ORANGE], ['韩国', 6.7, 15, '约 7%', ORANGE]]],
    ],
  };
  D.timeline = (root) => {
    const steps = TIMELINES[root.dataset.case];
    root.replaceChildren();
    const pick = seg(root, steps.map((x) => x[0]), (i) => {
      k = i;
      box.replaceChildren();
      const bar = bars(box), rows = steps[i][2];
      tween([0], [1], ([e]) => { if (k === i) for (const [name, v, max, text, color] of rows) bar(name, v * e, max, text, color); });
      p.textContent = steps[i][1];
    });
    const box = h('div', { style: 'min-height:6em' }), p = h('p', { class: 'dg-note' });
    root.append(box, p);
    let k = 0;
    pick(0);
    every(root, 4500, () => pick((k + 1) % steps.length));
  };

  // ---- 实际利率 ----
  D.realrate = (root) => {
    root.replaceChildren();
    slider(root, '预期通胀', 0, 8, 0.5, 2, (v) => `${fmt(v, 1)}%`, (v) => draw(v));
    const g = plot(root, { x: [0, 8], y: [-8, 4], xt: [0, 2, 4, 6, 8], yt: [-8, -4, 0, 4], fx: (v) => `${v}%`, fy: (v) => `${fmt(v)}%`, xl: '预期通胀', yl: '实际利率', alt: '两种政策下实际利率与预期通胀的关系' });
    g.line(BLUE, 3)([[0, 1], [8, 1]]); g.line(ORANGE, 3)([[0, 1], [8, -7]]);
    const a = g.dot(BLUE), b = g.dot(ORANGE);
    legend(root, [[BLUE, '名义利率跟着通胀走'], [ORANGE, 'YCC 把名义利率锁在 1%']]);
    const p = note(root);
    const draw = (x) => {
      a(x, 1); b(x, 1 - x);
      p.textContent = `锁住名义利率时，实际利率是 1% − ${fmt(x, 1)}% = ${fmt(1 - x, 1)}%。` + (x > 1 ? '存款和债券在亏购买力，不付利息的黄金相对更有吸引力。' : '');
    };
    draw(2);
    sweep(root);
  };

  // ---- COMEX 覆盖率 ----
  D.cover = (root) => {
    root.replaceChildren();
    const v = { oi: 5410, reg: 1885, eli: 1730 };
    const set = (k) => (x) => { v[k] = x; draw(); };
    slider(root, '合约', 2000, 9000, 10, v.oi, fmt, set('oi'));
    slider(root, 'Registered', 500, 4000, 5, v.reg, fmt, set('reg'));
    slider(root, 'Eligible', 500, 4000, 5, v.eli, fmt, set('eli'));
    const bar = bars(root), p = note(root);
    const draw = () => {
      const all = ((v.reg + v.eli) / v.oi) * 100, reg = (v.reg / v.oi) * 100;
      bar('全部库存', all, 150, `${fmt(all)}%`, GREEN);
      bar('只算 Registered', reg, 150, `${fmt(reg)}%`, ORANGE);
      p.textContent = '单位是万盎司，起点是 2026 年 1 月 23 日的数字。把一部分 Eligible 移到 Registered，看哪根条会动。';
    };
    draw();
    sweep(root);
  };

  // ---- 抛硬币与信息 ----
  D.coins = (root) => {
    root.replaceChildren();
    const all = ['HH', 'HT', 'TH', 'TT'];
    let real, t;
    const box = h('div', { class: 'dg-coins' }), p = note(root);
    root.prepend(box);
    const next = button('抛下一次', () => { t++; draw(); });
    row(root).append(next, button('重来', () => reset()));
    const reset = () => { real = all[Math.floor(Math.random() * 4)]; t = 0; draw(); };
    const draw = () => {
      box.replaceChildren(...all.map((o) => h('span', { class: o.slice(0, t) === real.slice(0, t) ? 'on' : '' }, o)));
      next.disabled = t === 2;
      p.textContent = ['时刻 0：还没抛，四种结果都可能。X₁ 和 X₂ 都不知道。',
        `时刻 1：第一次是 ${real[0]}，只剩两种可能。X₁ 知道了，X₂ 仍然不知道。`,
        `时刻 2：结果是 ${real}。X₁ 和 X₂ 都知道了。`][t];
    };
    reset();
    every(root, 2200, () => (t < 2 ? next.click() : reset()));
  };

  // ---- 布朗运动与期权 ----
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const pdf = (x) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI);
  const cdf = (x) => { // Abramowitz & Stegun 26.2.17
    const k = 1 / (1 + 0.2316419 * Math.abs(x));
    const q = pdf(x) * k * (0.31938153 + k * (-0.356563782 + k * (1.781477937 + k * (-1.821255978 + k * 1.330274429))));
    return x >= 0 ? 1 - q : q;
  };
  D.brownian = (root) => {
    root.replaceChildren();
    const N = 60, P = 50;
    let sigma = 20, K = 110, paths, ends;
    slider(root, '波动 σ', 5, 30, 1, sigma, fmt, (v) => { sigma = v; draw(); });
    slider(root, '行权价 K', 70, 130, 1, K, fmt, (v) => { K = v; draw(); });
    const g = plot(root, { x: [0, 1], y: [40, 160], xt: [0, 0.5, 1], yt: [40, 70, 100, 130, 160], xl: '时间（年）', yl: '股价', H: 300, alt: '五十条模拟的股价路径和行权价' });
    const lines = Array.from({ length: P }, () => g.line(GRAY, 1.2));
    const els = [...g.layer.children];
    const strike = g.line(ORANGE, 2.5, '6 4');
    legend(root, [[GREEN, '到期高于 K，期权有价值'], [GRAY, '到期低于 K，期权作废'], [ORANGE, '行权价 K']]);
    const p = note(root);
    const sim = () => {
      paths = Array.from({ length: P }, () => { let w = 0; return [0, ...Array.from({ length: N }, () => (w += gauss() / Math.sqrt(N)))]; });
      ends = Array.from({ length: 20000 }, gauss);
      if (still) return draw(1);
      tween([0], [1], ([k]) => draw(k), 1600);
    };
    const draw = (upto = 1) => {
      const n = Math.max(1, Math.round(N * upto));
      paths.forEach((w, i) => {
        lines[i](w.slice(0, n + 1).map((x, j) => [j / N, 100 + sigma * x]));
        const win = upto === 1 && 100 + sigma * w[N] > K;
        els[i].setAttribute('stroke', win ? GREEN : GRAY);
        els[i].setAttribute('opacity', win ? 0.8 : 0.45);
      });
      strike([[0, K], [1, K]]);
      const d = (100 - K) / sigma, exact = (100 - K) * cdf(d) + sigma * pdf(d);
      const mc = ends.reduce((t, x) => t + Math.max(0, 100 + sigma * x - K), 0) / ends.length;
      p.textContent = `看涨期权：公式给出 ${fmt(exact, 2)}，两万次模拟的平均收益是 ${fmt(mc, 2)}。到期高于 K 的概率是 ${fmt(cdf(d) * 100)}%。`;
    };
    row(root).append(button('重新模拟', sim));
    sim();
    every(root, 5000, sim);
  };

  // ---- 链式法则的两条路 ----
  D.chain = (root) => {
    root.replaceChildren();
    const at = { t: [60, 60], x: [60, 200], y: [240, 200], u: [420, 90] };
    const edges = { tu: ['t', 'u', '∂ₜv'], ty: ['t', 'y', '∂ₜf'], xy: ['x', 'y', '∂ₓf'], yu: ['y', 'u', '∂ᵧv'] };
    const svg = s('svg', { viewBox: '0 0 480 250', class: 'dg-cycle', role: 'img', 'aria-label': '变量 t 和 x 影响 u 的路径' });
    const E = {};
    for (const k in edges) {
      const [a, b, label] = edges[k], [x1, y1] = at[a], [x2, y2] = at[b];
      E[k] = s('g', { class: 'edge' }, s('line', { x1, y1, x2, y2 }), s('text', { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 9, 'text-anchor': 'middle' }, label));
      svg.append(E[k]);
    }
    for (const k in at) svg.append(s('g', { class: 'node', transform: `translate(${at[k]})` }, s('circle', { r: 24 }), s('text', { y: 6, 'text-anchor': 'middle' }, k)));
    const dots = [0, 1].map(() => s('circle', { r: 7, fill: ORANGE, stroke: '#fff', 'stroke-width': 2, visibility: 'hidden' }));
    svg.append(...dots);
    const move = (routes) => {
      for (const k in E) E[k].classList.toggle('on', routes.some((r) => r.includes(k)));
      dots.forEach((d) => d.setAttribute('visibility', 'hidden'));
      if (!still) tween([0], [1], ([e]) => routes.forEach((r, i) => {
        const f = Math.min(e * r.length, r.length - 1e-6), k = Math.floor(f), [a, b] = edges[r[k]];
        dots[i].setAttribute('cx', at[a][0] + (at[b][0] - at[a][0]) * (f - k));
        dots[i].setAttribute('cy', at[a][1] + (at[b][1] - at[a][1]) * (f - k));
        dots[i].setAttribute('visibility', e < 1 ? 'visible' : 'hidden');
      }), 2200);
    };
    const pick = seg(root, ['让 x 动一点', '让 t 动一点'], (i) => {
      move(i ? [['tu'], ['ty', 'yu']] : [['xy', 'yu']]);
      p.textContent = i ? 't 有两条路到 u，两份影响相加：∂ₜu = ∂ₜv + ∂ᵧv · ∂ₜf。' : 'x 只有一条路，经过 y 到 u，沿路相乘：∂ₓu = ∂ᵧv · ∂ₓf。';
    });
    root.append(svg);
    const p = note(root);
    pick(0);
    let k = 0;
    every(root, 3400, () => pick((k = 1 - k)));
  };

  // ---- 边值问题 ----
  D.bvp = (root) => {
    root.replaceChildren();
    slider(root, '常数 C', -2, 2, 0.1, 1, (v) => fmt(v, 1), (v) => draw(v));
    const g = plot(root, { x: [0, 3.4], y: [-2, 2], xt: [0, Math.PI / 2, Math.PI], yt: [-2, -1, 0, 1, 2], fx: (v) => ['0', 'π/2', 'π'][Math.round(v / (Math.PI / 2))], fy: (v) => fmt(v), xl: 'x', yl: 'y = C sin x', H: 240, alt: '不同 C 对应的解都经过同一个右端点' });
    const line = g.line(GREEN, 3);
    g.dot(GREEN)(0, 0); g.dot(GREEN)(Math.PI, 0); g.dot(ORANGE)(Math.PI, 1);
    legend(root, [[GREEN, '所有解都经过的端点'], [ORANGE, '想要到达的 y(π) = 1']]);
    const p = note(root);
    const draw = (c) => {
      line(Array.from({ length: 61 }, (_, i) => [(i / 60) * Math.PI, c * Math.sin((i / 60) * Math.PI)]));
      p.textContent = '不管 C 取多少，曲线右端总在 0。所以要求 y(π) = 1 无解，要求 y(π) = 0 则每个 C 都行。';
    };
    draw(1);
    sweep(root);
  };

  // ---- 期望值与运气 ----
  D.edge = (root) => {
    root.replaceChildren();
    const T = 200, P = 20;
    let win = 45, ratio = 1.5, U;
    slider(root, '胜率', 20, 80, 1, win, (v) => `${fmt(v)}%`, (v) => { win = v; draw(); });
    slider(root, '平均盈利 / 平均亏损', 0.5, 4, 0.1, ratio, (v) => fmt(v, 1), (v) => { ratio = v; draw(); });
    const g = plot(root, { x: [0, T], y: [-100, 150], xt: [0, 50, 100, 150, 200], yt: [-100, -50, 0, 50, 100, 150], fy: (v) => fmt(v), xl: '交易次数', yl: '累计盈亏（每次亏损 = 1）', alt: '二十个人用同一策略的累计盈亏' });
    const lines = Array.from({ length: P }, () => g.line(GRAY, 1.2)), mean = g.line(GREEN, 3);
    legend(root, [[GRAY, '20 个人的模拟结果'], [GREEN, '期望']]);
    const p = note(root);
    const sim = () => { U = Array.from({ length: P }, () => Array.from({ length: T }, Math.random)); draw(); };
    const draw = () => {
      const e = (win / 100) * ratio - (1 - win / 100);
      let lose = 0;
      U.forEach((u, i) => {
        let v = 0;
        const pts = [[0, 0], ...u.map((x, t) => [t + 1, (v += x < win / 100 ? ratio : -1)])];
        lines[i](pts);
        if (v < 0) lose++;
      });
      mean([[0, 0], [T, e * T]]);
      p.textContent = `每次的期望是 ${fmt(e, 2)}。200 次以后，20 个人里有 ${lose} 个亏钱。` + (e > 0 ? '期望为正，短期仍然可能亏。' : '期望不为正，做得越多，越难靠运气。');
    };
    row(root).append(button('重新模拟', sim));
    sim();
    every(root, 3000, sim);
  };

  // ---- 资金往来：data-nodes="名字@x,y|…"，每个 <li data-go="甲>乙:钱;乙>甲:债"> 是一步 ----
  D.flow = (root) => {
    const at = Object.fromEntries(root.dataset.nodes.split('|').map((n) => { const [k, xy] = n.split('@'); return [k, xy.split(',').map(Number)]; }));
    const steps = [...root.querySelectorAll('li')].map((li) => ({
      text: li.textContent, go: li.dataset.go.split(';').map((g) => { const [, a, b, what] = g.match(/(.+)>(.+):(.+)/); return { a, b, what }; }),
    }));
    root.replaceChildren();
    const svg = s('svg', { viewBox: `0 0 480 ${root.dataset.h ?? 110}`, class: 'dg-cycle', role: 'img', 'aria-label': `资金往来：${Object.keys(at).join('、')}` });
    // 去和回分开走两条平行线
    const lane = ({ a, b }) => {
      const [x1, y1] = at[a], [x2, y2] = at[b], len = Math.hypot(x2 - x1, y2 - y1), ox = (-(y2 - y1) / len) * 20, oy = ((x2 - x1) / len) * 20;
      return [x1 - ox, y1 - oy, x2 - ox, y2 - oy];
    };
    const seen = new Set();
    for (const g of steps.flatMap((x) => x.go)) {
      if (seen.has(g.a + g.b)) continue;
      seen.add(g.a + g.b);
      const [x1, y1, x2, y2] = lane(g);
      // 箭头落在收款方框的边上
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), [cx, cy] = at[g.b], half = (g.b.length * 17 + 24) / 2;
      const reach = (d, from, c, size) => (d ? (c - Math.sign(d) * size - from) / d : -Infinity);
      const k = Math.max(reach(dx, x1, cx, half), reach(dy, y1, cy, 30)) - 8 / len;
      svg.append(s('line', { x1, y1, x2, y2, class: 'ring' }),
        s('path', { d: 'M-6,-5L6,0L-6,5Z', class: 'tip', transform: `translate(${x1 + dx * k} ${y1 + dy * k}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})` }));
    }
    const layer = s('g');
    svg.append(layer);
    const boxes = {};
    for (const k in at) {
      const w = k.length * 17 + 24;
      boxes[k] = s('g', { class: 'node', transform: `translate(${at[k]})` }, s('rect', { x: -w / 2, y: -30, width: w, height: 60, rx: 6 }), s('text', { y: 6, 'text-anchor': 'middle' }, k));
      svg.append(boxes[k]);
    }
    const count = h('small'), body = h('span');
    root.append(svg, h('p', { class: 'dg-step' }, count, body));
    let i = 0, stamp = 0;
    const show = (n) => {
      i = (n + steps.length) % steps.length;
      const mine = ++stamp, { text, go } = steps[i];
      count.textContent = `${i + 1} / ${steps.length}`;
      body.textContent = text;
      for (const k in boxes) boxes[k].classList.toggle('on', go.some((g) => g.a === k || g.b === k));
      const coins = go.map((g) => {
        const w = g.what.length * 15 + 18;
        return [lane(g), s('g', { class: 'coin' }, s('rect', { x: -w / 2, y: -14, width: w, height: 28, rx: 14 }), s('text', { y: 5, 'text-anchor': 'middle' }, g.what))];
      });
      layer.replaceChildren(...coins.map((c) => c[1]));
      tween([0], [1], ([e]) => {
        if (mine !== stamp) return;
        const k = 0.05 + e * 0.45;
        for (const [[x1, y1, x2, y2], el] of coins) el.setAttribute('transform', `translate(${x1 + (x2 - x1) * k} ${y1 + (y2 - y1) * k})`);
      }, 1800);
    };
    row(root).append(button('上一步', () => show(i - 1)), button('下一步', () => show(i + 1)));
    show(0);
    every(root, 4200, () => show(i + 1));
  };

  // ---- 债务周期的七个阶段（数值按书中图示大致描出） ----
  D.stages = (root) => {
    root.replaceChildren();
    const debt = [[-60, 206], [-48, 212], [-36, 221], [-24, 232], [-12, 245], [0, 261], [12, 285], [24, 292], [36, 306], [44, 308], [60, 300], [72, 287], [84, 278]];
    const rate = [[-60, 3.3], [-48, 3.4], [-36, 3.6], [-24, 3.9], [-12, 4.7], [-6, 4.8], [0, 4.5], [6, 3.6], [12, 2.2], [18, 1.2], [30, 1.3], [48, 1], [60, 0.9], [72, 0.6], [84, 0.5]];
    const names = [[-60, '早期', '债务和收入一起增长，借来的钱多用于生产。'], [-48, '泡沫', '债务跑得比收入快，人们借钱买会涨的资产。'], [-12, '顶部', '央行收紧，利率到了最高点。'],
      [0, '萧条', '央行快速降息，但收入在跌，债务比例还在升。'], [36, '和谐的去杠杆', '多种政策配合，债务比例开始下降。'], [80, '推绳子与正常化', '利率已经很低，经济慢慢恢复，还需要很多年。']];
    const xt = [-60, -36, -12, 0, 12, 36, 60, 84];
    const val = (pts, t) => { const i = Math.max(1, pts.findIndex((q) => q[0] >= t)), [a, u] = pts[i - 1], [b, v] = pts[i]; return u + ((v - u) * (t - a)) / (b - a); };
    const charts = [[debt, [200, 320], [200, 240, 280, 320], '债务总额 / GDP', GREEN], [rate, [0, 6], [0, 2, 4, 6], '短期利率', BLUE]].map(([pts, y, yt, yl, color]) => {
      const g = plot(root, { x: [-60, 84], y, xt, yt, xl: '距离顶部的月数', yl, H: 190, fx: fmt, fy: (v) => `${v}%`, alt: `${yl}在债务周期中的走势` });
      g.line(color, 1.5, '3 5')(pts);
      const on = g.line(color, 3.5), dot = g.dot(color);
      return (t) => { on([...pts.filter((q) => q[0] < t), [t, val(pts, t)]]); dot(t, val(pts, t)); };
    });
    const p = h('p', { class: 'dg-step' });
    root.append(p);
    let t = -60, hold = 0;
    const draw = () => {
      charts.forEach((c) => c(t));
      const now = names.filter((n) => n[0] <= t).pop();
      p.replaceChildren(h('b', {}, now[1]), now[2]);
    };
    const input = h('input', { type: 'range', min: -60, max: 84, step: 1, value: t, 'aria-label': '距离顶部的月数' });
    input.addEventListener('input', () => { t = +input.value; draw(); });
    root.append(input);
    draw();
    auto(root, (dt) => {
      if (t >= 84) { if ((hold += dt) < 2500) return; t = -60; hold = 0; }
      t = Math.min(84, t + dt * 0.011);
      input.value = t;
      draw();
    });
  };

  // ---- 希腊债务置换：100 元旧债变成什么 ----
  D.haircut = (root) => {
    root.replaceChildren();
    const parts = [['短期票据', 15, GREEN], ['新长期国债', 31.5, BLUE], ['砍掉的本金', 53.5, '#e3e5e9']];
    const bar = h('div', { class: 'dg-split' }), p = note(root);
    root.prepend(bar);
    const cells = parts.map(([n, v, c]) => { const e = h('span', { style: `flex-grow:${v};background:${c}` }, h('b', {}, String(v)), n); bar.append(e); return e; });
    const texts = ['手里是 100 元旧国债。', '先拿到 15 元短期票据，接近现金。', '再拿到 31.5 元新国债，要等很久才还，利息也更低。', '剩下的 53.5 元没有了。这就是 53.5% 的减记。'];
    let k = 0;
    const show = (i) => {
      k = i;
      bar.classList.toggle('whole', i === 0);
      cells.forEach((c, j) => c.classList.toggle('wait', j >= i));
      p.textContent = texts[i];
    };
    show(still ? 3 : 0);
    every(root, 2400, () => show((k + 1) % 4));
  };

  // ---- 期望不变，概率趋于零 ----
  D.spike = (root) => {
    root.replaceChildren();
    slider(root, 'n', 1, 20, 1, 2, fmt, (v) => draw(v));
    const g = plot(root, { x: [0, 1], y: [0, 20], xt: [0, 0.5, 1], yt: [0, 5, 10, 15, 20], xl: '随机数 U', yl: '收益 Xₙ', alt: '收益集中在越来越窄的区间' });
    const box = s('rect', { fill: GREEN, opacity: 0.8 });
    g.layer.append(box);
    const p = note(root);
    const draw = (n) => {
      put(box, { x: g.X(0), y: g.Y(n), width: g.X(1 / n) - g.X(0), height: g.Y(0) - g.Y(n) }, []);
      p.textContent = `拿到 ${n} 元的概率是 ${fmt(100 / n)}%，其余时候是 0。绿色面积就是期望，永远等于 1。`;
    };
    draw(2);
    sweep(root);
  };

  for (const el of document.querySelectorAll('.dg')) {
    const old = [...el.childNodes].map((n) => n.cloneNode(true));
    try { D[el.dataset.dg](el); } catch (e) { el.replaceChildren(...old); console.error('图加载失败', el.dataset.dg, e); }
    if (el.dataset.caption) el.append(h('p', { class: 'dg-cap' }, el.dataset.caption));
  }
}
