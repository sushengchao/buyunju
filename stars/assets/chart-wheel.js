import { zodiacProfiles } from './zodiac-data.js';
import { degrees } from './astro-math.js';

const colors = { fire: '#ffab93', water: '#87dfff', earth: '#9ae1c0', air: '#cfb1ff' };
const profiles = [...zodiacProfiles.values()];
const ns = 'http://www.w3.org/2000/svg';
const paint = angle => angle === 0 ? '#ffd28e' : angle === 90 || angle === 180 ? '#ff859e' : '#76c5ff';
const tint = index => ['#ffda92','#cfddff','#98e8e2','#ffb7dd','#ffa18b','#dabcff','#f6d99d','#8ae5ff','#96aaff','#e8c7ff'][index];

// Keep the little pointers at their true longitudes. Only the symbol badges move.
export function labelAngles(bodies) {
    const entries = bodies.map((body,i) => ({ lon: body.lon, i })).sort((a,b) => a.lon - b.lon);
    const gap = 15;
    for (let pass = 0; pass < 100; pass++) {
        let moved = false;
        for (let i = 0; i < entries.length; i++) {
            const left = entries[i], right = entries[(i + 1) % entries.length];
            const shift = (gap - (right.lon - left.lon + (i === entries.length - 1 ? 360 : 0))) / 2;
            if (shift < .001) continue;
            left.lon -= shift;
            right.lon += shift;
            moved = true;
        }
        if (!moved) break;
    }
    return entries.sort((a,b) => a.i - b.i).map(entry => entry.lon);
}

export function drawWheel(map, select) {
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '-320 -320 640 640');
    svg.setAttribute('aria-label', '回归黄道星盘，选择星体查看解读');
    svg.setAttribute('role', 'group');
    svg.setAttribute('font-family', 'Segoe UI Symbol, Microsoft YaHei, sans-serif');
    function add(tag, attributes, parent = svg) {
        const node = document.createElementNS(ns, tag);
        for (const [key, val] of Object.entries(attributes)) node.setAttribute(key, val);
        parent.append(node);
        return node;
    }
    const point = (degree, radius) => {
        const a = (degree - map.asc)*Math.PI/180;
        return [-Math.cos(a)*radius, Math.sin(a)*radius];
    };
    function line([x1,y1], [x2,y2], stroke, width = 1, opacity = 1) {
        return add('line', { x1, y1, x2, y2, stroke, 'stroke-width': width, opacity });
    }
    function circle([cx,cy], r, fill, stroke, parent, width = 1) {
        return add('circle', { cx, cy, r, fill, stroke, 'stroke-width': width }, parent);
    }
    function label([x,y], value, size, fill, parent) {
        const t = add('text', { x, y: y + size*.34, 'font-size': size, fill, 'text-anchor': 'middle' }, parent);
        t.textContent = value;
        return t;
    }
    const grad = add('radialGradient', { id: 'wheel-light' }, add('defs', {}));
    for (const [offset, color] of [[0,'#22285c'], [.55,'#101736'], [1,'#1a244a']]) {
        add('stop', { offset, 'stop-color': color }, grad);
    }
    circle([0,0], 282, 'url(#wheel-light)', '#7689d6');
    for (const r of [286, 278, 231, 222, 198, 137, 130, 65]) circle([0,0],r,'none','#505f90');
    for (let i = 0; i < 360; i++) {
        const size = i % 10 === 0 ? 11 : i % 5 === 0 ? 7 : 3;
        line(point(i,231), point(i,231 - size), '#c9d1ff', i%5 ? .65 : 1.3, .7);
    }
    for (const [i, p] of profiles.entries()) {
        const lon = i * 30;
        const arc = 'M ' + point(lon,254).join(' ') + ' A254 254 0 0 0 ' + point(lon+30,254).join(' ');
        add('path',{ d:arc, stroke:colors[p.theme], 'stroke-width':44, opacity:.08, fill:'none' });
        line(point(lon,137), point(lon,278), '#6573ae', 1.15, .75);
        label(point(lon+15,254), p.glyph + '\uFE0E', 32, colors[p.theme]);
        label(point(lon+15,210), String((i - Math.floor(map.asc/30) + 12)%12 + 1), 16, '#bbcafa');
    }
    for (const [lon, name] of [[map.asc, 'ASC'],[map.mc, 'MC']]) {
        const color = name === 'ASC' ? '#ffda97' : '#99e0ff';
        line(point(lon,-283), point(lon,283), color, 1.7, .78).setAttribute('stroke-dasharray','6 5');
        circle(point(lon,282),3.6,color,'none');
        label(point(lon,302), name, 15, color).setAttribute('font-weight','700');
    }
    const links = map.aspects.map(({a,b,angle,orb}) => {
        const node = line(point(map.bodies[a].lon,130),point(map.bodies[b].lon,130),paint(angle),1.9, .8-orb*.055);
        if (angle === 60 || angle === 90) node.setAttribute('stroke-dasharray','5 4');
        return node;
    });
    const labels = labelAngles(map.bodies);
    const badges = map.bodies.map(({ glyph, sign, lon, name, retrograde },i) => {
        const xy = point(labels[i], 168);
        const color = tint(i);
        line(point(lon,130), xy, color, 1.2, .85);
        circle(point(lon,130), 3, color, '#0b142f');
        const title = name + ' · ' + profiles[sign].name + ' ' + degrees(lon) + (retrograde ? ' · 逆行' : '');
        const badge = add('g', { role:'button', tabindex:0, 'aria-label':title, cursor:'pointer' });
        add('title', {}, badge).textContent = title;
        circle(xy,19,'#192450', color,badge,1.5);
        label(xy, glyph + '\uFE0E',27,color,badge);
        badge.onclick = () => select(i);
        badge.onkeydown = event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                select(i);
            }
        };
        return badge;
    });
    function highlight(index) {
        badges.forEach((el,i) => el.setAttribute('aria-pressed', String(i === index)));
        links.forEach((el,i) => {
            const pair = map.aspects[i];
            const active = pair.a === index || pair.b === index;
            el.setAttribute('opacity', index == null ? .65 : active ? 1 : .18);
            el.setAttribute('stroke-width', active ? 3 : 1.8);
        });
    }
    function download() {
        const clone = svg.cloneNode(true);
        clone.setAttribute('width','1280');
        clone.setAttribute('height','1280');
        const file = new Blob([new XMLSerializer().serializeToString(clone)], {type:'image/svg+xml;charset=utf-8'});
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = '卜运居-个人星盘.svg';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }
    return { svg, highlight, download };
}
