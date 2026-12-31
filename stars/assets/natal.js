import { calendarStamp, chart, localTimes, unknownTime } from './astro-math.js';
import { renderChart } from './chart-reading.js';
import { cities } from './cities.js';
import { setupArchives } from './archives.js';

export function setupChart({ byId: $, api, message, todayIn, getBirthday }) {
    const date = $('chart-date'), time = $('chart-time'), unknown = $('chart-unknown');
    const lat = $('chart-lat'), lng = $('chart-lng'), zone = $('chart-zone');
    const form = $('chart-form'), place = $('chart-place'), query = $('chart-query');
    const matches = $('chart-matches'), search = $('chart-search'), fold = $('chart-fold');
    let request, personal = false, results = [], lastBirth;
    place.add(new Option('其他城市 · 搜索', 'search'));
    place.add(new Option('手动输入经纬度', 'manual'));
    for (const [name] of cities) place.add(new Option(name, name));
    const archives = setupArchives($,message,restore);

    function live() {
        const now = new Date();
        const [,latitude,longitude,tz] = cities.find(row => row[0] === '上海');
        renderChart($, chart(now, latitude, longitude), calendarStamp(now, tz) + ' · 当前时刻示例，填写出生资料后生成本命盘', false);
        personal = false;
        $('archive-actions').hidden = true;
    }

    function invalidate() {
        $('chart-fold-label').hidden = true;
        fold.replaceChildren();
        fold.required = false;
        message('chart-status');
        if (personal) live();
    }
    function clearResults() {
        request?.abort();
        request = null;
        search.disabled = false;
        matches.hidden = true;
        matches.replaceChildren();
        results = [];
        message('chart-search-status');
    }
    function coordinates(latitude = '', longitude = '', timezone = '') {
        lat.value = latitude;
        lng.value = longitude;
        zone.value = timezone;
        if (timezone === 'Asia/Urumqi') {
            message('chart-status', '若出生记录使用北京时间，请将时区改为 Asia/Shanghai。');
        }
    }
    function toggleTime() {
        time.disabled = lat.disabled = lng.disabled = unknown.checked;
        $('chart-coords').hidden = unknown.checked;
        $('chart-calc').textContent = unknown.checked ? '查看当天落座　✧' : '绘制我的星盘　✧';
    }
    form.addEventListener('input', event => {
        if (event.target !== fold) invalidate();
        else if (personal) live();
    });
    unknown.onchange = toggleTime;
    place.onchange = () => {
        clearResults();
        $('chart-lookup').hidden = place.value !== 'search';
        const row = cities.find(item => item[0] === place.value);
        coordinates(...(row ? row.slice(1) : []));
        if (place.value === 'search') query.focus();
    };
    query.oninput = async () => {
        clearResults();
        coordinates();
        const text = query.value.trim();
        if (text.length < 2) return;
        const pending = request = new AbortController();
        try {
            const { searchCities } = await import('./city-search.js');
            if (pending.signal.aborted) return;
            const { rows, count } = searchCities(text);
            if (rows.length) showMatches(rows);
            message('chart-search-status', count ? '本机匹配 ' + count + ' 个地点，请核对坐标和时区。'
                : '本机无匹配结果，可联网搜索或手动填写。');
        } catch {
            if (!pending.signal.aborted) message('chart-search-status','本机城市库加载失败，可手动填写。','error');
        }
    };
    query.onkeydown = event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            if (!matches.hidden) matches.focus();
        }
    };

    function chooseCity() {
        const city = results[Number(matches.value)];
        if (city && matches.value) coordinates(city.latitude, city.longitude, city.timezone);
        else coordinates();
    }
    matches.onchange = chooseCity;
    function showMatches(rows) {
        results = rows;
        matches.replaceChildren(new Option('请选择城市', ''));
        rows.forEach((city, i) => {
            const label = [...new Set([city.name, city.district, city.region, city.country].filter(Boolean))].join(' · ');
            matches.add(new Option(label + '　' + city.latitude.toFixed(2) + ', ' + city.longitude.toFixed(2), String(i)));
        });
        matches.hidden = false;
        if (rows.length === 1) matches.value = '0';
        chooseCity();
    }
    search.onclick = async () => {
        clearResults();
        invalidate();
        coordinates();
        const q = query.value.trim();
        if (Array.from(q).length < 2) return message('chart-search-status','请输入至少两个字符的城市名。','error');
        const pending = request = new AbortController();
        search.disabled = true;
        message('chart-search-status','正在查找城市…');
        try {
            const data = await api('weather/locations?' + new URLSearchParams({ q }), { signal: pending.signal });
            if (pending.signal.aborted) return;
            if (!data.locations.length) return message('chart-search-status','未找到城市，请换个名称或手动填写。','error');
            showMatches(data.locations);
            message('chart-search-status');
        } catch {
            if (!pending.signal.aborted) message('chart-search-status','暂时无法联网搜索，可选择常用城市或手动填写。','error');
        } finally {
            if (!pending.signal.aborted) search.disabled = false;
        }
    };
    function reset() {
        archives.reset();
        form.reset();
        clearResults();
        $('chart-lookup').hidden = true;
        toggleTime();
        invalidate();
        if (!personal && !$('wheel').firstElementChild) live();
    }
    $('chart-reset').onclick = reset;
    $('chart-profile').onclick = () => {
        archives.reset();
        invalidate();
        date.value = getBirthday() || '';
    };

    function setFold(times) {
        fold.replaceChildren(new Option('请选择', ''));
        times.forEach((instant, i) => fold.add(new Option('第 ' + (i+1) + ' 次 · UTC ' +
            instant.toISOString().slice(0,16).replace('T', ' '), String(i))));
        $('chart-fold-label').hidden = false;
        fold.required = true;
    }
    function restore(record) {
        clearResults();
        invalidate();
        date.value = record.date;
        unknown.checked = record.unknown;
        time.value = record.time;
        const searched = record.place === 'search' && !!record.city;
        place.value = searched ? 'search' : cities.some(row => row[0] === record.place) ? record.place : 'manual';
        $('chart-lookup').hidden = !searched;
        query.value = searched ? record.city : '';
        coordinates(record.lat ?? '', record.lng ?? '', record.zone);
        toggleTime();
        if (!record.unknown) {
            const times = localTimes(record.date,record.time,record.zone);
            if (times.length > 1) {
                setFold(times);
                fold.value = String(record.fold);
            }
        }
        form.requestSubmit();
    }

    form.onsubmit = event => {
        event.preventDefault();
        const tz = zone.value.trim();
        let today;
        try {
            today = todayIn(tz);
        } catch {
            message('chart-status','请选择有效的出生地时区。','error');
            zone.focus();
            return;
        }
        if (date.value > today || date.value < '1900-01-01') {
            message('chart-status','请输入从 1900 年至出生地今天之间的日期。','error');
            return;
        }
        try {
            let data, stamp = date.value;
            if (unknown.checked) {
                data = unknownTime(date.value, tz);
            } else {
                const times = localTimes(date.value, time.value, tz);
                if (!times.length) {
                    message('chart-status','该时区的时钟跳过了这个时间，请核对出生证明或时区。','error');
                    time.focus();
                    return;
                }
                if (times.length > 1 && !fold.value) {
                    setFold(times);
                    fold.focus();
                    message('chart-status','当地曾回拨时钟，请先选择对应的时刻。');
                    return;
                }
                const instant = times[Number(fold.value || 0)];
                if (+instant > Date.now()) return message('chart-status','出生时刻不能晚于现在。','error');
                data = chart(instant, lat.valueAsNumber, lng.valueAsNumber);
                stamp += ' ' + time.value + (times.length > 1 ? '（第 ' + (Number(fold.value)+1) + ' 次）' : '');
            }
            message('chart-status');
            renderChart($, data, stamp + ' · ' + tz + (unknown.checked ? '' : ' · 整宫制'), true);
            personal = true;
            lastBirth = {
                date:date.value, unknown:unknown.checked, zone:tz, place:place.value,
                city:place.value === 'search' ? (results[Number(matches.value)]?.name || query.value.trim()) : '',
                time:unknown.checked ? '' : time.value, fold:unknown.checked ? 0 : Number(fold.value || 0),
                lat:unknown.checked ? null : lat.valueAsNumber, lng:unknown.checked ? null : lng.valueAsNumber
            };
            archives.ready(lastBirth);
            const article = $('chart-map');
            article.focus({ preventScroll: true });
            article.scrollIntoView({ block:'nearest' });
        } catch (error) {
            message('chart-status', error instanceof RangeError ? error.message : '无法排盘，请检查出生资料。', 'error');
        }
    };
    return {
        selection: () => personal ? lastBirth : null,
        show(birthDate) {
            archives.refresh();
            $('chart-profile').hidden = !getBirthday();
            if (birthDate) {
                archives.reset();
                invalidate();
                date.value = birthDate;
            }
            if (!personal) live();
        },
        reset
    };
}
