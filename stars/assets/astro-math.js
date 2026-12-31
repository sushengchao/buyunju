import * as A from './vendor/astronomy-2.1.19.js';

const DAY = 86400000, RAD = Math.PI / 180;
const wrap = value => ((value % 360) + 360) % 360;
const delta = (a, b) => wrap(a - b + 180) - 180;
const pad = value => String(value).padStart(2, '0');
const formatters = new Map();

function parts(time, zone) {
    if (!formatters.has(zone)) {
        if (!zone?.trim()) throw new RangeError('请填写时区。');
        formatters.set(zone, new Intl.DateTimeFormat('en-GB', {
            timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', second: '2-digit'
        }));
    }
    const fields = {};
    for (const { type, value } of formatters.get(zone).formatToParts(time)) fields[type] = value;
    return fields;
}

export function calendarStamp(time, zone) {
    const p = parts(time, zone);
    return [p.year, p.month, p.day].join('-') + ' ' + p.hour + ':' + p.minute;
}

function wallMillis(time, zone) {
    const p = parts(time, zone);
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
}

function parse(date, clock) {
    const ms = Date.parse(date + 'T' + clock + ':00Z');
    if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 16) !== date + 'T' + clock) {
        throw new RangeError('请检查日期与时间。');
    }
    return ms;
}

// Collect offsets on both sides of a transition, then check each candidate by round trip.
// The result may contain zero (gap), one, or two (fold) distinct instants.
export function localTimes(date, clock, zone) {
    const wall = parse(date, clock);
    const offsets = new Set();
    for (let i = -2; i <= 2; i++) {
        const probe = wall + i * DAY;
        offsets.add(wallMillis(probe, zone) - probe);
    }
    return [...offsets].map(offset => new Date(wall - offset))
        .filter(time => wallMillis(time, zone) === wall).sort((a,b) => a - b);
}

export function daySpan(date, zone) {
    function boundary(wall) {
        const midnight = localTimes(new Date(wall).toISOString().slice(0, 10), '00:00', zone)[0];
        if (midnight) return midnight;
        // In some zones a clock change has removed midnight or even a whole civil date.
        let a = wall - 2 * DAY, b = wall + 2 * DAY;
        while (b - a > 1) {
            const middle = Math.floor((a + b) / 2);
            if (wallMillis(middle, zone) < wall) a = middle;
            else b = middle;
        }
        return new Date(b);
    }
    const day = parse(date, '00:00');
    const first = boundary(day), last = boundary(day + DAY);
    return first < last ? [first, last] : null;
}

export function degrees(lon) {
    const minutes = Math.floor(wrap(lon) % 30 * 60);
    return Math.floor(minutes / 60) + '°' + pad(minutes % 60) + '′';
}

export const planets = [
    ['Sun', '太阳', '☉', '自我表达'], ['Moon', '月亮', '☽', '情绪需求'],
    ['Mercury', '水星', '☿', '思考与沟通'], ['Venus', '金星', '♀', '审美与亲密关系'],
    ['Mars', '火星', '♂', '行动与动力'], ['Jupiter', '木星', '♃', '成长与探索'],
    ['Saturn', '土星', '♄', '责任与边界'], ['Uranus', '天王星', '♅', '独立与改变'],
    ['Neptune', '海王星', '♆', '想象与共情'], ['Pluto', '冥王星', '♇', '转变与重建']
];
function longitude(id, time) {
    return A.Ecliptic(A.GeoVector(id, time, true)).elon;
}

const aspectTypes = [[0, 8, '合相'], [60, 4, '六合'], [90, 6, '刑相'], [120, 6, '拱相'], [180, 8, '对冲']];
export function aspects(bodies) {
    const list = [];
    for (let a = 0; a < bodies.length; a++) {
        for (let b = a + 1; b < bodies.length; b++) {
            const distance = Math.abs(delta(bodies[a].lon, bodies[b].lon));
            for (const [angle, tolerance, name] of aspectTypes) {
                const orb = Math.abs(distance - angle);
                if (orb <= tolerance) list.push({ a, b, angle, orb, name });
            }
        }
    }
    return list.sort((a,b) => a.orb - b.orb);
}

function axes(time, lat, lng) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) >= 90 || Math.abs(lng) > 180) {
        throw new RangeError('请核对经纬度，两极点无法定义上升。');
    }
    const theta = (A.SiderealTime(time) * 15 + lng) * RAD;
    const tilt = A.e_tilt(A.MakeTime(time)).tobl * RAD;
    const mc = Math.atan2(Math.sin(theta), Math.cos(theta) * Math.cos(tilt));
    // Solve for zero altitude in the true ecliptic of date. Select the eastern intersection,
    // including where the usual branch changes above the polar circles.
    const x = -Math.sin(theta) * Math.cos(tilt) - Math.tan(lat * RAD) * Math.sin(tilt);
    const y = Math.cos(theta);
    let asc = Math.atan2(y, x);
    const east = Math.cos(theta) * Math.cos(tilt) * Math.sin(asc) - Math.sin(theta) * Math.cos(asc);
    if (Math.hypot(x, y) < 1e-9 || Math.abs(east) < 1e-9) throw new RangeError('该时刻黄道与地平线相切，无法确定上升点。');
    if (east < 0) asc += Math.PI;
    return { asc: wrap(asc / RAD), mc: wrap(mc / RAD) };
}

export function chart(time, lat, lng) {
    const { asc, mc } = axes(time, lat, lng);
    const first = Math.floor(asc / 30);
    const bodies = planets.map(([id, name, glyph, theme]) => {
        const lon = longitude(id, time);
        const sign = Math.floor(lon / 30);
        const motion = delta(longitude(id, new Date(+time + 1800000)), longitude(id, new Date(+time - 1800000)));
        return { id, name, glyph, theme, lon, sign, house: (sign - first + 12) % 12 + 1, retrograde: motion < 0 };
    });
    return { time, asc, mc, bodies, aspects: aspects(bodies) };
}

export function unknownTime(date, zone) {
    const span = daySpan(date, zone);
    if (!span) throw new RangeError('这个时区跳过了所选日期，请核对出生地。');
    const [start, end] = span;
    // Sample the actual day, including DST changes. Never assign a guessed birth time.
    const times = [];
    for (let ms = +start; ms < end; ms += 3600000) times.push(new Date(ms));
    times.push(new Date(+end - 1));
    const bodies = planets.map(([id, name, glyph, theme]) => {
        const signs = [...new Set(times.map(time => Math.floor(longitude(id, time) / 30)))];
        return { id, name, glyph, theme, signs };
    });
    return { bodies };
}

const phases = ['新月', '上弦月', '满月', '下弦月'];
const between = ['娥眉月', '盈凸月', '亏凸月', '残月'];
const cache = new Map();

export function moonMonth(month, zone) {
    const key = month + '/' + zone;
    if (cache.has(key)) return cache.get(key);
    const start = parse(month + '-01', '00:00');
    const count = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
    const events = [];
    // Include the preceding new moon and the next quarter for age and upcoming-event labels.
    let q = A.SearchMoonQuarter(new Date(start - 33 * DAY));
    while (+q.time.date < start + (count + 10) * DAY) {
        const time = q.time.date;
        const [date, clock] = calendarStamp(time, zone).split(' ');
        events.push({ time, date, clock, phase: phases[q.quarter], quarter: q.quarter });
        q = A.NextMoonQuarter(q);
    }
    const days = Array.from({ length: count }, (_, i) => {
        const date = month + '-' + pad(i + 1);
        const time = localTimes(date, '12:00', zone)[0] || daySpan(date, zone)?.[0];
        if (!time) return { date, skipped: true };
        const event = events.find(item => item.date === date);
        const angle = A.MoonPhase(time);
        const fraction = A.Illumination('Moon', time).phase_fraction;
        const previous = events.filter(e => e.quarter === 0 && e.time <= time).at(-1);
        const age = (time - previous.time) / DAY;
        const phase = event?.phase || between[Math.floor(angle / 90)];
        return { date, time, event, phase, fraction, age, waxing: angle < 180,
            sign: Math.floor(longitude('Moon', time) / 30), next: events.find(e => e.date > date) };
    });
    const data = { days, events: events.filter(e => e.date.startsWith(month)) };
    if (cache.size >= 12) cache.delete(cache.keys().next().value);
    cache.set(key, data);
    return data;
}
