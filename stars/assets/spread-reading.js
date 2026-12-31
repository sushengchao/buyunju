import { button, make } from './elements.js';
import { illustration } from './tarot-art.js';
import { deck } from './tarot-data.js';
import { describeCards, interpret, modelPrompt, shareReading, spreads } from './spread-data.js';
import { readJournal, changeJournal, reviewCalendar, reviewDate, reviewState } from './spread-journal.js';

const main = 'button button-primary';
const outline = 'button button-outline';

function link(text, href, style = 'text-button') {
    const a = make('a', style, text);
    a.href = href;
    return a;
}

export function face({id, side}) {
    const img = new Image();
    img.src = illustration(deck[id]);
    img.className = 'spread-face ' + side;
    img.alt = '';
    return img;
}

function field(title, control) {
    const label = make('label', 'spread-field', title);
    label.append(control);
    return label;
}

function textField(name, value, hint, maxLength = 1000) {
    const control = make(maxLength === 1000 ? 'textarea' : 'input');
    Object.assign(control, {name, value, placeholder:hint, maxLength});
    if (control.tagName === 'TEXTAREA') control.rows = 4;
    return control;
}

async function offerModel(host, entry, {api, assistant, signal}, setPending) {
    await assistant.loadMode();
    if (signal.aborted) return;
    if (!assistant.modelAvailable()) {
        host.append(make('p', 'muted', '当前使用内置解读，问题和牌面留在本机。连接模型后可选 AI 解读。'));
        return;
    }
    const details = make('details', 'spread-model');
    details.append(make('summary', '', '小卜 AI 组合解读　·　预览发送内容'));
    const include = make('input');
    include.type = 'checkbox';
    const consent = make('label', 'spread-check');
    consent.append(include, '同时发送我的问题');
    const payload = make('pre');
    const update = () => { payload.textContent = modelPrompt(entry, include.checked); };
    include.onchange = update;
    update();
    const status = make('p', 'muted');
    status.setAttribute('role','status');
    let request;
    const stop = button('停止等待', 'text-button', () => request?.abort());
    stop.hidden = true;
    const send = button('确认发送给 AI', outline, async () => {
        request = new AbortController();
        const cancel = () => request.abort();
        signal.addEventListener('abort', cancel, {once:true});
        setPending(true);
        stop.hidden = false;
        send.disabled = include.disabled = true;
        status.textContent = '小卜正在阅读牌阵…';
        try {
            const result = await api('assistant/chat', { method:'POST', signal:request.signal,
                body:{ question:payload.textContent, useModel:true } });
            if (signal.aborted) return;
            if (result.source !== 'ai' || !result.answer?.trim()) throw Error();
            entry.ai = result.answer.trim().slice(0,1200);
            host.replaceChildren(make('h3', '', '小卜 · AI 解读'), make('p', 'spread-prose', entry.ai),
                make('p','muted','保存日记后会一并保留这次 AI 解读。'));
        } catch {
            if (signal.aborted) return;
            send.disabled = include.disabled = false;
            status.textContent = request.signal.aborted ? '已停止等待，可继续用内置解读。' :
                '暂时无法生成 AI 解读，可继续使用上方的内置解读，或稍后重试。';
        } finally {
            signal.removeEventListener('abort',cancel);
            stop.hidden = true;
            setPending(false);
        }
    });
    details.append(make('p', 'muted', '确认后会把下方文字提交给配置的模型。不会附带日记、行动或回顾。'));
    if (entry.question) details.append(consent);
    const controls = make('div','plan-actions');
    controls.append(send,stop);
    details.append(payload, controls, status);
    host.append(details);
}

function reminder(entry) {
    const data = new Blob([reviewCalendar(entry)], {type:'text/calendar;charset=utf-8'});
    const a = link('', URL.createObjectURL(data));
    a.download = 'buyunju-tarot-' + reviewDate(entry.date) + '.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function storageFailure(error) {
    if (error.name === 'QuotaExceededError') return '本机空间不足，请先复制保留文字，腾出空间后再试。';
    if (error.name === 'SecurityError') return '浏览器阻止了本机存储。允许站点存储后再试。';
    if (error.name === 'Error') return error.message;
    return '无法读取本机塔罗日记，原有数据已保留。';
}

function journalEditor(entry, {todayIn, saved, removed}) {
    const original = entry.revision ? entry : null;
    const panel = make('section', 'panel space-panel spread-editor');
    const action = textField('action', entry.action, '这周，我愿意先试试…', 180);
    const note = textField('note', entry.note, '哪张牌让你停顿了一下？记下当时想到的事。');
    panel.append(make('h2', '', '塔罗日记'), field('给自己一个小行动', action), field('此刻的感受', note));
    const state = reviewState(entry, todayIn());
    const due = reviewDate(entry.date);
    const review = textField('review', entry.review, '当时想尝试的事怎么样了？现在有什么不同的感受？');
    if (state === 'later') {
        const info = make('div', 'spread-due');
        info.append(make('strong', '', '一周后回顾 · ' + due));
        if (original) {
            info.append(button('下载日历提醒 ↓', 'text-button', () => reminder(entry)),
                make('p', 'muted', '导入系统日历后，当地时间 20:00 提醒。文件不含日记正文。'));
        } else info.append(make('p', 'muted', '保存后可以下载提醒，到时回到塔罗日记写下新感受。'));
        panel.append(info);
    } else {
        panel.append(field(state === 'done' ? '一周后回顾 · 已于 ' + entry.reviewed + ' 记录' : '一周后回顾 · 已到期', review));
    }

    const status = make('p', 'message');
    status.setAttribute('role','status');
    status.hidden = true;
    function fail(text) {
        status.hidden = false;
        status.dataset.kind = 'error';
        status.textContent = text;
    }
    const actions = make('div', 'plan-actions');
    const save = button(!original ? '保存到塔罗日记' : state === 'due' ? '保存日记与回顾' : '保存修改', main, () => {
        const feedback = review.value.trim();
        if (state === 'done' && !feedback) {
            fail('已完成的回顾需要保留文字。');
            review.focus();
            return;
        }
        const next = {...entry, note:note.value.trim(), action:action.value.trim(), review:feedback,
            reviewed:feedback ? entry.reviewed || todayIn() : null};
        try {
            const record = changeJournal(original, next);
            saved(record, !original ? '已保存到本机塔罗日记。' :
                state === 'due' && feedback ? '已完成一周回顾。' : '已保存修改。');
        } catch (error) { fail(storageFailure(error)); }
    });
    actions.append(save);
    if (original) actions.append(button('删除日记', 'text-button spread-delete', () => {
        if (!confirm('删除这篇塔罗日记及回顾？删除后无法恢复。')) return;
        try {
            changeJournal(original, null);
            removed();
        } catch (error) { fail(storageFailure(error)); }
    }));
    panel.append(make('p', 'muted', '仅保存在当前浏览器，所有账号和游客共用。共享设备上请留意隐私。'), actions, status);
    const saveLabel = save.textContent;
    return { panel, setPending(pending) {
        save.disabled = pending;
        save.textContent = pending ? '等待 AI 解读…' : saveLabel;
    }};
}

export function renderReading(host, entry, ctx) {
    const combo = interpret(entry);
    const panel = make('section', 'panel space-panel spread-insight');
    const title = make('div','sky-row');
    title.append(make('h2','','✦ 小卜组合解读'), make('span','badge','内置规则'));
    panel.append(title, make('p','spread-prose',combo.summary));
    if (combo.connection) panel.append(make('p','spread-prose',combo.connection));
    panel.append(make('blockquote', '', combo.prompt));
    const editor = journalEditor(entry,ctx);
    const model = make('div', 'spread-extra');
    if (entry.ai) model.append(make('h3', '', '小卜 · AI 解读'), make('p', 'spread-prose', entry.ai));
    else offerModel(model, entry, ctx, editor.setPending);
    const actions = make('div', 'plan-actions');
    actions.append(button('分享牌面 ↗', outline, () => ctx.preview(spreads[entry.kind].title,
        shareReading(entry), '仅包含牌阵、牌位、牌名与正逆位。问题、解读和日记均已隐去。')),
        link('塔罗学习 ↗', '#tarot'));
    panel.append(model, actions);
    const grid = make('div','spread-reading');
    grid.append(panel, editor.panel);
    host.append(grid);
}

const labels = {due:'待回顾', later:'未到期', done:'已回顾'};
function select(label, choices, selected) {
    const control = make('select');
    control.setAttribute('aria-label', label);
    for (const [key, title] of Object.entries(choices)) control.add(new Option(title, key));
    control.value = selected;
    return control;
}

function journalRow(entry, today, open) {
    const row = button('', 'spread-record', () => open(entry));
    const thumbs = make('span','spread-thumbs');
    for (const card of entry.cards) thumbs.append(face(card));
    const copy = make('span','spread-record-copy');
    const state = reviewState(entry, today);
    const names = describeCards(entry.kind,entry.cards).map(r=>r.card.name + ' · ' + r.side).join('　');
    copy.append(make('small', '', entry.date + '　' + spreads[entry.kind].title),
        make('strong', '', entry.question || names), make('span', '', entry.action || entry.note || (entry.question ? names : '查看牌阵与解读')));
    const tag = make('span','spread-record-state');
    tag.append(make('span', 'badge ' + state, labels[state]),
        make('small', '', entry.reviewed || reviewDate(entry.date)));
    row.append(thumbs, copy, tag);
    return row;
}

export function renderJournal(host, {open, todayIn}, filters) {
    const today = todayIn();
    const head = make('div','panel space-panel spread-archive');
    const title = make('div','sky-row');
    title.append(make('h2', '', '我的牌阵'), link('去抽牌 ↗', '#spread', main));
    head.append(title, make('p','muted','仅保存在当前浏览器，游客与登录用户共用。清除站点数据会删除这些日记。'));
    host.append(head);
    let rows;
    try { rows = readJournal(); }
    catch (error) { head.append(make('p','spread-prose',storageFailure(error))); return; }
    if (!rows.length) {
        head.append(make('p','spread-empty','还没有塔罗日记。抽牌后保存第一篇，七天后再来看看。'));
        return;
    }
    const due = rows.filter(row=>reviewState(row,today)==='due').length;
    const bar = make('div','spread-filters');
    const search = textField('search', filters.query, '搜索问题、牌名或日记', 120);
    search.type = 'search';
    search.setAttribute('aria-label','搜索塔罗日记');
    const kind = select('筛选牌阵', {'':'全部牌阵', ...Object.fromEntries(Object.entries(spreads).map(([id,s])=>[id,s.title]))}, filters.kind);
    const state = select('回顾状态', {'':'全部状态', ...labels, due:'待回顾 · ' + due}, filters.state);
    const date = make('input');
    date.type = 'date';
    date.value = filters.date;
    date.setAttribute('aria-label','抽牌日期');
    const list = make('div','spread-records');
    const count = make('p','muted');
    count.setAttribute('role','status');
    function filter() {
        Object.assign(filters, {kind:kind.value, state:state.value, query:search.value, date:date.value});
        const key = filters.query.trim().toLowerCase();
        const found = rows.filter(row=>(!filters.kind || filters.kind === row.kind) &&
            (!filters.state || filters.state === reviewState(row,today)) && (!filters.date || filters.date === row.date) &&
            (!key || [row.question,row.note,row.action,row.review,...row.cards.map(c=>deck[c.id].name)]
                .some(text=>text.toLowerCase().includes(key))));
        count.textContent = '找到 ' + found.length + ' 篇　·　共 ' + rows.length + ' 篇，' + due + ' 篇待回顾';
        list.replaceChildren(...found.map(row=>journalRow(row,today,open)));
    }
    bar.append(search, kind, state, date, button('重置','text-button',()=>{
        search.value = kind.value = state.value = date.value = '';
        filter();
    }));
    bar.oninput = filter;
    head.append(bar,count);
    host.append(list);
    filter();
}
