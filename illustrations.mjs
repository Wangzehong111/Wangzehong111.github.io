// Orthographic drawings, built once. All dimensions use the same XYZ model:
// x along the receiver, y towards the dialer, z upwards.
const f = (n) => +n.toFixed(2);
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const group = (attrs, body) => `<g ${attrs}>${body}</g>`;
const path = (d, fill = 'none', more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const outline = '#797974';
const plastic = ['#fafaf7', '#dcddd9', '#eeefeb'];
const edge = ['#efefec', '#cecfc9', '#e3e4df'];
const metal = ['#e3e6e6', '#b4babd', '#ced2d3'];
const carbon = ['#53575a', '#262829', '#383b3d'];
const graphite = ['#36393a', '#1c1e1e', '#2c3030'];
const orange = ['#ff9150', '#bb4114', '#ea6228'];

// Turn the camera square to the receiver and raise it a little over the keys.
function projectPhone(digits, front) {
  const [xx, xy, yx, yy, height] = front ? [1, 0, 0, 0.8, 0.6] : [0.866, -0.325, 0.5, 0.563, 0.76];
  const point = (x, y, z) => [f(xx * x + yx * y), f(xy * x + yy * y - height * z)];

  // Coordinates in a local plane. The telephone's sloping deck uses a nonzero pitch.
  function plane(x, y, z, body, pitch = 0) {
    return group(
      `transform="matrix(${xx} ${xy} ${yx} ${f(yy + height * pitch)} ${point(x, y, z).join(' ')})"`,
      body,
    );
  }
  function rect(w, h, r, fill, more = '') {
    return `<rect width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
  }
  function label(x, y, text, size, color = '#555856') {
    return `<text x="${x}" y="${y}" text-anchor="middle" font-family="monospace" font-size="${size}" font-weight="600" fill="${color}" stroke="none">${text}</text>`;
  }
  function screw(x, y, z, r = 2) {
    return plane(x, y, z, `<circle r="${r}" fill="#dbdedc"/>` + path(`M-${r * 0.7} 0h${r * 1.4}`));
  }

  // The left and front walls terminate at the tangent points of the rounded lid.
  function box(x, y, z, w, d, h, r = 1, material = plastic, pitch = 0) {
    const [top, left, front] = material;
    const X = x + w,
      Y = y + d,
      Z = z + h,
      H = Z - d * pitch;
    const p = (a, b) => point(a, b, Z - (b - y) * pitch);
    const a = p(x, y + r),
      b = p(x, Y - r),
      c = p(x + r, Y),
      end = p(X - r, Y);
    const bottom = point(x, Y, z);
    const wall = path(
      `M${a}L${b}Q${p(x, Y)} ${c}L${point(x + r, Y, z)}Q${bottom} ${point(x, Y - r, z)}L${point(x, y + r, z)}Z`,
      left,
    );
    const facing = path(
      `M${c}L${end}Q${p(X, Y)} ${p(X, Y - r)}L${point(X, Y - r, z)}Q${point(X, Y, z)} ${point(X - r, Y, z)}L${point(x + r, Y, z)}Z`,
      front,
    );
    const lid = plane(x, y, Z, rect(w, d, r, top), pitch);
    const trim = path(
      `M${p(x + 0.8, y + r)}L${p(x + 0.8, Y - r)}Q${p(x + 0.8, Y - 0.8)} ${p(x + r, Y - 0.8)}L${p(X - r, Y - 0.8)}`,
      'none',
      'stroke="#fff" stroke-opacity=".65" stroke-width=".65"',
    );
    return wall + facing + lid + (H > z + 1 ? trim : '');
  }

  function drum(x, y, z, r, h, material = metal) {
    const [u, v] = point(x, y, z + h),
      b = f(v + height * h),
      ry = f((front ? 0.8 : 0.65) * r);
    return (
      path(`M${u - r},${v}v${b - v}a${r} ${ry} 0 0 0 ${2 * r} 0V${v}Z`, material[1]) +
      `<ellipse cx="${u}" cy="${v}" rx="${r}" ry="${ry}" fill="${material[0]}"/>`
    );
  }

  function cable() {
    // Keep the plug at y=-54 in the wire's local space. Its stretch then
    // matches the handset travel in both projections, including exploded mode.
    const turns = 21,
      n = turns * 16;
    const coil = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n,
        angle = t * turns * 2 * Math.PI;
      return [
        f((front ? -28 + 3 * t : -26 + 54 * t) - 13 * Math.sin(t * Math.PI) + 7.4 * Math.cos(angle)),
        f((front ? -35 + 154 * t : -33 + 122 * t) + 3.9 * Math.sin(angle)),
      ];
    }).join('L');
    const d = front
      ? 'M-14,-54 C-26,-53 -30,-44 ' + coil + ' Q-12,131 -7,121 L1,114'
      : 'M0,-54 C-9,-48 -18,-46 ' + coil + ' Q41,95 48,84 L70,65';
    const wire = group(
      'class="wire" data-part="螺旋线" fill="none" stroke-linecap="round"',
      `<defs><path id="coil-path" d="${d}"/></defs>
       <use href="#coil-path" stroke="#6e706c" stroke-width="4.4"/>
       <use href="#coil-path" stroke="#dcdcd7" stroke-width="3.4"/>
       <use href="#coil-path" stroke="#fff" stroke-width="1.3" transform="translate(-.5 -.65)"/>`,
    );
    return group(`transform="translate(0 ${front ? 21 : 0})"`, wire);
  }

  function internals() {
    const pins = repeat(2, (i) => repeat(7, (j) => box(0.5 + i * 18, 2 + 3.8 * j, 1, 5, 1.5, 1, 0.2, metal)));
    const chip = group('stroke-width=".5"', pins + box(4, 0, 0, 16, 29, 4, 1, carbon) + screw(8, 4, 4, 1));
    const traces = repeat(9, (i) =>
      path(
        `M${12 + i * 5} 136v${-23 - i * 5}l20 -20h${59 + i * 4}v-40`,
        'none',
        'stroke="#e4c88b" stroke-width="1.1"',
      ),
    );
    return (
      box(6, 8, 10, 204, 177, 3, 4, metal) +
      box(12, 18, 13, 192, 161, 2, 3, ['#87a19a', '#456b60', '#647972']) +
      plane(12, 18, 15, traces + repeat(17, (i) => rect(3, 8, 1, '#e0bb6b', `x="${117 + i * 4}" y="152"`))) +
      [22, 54, 84].map((x, i) => group(`transform="translate(${point(x, 129, 15)})"`, chip)).join('') +
      repeat(7, (i) => box(21 + 12 * i, 161, 15, 8, 7, 4, 1, i % 2 ? metal : orange)) +
      repeat(4, (i) => drum(145 + i * 14, 154, 15, 5, 10, [metal[0], '#526176'])) +
      drum(150, 84, 15, 33, 9) +
      drum(150, 84, 24, 27, 2, carbon) +
      drum(150, 84, 26, 19, 1) +
      [
        [19, 24],
        [196, 24],
        [19, 172],
        [196, 172],
      ]
        .map(([x, y]) => drum(x, y, 15, 4, 6) + screw(x, y, 21))
        .join('')
    );
  }

  const slope = 0.23;
  const deck = (y) => 68 - slope * y;
  function housing() {
    const vents = repeat(13, (i) => {
      const y = 34 + i * 3.5;
      return path(
        'M' + point(0, y, 23) + 'v-12',
        'none',
        'stroke="#72736f" stroke-width="1.3" stroke-linecap="round"',
      );
    });
    const panel = plane(
      10,
      53,
      deck(53),
      rect(196, 132, 4, '#d2d1ca') +
        rect(192, 128, 2, '#fffefa', 'x="2" y="2" stroke="#bcbcb6"') +
        repeat(6, (j) => path(`M161 ${23 + j * 17}h26`, 'none', 'stroke="#bcbdb7" stroke-width=".55"')) +
        label(22, 16, 'EXT.', 6) +
        label(174, 16, 'LINE', 6) +
        rect(31, 21, 2, '#343639', 'x="6" y="25"') +
        '<text class="figure-number" x="21.5" y="40" text-anchor="middle" font-size="15" fill="#fff" stroke="none" font-family="monospace">––</text>' +
        repeat(5, (i) => label(166, 35 + i * 17, ['01', '02', '03', '04', '05'][i], 5.5)) +
        repeat(7, (i) => rect(2, 27, 1, '#b5b8b5', `x="${9 + i * 4}" y="83" stroke="none"`)),
      slope,
    );
    return (
      box(0, 0, 10, 216, 194, 58, 5, plastic, slope) +
      group(`opacity="${front ? 0 : 1}"`, vents) +
      plane(36, 8, deck(8), rect(144, 31, 5, '#b8b8b3') + rect(140, 27, 4, '#858783', 'x="2" y="2"'), slope) +
      box(67, 21, 61, 10, 13, 11, 1, carbon) +
      box(135, 21, 61, 10, 13, 11, 1, carbon) +
      box(45, 12, 61, 14, 25, 18, 2) +
      box(155, 12, 61, 14, 25, 18, 2) +
      panel +
      plane(
        51,
        184,
        deck(184),
        rect(114, 8, 1, '#ddded9') + label(57, 6, 'H A M M E R   /   S U I T E', 5),
        slope,
      ) +
      plane(
        0,
        0,
        68,
        [
          [6, 48],
          [210, 48],
          [6, 187],
          [210, 187],
        ]
          .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#d7d7d1"/>`)
          .join(''),
        slope,
      )
    );
  }

  function keypad(digits) {
    const key = (i) => [65 + 43 * (i % 3), 71 + 31 * Math.floor(i / 3)];
    let sockets = '',
      caps = '';
    for (const [i, digit] of digits.entries()) {
      const [x, y] = key(i),
        z = deck(y);
      sockets += plane(
        x - 19,
        y - 14,
        deck(y - 14),
        rect(38, 28, 3, '#2e3030') +
          rect(33, 23, 2, '#85888b', 'x="2.5" y="2.5"') +
          rect(15, 12, 2, '#38393b', 'x="11" y="8"'),
        slope,
      );
      const cap =
        box(x - 17, y - 12, z - 3, 34, 24, 12, 2.5, carbon, slope) +
        plane(
          x - 17,
          y - 12,
          z + 9,
          rect(30, 20, 2, '#454749', 'x="2" y="2" stroke="#888"') +
            label(17, 17, digit, 15, '#fff') +
            '<circle class="key-beacon" cx="27" cy="6" r="2" stroke="none" fill="#ff762d"/>',
          slope,
        );
      caps += group(
        `class="figure-key" data-key-idx="${i}" role="button" tabindex="0" aria-label="${digit}"`,
        group('class="cap"', cap) +
          plane(
            x - 21,
            y - 15,
            z + 9,
            rect(42, 30, 2, 'transparent', 'class="key-target" stroke="none"'),
            slope,
          ),
      );
    }
    return { sockets, caps };
  }

  function indicator() {
    const x = 23,
      y = 55,
      z = deck(y);
    return group(
      'class="figure-lamp" role="button" tabindex="0" aria-label="查看留言"',
      drum(x, y, z, 9, 3, carbon) +
        drum(x, y, z + 3, 7, 4, ['#db4b34', '#9a332a']) +
        group(`transform="translate(${front ? '-24.4 30.09' : '0 0'})"`,
          `<circle cx="47.4" cy="-23.5" r="6.6" fill="url(#lens)"/><ellipse cx="45" cy="-26" rx="2.5" ry="1.3" fill="#fff9" stroke="none"/>
       <circle class="lamp-glow" cx="47.4" cy="-23.5" r="10" fill="#ff451d" filter="url(#glow)" stroke="none"/>
       <rect class="lamp-target" x="27.4" y="-36.5" width="40" height="30" fill="transparent" stroke="none"/>`),
    );
  }

  function receiver() {
    const boot = repeat(6, (i) => box(-16 + i * 2.8, 18, 83, 2.8, 9, 8, 0.8, edge));
    const cups = [0, 164]
      .map((x) => box(x, 0, 67, 52, 41, 14, 4, edge) + box(x, 0, 81, 52, 41, 22, 4))
      .join('');
    const spine = box(36, 6, 85, 143, 29, 18, 3);
    return group(
      'class="receiver" data-part="听筒" role="button" tabindex="0" aria-label="提起听筒"',
      boot +
        spine +
        path('M' + point(55, 35, 88) + 'L' + point(164, 35, 88), 'none', 'stroke="#aaa"') +
        cups +
        plane(
          79,
          12,
          103,
          repeat(6, (i) => rect(1, 15, 0.5, '#c1c2bd', `x="${23 + i * 3}" stroke="none"`)),
        ) +
        plane(
          172,
          8,
          103,
          repeat(4, (i) => rect(18, 1, 0.5, '#dddeda', `x="8" y="${7 + i * 3}" stroke="none"`)),
        ),
    );
  }

  function callouts() {
    const line = (name, left, y, tx, ty, fx, fy) => {
      if (front) [tx, ty] = [fx, fy];
      const x = left ? 65 : 331;
      return (
        path(`M${x} ${y}H${x + (left ? 20 : -20)}L${tx} ${ty}`, 'none', 'stroke="currentColor"') +
        `<circle cx="${tx}" cy="${ty}" r="3.3" fill="#ff681f" stroke="none"/>
         <text x="${left ? x - 7 : x + 7}" y="${y + 5}" text-anchor="${left ? 'end' : 'start'}" font-size="14" fill="currentColor" stroke="none">${name}</text>`
      );
    };
    return group(
      'class="callouts" transform="translate(-74 -185)" aria-hidden="true"',
      line('听筒', true, 52, 127, 77, 148, 47) +
        line('键帽', false, 86, 236, 103, 233, 124) +
        line('机壳', true, 179, 136, 192, 142, 185) +
        line('电路板', false, 280, 239, 254, 233, 248),
    );
  }

  const keys = keypad(digits);
  const defs = `<defs>
    <radialGradient id="lens" cx=".35" cy=".3"><stop stop-color="#ff9464"/><stop offset=".55" stop-color="#f43b16"/><stop offset="1" stop-color="#ac1714"/></radialGradient>
    <filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="floor-shadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
  </defs>`;
  const base =
    plane(
      1,
      8,
      -8,
      rect(222, 199, 12, '#1c211d', 'opacity=".12" filter="url(#floor-shadow)" stroke="none"'),
    ) +
    box(6, 6, 0, 204, 182, 6, 4, graphite) +
    box(0, 0, 5, 216, 194, 5, 4, edge);
  const guides = [
    [15, 19],
    [202, 19],
    [15, 178],
    [202, 178],
  ]
    .map(([x, y]) => path('M' + point(x, y, 15) + 'v-110', 'none', 'stroke-dasharray="3 4"'))
    .join('');
  return `<svg class="telephone-figure" viewBox="-74 -185 396 327" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="电话结构图，按键直拨" stroke="${outline}" stroke-width=".82" stroke-linejoin="round">
    ${defs}<g class="assembly"><g transform="translate(${front ? '32 -68' : '0 0'})">
    ${group('class="bottom-shell" data-part="底座 · 电路板"', base + group('class="inside"', guides + internals()))}
    ${group('class="upper-shell" data-part="机壳 · 按键座"', housing() + keys.sockets + indicator())}
    ${group('class="key-bank" data-part="拨号键帽"', keys.caps)}
    ${cable()}${receiver()}</g></g>${callouts()}
  </svg>`;
}

// Both projections have identical topology. Emit only changed coordinates on
// the existing elements so their hit targets and keyboard focus move with them.
export function telephoneFigure(digits) {
  const attribute = / (d|transform|cx|cy|ry|opacity)="([^"]+)"/g;
  const number = /-?\d*\.?\d+(?:e[+-]?\d+)?/gi;
  const upright = projectPhone(digits, true).matchAll(attribute);
  const svg = projectPhone(digits, false).replace(attribute, (attr, key, from) => {
    const target = upright.next().value;
    if (target?.[1] !== key || from.replace(number, '#') !== target[2].replace(number, '#')) {
      throw new Error('Mismatched phone projections at ' + attr);
    }
    return from === target[2] ? attr : attr + ` data-front-${key}="${target[2]}"`;
  });
  if (!upright.next().done) throw new Error('Extra upright phone geometry');
  return svg;
}
