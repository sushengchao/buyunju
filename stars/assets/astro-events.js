import { planets, aspectTypes, delta, longitude, daySpan, calendarStamp, localTimes, skyBodies, unknownTime } from './astro-math.js';

const hour = 3600000;
const day = 24 * hour;
const signOf = value => Math.floor(((value % 360 + 360) % 360) / 30);

export function birthSky(record, now = new Date()) {
    const {date, time, zone, unknown, fold} = record;
    if (!zone?.trim()) throw RangeError('请填写出生时区。');
    const today = calendarStamp(now, zone).slice(0,10);
    if (date < '1900-01-01' || date > today) throw RangeError('出生日期须在 1900 年至出生地今天之间。');
    if (unknown) return {...unknownTime(date,zone), unknown:true};
    const times = localTimes(date,time,zone);
    if (!times.length) throw RangeError('该时区跳过了这一时刻，请核对出生时间。');
    const instant = times[fold ?? 0];
    if (!instant || (times.length > 1 && fold == null)) throw RangeError('当地时钟有回拨，请选择对应时刻。');
    if (instant > now) throw RangeError('出生时刻不能晚于现在。');
    return {bodies:skyBodies(instant),unknown:false};
}

// Compare across rings only. Both directions of a pair (including Sun/Sun) are meaningful.
export function crossAspects(inner,outer,limit = Infinity) {
    const rows = [];
    inner.forEach(({lon},a)=>outer.forEach((body,b)=>{
        const separation = Math.abs(delta(lon,body.lon));
        for (const [angle,tolerance,name] of aspectTypes) {
            const orb = Math.abs(separation-angle);
            if (orb <= Math.min(limit,tolerance)) rows.push({a,b,angle,name,orb});
        }
    }));
    return rows.sort((a,b)=>a.orb-b.orb);
}

export function moveDay(date,n) {
    return new Date(Date.parse(date+'T00:00:00Z') + n*day).toISOString().slice(0,10);
}
export function period(start,zone,length) {
    if (!['1','7','30'].includes(String(length)) || !/^\d{4}-\d\d-\d\d$/.test(start) ||
        start<'1900-01-01' || start>'2100-12-31' || moveDay(start,0)!==start) {
        throw RangeError('请选择 1900 至 2100 年之间的日期和有效范围。');
    }
    const days = [];
    for (let i=0;i<Number(length);i++) {
        const date = moveDay(start,i);
        if (date>'2100-12-31') break;
        const span = daySpan(date,zone);
        if (span) days.push({date,start:+span[0],end:+span[1]});
        else if (i===0) throw RangeError('该时区跳过了所选日期，请换一天。');
    }
    return days;
}

// A sign-changing function on a bounded interval. Refine to a second before display.
function root(left,right,fn) {
    const start = fn(left);
    if (start===0) return left;
    while (right-left>1) {
        const middle = Math.floor((left+right)/2);
        if ((fn(middle)<0)===(start<0)) left=middle;
        else right=middle;
    }
    return right;
}
function at(id,t) {
    return longitude(id,new Date(t));
}
function speed(id,t) {
    return delta(at(id,t+hour/2),at(id,t-hour/2));
}
function stations(i,start,end,step) {
    const id = planets[i][0];
    const rows = [];
    let backward = speed(id,start)<0;
    for (let a=start;a<end;a+=step) {
        const b = Math.min(a+step,end);
        const next = speed(id,b)<0;
        if (next!==backward) {
            const atTime = root(a,b,t=>speed(id,t));
            rows.push({type:'station',i,at:atTime,retrograde:next,sign:signOf(at(id,atTime))});
        }
        backward=next;
    }
    return rows;
}

// Also return the next direction change beyond the visible window, so Mercury's
// next full retrograde interval is available even in a quiet seven-day period.
export function nextStations(i,from) {
    if (!Number.isInteger(i) || i<2 || i>=planets.length) throw RangeError('请选择行星。');
    const start = Math.floor(from/day)*day;
    const id = planets[i][0];
    const count = i===2 && speed(id,from)>=0 ? 2 : 1;
    const result = [];
    for (let t=start;t<from+820*day;t+=6*day) {
        for (const row of stations(i,t,t+6*day,6*day)) {
            if (row.at>from) result.push(row);
            if (result.length===count) return result;
        }
    }
    return result;
}

function targets(natal) {
    const points = Array.from({length:12},(_,k)=>({type:'ingress',lon:k*30}));
    natal.forEach((body,a)=>{
        for (const [angle,,name] of aspectTypes) {
            const offsets = angle===0 || angle===180 ? [angle] : [angle,-angle];
            for (const offset of offsets) points.push({type:'aspect',lon:body.lon+offset,a,angle,name});
        }
    });
    return points;
}

// Split at each station so the same degree can be crossed twice near a reversal.
// Unwrap each short arc relative to its first point, including the 359° / 0° seam.
function crossings(i,start,end,points,turns) {
    const id = planets[i][0];
    const samples = [start,...turns.map(e=>e.at),end];
    for (let t=start+12*hour;t<end;t+=12*hour) samples.push(t);
    samples.sort((a,b)=>a-b);
    let first = at(id,start);
    const rows = [];
    for (let k=1;k<samples.length;k++) {
        const a = samples[k-1], b = samples[k];
        const last = at(id,b);
        const motion = delta(last,first);
        for (const point of points) {
            const offset = delta(point.lon,first);
            if (motion>0 ? offset<0 || offset>=motion : offset>0 || offset<=motion) continue;
            const time = root(a,b,t=>delta(at(id,t),point.lon));
            const sign = signOf(point.lon + (point.type==='ingress' && motion<0 ? -1 : 0));
            rows.push({...point,i,at:time,sign,retrograde:motion<0});
        }
        first=last;
    }
    return rows;
}

export function transitEvents(start,end,natal=[]) {
    if (!Number.isFinite(start) || !Number.isFinite(end) || end<=start || end-start>32*day) throw RangeError('行运范围无效。');
    const points = targets(natal);
    const events = [];
    for (let i=0;i<planets.length;i++) {
        const turns = i>=2 ? stations(i,start,end,day) : [];
        events.push(...turns,...crossings(i,start,end,points,turns));
    }
    return events.filter(row=>row.at>=start && row.at<end).sort((a,b)=>a.at-b.at);
}

export function turningPoints(instant) {
    const turns = planets.slice(2).flatMap((_,index)=>nextStations(index+2,instant));
    if (turns[0]?.i===2 && !turns[0].retrograde) {
        const previous = stations(2,instant-40*day,instant,day).filter(e=>e.retrograde).at(-1);
        if (previous) turns.unshift(previous);
    }
    return turns;
}

export function forecast({start,end,natal,instant}) {
    return {events:transitEvents(start,end,natal),upcoming:turningPoints(instant)};
}
