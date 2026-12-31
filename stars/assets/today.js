import { signs } from './zodiac-data.js';

function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
}

export function renderHighlights(container, reading, compact = false, assistant = null) {
    container.replaceChildren();
    const info = reading?.highlights;
    container.hidden = !info;
    if (!info) return;
    const group = element('div', '', 'highlights');
    if (!compact) {
        group.append(element('h4', `${info.keyword} · 综合指数 ${info.scores.overall}`));
    }
    const scores = element('div', '', 'score-grid');
    for (const [key, label] of [['love', '爱情'], ['career', '事业'], ['finance', '财富'],
        ['relationships', '人际'], ['health', '健康']]) {
        const score = info.scores[key];
        const cell = element(assistant ? 'button' : 'div', '');
        if (assistant) {
            cell.type = 'button';
            cell.dataset.topic = key;
            cell.setAttribute('aria-expanded', 'false');
            cell.setAttribute('aria-label', `${label} ${score} 分，查看解读`);
        }
        const bar = element('div', '', 'score-line');
        bar.style.setProperty('--score', score + '%');
        cell.append(element('span', label), element('b', score), bar);
        scores.append(cell);
    }
    const hints = element('div', '', 'day-hints');
    hints.append(element('b', '宜'), element('span', info.favor), element('b', '忌'), element('span', info.avoid));
    const luck = element('dl', '', 'luck');
    for (const [key, label] of [['color', '幸运色'], ['number', '数字'], ['luckySign', '星座'],
        ['direction', '方位'], ['item', '幸运物']]) {
        const pair = element('div', '');
        pair.append(element('dt', label), element('dd', info[key]));
        luck.append(pair);
    }
    group.append(scores);
    if (assistant) group.append(assistant.themes(scores, reading));
    group.append(hints, luck);
    if (reading.personal) {
        const personal = element('div', '', 'personal-tips');
        for (const [key, label] of [['work', '工作与学习'], ['leisure', '闲暇时光']]) {
            if (!reading.personal[key]) continue;
            const tip = element('p', '');
            tip.append(element('strong', label), reading.personal[key]);
            personal.append(tip);
        }
        group.append(personal);
    }
    const rule = document.createElement('details');
    rule.append(element('summary', '指数与幸运信息说明'), element('p',
        '根据星座和日期生成五项 60 至 96 分的娱乐指数，综合指数取平均值并四舍五入。幸运信息仅供趣味参考。'));
    group.append(rule);
    container.append(group);
}

export function setupToday({ byId, api, todayIn, assistant, getProfile, getToken, citySearch, onCityChange }) {
    const panel = byId('today');
    const buttons = panel.querySelectorAll('[data-focus]');
    let preview;
    let current;
    let snapshot;
    let base;
    let homeRequest;
    let prefs = {};
    let storageKey;

    function save() {
        if (!storageKey) return;
        try {
            localStorage.setItem(storageKey, JSON.stringify(prefs));
        } catch {
            // 禁用本地存储时，当前页面仍可使用偏好。
        }
    }

    function restore() {
        const profile = getProfile();
        const key = profile ? 'buyunju.today.user.' + profile.username : getToken() ? null : 'buyunju.today.guest';
        if (key === storageKey) return;
        storageKey = key;
        prefs = {};
        try {
            const saved = key ? JSON.parse(localStorage.getItem(key)) : null;
            if (signs.has(saved?.sign)) prefs.sign = saved.sign;
            if (Array.from(buttons).some(button => button.dataset.focus === saved?.focus)) prefs.focus = saved.focus;
            if (Number.isSafeInteger(saved?.city?.id) && saved.city.id > 0 && typeof saved.city.name === 'string'
                && typeof saved.city.timezone === 'string') {
                todayIn(saved.city.timezone);
                prefs.city = saved.city;
            }
        } catch {
            // 忽略损坏的偏好或当前浏览器不支持的时区。
        }
        citySearch.restore(prefs.city);
        const activity = byId('weather-activity');
        activity.value = prefs.city?.activity || 'GENERAL';
        if (!activity.value) activity.value = 'GENERAL';
        if (prefs.city) prefs.city.activity = activity.value;
    }

    function rememberSign(sign) {
        if (!getToken() && signs.has(sign)) {
            prefs.sign = sign;
            save();
        }
    }

    function saveCity(city, activity) {
        prefs.city = { id: city.id, name: city.name, timezone: city.timezone, activity };
        save();
    }

    function display(reading) {
        current = reading;
        const focus = prefs.focus || 'overall';
        for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.focus === focus));
        byId('today-summary').textContent = current[focus].summary;
        byId('today-action').textContent = current[focus].advice;
        const brief = byId('today-brief');
        brief.hidden = false;
        brief.replaceChildren(element('strong', `我的今日 · ${reading.highlights.keyword}  ${reading.highlights.scores.overall} 分`),
            element('span', reading[focus].advice));
        assistant.track(reading, focus, snapshot);
        renderHighlights(byId('today-highlights'), current, true, assistant);
    }

    for (const button of buttons) {
        button.onclick = () => {
            prefs.focus = button.dataset.focus;
            save();
            display(current);
        };
    }

    function clear() {
        preview?.abort();
        panel.hidden = true;
        byId('today-brief').hidden = true;
        base = null;
        current = null;
        snapshot = null;
        byId('today-highlights').replaceChildren();
        byId('today-greeting').textContent = '';
        byId('today-forecast').textContent = '';
    }

    async function home(sign, href) {
        homeRequest?.abort();
        const link = byId('home-today');
        const dashboard = byId('home-dashboard');
        const description = document.querySelector('.hero-description');
        link.hidden = true;
        description.hidden = false;
        dashboard.hidden = true;
        byId('hero-title').textContent = '探索你的星座';
        if (!sign) return;
        const request = new AbortController();
        homeRequest = request;
        const timezone = prefs.city?.timezone || 'Asia/Shanghai';
        const params = new URLSearchParams({ sign, date: todayIn(timezone), timezone });
        try {
            const daily = await api('fortunes/daily?' + params, { signal: request.signal, token: getToken() });
            if (request.signal.aborted) return;
            const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: timezone,
                hour: '2-digit', hourCycle: 'h23' }).format());
            const greeting = hour < 6 ? '夜深了' : hour < 12 ? '早安' : hour < 18 ? '下午好' : '晚上好';
            const profile = getProfile();
            const name = profile?.nickname ? '，' + Array.from(profile.nickname).slice(0, 12).join('') : '';
            byId('home-greeting').textContent = `${greeting}${name} · ${daily.date} · ${daily.zodiacName}`;
            byId('home-dashboard-title').textContent = `今日关键词 · ${daily.highlights.keyword}`;
            byId('home-dashboard-summary').textContent = daily.overall.summary;
            byId('home-dashboard-advice').textContent = daily.overall.advice;
            byId('home-dashboard-advice').hidden = !prefs.focus || prefs.focus === 'overall';
            byId('home-dashboard-link').href = href;
            assistant.track(daily, prefs.focus || 'overall');
            renderHighlights(byId('home-dashboard-highlights'), daily, true, assistant);
            byId('home-dashboard-weather').textContent = prefs.city
                ? `正在获取${prefs.city.name}天气…` : '添加常用城市后，可在首页查看当地天气建议。';
            dashboard.hidden = false;
            byId('hero-title').textContent = daily.zodiacName + '的今天';
            description.hidden = true;
            link.hidden = false;
            link.href = href;
            link.replaceChildren(element('strong', `综合指数 ${daily.highlights.scores.overall} 分 →`),
                element('span', daily[prefs.focus || 'overall'].advice));
            if (!prefs.city) return;
            const weather = await api('fortunes/weather', {
                method: 'POST', signal: request.signal,
                body: { locationId: prefs.city.id, activity: prefs.city.activity, sign, preview: true }
            });
            if (request.signal.aborted || weather.reading.date !== daily.date) return;
            const temp = value => value == null ? '—' : Math.round(value) + '°';
            byId('home-dashboard-weather').textContent = `${weather.location.name} · ${weather.weather.condition} · `
                + `${temp(weather.weather.minTempC)} 至 ${temp(weather.weather.maxTempC)}`;
            byId('home-dashboard-summary').textContent = weather.reading.overall.summary;
            byId('home-dashboard-advice').textContent = weather.reading.overall.advice;
            assistant.track(weather.reading, prefs.focus || 'overall', weather);
            renderHighlights(byId('home-dashboard-highlights'), weather.reading, true, assistant);
            link.querySelector('span').textContent = weather.location.name + ' · ' + weather.weather.condition
                + '　' + weather.reading[prefs.focus || 'overall'].advice;
        } catch {
            if (!request.signal.aborted && dashboard.hidden) byId('home-dashboard-weather').textContent = '今日运势暂时无法加载。';
            else if (!request.signal.aborted && prefs.city) {
                byId('home-dashboard-weather').textContent = prefs.city.name + '天气暂不可用，已显示基础运势。';
            }
        }
    }

    async function show(reading) {
        clear();
        base = reading;
        const profile = getProfile();
        const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: reading.timezone,
            hour: '2-digit', hourCycle: 'h23' }).format());
        const greeting = hour < 6 ? '夜深了' : hour < 12 ? '早安' : hour < 18 ? '下午好' : '晚上好';
        const name = profile?.nickname ? '，' + Array.from(profile.nickname).slice(0, 12).join('') : '';
        byId('today-greeting').textContent = `${greeting}${name} · ${reading.date}`;
        byId('today-title').textContent = '今日 · ' + reading.highlights.keyword;
        const score = byId('today-score');
        score.querySelector('strong').textContent = reading.highlights.scores.overall;
        score.style.setProperty('--score', reading.highlights.scores.overall + '%');
        panel.hidden = false;
        display(reading);

        const city = prefs.city;
        const forecast = byId('today-forecast');
        byId('today-city-link').textContent = city ? '切换城市' : '添加城市';
        byId('today-city-clear').hidden = !city;
        if (!city) {
            forecast.textContent = '结合当地天气查看出行建议';
            return;
        }
        if (todayIn(city.timezone) !== reading.date) {
            forecast.textContent = city.name + ' 当地日期不同，进入天气测算查看当地建议。';
            return;
        }
        const controller = new AbortController();
        preview = controller;
        forecast.textContent = '正在获取' + city.name + '天气…';
        try {
            const result = await api('fortunes/weather', {
                method: 'POST', token: getToken(), signal: controller.signal,
                body: { locationId: city.id, activity: city.activity, sign: reading.zodiacSign, preview: true }
            });
            if (controller.signal.aborted) return;
            if (result.reading.date !== reading.date) throw new Error('日期已变化');
            const weather = result.weather;
            const temp = value => value == null ? '—' : Math.round(value) + '°';
            forecast.textContent = `${result.location.name} · ${weather.condition}  ${temp(weather.minTempC)} – ${temp(weather.maxTempC)}`;
            const source = element('a', 'Open-Meteo');
            source.href = 'https://open-meteo.com/';
            const places = element('a', 'GeoNames');
            places.href = 'https://www.geonames.org/';
            forecast.append('  ', source, ' · ', places);
            snapshot = result;
            display(result.reading);
        } catch {
            if (!controller.signal.aborted) forecast.textContent = city.name + '天气暂不可用，已显示基础运势。';
        }
    }

    byId('today-city-clear').onclick = () => {
        delete prefs.city;
        save();
        citySearch.restore(null);
        onCityChange();
        show(base);
    };

    return { clear, show, home, restore, saveCity, rememberSign,
        sign: () => getProfile()?.zodiacSign || (getToken() ? null : prefs.sign),
        zone: () => prefs.city?.timezone || 'Asia/Shanghai' };
}
