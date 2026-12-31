import { moonMonth } from './astro-math.js';
import { zodiacProfiles } from './zodiac-data.js';

const zodiac = [...zodiacProfiles.values()];
const pad = n => String(n).padStart(2, '0');
const format = date => date.replaceAll('-', '.');
let surface;
function moonSurface() {
    if (surface) return surface;
    const size = 384;
    surface = document.createElement('canvas');
    surface.width = surface.height = size;
    const ctx = surface.getContext('2d');
    let seed = 52;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const base = ctx.createRadialGradient(175, 140, 32, 192, 192, 202);
    base.addColorStop(0, '#f4f6ff');
    base.addColorStop(.82, '#cad8f8');
    base.addColorStop(1, '#8295cb');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    for (const [x, y, radius] of [[105,120,63],[53,186,36],[87,213,38],[177,71,19],[235,131,31],[288,162,30],[347,143,17],[229,205,23],[145,249,29]]) {
        for (let i = 0; i < 48; i++) {
            ctx.fillStyle = 'rgba(46,69,130,.06)';
            ctx.beginPath();
            ctx.arc(x + (rand() - .5)*radius*1.7, y + (rand() - .5)*radius*1.7, radius * (.25 + rand()*.46), 0, Math.PI*2);
            ctx.fill();
        }
    }
    for (let i = 0; i < 5500; i++) {
        const r = .45 + Math.pow(rand(), 8) * 9, x = rand()*size, y = rand()*size;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2*Math.PI);
        ctx.strokeStyle = '#ffffff52';
        ctx.stroke();
        ctx.fillStyle = 'rgba(40,61,115,' + (.035 + rand() * .12) + ')';
        ctx.fill();
    }
    return surface;
}

// The illuminated limb follows the projected terminator on a sphere. The face is illustrative.
function disc(day, size) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    const r = size / 2 - 1;
    ctx.translate(size / 2, size / 2);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    if (size > 80) ctx.drawImage(moonSurface(), -r, -r, 2*r, 2*r);
    else {
        const grad = ctx.createRadialGradient(-r*.15, -r*.25, r*.1, 0, 0, r);
        grad.addColorStop(0, '#fffdee');
        grad.addColorStop(.78, '#e1e5ff');
        grad.addColorStop(1, '#8b9ddc');
        ctx.fillStyle = grad;
        ctx.fillRect(-r,-r,2*r,2*r);
    }
    ctx.scale(day.waxing ? 1 : -1, 1);
    const k = 1 - 2*day.fraction;
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI/2, 3*Math.PI/2);
    ctx.ellipse(0, 0, Math.abs(k)*r, r, 0, -Math.PI/2, Math.PI/2, k < 0);
    ctx.closePath();
    ctx.fillStyle = size > 80 ? '#0b1332e8' : '#161f40f2';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0,0,r,0,2*Math.PI);
    ctx.lineWidth = size > 80 ? 3 : 2;
    ctx.strokeStyle = '#aabcff80';
    ctx.stroke();
    return canvas;
}

export function decorateCalendar(grid, date, zone, link) {
    const { days } = moonMonth(date.slice(0,7), zone);
    grid.querySelectorAll('button').forEach((button, i) => {
        const item = days[i];
        if (!item || item.skipped) return;
        const label = item.phase + (item.event ? ' ' + item.event.clock : '');
        button.title += ' · ' + label;
        button.setAttribute('aria-label', button.getAttribute('aria-label') + ' ' + label);
        button.prepend(disc(item, 36));
        if (item.date === date) link.textContent = item.phase + ' · 亮面 ' + Math.round(item.fraction * 100) + '%　月相日历 →';
    });
}

export function setupLunar({ byId: $, message, openDay, todayIn }) {
    const month = $('moon-month'), zone = $('moon-zone'), grid = $('moon-days');
    let selected, timezone, data;
    function focus(day, scroll) {
        selected = day.date;
        $('moon-earlier').disabled = selected === '1900-01-01';
        $('moon-later').disabled = selected === '2100-12-31';
        for (const button of document.querySelectorAll('#moon-days button, #moon-events button')) {
            button.setAttribute('aria-pressed', String(button.dataset.date === selected));
        }
        $('moon-date').textContent = format(selected) + ' · 周' + '日一二三四五六'[new Date(selected).getUTCDay()];
        $('moon-orbit').replaceChildren(disc(day, 384));
        $('moon-phase').textContent = day.phase;
        $('moon-moment').textContent = day.event ? '发生于当地时间 ' + day.event.clock : day.waxing ? '月面渐盈' : '月面渐亏';
        $('moon-facts').replaceChildren();
        for (const [value, name] of [[(day.fraction * 100).toFixed(1) + '%','亮面比例'],
            [day.age.toFixed(1) + ' 天','月龄'],[zodiac[day.sign].name,'月亮星座']]) {
            const item = document.createElement('div');
            const strong = document.createElement('strong');
            strong.textContent = value;
            item.append(strong, name);
            $('moon-facts').append(item);
        }
        const next = day.next;
        $('moon-upcoming').textContent = '下一个月相 · ' + next.phase + '　' + format(next.date) + ' ' + next.clock;
        if (scroll && matchMedia('(max-width: 850px)').matches) {
            $('moon-detail').scrollIntoView({ block: 'start' });
            $('moon-detail').focus({ preventScroll: true });
        }
    }
    function draw(date, name) {
        const ym = date.slice(0,7);
        if (!/^\d{4}-(0[1-9]|1[012])$/.test(ym) || ym < '1900-01' || ym > '2100-12') {
            month.value = selected?.slice(0,7) || '';
            return message('moon-status', '请选择 1900 年至 2100 年之间的月份。', 'error');
        }
        try {
            // Intl accepts case variants such as "asia/shanghai". The journal's ZoneId needs the canonical spelling.
            name = new Intl.DateTimeFormat('en', { timeZone: name }).resolvedOptions().timeZone;
            data = moonMonth(ym, name);
        } catch {
            return message('moon-status', '请从列表中选择有效的时区。', 'error');
        }
        message('moon-status');
        month.value = ym;
        timezone = zone.value = name;
        $('moon-prev').disabled = ym === '1900-01';
        $('moon-next').disabled = ym === '2100-12';
        const today = todayIn(name);
        grid.replaceChildren();
        for (const day of '一二三四五六日') {
            const label = document.createElement('small');
            label.textContent = day;
            grid.append(label);
        }
        const events = $('moon-events');
        events.replaceChildren();
        for (const [i, day] of data.days.entries()) {
            const button = document.createElement('button');
            if (!i) button.style.gridColumnStart = 1 + (new Date(day.date).getUTCDay() + 6) % 7;
            button.dataset.date = day.date;
            button.textContent = String(i + 1);
            grid.append(button);
            if (day.skipped) {
                button.disabled = true;
                button.title = '该时区跳过了这一天';
                continue;
            }
            if (day.date === today) button.setAttribute('aria-current', 'date');
            button.setAttribute('aria-label', day.date + ' ' + day.phase);
            button.title = day.phase + ' · ' + Math.round(day.fraction * 100) + '%';
            button.append(disc(day, 72));
            button.onclick = () => focus(day, true);
            if (day.event) {
                const caption = document.createElement('small');
                caption.textContent = day.phase;
                button.append(caption);
                button.className = 'major-phase';
                const mark = document.createElement('button');
                const title = document.createElement('strong');
                title.textContent = day.event.phase;
                mark.dataset.date = day.date;
                mark.append(disc(day, 72), title, format(day.date.slice(5)) + ' ' + day.event.clock);
                mark.onclick = () => {
                    focus(day, true);
                    if (matchMedia('(min-width: 851px)').matches) $('moon-detail').scrollIntoView({block:'nearest'});
                };
                events.append(mark);
            }
        }
        const target = data.days[Math.min(Number(date.slice(8)), data.days.length) - 1];
        focus(target && !target.skipped ? target : data.days.find(d => !d.skipped), false);
        if (target?.skipped) message('moon-status', '该时区跳过了所选日期，已显示本月第一天。');
    }
    function shiftMonth(delta) {
        const time = new Date(selected.slice(0, 7) + '-01');
        time.setUTCMonth(time.getUTCMonth() + delta);
        draw(time.toISOString().slice(0, 7) + selected.slice(7), timezone);
    }
    function shiftDay(delta) {
        const date = new Date(selected);
        let day;
        do {
            date.setUTCDate(date.getUTCDate() + delta);
            const key = date.toISOString().slice(0, 10);
            day = moonMonth(key.slice(0, 7), timezone).days[date.getUTCDate() - 1];
        } while (day.skipped);
        if (day.date.slice(0,7) !== selected.slice(0,7)) draw(day.date, timezone);
        else focus(day, false);
    }
    $('moon-earlier').onclick = () => shiftDay(-1);
    $('moon-later').onclick = () => shiftDay(1);
    $('moon-back').onclick = () => {
        grid.scrollIntoView({block:'center'});
        grid.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    };
    $('moon-prev').onclick = () => shiftMonth(-1);
    $('moon-next').onclick = () => shiftMonth(1);
    $('moon-today').onclick = () => draw(todayIn(timezone), timezone);
    month.onchange = () => draw(month.value + selected.slice(7), timezone);
    $('moon-apply').onclick = () => draw(selected, zone.value.trim());
    zone.onkeydown = e => { if (e.key === 'Enter') $('moon-apply').click(); };
    $('moon-journal').onclick = () => openDay(selected, timezone);
    return {
        show(target, defaultZone) {
            const tz = target?.zone || timezone || defaultZone;
            draw(target?.date || selected || todayIn(tz), tz);
        },
        reset() {
            if (location.hash === '#moon') draw(todayIn('Asia/Shanghai'), 'Asia/Shanghai');
            else selected = timezone = null;
        }
    };
}
