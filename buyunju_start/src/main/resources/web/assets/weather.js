import { renderHighlights } from './today.js';

function textElement(tag, text, className) {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
}

export function renderWeather(container, snapshot) {
    container.replaceChildren();
    container.hidden = !snapshot;
    if (!snapshot) return;

    const { location, weather } = snapshot;
    const heading = document.createElement('div');
    heading.className = 'weather-heading';
    heading.append(textElement('strong', location.name), textElement('span', `${weather.condition} · 当地日预报`));
    const metrics = document.createElement('dl');
    const temp = (value) => value == null ? '—' : `${Math.round(value)}°C`;
    const valueWith = (value, unit) => value == null ? '—' : `${Math.round(value)}${unit}`;
    for (const [label, value] of [
        ['最低 / 最高气温', `${temp(weather.minTempC)} / ${temp(weather.maxTempC)}`],
        ['最高降水概率', valueWith(weather.precipitationProbability, '%')],
        ['最大风速', valueWith(weather.maxWindKmh, ' km/h')]
    ]) {
        const metric = document.createElement('div');
        metric.append(textElement('dt', label), textElement('dd', value));
        metrics.append(metric);
    }
    const source = textElement('p', '天气数据来自 ', 'weather-source');
    const link = textElement('a', weather.source);
    link.href = 'https://open-meteo.com/';
    link.target = '_blank';
    link.rel = 'noopener';
    source.append(link, '，地点数据来自 ');
    const locations = textElement('a', 'GeoNames');
    locations.href = 'https://www.geonames.org/';
    locations.target = '_blank';
    locations.rel = 'noopener';
    source.append(locations);
    container.append(heading, metrics, source);
}

export function setupCitySearch({ byId, api, message, errorText, onLocation }) {
    const input = byId('city-query');
    const button = byId('city-search');
    const select = byId('city-results');
    let request;
    let locations = [];
    let selected = null;

    function choose() {
        selected = locations.find((item) => String(item.id) === select.value) || null;
        onLocation();
    }

    function reset() {
        request?.abort();
        request = null;
        button.disabled = false;
        locations = [];
        select.replaceChildren();
        byId('city-options').hidden = true;
        message('city-status');
        choose();
    }

    async function search() {
        const query = input.value.trim();
        reset();
        if (Array.from(query).length < 2) {
            message('city-status', '请输入至少两个字符的城市名称。', 'error');
            input.focus();
            return;
        }
        const controller = new AbortController();
        request = controller;
        button.disabled = true;
        message('city-status', '正在搜索城市…');
        try {
            const result = await api(`weather/locations?${new URLSearchParams({ q: query })}`, { signal: controller.signal });
            if (request !== controller) return;
            locations = result.locations;
            if (!locations.length) {
                message('city-status', '未找到匹配城市。请试试完整名称，或加上省份、国家。');
                return;
            }
            select.append(new Option('请选择一个城市', ''));
            for (const location of locations) {
                const label = [...new Set([location.name, location.county, location.district, location.region, location.country]
                    .filter(Boolean))].join(' · ');
                select.append(new Option(label, location.id));
            }
            byId('city-options').hidden = false;
            if (locations.length === 1) select.value = String(locations[0].id);
            choose();
            message('city-status');
        } catch (error) {
            if (request === controller) message('city-status', errorText(error), 'error');
        } finally {
            if (request === controller) {
                request = null;
                button.disabled = false;
            }
        }
    }

    input.addEventListener('input', reset);
    input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.isComposing) {
            event.preventDefault();
            search();
        }
    });
    button.addEventListener('click', search);
    select.addEventListener('change', choose);
    function restore(city) {
        reset();
        input.value = city?.name || '';
        if (!city) return;
        locations = [city];
        select.append(new Option(city.name, city.id));
        byId('city-options').hidden = false;
        choose();
    }

    return { getLocation: () => selected, restore };
}

export function setupHistory({ byId, api, message, errorText, getToken, onUnauthorized }) {
    const list = byId('history-items');
    const detail = byId('history-detail');
    const remove = byId('history-delete');
    const more = byId('history-more');
    let cursor = null;
    let loaded = false;
    let selectedId = null;
    let listRequest;
    let detailRequest;
    let deletion;

    function clearDetail() {
        selectedId = null;
        detail.replaceChildren();
        detail.hidden = true;
        remove.hidden = true;
        byId('history-detail-note').textContent = '选择一条记录查看。';
    }

    function reset() {
        listRequest?.abort();
        detailRequest?.abort();
        deletion?.abort();
        listRequest = detailRequest = deletion = null;
        cursor = null;
        loaded = false;
        list.replaceChildren();
        byId('history-empty').hidden = true;
        byId('history-retry').hidden = true;
        more.hidden = true;
        message('history-status');
        clearDetail();
    }

    function fail(error) {
        if (error.status === 401 || error.status === 203) {
            onUnauthorized();
        } else if (error.name !== 'AbortError') {
            message('history-status', errorText(error), 'error');
        }
    }

    async function load(next = false) {
        const token = getToken();
        if (!token || listRequest) return;
        if (next && !cursor) return;
        const search = new URLSearchParams(filters);
        search.set('limit', '12');
        if (next) search.set('before', cursor);
        const request = new AbortController();
        listRequest = request;
        more.disabled = true;
        byId('history-retry').hidden = true;
        message('history-status', '正在加载记录…');
        try {
            const page = await api(`me/fortune-history?${search}`, { token, signal: request.signal });
            if (listRequest !== request) return;
            if (!next) list.replaceChildren();
            for (const item of page.items) {
                const row = document.createElement('li');
                const button = document.createElement('button');
                button.className = 'history-row';
                button.type = 'button';
                const copy = document.createElement('span');
                const savedTime = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                    .format(new Date(item.createdAt));
                copy.append(textElement('strong', `${item.city} · ${item.zodiacName}`),
                    textElement('small', `${item.date} · ${item.condition} · ${savedTime} 保存`));
                const arrow = textElement('span', '→');
                arrow.setAttribute('aria-hidden', 'true');
                button.append(copy, arrow);
                button.addEventListener('click', () => openDetail(item.id, button));
                row.dataset.id = item.id;
                row.append(button);
                list.append(row);
            }
            cursor = page.nextBefore;
            more.hidden = !cursor;
            loaded = true;
            byId('history-empty').hidden = list.children.length > 0;
            message('history-status');
        } catch (error) {
            if (listRequest === request) {
                fail(error);
                if (!next && getToken()) byId('history-retry').hidden = false;
            }
        } finally {
            if (listRequest === request) listRequest = null;
            more.disabled = false;
        }
    }

    async function openDetail(id, button) {
        const token = getToken();
        if (!token || deletion) return;
        detailRequest?.abort();
        const request = new AbortController();
        detailRequest = request;
        clearDetail();
        list.querySelector('[aria-current]')?.removeAttribute('aria-current');
        button.setAttribute('aria-current', 'true');
        byId('history-detail-note').textContent = '正在加载运势详情…';
        try {
            const snapshot = await api(`me/fortune-history/${id}`, { token, signal: request.signal });
            if (detailRequest !== request) return;
            selectedId = id;
            const { reading } = snapshot;
            byId('history-detail-note').textContent = `${reading.date} · ${reading.zodiacName} · ${reading.timezone}`;
            const weather = document.createElement('div');
            weather.className = 'weather-snapshot';
            renderWeather(weather, snapshot);
            const sections = document.createElement('ul');
            sections.className = 'result-list';
            for (const [key, label, symbol, theme] of [
                ['overall', '总体', '✧', 'overall-icon'], ['work', '工作', '◇', 'work-icon'], ['relationships', '人际', '☾', 'people-icon']
            ]) {
                const item = document.createElement('li');
                const icon = textElement('span', symbol, `result-icon ${theme}`);
                icon.setAttribute('aria-hidden', 'true');
                const copy = document.createElement('div');
                copy.append(textElement('h4', label), textElement('p', reading[key].summary), textElement('p', reading[key].advice, 'advice'));
                item.append(icon, copy);
                sections.append(item);
            }
            const highlights = document.createElement('div');
            renderHighlights(highlights, reading);
            detail.append(weather, highlights, sections, textElement('p', reading.note, 'result-note'));
            detail.hidden = false;
            remove.hidden = false;
            byId('history-detail-title').focus();
            message('history-status');
        } catch (error) {
            if (detailRequest === request) {
                clearDetail();
                fail(error);
            }
        } finally {
            if (detailRequest === request) detailRequest = null;
        }
    }

    remove.addEventListener('click', async () => {
        const token = getToken();
        if (!token || !selectedId || deletion || !window.confirm('确定删除这条运势记录吗？')) return;
        const id = selectedId;
        const request = new AbortController();
        deletion = request;
        remove.disabled = true;
        try {
            await api(`me/fortune-history/${id}`, { method: 'DELETE', token, signal: request.signal });
            if (deletion !== request) return;
            Array.from(list.children).find((row) => row.dataset.id === id)?.remove();
            clearDetail();
            byId('history-empty').hidden = list.children.length > 0 || Boolean(cursor);
            message('history-status', '已删除该记录。', 'success');
        } catch (error) {
            if (deletion === request) fail(error);
        } finally {
            if (deletion === request) deletion = null;
            remove.disabled = false;
        }
    });

    more.addEventListener('click', () => load(true));
    let filters = new URLSearchParams();
    const filter = byId('history-filter');
    filter.onsubmit = event => {
        event.preventDefault();
        filters = new URLSearchParams(new FormData(filter));
        reset();
        load();
    };
    filter.onreset = () => {
        filters = new URLSearchParams();
        reset();
        if (location.hash === '#history') load();
    };
    byId('history-retry').addEventListener('click', () => load());

    return {
        show() {
            const token = getToken();
            byId('history-guest').hidden = Boolean(token);
            byId('history-content').hidden = !token;
            if (token && !loaded) load();
        },
        reset
    };
}
