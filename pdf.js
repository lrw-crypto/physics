// A4 錯題本 PDF. Loaded by app.js only when a student exports the book.
//
// pdfmake can place text, tables and images, but it cannot set mathematics. Every paragraph is
// therefore typeset here and handed over as a small SVG with real text, so stacked fractions,
// roots, exponents, italic variables and textbook links look the same as on the website.
// Because each width and height is known here, table columns can be sized before pdfmake runs.

const PAGE = { width: 595.28, height: 841.89, side: 44, top: 42, bottom: 46 };
const WIDTH = PAGE.width - 2 * PAGE.side;
const HEIGHT = PAGE.height - PAGE.top - PAGE.bottom;
const BODY = 10.5;
const CELL = 9.5;
const INK = '#15211f';
const ACCENT = '#086b58';
const BAD = '#a12f32';
const SOFT = '#52676a';
const TITLE = '#103d35';
const LINE = '#b9d2ca';

/* ---------- measuring ---------- */

// Characters that KaTeX emits but the bundled font does not contain, or that add nothing on paper.
const SWAP = {
  '∘': '°', '˚': '°', '⋅': '·', '∙': '·', '∣': '|', '∼': '~', '⟹': '⇒', '⟺': '⇔',
  '\u2061': '', '\u200b': '', '\u2060': '', '\u00a0': ' ', '\u2002': ' ', '\u2003': ' ', '\u2009': ' ', '\u200a': ' ', '\u202f': ' '
};
const clean = value => value.replace(/[∘˚⋅∙∣∼⟹⟺\u2061\u200b\u2060\u00a0\u2002\u2003\u2009\u200a\u202f]/g, c => SWAP[c]);

// Typed superscripts and subscripts are set as real ones, because the font has only a few of them.
const RAISED = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '−' };
const LOWERED = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', 'ₓ': 'x', 'ᵧ': 'y', 'ᵢ': 'i', 'ₐ': 'a', 'ₑ': 'e' };
const TYPED = /([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+|[₀₁₂₃₄₅₆₇₈₉ₓᵧᵢₐₑ]+)/;

let ruler;
const sizes = new Map();
async function loadRuler(fontUrl) {
  if (ruler) return;
  const face = new FontFace('PhysicsPDF', `url("${fontUrl}")`);
  document.fonts.add(await face.load());
  const context = document.createElement('canvas').getContext('2d');
  context.font = '100px PhysicsPDF';
  ruler = context;
}
// Width, height above the baseline and depth below it, for a font size of 1.
function measure(text) {
  let size = sizes.get(text);
  if (!size) {
    const metrics = ruler.measureText(text);
    size = { w: metrics.width / 100, a: metrics.actualBoundingBoxAscent / 100, d: metrics.actualBoundingBoxDescent / 100 };
    sizes.set(text, size);
  }
  return size;
}

/* ---------- boxes ---------- */

// A box is { w, a, d, marks }: width, ascent, descent and the marks to draw. A mark is either a
// piece of text or a stroked path, positioned relative to the left end of the box's baseline.
function textBox(text, size, style = {}) {
  if (TYPED.test(text)) {
    return joined(text.split(TYPED).filter(Boolean).map(part => part[0] in RAISED || part[0] in LOWERED ?
      script([...part].map(c => RAISED[c] ?? LOWERED[c]).join(''), part[0] in RAISED, size, style) : textBox(part, size, style)));
  }
  const { w, a, d } = measure(text);
  const lean = style.italic ? 0.09 * size : 0;
  return { w: w * size + lean, a: a * size, d: d * size, marks: text ? [{ x: 0, y: 0, text, size, w: w * size, ...style }] : [] };
}
// A small raised or lowered piece of text that follows its base directly.
function script(text, raised, size, style) {
  const small = textBox(text, 0.7 * size, style);
  const dy = raised ? -0.37 * size : 0.17 * size;
  return { w: small.w + 0.03 * size, a: small.a - dy, d: small.d + dy, marks: moved(small, 0, dy) };
}
const gapBox = w => ({ w, a: 0, d: 0, marks: [] });
const moved = (box, dx, dy = 0) => box.marks.map(mark => ({ ...mark, x: mark.x + dx, y: mark.y + dy }));
function joined(boxes) {
  const out = gapBox(0);
  for (const box of boxes) {
    out.marks.push(...moved(box, out.w));
    out.w += box.w;
    out.a = Math.max(out.a, box.a);
    out.d = Math.max(out.d, box.d);
  }
  return out;
}
const stroke = (path, width) => ({ x: 0, y: 0, path, width });
const n = value => String(Math.round(value * 100) / 100);

function fraction(top, bottom, size) {
  const axis = 0.35 * size;
  const rule = Math.max(0.5, 0.055 * size);
  const gap = 0.15 * size;
  const inner = Math.max(top.w, bottom.w) + 0.16 * size;
  const side = 0.07 * size;
  const up = axis + rule / 2 + gap + top.d;
  const down = rule / 2 + gap + bottom.a - axis;
  return {
    w: inner + 2 * side, a: up + top.a, d: down + bottom.d,
    marks: [
      ...moved(top, side + (inner - top.w) / 2, -up),
      ...moved(bottom, side + (inner - bottom.w) / 2, down),
      stroke((x, y) => `M${n(x + side)} ${n(y - axis)}h${n(inner)}`, rule)
    ]
  };
}
function radical(body, size, index) {
  const rule = 0.055 * size;
  const top = Math.max(body.a, 0.7 * size) + 0.16 * size;
  const bottom = Math.max(body.d, 0.02 * size) + 0.06 * size;
  const before = index ? Math.max(0, index.w - 0.2 * size) : 0;
  const lead = before + 0.56 * size;
  const knee = bottom - 0.46 * (top + bottom);
  return {
    w: lead + body.w + 0.12 * size, a: top + rule, d: bottom,
    marks: [
      ...(index ? moved(index, 0, knee - 0.12 * size) : []),
      ...moved(body, lead),
      stroke((x, y) => `M${n(x + before + 0.04 * size)} ${n(y + knee + 0.07 * size)}L${n(x + before + 0.16 * size)} ${n(y + knee)}` +
        `L${n(x + before + 0.31 * size)} ${n(y + bottom)}L${n(x + before + 0.5 * size)} ${n(y - top)}H${n(x + lead + body.w + 0.06 * size)}`, rule)
    ]
  };
}
function scripts(base, upper, lower, size) {
  const up = upper ? Math.max(0.37 * size, base.a - 0.37 * size) : 0;
  const down = lower ? Math.max(0.17 * size, base.d - 0.05 * size) : 0;
  const width = Math.max(upper?.w ?? 0, lower?.w ?? 0);
  return {
    w: base.w + width + 0.04 * size,
    a: Math.max(base.a, upper ? up + upper.a : 0),
    d: Math.max(base.d, lower ? down + lower.d : 0),
    marks: [...base.marks, ...(upper ? moved(upper, base.w, -up) : []), ...(lower ? moved(lower, base.w, down) : [])]
  };
}
// A vector arrow or a bar above a symbol.
function overline(base, arrow, size) {
  const width = Math.max(base.w, 0.6 * size);
  const left = (width - base.w) / 2;
  const height = base.a + 0.17 * size;
  const head = 0.13 * size;
  const path = (x, y) => `M${n(x)} ${n(y - height)}h${n(width)}` +
    (arrow ? `m${n(-head)} ${n(-head)}l${n(head)} ${n(head)}l${n(-head)} ${n(head)}` : '');
  return { w: width, a: height + (arrow ? head : 0.05 * size), d: base.d, marks: [...moved(base, left), stroke(path, 0.05 * size)] };
}
// ( ) [ ] | stretched to the height of what they enclose.
function fence(symbol, a, d, size) {
  if (a + d < 1.25 * size) return textBox(symbol, size);
  const w = 0.36 * size;
  const top = a + 0.04 * size;
  const bottom = d + 0.04 * size;
  const height = top + bottom;
  const near = 0.29 * size;
  const far = 0.03 * size;
  const shapes = {
    '(': (x, y) => `M${n(x + near)} ${n(y - top)}C${n(x + far)} ${n(y - top + 0.3 * height)} ${n(x + far)} ${n(y + bottom - 0.3 * height)} ${n(x + near)} ${n(y + bottom)}`,
    ')': (x, y) => `M${n(x + w - near)} ${n(y - top)}C${n(x + w - far)} ${n(y - top + 0.3 * height)} ${n(x + w - far)} ${n(y + bottom - 0.3 * height)} ${n(x + w - near)} ${n(y + bottom)}`,
    '[': (x, y) => `M${n(x + near)} ${n(y - top)}H${n(x + 0.1 * size)}V${n(y + bottom)}H${n(x + near)}`,
    ']': (x, y) => `M${n(x + w - near)} ${n(y - top)}H${n(x + w - 0.1 * size)}V${n(y + bottom)}H${n(x + w - near)}`,
    '|': (x, y) => `M${n(x + w / 2)} ${n(y - top)}V${n(y + bottom)}`
  };
  const path = shapes[symbol];
  return path ? { w, a: top, d: bottom, marks: [stroke(path, 0.07 * size)] } : textBox(symbol, size);
}

/* ---------- mathematics ---------- */

const RELATION = new Set('=≈≠≤≥<>∝→⇒⇔≡≫≪⊥:~');
const BINARY = new Set('+−-×÷·±*');
const parser = new DOMParser();

// Lay out the children of one MathML row. Each result is a box with its spacing included;
// `relation` and `binary` tell the paragraph where a long formula may be broken.
function mathRow(nodes, size, base) {
  const parts = [];
  const flat = list => list.flatMap(node => ['mrow', 'mstyle', 'mpadded', 'semantics', 'math'].includes(node.localName) &&
    !(node.localName === 'mstyle' && node.getAttribute('scriptlevel') === '0' && size !== base)
    ? flat([...node.children].filter(child => child.localName !== 'annotation')) : [node]);
  const row = flat(nodes);
  const symbol = node => node?.localName === 'mo' ? clean(node.textContent).trim() : '';
  const inner = row.map(node => symbol(node) ? null : mathBox(node, size, base));
  const tallest = side => Math.max(0, ...inner.map(box => box?.[side] ?? 0));
  row.forEach((node, index) => {
    const text = symbol(node);
    if (!text) { if (inner[index].w || inner[index].marks.length) parts.push(inner[index]); return; }
    if (/^[()[\]|]$/.test(text) && (node.getAttribute('fence') === 'true' || node.getAttribute('stretchy') === 'true')) {
      parts.push(fence(text, tallest('a'), tallest('d'), size));
      return;
    }
    const box = textBox(text, size);
    const before = row[index - 1];
    const leading = !before || RELATION.has(symbol(before)) || BINARY.has(symbol(before)) || /^[([,]$/.test(symbol(before));
    const small = size < 0.85 * base;
    if (RELATION.has(text) && !leading) {
      const gap = small ? 0.08 * size : text === ':' ? 0.12 * size : 0.2 * size;
      parts.push({ ...joined([gapBox(gap), box, gapBox(gap)]), relation: true });
    } else if (BINARY.has(text) && !leading) {
      const gap = small ? 0.05 * size : 0.13 * size;
      parts.push({ ...joined([gapBox(gap), box, gapBox(gap)]), binary: true });
    } else if (text === ',') parts.push(joined([box, gapBox(0.15 * size)]));
    else parts.push(box);
  });
  return parts;
}
function mathBox(node, size, base) {
  const kids = [...node.children];
  const child = (index, scale = 1) => joined(mathRow([kids[index]], size * scale, base));
  switch (node.localName) {
    case 'mfrac': return fraction(child(0, 0.94), child(1, 0.94), size);
    case 'msqrt': return radical(joined(mathRow(kids, size, base)), size);
    case 'mroot': return radical(child(0), size, child(1, 0.6));
    case 'msub': return scripts(child(0), null, child(1, 0.7), size);
    case 'msubsup': return scripts(child(0), child(2, 0.7), child(1, 0.7), size);
    case 'msup': {
      const upper = clean(kids[1].textContent).trim();
      // Degree signs and primes are already raised in the font.
      if (/^[°′]+$/.test(upper)) return joined([child(0), textBox(upper, size)]);
      return scripts(child(0), child(1, 0.7), null, size);
    }
    case 'mover': return overline(child(0), !/^[‾¯―_]$/.test(kids[1].textContent.trim()), size);
    case 'mspace': return gapBox((parseFloat(node.getAttribute('width')) || 0) * size);
    case 'mstyle': return joined(mathRow(kids, node.getAttribute('scriptlevel') === '0' ? base : size, base));
    case 'mi': {
      const text = clean(node.textContent);
      const italic = /^[A-Za-z]$/.test(text) && node.getAttribute('mathvariant') !== 'normal';
      const box = textBox(text, size, { italic });
      // Function names such as sin and cos need room before their argument.
      return /^[a-z]{2,}$/.test(text) ? joined([gapBox(0.06 * size), box, gapBox(0.12 * size)]) : box;
    }
    default:
      return kids.length ? joined(mathRow(kids, size, base)) : textBox(clean(node.textContent), size);
  }
}
function mathParts(source, size) {
  let html;
  try { html = window.katex.renderToString(source, { output: 'mathml', strict: 'ignore', throwOnError: true }); }
  catch { return [textBox(clean(source), size)]; }
  const math = parser.parseFromString(html, 'text/html').querySelector('math');
  return mathRow([math], size, size);
}

/* ---------- paragraphs ---------- */

const NO_START = /^[，。、；：？！）」』】〉》…・％℃℉°,.;:?!)\]}%’”]/;
const NO_END = /[（「『【〈《([{‘“]$/;
const WORDS = /[ ]+|[A-Za-z0-9\u00a1-\u024f\u0370-\u03ff\u2070-\u209f\u1d62\u1d67.,%/:;'’()\[\]+\-−–~=<>&#@_*^|]+|[\s\S]/gu;

// Split marked-up text into atoms: boxes that a line break may not cut through.
function atomsOf(source, size, tools, style = {}) {
  const atoms = [];
  const words = (text, look) => {
    for (const word of clean(text).match(WORDS) ?? []) {
      atoms.push({ ...textBox(word, size, look), space: word.trim() === '' && word !== '\u3000', noStart: NO_START.test(word), noEnd: NO_END.test(word) });
    }
  };
  for (const chunk of String(source ?? '').split(/(⟪[\s\S]*?⟫|\{\{(?:blank:\d+|book:\d+:\d+(?:-\d+)?)\}\}|⟦[_^!][^⟧]+⟧)/g)) {
    if (!chunk) continue;
    if (chunk.startsWith('⟪')) {
      mathParts(chunk.slice(1, -1), size).forEach((box, index) => {
        const marks = style.color ? box.marks.map(mark => ({ ...mark, color: style.color })) : box.marks;
        atoms.push({ ...box, marks, glued: index > 0 && !box.relation, soft: box.binary });
      });
    } else if (chunk.startsWith('{{book:')) {
      const link = tools.bookLink(chunk);
      atoms.push(textBox(link.label, size, link.href ? { color: ACCENT, href: link.href } : style));
    } else if (chunk.startsWith('{{blank:')) {
      atoms.push(textBox(`(${chunk.slice(8, -2)})`, size, { ...style, underline: true }));
    } else if (chunk.startsWith('⟦!')) words(chunk.slice(2, -1), { ...style, bold: true });
    else if (chunk.startsWith('⟦')) atoms.push({ ...script(clean(chunk.slice(2, -1)), chunk[1] === '^', size, style), glued: true });
    else words(chunk, style);
  }
  return atoms;
}
const canBreak = (left, right) => !right.glued && !right.noStart && !left.noEnd;
const span = atoms => atoms.reduce((sum, atom) => sum + atom.w, 0);
function segmentsOf(atoms) {
  const segments = [];
  atoms.forEach((atom, index) => {
    if (index && !canBreak(atoms[index - 1], atom)) segments[segments.length - 1].push(atom);
    else segments.push([atom]);
  });
  return segments;
}
const trimmed = line => {
  const copy = [...line];
  while (copy[0]?.space) copy.shift();
  while (copy[copy.length - 1]?.space) copy.pop();
  return copy;
};
function breakLines(atoms, width, indent) {
  const lines = [];
  let line = [];
  let used = 0;
  const room = () => width - (lines.length ? indent : 0);
  const flush = () => { if (trimmed(line).length) lines.push(trimmed(line)); line = []; used = 0; };
  for (const segment of segmentsOf(atoms)) {
    const size = span(segment);
    if (used + size <= room() + 0.01) { line.push(...segment); used += size; continue; }
    if (segment.every(atom => atom.space)) { flush(); continue; }
    if (size <= width - indent) { flush(); line.push(...segment); used = size; continue; }
    // Longer than a whole line: break at an operator if possible, otherwise anywhere.
    for (const atom of segment) {
      if (used + atom.w > room() + 0.01 && line.length) {
        const soft = line.findLastIndex((item, index) => index > 0 && item.soft);
        const rest = soft > 0 ? line.splice(soft) : [];
        flush();
        line = rest;
        used = span(rest);
      }
      line.push(atom);
      used += atom.w;
    }
  }
  flush();
  return lines;
}
const escapeXml = value => value.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function drawMark(mark, x, y, ink) {
  if (mark.path) return `<path d="${mark.path(x, y)}" fill="none" stroke="${mark.color ?? ink}" stroke-width="${n(mark.width)}" stroke-linejoin="round"/>`;
  const color = mark.color ?? ink;
  const place = mark.italic ? `transform="matrix(1 0 -.2 1 ${n(x)} ${n(y)})"` : `x="${n(x)}" y="${n(y)}"`;
  const weight = mark.bold ? ` stroke="${color}" stroke-width="${n(mark.size * 0.035)}"` : '';
  const text = `<text ${place} font-size="${n(mark.size)}" fill="${color}"${weight}${mark.href || mark.underline ? ' text-decoration="underline"' : ''}>${escapeXml(mark.text)}</text>`;
  return mark.href ? `<a xlink:href="${escapeXml(mark.href)}">${text}</a>` : text;
}
// Neighbouring pieces of text with the same look become one, which keeps the file small and searchable.
function mergeMarks(marks) {
  const out = [];
  const look = mark => [mark.size, mark.color, mark.bold, mark.underline, mark.href].join('|');
  for (const mark of marks) {
    const last = out[out.length - 1];
    if (mark.text && !mark.text.trim()) {
      // An SVG reader drops leading and repeated spaces; the next mark's position keeps the gap.
      if (mark.text === ' ' && last?.text && !last.italic && look(last) === look(mark) && Math.abs(last.x + last.w - mark.x) < 0.02) {
        last.text += ' ';
        last.w += mark.w;
      }
      continue;
    }
    if (last?.text && mark.text && !last.italic && !mark.italic && Math.abs(last.y - mark.y) < 0.01 &&
      Math.abs(last.x + last.w - mark.x) < 0.02 && look(last) === look(mark)) {
      last.text += mark.text;
      last.w += mark.w;
    } else if (mark.text && !mark.italic && mark.text.startsWith(' ')) {
      const text = mark.text.trimStart();
      const gap = (mark.text.length - text.length) * measure(' ').w * mark.size;
      out.push({ ...mark, text, x: mark.x + gap, w: mark.w - gap });
    } else out.push({ ...mark });
  }
  return out;
}
const leadingMark = /^(?:[①-⑳・○×]|\(\d+\))/;
function paragraph(source, width, tools, { size = BODY, color, bold, href, margin = [0, 1, 0, 1], above: least = 0 } = {}) {
  const atoms = atomsOf(source, size, tools, { ...(color ? { color } : {}), ...(bold ? { bold } : {}), ...(href ? { href } : {}) });
  let indent = 0;
  if (leadingMark.test(source)) {
    indent = atoms[0].w;
    for (let index = 1; atoms[index]?.space; index++) indent += atoms[index].w;
    if (indent > 3 * size) indent = 0;
  }
  const lines = breakLines(atoms, width, indent);
  let y = 0;
  let body = '';
  let first = 0;
  lines.forEach((line, index) => {
    // The usual line is 1.6 em; taller formulas push their line apart.
    const above = Math.max(index ? 0 : least, 1.16 * size, Math.max(...line.map(atom => atom.a)) + 0.2 * size);
    if (!index) first = above;
    const below = Math.max(0.44 * size, Math.max(...line.map(atom => atom.d)) + 0.2 * size);
    const box = joined(line);
    const x = index ? indent : 0;
    y += above;
    for (const mark of mergeMarks(moved(box, x, y))) body += drawMark(mark, mark.x, mark.y, INK);
    y += below;
  });
  if (!lines.length) return null;
  const height = Math.ceil(y * 100) / 100;
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}"><g font-family="Physics">${body}</g></svg>`,
    margin, above: first, tall: height + margin[1] + margin[3]
  };
}

/* ---------- figures ---------- */

const imageToken = /(\{\{img:[^{}]+\}\})/g;
function loadFigure(file, store) {
  store[file] ??= fetch('assets/figures/' + file).then(response => {
    if (!response.ok) throw new Error('figure');
    return response.blob();
  }).then(blob => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const image = new Image();
      image.onerror = reject;
      image.onload = () => resolve({ data: reader.result, width: image.naturalWidth, height: image.naturalHeight });
      image.src = reader.result;
    };
    reader.readAsDataURL(blob);
  }));
  return store[file];
}
async function figure(token, box, store) {
  const file = token.slice(6, -2);
  const { width, height } = await loadFigure(file, store);
  // Solution figures are drawn at 200 dpi; question scans are ordinary screen images.
  const drawn = file.startsWith('sol-');
  const natural = drawn || file.startsWith('redraw-') ? 0.31 : 0.52;
  const scale = Math.min(natural, box.width / width, (drawn ? box.height : Math.min(box.height, 150)) / height);
  return { image: file, width: width * scale, margin: [0, 3, 0, 4], tall: height * scale + 7 };
}
async function flow(source, width, tools, store, { figureHeight = 150, ...look } = {}) {
  const nodes = [];
  let row = [];
  // Several figures in a row stand side by side, two to a line.
  const placeFigures = () => {
    if (row.length === 1) nodes.push(row[0]);
    else for (let start = 0; start < row.length; start += 2) {
      const pair = row.slice(start, start + 2);
      nodes.push({ columns: pair.map(node => ({ width: (width - 12) / 2, stack: [node] })), columnGap: 12, tall: Math.max(...pair.map(node => node.tall)) });
    }
    row = [];
  };
  const parts = String(source ?? '').split(imageToken);
  const single = parts.filter(part => part.startsWith('{{img:')).length < 2;
  for (const part of parts) {
    if (part.startsWith('{{img:')) {
      row.push(await figure(part, { width: single ? Math.min(width, 400) : (width - 12) / 2, height: figureHeight }, store));
    } else for (const line of part.split('\n')) {
      if (!line.trim()) continue;
      placeFigures();
      nodes.push(paragraph(line.trimEnd(), width, tools, nodes.length ? { ...look, above: 0 } : look));
    }
  }
  placeFigures();
  return nodes.filter(Boolean);
}

// Texts that stand next to each other start on the same baseline, however tall their formulas are.
async function aligned(build) {
  const cells = await build(0);
  const above = cells.map(nodes => nodes[0]?.above ?? 0);
  return Math.max(...above) - Math.min(...above) > 0.05 ? build(Math.max(...above)) : cells;
}

/* ---------- tables ---------- */

const PAD = 5;
const verdict = value => value.startsWith('○') ? ACCENT : value.startsWith('×') ? BAD : undefined;
function columnWidths(rows, tools, head) {
  const count = rows[0].length;
  const room = WIDTH - count * 2 * PAD - (count + 1) * 0.6;
  const widths = Array.from({ length: count }, () => ({ min: 0, max: 0 }));
  rows.forEach((cells, row) => cells.forEach((value, index) => {
    const atoms = atomsOf(value.replace(imageToken, ''), CELL, tools, row ? {} : { bold: true });
    const whole = span(atoms) + 0.5;
    const widest = Math.max(0, ...segmentsOf(atoms).map(segment => span(trimmed(segment)))) + 0.5;
    const picture = value.includes('{{img:') ? 90 : 0;
    const single = row === 0 || head[index] === '判斷';
    widths[index].max = Math.max(widths[index].max, whole, picture);
    widths[index].min = Math.max(widths[index].min, single || whole < 0.16 * room ? Math.min(whole, 0.4 * room) : Math.min(widest, 0.45 * room), picture);
  }));
  const total = key => widths.reduce((sum, item) => sum + item[key], 0);
  if (total('max') <= room) {
    const spare = room - total('max');
    // Option tables fill the page; small data tables stay compact.
    if (head[count - 1] === '理由') return widths.map((item, index) => item.max + (index === count - 1 ? spare : 0));
    return widths.map(item => item.max + Math.min(spare / count, 26));
  }
  if (total('min') >= room) return widths.map(item => item.min * room / total('min'));
  const share = (room - total('min')) / (total('max') - total('min'));
  return widths.map(item => item.min + (item.max - item.min) * share);
}
async function tableNode(block, title, tools, store) {
  const count = block.head.length;
  const rows = [block.head, ...block.body.map(cells => Array.from({ length: count }, (_, index) => cells[index] ?? ''))];
  const widths = columnWidths(rows, tools, block.head);
  let tall = 0;
  const body = [];
  if (title) {
    const heading = headingNode(title);
    const border = [false, false, false, true];
    body.push([{ ...heading, margin: [-PAD, 3, 0, 0], colSpan: count, border }, ...Array.from({ length: count - 1 }, () => ({ text: '', border }))]);
    tall += heading.tall + 6;
  }
  for (const [row, cells] of rows.entries()) {
    const answer = row > 0 && cells.some(value => value.includes('（答案）'));
    const fillColor = row === 0 ? '#e3f1ec' : answer ? '#d5efe2' : undefined;
    const stacks = await aligned(above => Promise.all(cells.map((value, index) => flow(value, widths[index], tools, store, {
      size: CELL, margin: [0, 0, 0, 0], figureHeight: 90, above,
      bold: row === 0 || !!verdict(value), color: row === 0 ? TITLE : verdict(value)
    }))));
    tall += Math.max(...stacks.map(stack => stack.reduce((sum, node) => sum + node.tall, 0))) + 5;
    body.push(stacks.map(stack => ({ stack: stack.length ? stack : [{ text: ' ', fontSize: CELL }], ...(fillColor ? { fillColor } : {}) })));
  }
  return {
    table: { headerRows: title ? 2 : 1, keepWithHeaderRows: 1, dontBreakRows: true, widths, body },
    layout: {
      hLineWidth: line => title && line === 0 ? 0 : 0.6, vLineWidth: () => 0.6, hLineColor: () => LINE, vLineColor: () => LINE,
      paddingLeft: () => PAD, paddingRight: () => PAD,
      paddingTop: () => 1.5, paddingBottom: () => 2.5
    },
    margin: [0, title ? 4 : 2, 0, 6], tall: tall + 10
  };
}
let tools;
const headingNode = text => paragraph(text, WIDTH, tools, { color: ACCENT, bold: true, margin: [0, 5, 0, 1] });
const together = nodes => {
  const tall = nodes.reduce((sum, node) => sum + node.tall, 0);
  return { stack: nodes, unbreakable: tall < HEIGHT - 20, tall };
};
async function solutionNodes(content, store) {
  const out = [];
  let title = null;
  for (const block of tools.solutionBlocks(content)) {
    if (block.kind === 'head') {
      if (title) out.push(headingNode(title));
      title = block.text;
    } else if (block.kind === 'table') {
      out.push(await tableNode(block, title, tools, store));
      title = null;
    } else {
      const nodes = await flow(block.text, WIDTH, tools, store, { figureHeight: 200 });
      // A heading never stays behind alone at the foot of a page.
      if (title && nodes.length) out.push(together([headingNode(title), nodes.shift()]));
      title = null;
      out.push(...nodes);
    }
  }
  if (title) out.push(headingNode(title));
  return out;
}

/* ---------- questions ---------- */

async function optionNodes(q, store) {
  const labelled = q.options.map((value, index) => `⟦!(${'ABCDE'[index]})⟧ ${value}`);
  const pictures = q.options.some(value => value.includes('{{img:'));
  const widest = Math.max(...labelled.map(value => span(atomsOf(value.replace(imageToken, ''), BODY, tools))));
  const columns = pictures ? 2 : widest <= WIDTH / 4 - 12 && labelled.length <= 4 ? 4 : widest <= WIDTH / 2 - 14 ? 2 : 1;
  const width = (WIDTH - (columns - 1) * 12) / columns;
  const nodes = [];
  for (let start = 0; start < labelled.length; start += columns) {
    const cells = await aligned(above => Promise.all(labelled.slice(start, start + columns).map(value =>
      flow(value, width, tools, store, { figureHeight: 95, above }))));
    const tall = Math.max(...cells.map(cell => cell.reduce((sum, node) => sum + node.tall, 0)));
    if (columns === 1) nodes.push(...cells[0]);
    else nodes.push({ columns: cells.map(stack => ({ width, stack })), columnGap: 12, tall });
  }
  return nodes;
}
async function questionNodes(q, index, includeSolutions, store) {
  const asked = [
    ...(index ? [{ canvas: [{ type: 'line', x1: 0, y1: 0, x2: WIDTH, y2: 0, lineWidth: 0.6, lineColor: LINE }], margin: [0, 7, 0, 9], tall: 17 }] : []),
    paragraph(`${index + 1}. ${tools.heading(q)}`, WIDTH, tools, { color: ACCENT, bold: true, margin: [0, 0, 0, 2] }),
    ...(q.context ? await flow(q.context, WIDTH, tools, store) : []),
    ...await flow(q.prompt, WIDTH, tools, store),
    ...(q.options ? await optionNodes(q, store) : [])
  ];
  if (!includeSolutions) {
    asked.push({ text: '作答　________________________________________', color: SOFT, margin: [0, 6, 0, 0], tall: 26 });
    return [together(asked)];
  }
  const nodes = [together(asked)];
  const answer = q.type === 'c' ? `${q.answer}　${q.options['ABCDE'.indexOf(q.answer)].replace(imageToken, '')}` :
    q.type === 'f' ? q.answer.map((value, i) => `(${i + 1}) ${value}`).join('　') : q.answer;
  if (answer) nodes.push(...await flow(`⟦!答案⟧　${answer}`, WIDTH, tools, store, { margin: [0, 4, 0, 1] }));
  nodes.push(...await solutionNodes(q.workedExplanation ?? q.explanation, store));
  const guide = tools.guide(q);
  if (guide) {
    const [first, ...rest] = await flow(guide.explanation, WIDTH, tools, store);
    nodes.push(together([headingNode('【課本重點與頁碼】'), first]), ...rest);
    for (const link of guide.links) nodes.push(paragraph(link.text, WIDTH, tools, { color: ACCENT, href: link.href }));
  }
  return nodes;
}

export async function makeBook(items, options) {
  tools = options;
  const { includeSolutions, fontUrl, progress } = options;
  await loadRuler(fontUrl);
  const figures = {};
  const today = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei' }).format(new Date());
  const content = [
    paragraph('物理 B 上　錯題本', WIDTH, tools, { size: 21, color: TITLE, bold: true, margin: [0, 0, 0, 0] }),
    paragraph(`${items.length} 題　·　${today}`, WIDTH, tools, { color: SOFT, margin: [0, 0, 0, 12] })
  ];
  for (const [index, q] of items.entries()) {
    const nodes = await questionNodes(q, index, includeSolutions, figures);
    content.push(...nodes);
    if (index % 5 === 4) {
      progress(index + 1);
      await new Promise(resolve => setTimeout(resolve));
    }
  }
  const images = {};
  for (const [file, loading] of Object.entries(figures)) images[file] = (await loading).data;
  progress(items.length);
  await new Promise(resolve => setTimeout(resolve, 30));
  window.pdfMake.addFonts({ Physics: { normal: fontUrl } });
  const doc = window.pdfMake.createPdf({
    info: { title: '物理 B 上　錯題本' },
    pageSize: 'A4', pageMargins: [PAGE.side, PAGE.top, PAGE.side, PAGE.bottom],
    defaultStyle: { font: 'Physics', fontSize: BODY, lineHeight: 1.1, color: INK },
    footer: (page, total) => ({ text: `${page} / ${total}`, alignment: 'center', fontSize: 9, color: SOFT, margin: [0, 15, 0, 0] }),
    images, content
  });
  return new Promise((resolve, reject) => {
    // Long books take a while on a phone; give up only when nothing can be happening any more.
    const timeout = setTimeout(() => reject(new Error('pdf timeout')), 60000 + items.length * 1500);
    doc.getBlob(blob => { clearTimeout(timeout); resolve(blob); });
  });
}
