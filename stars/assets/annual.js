import { signs } from './zodiac-data.js';
import { make as el, button as action } from './elements.js';

const labels = ['低落', '疲惫', '平静', '愉快', '开心'];
const monthName = n => (n + 1) + ' 月';
const shortDate = day => day.slice(5).replace('-', '/');
const pad = n => String(n).padStart(2, '0');
function mean(rows) {
    const moods = rows.filter(row => row.mood != null);
    return moods.length ? (moods.reduce((sum, row) => sum + row.mood, 0) / moods.length).toFixed(1) : null;
}

// Strip guest note text immediately. The authenticated endpoint already supplies just hasNote.
export function annualEntries(rows, year, today) {
    const unique = new Map();
    for (const row of rows) {
        if (!row || !signs.has(row.sign) || typeof row.date !== 'string' || row.date > today ||
            !row.date.startsWith(year + '-') || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) continue;
        const ms = Date.parse(row.date);
        if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== row.date) continue;
        const { date, sign } = row;
        const mood = Number.isInteger(row.mood) && row.mood >= 1 && row.mood <= 5 ? row.mood : null;
        const helpful = typeof row.helpful === 'boolean' ? row.helpful : null;
        const favorite = row.favorite === true;
        const hasNote = row.hasNote === true || (typeof row.note === 'string' && !!row.note.trim());
        const recorded = hasNote || mood != null || helpful != null;
        if (recorded || favorite) unique.set(date + sign, { date, sign, mood, helpful, favorite, hasNote, recorded });
    }
    return [...unique.values()].sort((a,b) => a.date.localeCompare(b.date));
}

export function annualStats(entries, sign = '') {
    const all = entries.filter(row => !sign || row.sign === sign);
    const days = [...new Set(all.filter(row => row.recorded).map(row => row.date))];
    const histogram = [0,0,0,0,0];
    const months = Array.from({ length:12 }, (_, i) => ({ i, rows:[] }));
    for (const row of all) {
        if (row.mood != null) histogram[row.mood - 1]++;
        months[Number(row.date.slice(5,7)) - 1].rows.push(row);
    }
    for (const month of months) {
        month.count = new Set(month.rows.filter(row => row.recorded).map(row => row.date)).size;
        month.average = mean(month.rows);
    }
    let streak = 0, best = 0, end = -1;
    days.forEach((day, i) => {
        streak = i && Date.parse(day) - Date.parse(days[i-1]) === 86400000 ? streak + 1 : 1;
        if (streak > best) { best = streak; end = i; }
    });
    return {
        days, months, best, start: days[end-best+1], end: days[end],
        notes: all.filter(row => row.hasNote).length,
        helpful: all.filter(row => row.helpful).length,
        feedback: all.filter(row => row.helpful != null).length,
        favorites: all.filter(row => row.favorite).length,
        average: mean(all), histogram, samples: histogram.reduce((a,b) => a+b,0)
    };
}

export function setupAnnual({ byId: $, getZone, todayIn, getToken, getSign, api, guestEntries,
    message, openLogin, onUnauthorized, openDay, preview }) {
    const body = $('annual-body'), yearBox = $('annual-year'), select = $('annual-sign');
    for (const [code, name] of signs) select.add(new Option(name, code));
    let year, month, today, zone, controller, rows, metric = 'count', expired = false;
    const currentYear = () => Number(today.slice(0,4));
    const jump = (date, sign) => openDay(date, zone, sign, true);
    const write = () => jump(today, select.value || getSign() || 'ARIES');
    function leave() {
        controller?.abort();
        rows = null;
        body.replaceChildren();
        message('annual-status');
    }
    function reset() {
        leave();
        year = month = null;
        expired = false;
        metric = 'count';
        select.value = '';
    }
    function showExpired() {
        reset();
        expired = true;
        message('annual-status', '登录已过期，请重新登录查看账号回顾。', 'error');
        const actions = el('div','plan-actions');
        actions.append(action('重新登录', 'button button-primary', openLogin),
            action('查看本机回顾', 'text-button', () => { expired = false; show(); }));
        body.append(actions);
    }

    function details(stats, panel) {
        const item = stats.months[month];
        const heading = el('h3', '', monthName(month) + '的记录');
        heading.tabIndex = -1;
        panel.replaceChildren(heading);
        if (!item.rows.length) {
            panel.append(el('p', 'muted', '这个月没有已保存的记录。'));
            return;
        }
        const list = el('div', 'year-records');
        for (const row of [...item.rows].reverse()) {
            const flags = [row.mood ? labels[row.mood - 1] + ' ' + row.mood + ' 分' : '', row.hasNote ? '日记' : '',
                row.helpful == null ? '' : row.helpful ? '有帮助' : '不太适用', row.favorite ? '★ 收藏' : ''].filter(Boolean);
            const link = action('', '', () => jump(row.date, row.sign));
            link.append(el('strong', '', shortDate(row.date) + '　' + signs.get(row.sign)),
                el('span', '', flags.join(' · ')), el('span', '', '↗'));
            list.append(link);
        }
        panel.append(list);
    }
    function graph(stats) {
        const panel = el('section', 'panel space-panel year-trend');
        const head = el('div', 'sky-row');
        const options = el('div', 'sky-pills');
        const grid = el('div', 'year-bars');
        const detail = el('div', 'year-detail');
        function plot() {
            grid.replaceChildren();
            for (const tab of options.children) tab.setAttribute('aria-pressed', String(tab.dataset.metric === metric));
            const scale = metric === 'average' ? 5 : Math.max(1,...stats.months.map(item => item.count));
            for (const item of stats.months) {
                const future = year + '-' + pad(item.i + 1) > today.slice(0,7);
                const value = future ? null : item[metric];
                const btn = action('', '', () => {
                    month = item.i;
                    for (const other of grid.children) other.setAttribute('aria-pressed', String(other === btn));
                    details(stats, detail);
                    if (matchMedia('(max-width: 760px)').matches) detail.scrollIntoView({block:'nearest'});
                });
                btn.disabled = future;
                btn.setAttribute('aria-pressed', String(month === item.i));
                btn.setAttribute('aria-label', monthName(item.i) + ' ' + (future ? '未到' : value == null ? '未填心情' :
                    metric === 'average' ? '平均心情 ' + value + ' 分' : value + ' 天'));
                btn.style.setProperty('--level', (value || 0)/scale*100 + '%');
                btn.append(el('strong','',value ?? '–'), el('i'), el('span','',(item.i+1) + '月'));
                grid.append(btn);
            }
        }
        for (const [key, label] of [['count','记录天数'],['average','平均心情']]) {
            const tab = action(label, '', () => { metric = key; plot(); });
            tab.dataset.metric = key;
            options.append(tab);
        }
        head.append(el('h2', '', '每月轨迹'), options);
        panel.append(head, grid, el('p','muted','点选月份回看记录，点选日期打开当天日记。'), detail);
        plot();
        details(stats, detail);
        return panel;
    }

    function draw() {
        if (!rows) return;
        const stats = annualStats(rows, select.value);
        const { days, months, best, average, notes, favorites, helpful, feedback } = stats;
        const latest = months.filter(item => item.rows.length).at(-1);
        if (month == null) month = latest?.i ?? (year === currentYear() ? Number(today.slice(5,7))-1 : 11);
        const panel = el('section','panel year-banner');
        const copy = el('div');
        const source = getToken() ? '账号日记' : '本机日记';
        const info = el('p','fun-kicker', '✦　' + source + '　·　' + (signs.get(select.value) || '全部星座'));
        info.append(el('span','',year === currentYear() ? '截至 ' + today : year + ' 全年'));
        copy.append(info);
        const title = el('h2');
        if (days.length) {
            title.append('记下了 ', el('strong', '', days.length), ' 天');
            copy.append(title, el('p','year-summary', '第一条记录在 ' + shortDate(days[0]) + '。' +
                (best > 1 ? '从 ' + shortDate(stats.start) + ' 到 ' + shortDate(stats.end) + '，你连续记录了 ' + best + ' 天。'
                    : '点开月份，重温那天留下的片段。')));
        } else {
            title.textContent = favorites ? '这一年，收藏了 ' + favorites + ' 条运势' : year + ' 年，期待你的第一篇记录';
            if (year !== currentYear() && !favorites) title.textContent = year + ' 年还没有记录';
            copy.append(title, el('p', 'year-summary', favorites ? '收藏可以在下方回看。留下心情、日记或建议反馈后，就能点亮当天。'
                : '写下一件小事，或选一个心情。只统计实际保存的记录，你也可以切换年份和星座看看。'));
        }
        const buttons = el('div','plan-actions');
        buttons.append(action('记录今天　→','button button-primary',write));
        if (!getToken()) buttons.append(action('登录看账号回顾','text-button',openLogin));
        if (days.length || favorites) buttons.append(action('分享预览 ↗','text-button', () => {
            preview('年度回顾', '卜运居 · ' + year + ' 年度回顾\n我记录了 ' + days.length + ' 天，写下 ' + notes +
                ' 篇日记，最长连续记录 ' + best + ' 天，收藏了 ' + favorites + ' 条运势。', '默认只包含年份和汇总数字，不含星座、心情、具体日期或日记正文。');
        }));
        copy.append(buttons);
        const orbit = el('div', 'year-orbit');
        orbit.setAttribute('aria-hidden', 'true');
        orbit.append(el('strong','',year), el('span','', months.filter(item => item.count).length + ' 个月有记录'));
        months.forEach((item,i) => {
            const dot = el('i',item.count ? 'lit' : '');
            dot.style.setProperty('--turn', i*30 + 'deg');
            orbit.append(dot);
        });
        panel.append(copy, orbit);
        const metrics = el('div','year-metrics');
        for (const [value, label, hint] of [
            [notes, '日记篇数', '最长连续记录 ' + best + ' 天'],
            [average ?? '—', '平均心情', stats.samples + ' 次评分 · 满分 5'],
            [helpful, '有帮助的建议', '共反馈 ' + feedback + ' 次'],
            [favorites, '收藏运势', '按星座和日期统计']
        ]) {
            const tile = el('div');
            tile.append(el('span','',label), el('strong','',value), el('small','',hint));
            metrics.append(tile);
        }
        body.replaceChildren(panel, metrics, graph(stats));
        if (stats.samples) {
            const moods = el('section','panel space-panel year-moods');
            moods.append(el('h2','','心情分布'));
            stats.histogram.forEach((value,i) => {
                const meter = el('progress');
                meter.max = stats.samples;
                meter.value = value;
                meter.setAttribute('aria-label',labels[i]);
                const row = el('div');
                row.append(el('span','',labels[i]),meter,el('span','',value + ' 次'));
                moods.append(row);
            });
            const prompt = stats.samples > 1 ? '回看这些日子，哪一次的心情和你现在记得的最不一样？' : '如果给这一天起个名字，你会选哪几个字？';
            moods.append(el('p','muted',prompt));
            body.append(moods);
        }
    }
    async function show(next) {
        zone = getZone();
        today = todayIn(zone);
        if (expired) return showExpired();
        const target = next ?? year ?? currentYear();
        yearBox.max = currentYear();
        if (!Number.isInteger(target) || target < 1000 || target > currentYear()) {
            yearBox.value = year;
            return message('annual-status','请输入 1000 至 ' + currentYear() + ' 之间的年份。','error');
        }
        leave();
        if (year !== target) month = null;
        year = target;
        yearBox.value = year;
        $('annual-prev').disabled = year === 1000;
        $('annual-next').disabled = year === currentYear();
        const token = getToken();
        const request = controller = new AbortController();
        message('annual-status','正在汇总已保存的记录…');
        try {
            const entries = token ? await api('me/journal/annual?year=' + year, {token, signal:request.signal}) : guestEntries();
            if (request.signal.aborted || token !== getToken()) return;
            rows = annualEntries(entries || [], year, today);
            message('annual-status',entries == null ? '本机日记尚未启用。可通过「记录今天」启用，或登录查看账号记录。' : '');
            draw();
        } catch (error) {
            if (request.signal.aborted) return;
            if (token && [401,203].includes(error.status)) return onUnauthorized();
            message('annual-status',token ? '年度回顾加载失败，请重试。' : '无法读取本机日记，请检查浏览器存储设置。','error');
            body.append(action('重试','button button-outline', () => show()));
        }
    }
    $('annual-prev').onclick = () => show(year-1);
    $('annual-next').onclick = () => show(year+1);
    $('annual-current').onclick = () => show(currentYear());
    yearBox.onchange = () => show(yearBox.valueAsNumber);
    yearBox.onkeydown = event => { if (event.key === 'Enter') yearBox.blur(); };
    select.onchange = () => { month = null; draw(); };
    return { show, reset, leave, expired: showExpired };
}
