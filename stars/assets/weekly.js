import { signs } from './zodiac-data.js';

export const shift = (date, offset) => new Date(Date.parse(date) + offset * 86400000).toISOString().slice(0, 10);
const shortDate = date => date.slice(5).replace('-', '/');

export function weekStats(end, sign, entries) {
    const days = Array.from({ length: 7 }, (_, i) => {
        const date = shift(end, i - 6);
        const entry = entries.find(row => row.date === date && row.sign === sign);
        const recorded = !!(entry?.note?.trim() || entry?.mood != null || entry?.helpful != null);
        return { date, entry, recorded };
    });
    const recorded = days.filter(day => day.recorded);
    const moods = recorded.map(day => day.entry.mood).filter(value => value != null);
    const useful = recorded.filter(day => day.entry.helpful === true);
    return { days, count: recorded.length, useful, samples: moods.length,
        average: moods.length ? (moods.reduce((a, b) => a + b, 0) / moods.length).toFixed(1) : '—' };
}

export function reflect(notes) {
    const dates = Object.keys(notes);
    const words = ['散步', '运动', '跑步', '阅读', '看书', '工作', '加班', '睡眠', '学习', '朋友', '家人', '音乐', '休息', '旅行', '开心'];
    for (const word of words) {
        const matches = dates.filter(date => notes[date].includes(word));
        if (matches.length > 1) return { dates: matches, text: '你在 ' + matches.length + ' 篇日记里提到了“' + word +
            '”。再看这些片段，哪一次让你印象最深？' };
    }
    return { dates, text: '你选中了 ' + dates.length + ' 篇日记。回看这些片段，哪件事值得在下一周再做一次？' };
}

export function setupWeekly({ byId: $, api, getToken, modelAvailable, onUnauthorized, preview }, jump) {
    const panel = $('week'), selection = $('week-selection'), submit = $('week-generate'), result = $('week-result');
    let pending;
    function cancel() {
        pending?.abort();
        pending = null;
        result.hidden = selection.hidden = true;
        $('week-notes').replaceChildren();
        result.replaceChildren();
        submit.disabled = true;
    }
    function clear() {
        cancel();
        panel.hidden = true;
        $('week-days').replaceChildren();
        $('week-helpful').open = false;
        $('week-helpful').querySelector('div').replaceChildren();
        $('week-review').onclick = $('week-share').onclick = submit.onclick = null;
    }
    function dayButton(date, label) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.onclick = () => jump(date, true);
        return button;
    }
    function choose(notes) {
        cancel();
        selection.hidden = false;
        const remote = !!getToken() && modelAvailable();
        $('week-consent').textContent = remote
            ? '仅在确认后，所选日期和下方正文才会发给模型。请先检查内容，至少选择两篇。'
            : '在本机用内置规则回顾，不发送日记。请至少选择两篇。';
        const chosen = new Map();
        submit.textContent = remote ? '确认发送给模型' : '生成本机回顾';
        for (const { date, entry } of notes) {
            const label = document.createElement('label');
            const box = document.createElement('input');
            box.type = 'checkbox';
            const text = document.createElement('span');
            text.textContent = date + '\n' + entry.note;
            label.append(box, text);
            box.onchange = () => {
                if (box.checked) chosen.set(date, entry.note);
                else chosen.delete(date);
                submit.disabled = chosen.size < 2;
            };
            $('week-notes').append(label);
        }
        submit.onclick = () => generate(Object.fromEntries(chosen), remote);
        $('week-notes').querySelector('input').focus();
    }

    async function generate(notes, remote) {
        const controller = pending = new AbortController();
        const options = { token: getToken(), method: 'POST', signal: controller.signal, body: { notes, consent: true } };
        submit.disabled = true;
        for (const box of $('week-notes').querySelectorAll('input')) box.disabled = true;
        let label = '小卜 · 内置回顾';
        let summary = reflect(notes);
        if (remote) {
            submit.textContent = '正在回顾…';
            label = '模型暂不可用 · 内置回顾';
            try {
                const data = await api('me/journal/review', options);
                if (data.source === 'ai' && data.answer) {
                    summary = { text: data.answer, dates: Object.keys(notes) };
                    label = '小卜 · AI 生成，仅供参考';
                }
            } catch (error) {
                if (!controller.signal.aborted && [401, 203].includes(error.status)) return onUnauthorized();
            }
        }
        if (controller.signal.aborted) return;
        cancel();
        result.hidden = false;
        const title = document.createElement('strong');
        title.textContent = label;
        const body = document.createElement('p');
        body.textContent = summary.text;
        result.append(title, body, '回看原文 ');
        for (const date of summary.dates.sort()) result.append(dayButton(date, shortDate(date)));
        const hide = document.createElement('button');
        hide.textContent = '收起';
        hide.onclick = cancel;
        result.append(hide);
        result.scrollIntoView({ block: 'nearest' });
    }
    function draw(entries, series, sign, date, today, canWrite) {
        const { days, count, samples, average, useful } = weekStats(date, sign, entries);
        const range = days[0].date + ' 至 ' + date;
        const notes = days.filter(day => day.entry?.note?.trim());
        $('week-range').textContent = signs.get(sign) + ' · ' + range;
        $('week-total').textContent = count + ' / 7';
        panel.style.setProperty('--progress', count / 7 * 100 + '%');
        $('week-mood').textContent = average;
        $('week-samples').textContent = samples ? '平均心情 · ' + samples + ' 天' : '暂无心情';
        $('week-help').textContent = useful.length + ' 天';
        $('week-prev').onclick = () => jump(shift(date, -7));
        $('week-now').onclick = () => jump(today);
        $('week-next').disabled = date >= today;
        $('week-next').onclick = () => jump(shift(date, 7) > today ? today : shift(date, 7));
        for (const day of days) {
            const label = '周' + '日一二三四五六'[new Date(day.date).getUTCDay()];
            const node = dayButton(day.date, label);
            const text = day.recorded ? day.entry.mood ? '心情 ' + day.entry.mood : '已记录' : day.date > today ? '未到' : '未记录';
            node.dataset.recorded = String(day.recorded);
            node.setAttribute('aria-label', day.date + ' ' + label + ' ' + text);
            const dot = document.createElement('i');
            dot.textContent = day.entry?.mood ?? (day.recorded ? '✓' : '·');
            node.append(dot, shortDate(day.date));
            $('week-days').append(node);
        }
        const helpful = $('week-helpful');
        helpful.hidden = !useful.length;
        for (const { date: day } of useful) {
            const item = series.find(d => d.date === day);
            helpful.querySelector('div').append(dayButton(day, shortDate(day) + '　' + (item?.advice || '查看当天建议 →')));
        }
        $('week-prompt').textContent = !canWrite ? '登录或启用本机日记，开始记录这一周。'
            : !count ? '这 7 天还没有记录。今天有什么小事值得记下来？'
            : count < 3 ? '已记录 ' + count + ' 天。这几天，哪个瞬间让你想多停留一会儿？'
            : '亮起的日期是你记录过的日子。回头看看，有什么想带到下一周？';
        $('week-write').textContent = canWrite ? '写日记' : '开始记录';
        $('week-write').onclick = () => jump(date, true);
        $('week-review').hidden = notes.length < 2;
        $('week-review').onclick = () => choose(notes);
        $('week-share').hidden = !count;
        $('week-share').onclick = () => preview('一周回顾', range + '\n这周我记录了 ' + count + ' 天，标记了 ' +
            useful.length + ' 条有帮助的建议。', '默认不含心情、日记和总结。可编辑下方内容，确认后再分享。');
        panel.hidden = false;
    }
    $('week-cancel').onclick = cancel;
    return { draw, clear, cancel };
}
