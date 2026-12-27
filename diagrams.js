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
