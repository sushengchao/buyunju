import { signs } from './zodiac-data.js';
import { shift } from './weekly.js';

const tasks = {
    LOVE: [
        ['交换今天的高光', '各讲一件今天让自己开心的小事，再问对方最想记住哪个细节。'],
        ['预约一次散步', '一起挑一条想走的路，约好一个都方便的时间。'],
        ['说出那句谢谢', '各挑一件对方最近做过的小事，说说它为什么让自己感到被照顾。'],
        ['五分钟约会', '放下手机，轮流说说如果现在有一小时空闲，最想怎样一起度过。']
    ],
    FRIEND: [
        ['互换一张风景', '各拍一张今天看到的风景，配上一句话，让对方猜猜你当时的心情。'],
        ['一起列张小清单', '各写一个最近想试的小活动，从中选一个，定下见面或连线的时间。'],
        ['记忆接力', '一人讲一段共同经历的开头，另一人补上自己记得的细节。'],
        ['一句话推荐', '互相推荐一本书或一部电影，讲讲为什么觉得对方会喜欢。']
    ],
    MARRIAGE: [
        ['给对方腾出十分钟', '各选一件能顺手接过来的家务，给彼此留一点自由时间。'],
        ['一起定下晚餐', '一人选一道菜，另一人补上配菜或饮品，一起分好准备工作。'],
        ['交换本周日程', '各说一个需要支持的时段，约定对方能帮上的一件小事。'],
        ['回看共同的家', '各找一个喜欢的家中角落，聊聊怎样让它用起来更舒服。']
    ],
    WORK: [
        ['对齐一个交付物', '各用一句话说明下一步和完成时间，确认理解一致后记下来。'],
        ['交换一个小技巧', '各演示一个常用的工作技巧，挑一个能马上试用的。'],
        ['具体地认可一次', '轮流指出对方最近的一项贡献，讲讲它帮团队解决了什么问题。'],
        ['两分钟复盘', '一起选出本次协作中想保留的一个做法和想调整的一个步骤。']
    ],
    FAMILY: [
        ['交换一道家常菜', '各说一道想吃的菜，分享一个和它有关的家庭记忆。'],
        ['听听最近的生活', '轮流讲一件最近的小变化，听完后再问一个好奇的细节。'],
        ['老照片里的故事', '找一张共同的老照片，一起回忆拍照时发生的事。'],
        ['安排一件省心事', '各说一件需要搭把手的日常小事，一起定好时间。']
    ],
    CRUSH: [
        ['轻松二选一', '各出一道简单的二选一问题，比如看海或爬山，聊聊选择的原因。'],
        ['互推周末去处', '各说一个放松的好去处，看看有没有都感兴趣的地方。'],
        ['交换最近的发现', '各分享一个最近发现的有趣事物，聊一聊吸引自己的细节。'],
        ['用三个词形容今天', '各用三个词说说今天，再从对方的词里挑一个感兴趣的问问。']
    ]
};
const shared = [
    ['接力画一幅画', '一人先画三个简单的线条，另一人接着画完，一起给它取名字。'],
    ['今天的颜色', '各挑一种代表今天的颜色，告诉对方你为什么想到它。'],
    ['交换一个好问题', '各提一个最近在好奇的问题，一起想想可以去哪里找到答案。'],
    ['同一片天空', '各看一眼窗外，互相描述此刻的天空，找一个共同点。']
];

export function taskFor(sign, other, relation, date) {
    const choices = [...tasks[relation], ...shared];
    const pair = [sign, other].sort().join('') + relation;
    const seed = [...pair].reduce((value, c) => (value * 31 + c.charCodeAt(0)) >>> 0, 0);
    const index = (seed + Date.parse(date) / 86400000) % choices.length;
    return choices.at(index);
}

export function setupTasks({ byId: $, todayIn, getToken, api, preview, onUnauthorized, getSign, collapseMusic }) {
    const picker = $('pair-picker'), own = $('picker-own'), other = $('picker-other'), relation = $('picker-relation');
    const card = $('pair-task'), done = $('task-done'), status = $('task-status');
    const today = () => todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone);
    let active, pending, loadDay;
    for (const node of [own, other]) {
        node.add(new Option('选择星座', ''));
        for (const [code, name] of signs) node.add(new Option(name, code));
    }
    for (const option of $('pair-relation').options) relation.add(new Option(option.text, option.value));
    function choose() {
        collapseMusic();
        own.value = getSign() || '';
        other.value = '';
        relation.value = 'LOVE';
        picker.showModal();
    }
    for (const button of document.querySelectorAll('[data-choose-pair]')) button.onclick = choose;
    function link(sign, withSign, kind, date) {
        return '#daily?' + new URLSearchParams({ sign, with: withSign, relation: kind, task: date });
    }
    $('picker-form').onsubmit = event => {
        event.preventDefault();
        picker.close();
        const hash = link(own.value, other.value, relation.value, today());
        if (hash !== location.hash) {
            location.hash = hash;
        } else if (active && active.withSign === other.value && active.kind === relation.value) {
            card.scrollIntoView({ block: 'center' });
        } else {
            // The comparison form can change the pair without replacing the shared URL.
            $('compatibility-other').value = other.value;
            $('compatibility-other').dispatchEvent(new Event('change'));
            $('pair-relation').value = relation.value;
            $('compatibility-form').requestSubmit();
        }
    };
    function clear() {
        pending?.abort();
        active = null;
        card.hidden = true;
    }
    function show(sign, withSign, kind, label, invited) {
        clear();
        loadDay = today();
        // The sender's local date can be ahead of the recipient's across the date line.
        const day = /^\d{4}-\d{2}-\d{2}$/.test(invited) && invited >= '1900-01-01' &&
            invited <= shift(loadDay, 2) && Number.isFinite(Date.parse(invited)) && shift(invited, 0) === invited ? invited : loadDay;
        active = { sign, withSign, kind, label, invited: day === loadDay ? null : day };
        const [title, action] = taskFor(sign, withSign, kind, day);
        const token = getToken();
        const scope = [sign, withSign, kind].join('/');
        const key = 'buyunju.task.guest.' + scope;
        const prefix = signs.get(sign) + ' × ' + signs.get(withSign) + ' · ' + label;
        const pair = document.createElement('span');
        pair.textContent = prefix;
        $('task-detail').replaceChildren(day + '　', pair);
        $('task-title').textContent = title;
        $('task-action').textContent = action;
        $('task-today').hidden = day === loadDay;
        $('task-today').onclick = () => { location.hash = link(sign, withSign, kind, loadDay); };
        $('task-invite').onclick = () => {
            const url = new URL(location.pathname, location.origin);
            url.hash = link(withSign, sign, kind, day);
            preview('邀请对方', '一起做个小任务吧 · ' + title + '\n' + action + '\n' + prefix + ' · ' + day + '\n' + url.href,
                '链接包含双方星座、关系和日期。对方打开后会看到同一任务，双方各自记录完成情况。');
        };
        card.hidden = false;
        done.disabled = true;
        done.textContent = '读取中…';
        $('task-trail').replaceChildren();
        $('task-count').textContent = status.textContent = '';
        done.removeAttribute('aria-pressed');
        let dates;
        async function update(method) {
            const request = pending = new AbortController();
            done.disabled = true;
            try {
                if (token) {
                    const data = await api('me/pair-tasks/' + scope + '/' + day, { method, token, signal: request.signal });
                    if (request.signal.aborted) return;
                    dates = method === 'DELETE' ? dates.filter(d => d !== day) : data;
                } else {
                    const saved = JSON.parse(localStorage.getItem(key) || '[]');
                    if (method === 'PUT' && !saved.includes(day)) saved.push(day);
                    dates = saved.filter(d => d >= shift(day, -6) && d <= day && !(method === 'DELETE' && d === day));
                    if (method !== 'GET') localStorage.setItem(key, JSON.stringify(dates));
                }
                const completed = dates.includes(day);
                done.hidden = day !== loadDay;
                done.textContent = completed ? '✓ 已完成 · 撤销' : '标记完成';
                done.setAttribute('aria-pressed', String(completed));
                done.onclick = () => update(completed ? 'DELETE' : 'PUT');
                $('task-count').textContent = '近 7 天完成 ' + dates.length + ' 次';
                $('task-trail').replaceChildren(...Array.from({ length: 7 }, (_, i) => {
                    const dot = document.createElement('i');
                    dot.title = shift(day, i - 6);
                    dot.classList.toggle('checked', dates.includes(dot.title));
                    return dot;
                }));
                status.textContent = (day === loadDay ? '' : day < loadDay ? '这是之前的邀请。' : '邀请日期未到。') +
                    '按星座组合与关系记录，' + (token ? '已连接账号。' : '仅保存在本机。');
            } catch (error) {
                if (request.signal.aborted) return;
                if ([401, 203].includes(error.status)) return onUnauthorized();
                status.textContent = '无法同步打卡记录，请稍后重试。';
                done.textContent = '重新读取';
                done.onclick = () => update('GET');
            } finally {
                if (!request.signal.aborted) done.disabled = false;
            }
        }
        done.hidden = day !== loadDay;
        if (day > loadDay) {
            status.textContent = '邀请日期未到，可在当天打卡。';
        } else update('GET');
    }
    function refresh() {
        if (!active) return;
        const { sign, withSign, kind, label, invited } = active;
        show(sign, withSign, kind, label, invited);
    }
    function midnight() {
        if (active && loadDay !== today()) refresh();
    }
    window.addEventListener('focus', midnight);
    setInterval(midnight, 60000);
    return { choose, show, clear, refresh };
}
