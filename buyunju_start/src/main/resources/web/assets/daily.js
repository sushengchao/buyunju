export const signs = new Map([
    ['ARIES', '白羊座'], ['TAURUS', '金牛座'], ['GEMINI', '双子座'], ['CANCER', '巨蟹座'],
    ['LEO', '狮子座'], ['VIRGO', '处女座'], ['LIBRA', '天秤座'], ['SCORPIO', '天蝎座'],
    ['SAGITTARIUS', '射手座'], ['CAPRICORN', '摩羯座'], ['AQUARIUS', '水瓶座'], ['PISCES', '双鱼座']
]);
const homeZone = 'Asia/Shanghai';

export function dailyHash(sign, date, timezone) {
    return '#daily?' + new URLSearchParams({ sign, date, timezone });
}

export function setupDaily({ byId, api, message, todayIn, showFortune, clearFortune }) {
    let request;
    let current;
    const grid = byId('sign-grid');
    const list = byId('fortune-results').querySelector('.result-list');
    for (const [sign, name] of signs) {
        const link = document.createElement('a');
        link.dataset.sign = sign;
        link.textContent = name;
        grid.append(link);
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
        request?.abort();
        if (active || current || list.hidden) clearFortune();
        request = null;
        current = null;
        byId('daily-url').hidden = true;
        byId('daily-controls').hidden = true;
        byId('daily-retry').hidden = true;
        message('daily-status');
        list.hidden = active;
        if (!active) return;

        const params = new URLSearchParams(location.hash.split('?')[1]);
        const sign = params.get('sign');
        const date = params.get('date');
        const timezone = params.get('timezone') || homeZone;
        byId('result-date').textContent = [signs.get(sign), date, timezone].filter(Boolean).join(' · ');
        try {
            todayIn(timezone);
            if (!signs.has(sign) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error();
        } catch {
            byId('result-date').textContent = '无效的日运链接';
            message('daily-status', '链接中的星座、日期或时区无效，请从首页重新选择。', 'error');
            return;
        }
        current = { sign, date, timezone };
        byId('daily-controls').hidden = false;
        byId('daily-today').setAttribute('aria-pressed', date === relativeDate(0));
        byId('daily-tomorrow').setAttribute('aria-pressed', date === relativeDate(1));
        load();
    }

    async function load() {
        request?.abort();
        const pending = new AbortController();
        request = pending;
        byId('daily-retry').hidden = true;
        message('daily-status', '正在加载日运…');
        try {
            const data = await api('fortunes/daily?' + new URLSearchParams(current), { signal: pending.signal });
            if (pending.signal.aborted) return;
            if (!['overall', 'work', 'relationships'].every(key => data?.[key]?.summary?.trim() && data[key].advice?.trim())) {
                message('daily-status', '这一天的完整解读暂缺，请查看其他日期。');
                return;
            }
            list.hidden = false;
            showFortune(data);
            document.title = data.zodiacName + ' · ' + data.date + ' · 卜运居';
            message('daily-status');
        } catch (error) {
            if (pending.signal.aborted) return;
            if (error.status === 404) {
                message('daily-status', '这一天的解读暂缺，请查看其他日期。');
            } else if (error.status === 400) {
                message('daily-status', '链接中的日期或时区无效，请重新选择。', 'error');
            } else {
                message('daily-status', '日运加载失败，请检查网络后重试。', 'error');
                byId('daily-retry').hidden = false;
            }
        }
    }

    for (const [id, offset] of [['daily-today', 0], ['daily-tomorrow', 1]]) {
        byId(id).onclick = () => { location.hash = dailyHash(current.sign, relativeDate(offset), current.timezone); };
    }
    byId('daily-retry').onclick = load;
    byId('daily-share').onclick = async () => {
        const url = new URL(location.href);
        url.search = '';
        url.hash = dailyHash(current.sign, current.date, current.timezone);
        try {
            await navigator.clipboard.writeText(url.href);
            message('daily-status', '已复制这一天的分享链接。', 'success');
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
