import { signs } from './zodiac-data.js';

const topics = {
    overall: ['综合', '今天最值得做的一件事是什么？', '只剩半小时，该怎么安排？', '想和朋友见面，怎么开口？'],
    work: ['工作', '怎么和领导沟通进度？', '帮我安排半小时的工作'],
    relationships: ['人际', '怎么自然地打开话题？', '约朋友见面，怎么开口？'],
    love: ['爱情', '想约喜欢的人，怎么开口？', '如何表达在意又不给对方压力？'],
    career: ['职业', '今天可以练习什么？', '汇报工作怎么说更清楚？'],
    finance: ['财务', '怎么快速整理最近的开支？', '帮我做一个简单的预算练习'],
    health: ['健康', '忙了一天，怎么放松一下？', '给我一个容易坚持的小习惯']
};
const pairs = {
    LOVE: ['吵架后怎么和好？', '对方回复变慢，怎么沟通？'],
    FRIEND: ['朋友临时取消了两次约饭，怎么说？', '想约朋友见面，怎么开口？'],
    MARRIAGE: ['家务分工怎么商量？', '发生争执后怎么开口？'],
    CRUSH: ['如何自然地发出邀请？', '对方不回消息怎么办？'],
    WORK: ['如何委婉地确认分工？', '和同事有误会，怎么解释？'],
    FAMILY: ['想关心家人，怎么开口？', '如何向家人表达我需要独处？']
};
const endpoint = 'assistant/chat';

function button(text, action, className = '') {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = text;
    node.className = className;
    node.onclick = action;
    return node;
}

function weatherSummary(snapshot) {
    if (!snapshot?.weather) return '';
    const { condition, minTempC, maxTempC } = snapshot.weather;
    const plans = { GENERAL: '日常安排', COMMUTE: '通勤', OUTDOORS: '户外活动', INDOORS: '室内活动' };
    const degrees = value => value == null ? '—' : Math.round(value) + '°C';
    return [condition, degrees(minTempC) + ' 至 ' + degrees(maxTempC), plans[snapshot.activity]].filter(Boolean).join(' · ');
}

export function setupAssistant({ byId: $, api, todayIn, message, errorText, getProfile, getSign, collapseMusic }) {
    const dialog = $('assistant');
    const tabs = dialog.querySelectorAll('[data-scene]');
    const sign = $('ai-sign'), other = $('ai-other'), relation = $('ai-relation'), topic = $('ai-topic');
    const input = $('ai-question'), log = $('ai-messages'), prompts = $('ai-prompts');
    const weather = $('ai-weather'), background = $('ai-background');
    let page = {}, context = null, scene, configured = false;
    let turns = [], request, columnsRequest;

    sign.add(new Option('不限星座', ''));
    other.add(new Option('对方星座', ''));
    for (const [code, name] of signs) {
        sign.add(new Option(name, code));
        other.add(new Option(name, code));
    }
    for (const option of $('pair-relation').options) relation.add(new Option(option.text, option.value));

    function setMode(enabled) {
        configured = enabled;
        $('ai-mode').textContent = enabled ? 'AI 对话' : '内置解读';
        $('ai-notice').textContent = enabled
            ? '问题、最近 4 轮对话和所选资料会发给模型。AI 回答仅供参考。'
            : '当前使用内置规则，未连接大模型。仅供娱乐与自我反思。';
    }
    setMode(false);
    let modeRequest;
    function loadMode() {
        modeRequest ??= api(endpoint).then(data => setMode(data.configured === true)).catch(() => {
            modeRequest = null;
            setMode(false);
        });
    }

    function busy(active) {
        input.readOnly = active;
        $('ai-send').hidden = active;
        $('ai-stop').hidden = !active;
        $('ai-reset').disabled = !active && !turns.length && !input.value;
        prompts.hidden = active;
        log.setAttribute('aria-busy', String(active));
    }

    function cancel() {
        request?.abort();
        request = null;
        log.querySelectorAll('.ai-pending').forEach(row => row.remove());
        $('ai-welcome').hidden = !!turns.length;
        busy(false);
    }

    function scrollDown() {
        const scroll = $('ai-scroll');
        const latest = log.lastElementChild?.previousElementSibling;
        scroll.scrollTop = scroll.scrollHeight;
        if (!request && latest && latest.getBoundingClientRect().top < scroll.getBoundingClientRect().top) {
            scroll.scrollTop += latest.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 8;
        }
    }

    function configure() {
        const pair = scene === 'pair';
        for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.scene === scene));
        topic.hidden = pair;
        other.hidden = relation.hidden = !pair;
        sign.options[0].text = pair ? '我的星座' : '不限星座';
        $('ai-context').textContent = pair ? [sign.selectedOptions[0].text, other.selectedOptions[0].text].join(' × ') + ' · ' + relation.selectedOptions[0].text
            : sign.value ? context.label + ' · ' + topics[topic.value][0] : '可选择星座，获取当天解读';
        const profile = getProfile();
        const details = [profile?.occupation, profile?.hobbies?.join('、')].filter(Boolean).join(' · ').slice(0, 180);
        for (const [box, text] of [[weather, pair ? '' : context.weather], [background, details]]) {
            box.value = text || '';
            box.parentElement.hidden = !text;
            box.nextElementSibling.textContent = text || '';
            if (!text) box.checked = false;
        }
        $('ai-extras').hidden = !weather.value && !background.value;
        const selected = [weather.checked && '天气', background.checked && '职业与兴趣'].filter(Boolean);
        $('ai-extras').querySelector('summary').textContent = selected.length ? '已带入' + selected.join('、') : '带入资料';
        $('ai-greeting').textContent = pair ? '想和对方说点什么？' : sign.value ? signs.get(sign.value) + '，想聊点什么？' : '你好，我是小卜';
        $('ai-intro').textContent = pair ? '选好双方星座和关系，一起找个合适的开场。' : '从一个小问题开始，聊聊你的计划。';
        input.placeholder = pair ? '说说发生了什么，你希望怎么沟通…' : '写下你想问的事…';
        suggest();
    }

    function suggest() {
        const pair = scene === 'pair';
        const when = context.period === 'week' ? '这周' : context.period === 'month' ? '这个月'
            : context.date === todayIn(context.timezone) ? '今天' : '这一天';
        const questions = turns.length
            ? (pair ? ['帮我回复', '再短一点', '换个自然的说法'] : ['再短一点', '只有半小时呢？'])
            : (pair ? pairs[relation.value] : topics[topic.value].slice(1).map(text => text.replace('今天', when)));
        if (!pair && !turns.length && sign.value && topic.value === 'overall' && (!context.period || context.period === 'day')) {
            questions[1] = when + '的幸运色和宜忌是什么？';
        }
        if (!pair && weather.checked && !turns.length) questions.unshift('结合天气，出门怎么安排？');
        prompts.replaceChildren(...questions.map(text => button(text, () => {
            input.value = text;
            $('ai-form').requestSubmit();
        })));
    }

    function clearChat() {
        cancel();
        turns = [];
        input.value = '';
        log.replaceChildren();
        $('ai-welcome').hidden = false;
        $('ai-reset').disabled = true;
        message('ai-status');
        configure();
        $('ai-scroll').scrollTop = 0;
    }

    function open(options) {
        loadMode();
        collapseMusic();
        const next = { ...page, ...options };
        const zone = next.timezone || 'Asia/Shanghai';
        const date = next.date || todayIn(zone);
        const key = JSON.stringify([next.sign, next.with, next.relation, next.topic, date, next.period, zone, next.weather]);
        // A result button always refers to the displayed reading, even after manual edits in the dialog.
        const requestedScene = next.with ? 'pair' : 'fortune';
        const requestedSign = next.sign || getSign() || '';
        const changed = options && (scene !== requestedScene || sign.value !== requestedSign ||
            (next.with ? other.value !== next.with || relation.value !== next.relation : topic.value !== next.topic));
        if (key !== context?.key || changed) {
            context = { ...next, key, date, timezone: zone, label: next.label || date + ' · 日运' };
            scene = requestedScene;
            sign.value = requestedSign;
            other.value = next.with || '';
            relation.value = next.relation || 'LOVE';
            topic.replaceChildren();
            for (const [id, [title]] of Object.entries(topics)) {
                if (next.period && next.period !== 'day' && !['overall', 'work', 'relationships'].includes(id)) continue;
                topic.add(new Option(title, id));
            }
            topic.value = next.topic || 'overall';
            background.checked = weather.checked = false;
            $('ai-extras').open = false;
            clearChat();
        }
        dialog.showModal();
        if (turns.length) scrollDown();
    }

    function reset() {
        columnsRequest?.abort();
        cancel();
        dialog.close();
        log.replaceChildren();
        input.value = '';
        turns = [];
        page = {};
        context = null;
        $('ai-tone').selectedIndex = 0;
        for (const box of [weather, background]) {
            box.checked = false;
            box.value = box.nextElementSibling.textContent = '';
        }
    }

    for (const tab of tabs) tab.onclick = () => {
        if (scene === tab.dataset.scene) return;
        scene = tab.dataset.scene;
        clearChat();
    };
    for (const node of [sign, other, relation, topic, weather, background]) node.onchange = () => {
        const draft = request ? '' : input.value;
        clearChat();
        input.value = draft;
        $('ai-reset').disabled = !draft;
    };
    $('ai-reset').onclick = () => {
        background.checked = weather.checked = false;
        $('ai-extras').open = false;
        clearChat();
    };
    $('ai-close').onclick = () => dialog.close();
    dialog.addEventListener('cancel', cancel);
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', cancel);
    $('ai-stop').onclick = () => {
        cancel();
        message('ai-status', '已停止回答，可以修改后重发。');
        input.focus();
    };
    input.oninput = () => { $('ai-reset').disabled = !input.value && !turns.length; };
    input.onkeydown = event => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !matchMedia('(pointer: coarse)').matches) {
            event.preventDefault();
            $('ai-form').requestSubmit();
        }
    };
    $('assistant-open').onclick = () => open();
    for (const id of ['home-ask', 'reading-ask']) $(id).onclick = () => open({});

    function bubble(text, className) {
        const node = document.createElement('div');
        node.className = className;
        node.textContent = text;
        log.append(node);
        return node;
    }

    function reply(data) {
        const node = bubble(data.answer, 'ai-answer');
        const copy = button('复制', async () => {
            try {
                await navigator.clipboard.writeText(data.answer);
                copy.textContent = '已复制';
            } catch {
                const range = document.createRange();
                range.selectNodeContents(node);
                window.getSelection().removeAllRanges();
                window.getSelection().addRange(range);
                copy.textContent = '已选中，请手动复制';
            }
        });
        const footer = bubble(data.source === 'ai' ? '小卜 · AI 生成' :
            data.source === 'fallback' ? '模型暂不可用 · 内置解读' : '小卜 · 内置解读', 'ai-credit');
        footer.append(copy);
    }

    $('ai-form').onsubmit = async event => {
        event.preventDefault();
        const question = input.value.trim();
        if (request || !question) return;
        const pair = scene === 'pair';
        if ((pair && (!sign.value || !other.value)) || (!sign.value && context.period && context.period !== 'day')) {
            message('ai-status', pair ? '请先选择双方的星座。' : '请先选择要解读的星座。');
            (sign.value ? other : sign).focus();
            return;
        }
        const body = {
            question, useModel: configured, tone: $('ai-tone').value, topic: pair ? 'pair' : topic.value,
            sign: sign.value || undefined, history: turns.slice(-4),
            background: background.checked ? background.value : undefined
        };
        if (pair) Object.assign(body, { with: other.value, relation: relation.value });
        else Object.assign(body, { date: context.date, timezone: context.timezone, period: context.period || 'day',
            weather: weather.checked ? weather.value : undefined });

        $('ai-extras').open = false;
        message('ai-status');
        const pending = request = new AbortController();
        const timeout = setTimeout(() => pending.abort(), 68000);
        $('ai-welcome').hidden = true;
        busy(true);
        const user = bubble(question, 'ai-user ai-pending');
        const loading = bubble('正在整理建议…', 'ai-thinking ai-pending');
        scrollDown();
        try {
            const data = await api(endpoint, { method: 'POST', body, signal: pending.signal });
            if (pending !== request) return;
            user.classList.remove('ai-pending');
            loading.remove();
            turns.push({ question, answer: data.answer });
            input.value = '';
            reply(data);
            suggest();
        } catch (error) {
            if (pending !== request) return;
            user.remove();
            loading.remove();
            $('ai-welcome').hidden = !!turns.length;
            message('ai-status', pending.signal.aborted ? '等待超时，请重试。' : errorText(error), 'error');
        } finally {
            clearTimeout(timeout);
            if (pending === request) {
                request = null;
                busy(false);
                scrollDown();
            }
        }
    };

    function track(reading, focus, snapshot) {
        const period = reading.period || 'day';
        const label = period === 'day' ? reading.date + ' · 日运'
            : reading.startDate + ' 至 ' + reading.endDate + (period === 'week' ? ' · 周运' : ' · 月运');
        page = { sign: reading.zodiacSign, period, date: reading.date || reading.startDate,
            topic: focus, timezone: reading.timezone, label, weather: weatherSummary(snapshot) };
    }

    // Fetch the four themed texts only after a score is selected. Each grid owns its results.
    function themes(scores, reading) {
        const panel = document.createElement('div');
        panel.className = 'theme-reading';
        panel.setAttribute('aria-live', 'polite');
        let columns;
        const hint = '点击指数，展开主题解读';
        panel.textContent = hint;
        scores.onclick = async event => {
            const target = event.target.closest('[data-topic]');
            if (!target) return;
            const id = target.dataset.topic;
            const collapse = target.getAttribute('aria-expanded') === 'true';
            for (const item of scores.children) item.setAttribute('aria-expanded', 'false');
            columnsRequest?.abort();
            if (collapse) {
                panel.textContent = hint;
                panel.removeAttribute('data-active');
                return;
            }
            target.setAttribute('aria-expanded', 'true');
            panel.dataset.active = id;
            if (!columns && id !== 'relationships') {
                panel.textContent = '正在读取解读…';
                const controller = columnsRequest = new AbortController();
                const params = new URLSearchParams({ sign: reading.zodiacSign, date: reading.date, timezone: reading.timezone });
                try {
                    const data = await api('fortunes/columns?' + params, { signal: controller.signal });
                    if (controller.signal.aborted || !panel.isConnected) return;
                    columns = data.columns;
                } catch (error) {
                    if (controller.signal.aborted) return;
                    panel.textContent = errorText(error);
                    target.setAttribute('aria-expanded', 'false');
                    panel.append(button('重试', () => target.click(), 'text-button'));
                    return;
                }
            }
            const item = id === 'relationships' ? reading.relationships : columns.find(col => col.id === id);
            const title = document.createElement('strong');
            title.textContent = topics[id][0] + ' · ' + reading.highlights.scores[id] + ' 分';
            const description = document.createElement('p');
            description.textContent = item.summary;
            const action = document.createElement('p');
            action.textContent = item.advice;
            panel.replaceChildren(title, description, action, button('✦ 问问小卜', () => open({
                sign: reading.zodiacSign, topic: id, date: reading.date, timezone: reading.timezone
            }), 'ai-ask'));
        };
        return panel;
    }

    return { open, track, themes, reset, loadMode, modelAvailable: () => configured };
}
