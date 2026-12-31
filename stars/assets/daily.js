import { signs, zodiacArtUrl, zodiacProfiles } from './zodiac-data.js';

const homeZone = 'Asia/Shanghai';
const periodLabels = new Map([['day', '日运'], ['week', '周运'], ['month', '月运']]);

export function dailyHash(sign, date, timezone, period = 'day') {
    const params = new URLSearchParams({ sign, date, timezone });
    if (period !== 'day') params.set('period', period);
    return '#daily?' + params;
}

export function opensInPlace(event) {
    return event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}

export function setupDaily({ byId, api, message, todayIn, showFortune, clearFortune, showGuide, playSign, getToken, rememberSign }) {
    let request;
    let current;
    const grid = byId('sign-grid');
    const list = byId('fortune-results').querySelector('.result-list');
    const periodControls = byId('period-controls');
    const periodButtons = periodControls.querySelectorAll('[data-period]');
    for (const [sign, profile] of zodiacProfiles) {
        const link = document.createElement('a');
        link.dataset.sign = sign;
        link.dataset.theme = profile.theme;
        const icon = document.createElement('span');
        icon.setAttribute('aria-hidden', 'true');
        icon.className = 'sign-grid-glyph';
        icon.textContent = profile.glyph + '\uFE0E';
        const art = new Image(132, 132);
        art.alt = '';
        art.decoding = 'async';
        art.src = zodiacArtUrl(sign);
        const name = document.createElement('span');
        name.textContent = profile.name;
        const dates = document.createElement('small');
        dates.textContent = profile.dates.replaceAll('-', '.').replace(' 至 ', ' – ');
        link.append(icon, art, name, dates);
        link.addEventListener('click', event => {
            if (opensInPlace(event)) {
                rememberSign(sign);
                playSign(sign);
            }
        });
        grid.append(link);
    }

    const filters = document.querySelectorAll('.sign-filters button');
    for (const filter of filters) {
        filter.addEventListener('click', () => {
            const theme = filter.dataset.theme;
            for (const button of filters) button.setAttribute('aria-pressed', String(button === filter));
            for (const link of grid.children) link.hidden = theme !== 'all' && link.dataset.theme !== theme;
        });
    }

    function refreshLinks() {
        const today = todayIn(homeZone);
        for (const link of grid.children) link.href = dailyHash(link.dataset.sign, today, homeZone);
    }
    refreshLinks();
    grid.addEventListener('click', refreshLinks);
    window.addEventListener('focus', refreshLinks);

    function relativeDate(offset) {
        const date = new Date(todayIn(current.timezone) + 'T00:00:00Z');
        date.setUTCDate(date.getUTCDate() + offset);
        return date.toISOString().slice(0, 10);
    }

    function route(active) {
        const previousSign = current?.sign;
        request?.abort();
        if (active || current || list.hidden) clearFortune();
        request = null;
        current = null;
        byId('daily-journal').hidden = true;
        byId('daily-url').hidden = true;
        byId('daily-controls').hidden = true;
        periodControls.hidden = true;
        byId('daily-retry').hidden = true;
        message('daily-status');
        list.hidden = active;
        if (!active) {
            byId('result-title').textContent = '运势解读';
            showGuide(null);
            return;
        }

        const params = new URLSearchParams(location.hash.split('?')[1]);
        const sign = params.get('sign');
        const date = params.get('date') || (signs.has(params.get('with')) ? todayIn(homeZone) : null);
        const timezone = params.get('timezone') || homeZone;
        const period = params.get('period') ?? 'day';
        byId('result-date').textContent = [signs.get(sign), date, timezone].filter(Boolean).join(' · ');
        try {
            todayIn(timezone);
            if (!signs.has(sign) || !periodLabels.has(period) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error();
        } catch {
            showGuide(null);
            byId('result-date').textContent = '无效的运势链接';
            message('daily-status', '链接中的星座、周期、日期或时区无效，请从首页重新选择。', 'error');
            return;
        }
        current = { sign, date, timezone, period };
        showGuide(sign);
        const label = period === 'day' && date === relativeDate(0) ? '今日运势'
            : period === 'day' && date === relativeDate(-1) ? '昨日运势'
            : period === 'day' && date === relativeDate(1) ? '明日运势' : periodLabels.get(period);
        byId('reading-title').textContent = `${signs.get(sign)} · ${label}`;
        byId('result-title').textContent = period === 'day' ? '运势解读' : `${periodLabels.get(period)}解读`;
        for (const button of periodButtons) button.setAttribute('aria-pressed', String(button.dataset.period === period));
        periodControls.hidden = false;
        byId('daily-controls').hidden = false;
        for (const [id, offset] of [['daily-yesterday', -1], ['daily-today', 0], ['daily-tomorrow', 1]]) {
            const button = byId(id);
            button.hidden = period !== 'day';
            button.setAttribute('aria-pressed', String(date === relativeDate(offset)));
        }
        load();
        return previousSign === sign;
    }

    async function load() {
        request?.abort();
        const pending = new AbortController();
        request = pending;
        byId('daily-retry').hidden = true;
        const { sign, date, timezone, period } = current;
        const label = periodLabels.get(period);
        const query = new URLSearchParams({ sign, date, timezone });
        const endpoint = period === 'day' ? 'daily' : 'period';
        if (period !== 'day') query.set('period', period);
        message('daily-status', `正在加载${label}…`);
        try {
            const data = await api(`fortunes/${endpoint}?${query}`, {
                signal: pending.signal, token: period === 'day' ? getToken() : undefined
            });
            if (pending.signal.aborted) return;
            if (!['overall', 'work', 'relationships'].every(key => data?.[key]?.summary?.trim() && data[key].advice?.trim())) {
                message('daily-status', '完整解读暂缺，请查看其他日期或周期。');
                return;
            }
            list.hidden = false;
            showFortune(data);
            const pairHeading = byId('compatibility-comparison-title');
            if (document.activeElement === pairHeading && new URLSearchParams(location.hash.split('?')[1]).has('with')) {
                pairHeading.scrollIntoView({ block: 'start' });
            }
            byId('daily-journal').hidden = period !== 'day';
            document.title = `${data.zodiacName} · ${data.date || label} · 卜运居`;
            message('daily-status');
        } catch (error) {
            if (pending.signal.aborted) return;
            if (error.status === 404) {
                message('daily-status', '本次解读暂缺，请查看其他日期或周期。');
            } else if (error.status === 400) {
                message('daily-status', '链接中的日期或时区无效，请重新选择。', 'error');
            } else {
                message('daily-status', `${label}加载失败，请检查网络后重试。`, 'error');
                byId('daily-retry').hidden = false;
            }
        }
    }

    for (const [id, offset] of [['daily-yesterday', -1], ['daily-today', 0], ['daily-tomorrow', 1]]) {
        byId(id).onclick = () => { location.hash = dailyHash(current.sign, relativeDate(offset), current.timezone); };
    }
    for (const button of periodButtons) {
        button.onclick = () => {
            location.hash = dailyHash(current.sign, relativeDate(0), current.timezone, button.dataset.period);
        };
    }
    byId('daily-retry').onclick = load;
    byId('daily-share').onclick = async () => {
        const url = new URL(location.href);
        url.search = '';
        url.hash = dailyHash(current.sign, current.date, current.timezone, current.period);
        try {
            await navigator.clipboard.writeText(url.href);
            message('daily-status', '已复制运势分享链接。', 'success');
        } catch {
            const input = byId('daily-url');
            input.value = url.href;
            input.hidden = false;
            input.select();
            message('daily-status', '请复制下方链接。');
        }
    };
    return { route };
}
