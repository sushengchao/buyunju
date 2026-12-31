import { signs } from './zodiac-data.js';
import { dailyHash } from './daily.js';

import { setupWeekly, shift } from './weekly.js';

const guestKey = 'buyunju.journal.guest';
export function guestEntries() {
    const rows = JSON.parse(localStorage.getItem(guestKey));
    if (rows === null) return null;
    if (!Array.isArray(rows)) throw new Error('无法读取本机日记。');
    return rows;
}
function button(text, action) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = text;
    el.onclick = action;
    return el;
}

// Cache only completed public calendars. Never share a pending request's AbortSignal or cache private notes.
export function calendarLoader(api) {
    const months = new Map();
    return async (sign, month, timezone, signal) => {
        const path = 'fortunes/calendar?' + new URLSearchParams({ sign, month, timezone });
        if (months.has(path)) return months.get(path);
        const days = await api(path, { signal });
        if (!signal?.aborted) {
            if (months.size >= 4) months.delete(months.keys().next().value);
            months.set(path, days);
        }
        return days;
    };
}

export function setupNotebook(options) {
    const { byId: $, api, getToken, message, errorText, todayIn, openLogin, onUnauthorized, sky } = options;
    const calendar = calendarLoader(api);
    const selector = $('calendar-sign'), form = $('journal-form'), days = $('calendar-days');
    const mood = $('journal-mood'), note = $('journal-note'), helpful = $('journal-help'), star = $('journal-star');
    for (const [code, name] of signs) selector.add(new Option(name, code));
    let followProfile = true;
    let sign, date, zone, request, target, entries = [], series = [], dirty = false;
    const entryFor = day => entries.find(e => e.date === day && e.sign === sign);
    const status = (text, kind) => message('book-status', text, kind);
    let reminderTarget = null;
    function focusEntry(edit) {
        if (edit) {
            $('book-day').scrollIntoView({ block: 'center' });
            (form.hidden ? $('guest-enable') : note).focus({ preventScroll: true });
        } else $('week').scrollIntoView({ block: 'start' });
    }
    const week = setupWeekly(options, async (day, edit) => {
        if (day !== date && !await select(day)) return;
        focusEntry(edit);
    });
    function failed(error) {
        if (error.status === 401 || error.status === 203) onUnauthorized();
        else status(errorText(error), 'error');
    }
    function clear() {
        request?.abort();
        week.clear();
        $('guest-notes').hidden = true;
        dirty = false;
        entries = [];
        series = [];
        form.reset();
        form.hidden = true;
        $('favorites').replaceChildren();
        $('trend-chart').replaceChildren();
        $('trend-summary').textContent = '';
        days.replaceChildren();
        $('book-moon').hidden = true;
        status();
    }
    function drawTrend() {
        const chart = $('trend-chart');
        const metric = $('trend-type').value;
        const week = $('trend-span').value === '7';
        const samples = series.filter(d => week ? d.date <= date && d.date >= shift(date, -6) : d.date.startsWith(date.slice(0, 7)));
        const values = [];
        chart.replaceChildren();
        for (const d of samples) {
            const value = metric === 'mood' ? entryFor(d.date)?.mood : d.scores[metric];
            const bar = button('', () => select(d.date));
            bar.title = d.date + ' · ' + (value ?? '未记录');
            bar.setAttribute('aria-label', bar.title);
            if (value != null) {
                values.push(value);
                bar.style.setProperty('--level', value * (metric === 'mood' ? 20 : 1) + '%');
            }
            if (week) bar.textContent = value ?? '–';
            bar.setAttribute('aria-pressed', d.date === date);
            chart.append(bar);
        }
        const avg = values.reduce((a, b) => a + b, 0) / values.length;
        $('trend-summary').textContent = values.length
            ? samples[0].date.slice(5) + ' 至 ' + samples.at(-1).date.slice(5) + ' · ' + values.length + ' 天均值 ' +
              avg.toFixed(1) + (metric === 'mood' ? ' / 5（仅统计已记录心情）' : ' / 100（星座推算）')
            : '还没有心情记录，写下第一篇日记吧。';
    }
    function drawMonth(month) {
        days.replaceChildren();
        for (const label of '一二三四五六日') {
            const weekday = document.createElement('small');
            weekday.textContent = label;
            days.append(weekday);
        }
        const today = todayIn(zone);
        month.forEach((d, i) => {
            const cell = button(String(i + 1), () => select(d.date));
            if (!i) cell.style.gridColumnStart = (new Date(d.date).getUTCDay() + 6) % 7 + 1;
            const saved = entryFor(d.date);
            const score = document.createElement('small');
            const flags = (saved?.favorite ? '★' : '') + (saved?.mood || saved?.note || saved?.helpful != null ? '●' : '');
            score.textContent = d.scores.overall + flags;
            cell.append(score);
            cell.title = d.keyword;
            cell.setAttribute('aria-label', d.date + ' 综合指数 ' + score.textContent);
            cell.setAttribute('aria-pressed', d.date === date);
            if (d.date === today) cell.setAttribute('aria-current', 'date');
            days.append(cell);
        });
        sky.decorate(days, date, zone);
        drawTrend();
    }
    async function select(next, nextSign = sign, success = '') {
        if (dirty && !confirm('放弃未保存的日记修改？')) {
            selector.value = sign;
            return;
        }
        clear();
        sign = selector.value = nextSign;
        date = next;
        const token = getToken();
        const controller = request = new AbortController();
        const options = { signal: controller.signal };
        const month = date.slice(0, 7), previous = shift(month + '-01', -1).slice(0, 7);
        $('calendar-month').textContent = month;
        $('journal-login').hidden = !!token;
        $('book-day').textContent = date + ' · ' + signs.get(sign);
        $('book-advice').textContent = '';
        $('book-link').href = dailyHash(sign, date, zone);
        status('正在读取日历…');
        let current;
        try {
            let prior;
            [current, prior] = await Promise.all([calendar(sign, month, zone, controller.signal),
                Number(date.slice(-2)) < 7 ? calendar(sign, previous, zone, controller.signal) : []]);
            if (controller.signal.aborted) return;
            series = [...prior, ...current];
            const reading = current.find(day => day.date === date);
            $('book-day').textContent += ' · ' + reading.keyword;
            $('book-advice').textContent = reading.advice;
            let local = null;
            if (!token) {
                $('guest-notes').hidden = false;
                try {
                    local = guestEntries();
                } catch {
                    drawMonth(current);
                    status('本机存储不可用，请登录使用账号日记。', 'error');
                    return;
                }
                $('guest-enable').hidden = !!local;
                $('guest-clear').hidden = !local;
            }
            if (token || local) {
                const [records, favorites, earlier] = local ? [local, local.filter(row => row.favorite), []] : await Promise.all([
                    api('me/journal?month=' + month, { ...options, token }),
                    api('me/journal?favorites=true', { ...options, token }),
                    prior.length ? api('me/journal?month=' + previous, { ...options, token }) : []
                ]);
                if (controller.signal.aborted) return;
                entries = [...earlier, ...records];
                const item = entryFor(date);
                mood.value = item?.mood ?? '';
                note.value = item?.note ?? '';
                helpful.value = item?.helpful == null ? '' : String(item.helpful);
                star.checked = !!item?.favorite;
                $('journal-delete').hidden = !item;
                for (const e of favorites) {
                    $('favorites').append(button(e.date + ' · ' + signs.get(e.sign), () => select(e.date, e.sign)));
                }
                if (!favorites.length) $('favorites').textContent = '勾选收藏并保存后，可在这里快速回看。';
                form.hidden = false;
            }
            drawMonth(current);
            week.draw(entries, series, sign, date, todayIn(zone), !!(token || local));
            status(success, 'success');
            return true;
        } catch (error) {
            if (controller.signal.aborted) return;
            if (current && !days.childElementCount) drawMonth(current);
            failed(error);
        }
    }
    async function save(remove) {
        if (remove && !confirm('删除这天的日记、反馈和收藏？')) return;
        const body = { mood: Number(mood.value) || null, note: note.value.trim(), favorite: star.checked,
            helpful: helpful.value === '' ? null : helpful.value === 'true' };
        const { signal } = request;
        const controls = [...form.elements];
        controls.forEach(el => el.disabled = true);
        try {
            if (getToken()) {
                await api('me/journal/' + sign + '/' + date, { token: getToken(), signal,
                    method: remove ? 'DELETE' : 'PUT', body: remove ? undefined : body });
            } else {
                const rows = guestEntries()?.filter(row => row.date !== date || row.sign !== sign);
                if (!rows) return status('本机日记已停用，请刷新页面。', 'error');
                if (!remove) rows.unshift({ ...body, date, sign });
                localStorage.setItem(guestKey, JSON.stringify(rows));
            }
            if (signal.aborted) return;
            dirty = false;
            select(date, sign, remove ? '已删除。' : '日记和收藏已保存。');
        } catch (error) {
            if (!signal.aborted) failed(error);
        } finally {
            controls.forEach(el => el.disabled = false);
        }
    }
    form.oninput = () => { dirty = true; };
    form.onsubmit = event => { event.preventDefault(); save(false); };
    $('journal-delete').onclick = () => save(true);
    $('journal-login').onclick = openLogin;
    $('guest-enable').onclick = async () => {
        try {
            if (!guestEntries()) localStorage.setItem(guestKey, '[]');
            if (await select(date)) note.focus();
        } catch {
            status('无法启用本机存储，请登录使用账号日记。', 'error');
        }
    };
    $('guest-clear').onclick = () => {
        if (getToken() || !confirm('确定清除这个浏览器中的所有本机日记、收藏和未保存内容？账号数据会保留。')) return;
        localStorage.removeItem(guestKey);
        dirty = false;
        select(date);
    };
    $('trend-span').onchange = $('trend-type').onchange = drawTrend;
    selector.onchange = () => {
        followProfile = false;
        select(date, selector.value);
    };
    $('calendar-now').onclick = () => select(todayIn(zone));
    $('prev-month').onclick = () => select(shift(date.slice(0, 7) + '-01', -1).slice(0, 7) + '-01');
    $('next-month').onclick = () => select(shift(date.slice(0, 7) + '-01', 32).slice(0, 7) + '-01');
    $('daily-journal').onclick = () => {
        target = new URLSearchParams(location.hash.split('?')[1]);
        location.hash = 'history';
    };
    return {
        openDay(day, timezone, pickedSign = sign, edit = false) {
            target = new URLSearchParams({ date: day, timezone });
            if (pickedSign) target.set('sign', pickedSign);
            if (edit) target.set('edit', '1');
            reminderTarget = null;
            location.hash = 'history';
        },
        leave() {
            week.cancel();
            reminderTarget = null;
        },
        async goToToday(edit) {
            if (location.hash !== '#history') {
                reminderTarget = edit;
                location.hash = 'history';
            } else if (date === todayIn(zone) || await select(todayIn(zone))) {
                focusEntry(edit);
            }
        },
        clear(keepSelection) {
            target = keepSelection && date ? new URLSearchParams({ sign, date, timezone: zone }) : null;
            clear();
            sign = date = null;
            selector.selectedIndex = 0;
            followProfile = true;
        },
        profileReady(profileSign) {
            if (followProfile && profileSign && profileSign !== sign && !dirty) select(date, profileSign);
        },
        async show(defaultSign, timezone) {
            followProfile = !target;
            zone = target?.get('timezone') || timezone;
            const picked = target?.get('sign') || defaultSign || sign || selector.value;
            const edit = reminderTarget;
            reminderTarget = null;
            const day = edit != null ? todayIn(zone) : target?.get('date') || (picked === sign && date) || todayIn(zone);
            const focus = target?.get('edit') === '1' ? true : edit;
            target = null;
            if (await select(day, picked) && focus != null && location.hash === '#history') focusEntry(focus);
        }
    };
}
