import { calendar, due } from './schedule.js';

const key = 'buyunju.reminders.v1';
const definitions = [
    { id: 'task', title: '每日双人小任务', time: '18:30', detail: '选一个人，一起试试今天的小任务。' },
    { id: 'journal', title: '每日心情日记', time: '21:00', detail: '给今天留下一句话，或记下此刻的心情。' },
    { id: 'week', title: '一周回顾', time: '20:00', weekday: 0, detail: '回看最近七天，有什么想留到下一周？' }
];
function read() {
    let data;
    try { data = JSON.parse(localStorage.getItem(key)); } catch { /* Storage may be disabled. */ }
    const items = definitions.map(item => {
        const row = Array.isArray(data?.items) && data.items.find(r => r?.id === item.id);
        if (!row || !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time)) return { ...item, enabled: false };
        const weekday = item.id === 'week' && Number.isInteger(row.weekday) && row.weekday >= 0 && row.weekday <= 6
            ? row.weekday : item.weekday;
        return { ...item, weekday, enabled: !!row.enabled, time: row.time, start: row.start, last: row.last, snooze: row.snooze };
    });
    return { items, notify: !!data?.notify };
}

export function setupReminders({ byId: $, collapseMusic, goToToday, choosePair }) {
    const dialog = $('reminders'), form = $('reminder-form'), toast = $('reminder-toast');
    const notice = $('reminder-notify'), status = $('reminder-status');
    const supported = 'Notification' in window && window.isSecureContext;
    const controls = {};
    let active, notification;
    for (const { id, title, weekday } of definitions) {
        const row = document.createElement('div');
        row.className = 'reminder-row';
        const label = document.createElement('label');
        const toggle = document.createElement('input');
        toggle.type = 'checkbox';
        toggle.id = 'reminder-' + id;
        label.append(toggle, title);
        row.append(label);
        let day;
        if (weekday != null) {
            day = document.createElement('select');
            day.setAttribute('aria-label', '回顾提醒日');
            for (const [i, name] of [...'日一二三四五六'].entries()) day.add(new Option('周' + name, String(i)));
            row.append(day);
        }
        const time = document.createElement('input');
        time.type = 'time';
        time.required = true;
        time.setAttribute('aria-label', title + '时间');
        row.append(time);
        controls[id] = { toggle, day, time };
        $('reminder-list').append(row);
    }
    function badge() {
        const count = read().items.filter(item => item.enabled).length;
        $('reminder-open').toggleAttribute('data-on', count > 0);
        $('reminder-open').title = count ? '已开启 ' + count + ' 项提醒' : '提醒设置';
    }
    function open() {
        collapseMusic();
        const settings = read();
        for (const item of settings.items) {
            const { toggle, time, day } = controls[item.id];
            toggle.checked = item.enabled;
            time.value = item.time;
            if (day) day.value = String(item.weekday);
        }
        notice.checked = settings.notify && supported && Notification.permission === 'granted';
        notice.disabled = !supported;
        $('reminder-zone').textContent = '本浏览器共用 · 按设备时间 ' + Intl.DateTimeFormat().resolvedOptions().timeZone;
        status.textContent = supported ? '' : '当前环境仅支持站内提醒和日历导出。';
        dialog.showModal();
    }
    function draft() {
        const start = Date.now();
        return read().items.map(item => {
            const { toggle, time, day } = controls[item.id];
            const weekday = day ? Number(day.value) : undefined;
            if (toggle.checked === item.enabled && time.value === item.time && weekday === item.weekday) return item;
            return { ...item, enabled: toggle.checked, time: time.value, weekday, start, snooze: null };
        });
    }
    function store(settings) {
        try {
            localStorage.setItem(key, JSON.stringify(settings));
            badge();
            return true;
        } catch {
            status.textContent = '本机无法保存设置，可使用导出日历。';
            return false;
        }
    }
    for (const button of document.querySelectorAll('[data-reminders]')) button.onclick = open;
    form.onsubmit = async event => {
        event.preventDefault();
        const items = draft();
        let notify = notice.checked && items.some(item => item.enabled);
        if (notify) {
            try { notify = await Notification.requestPermission() === 'granted'; }
            catch { notify = false; }
            if (!dialog.open) return;
        }
        if (!store({ items, notify })) return;
        dismiss();
        status.textContent = notice.checked && !notify && items.some(item => item.enabled)
            ? '通知未获授权，站内提醒已保存。' : '设置已保存。';
        notice.checked = notify;
    };
    $('reminder-off').onclick = () => {
        if (!store({ items: [], notify: false })) return;
        dismiss();
        open();
        status.textContent = '已关闭本机提醒。导入日历的事件请在日历中删除。';
    };
    $('reminder-export').onclick = () => {
        if (!form.reportValidity()) return;
        const items = draft();
        if (!items.some(item => item.enabled)) {
            status.textContent = '请先开启要导出的提醒。';
            return;
        }
        const file = new Blob([calendar(items, new Date())], { type: 'text/calendar;charset=utf-8' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(file);
        link.download = '卜运居提醒.ics';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        status.textContent = '请将文件导入日历，并检查日历通知设置。已导入的提醒需在日历中单独修改。';
    };

    function dismiss() {
        active = null;
        toast.hidden = true;
        notification?.close();
        notification = null;
    }
    function go() {
        const id = active;
        dismiss();
        if (!id) return;
        if (id === 'task') choosePair();
        else goToToday(id === 'journal');
    }
    toast.querySelector('.close-button').onclick = dismiss;
    $('reminder-go').onclick = go;
    $('reminder-later').onclick = () => {
        const settings = read();
        const item = settings.items.find(r => r.id === active);
        if (item?.enabled) {
            item.snooze = Date.now() + 600000;
            store(settings);
        }
        dismiss();
    };
    function check() {
        if (active) return;
        const settings = read();
        const now = new Date();
        const item = settings.items.find(row => due(row, now));
        if (!item) return;
        item.last = +now;
        item.snooze = null;
        if (!store(settings)) return;
        active = item.id;
        toast.querySelector('strong').textContent = item.title;
        toast.querySelector('p').textContent = item.detail;
        toast.hidden = false;
        if (settings.notify && supported && Notification.permission === 'granted') {
            try {
                notification = new Notification('卜运居 · ' + item.title, { body: item.detail, tag: 'buyunju-' + item.id });
                notification.onclick = () => { window.focus(); go(); };
            } catch { /* In-page reminders remain available. */ }
        }
    }
    function tick() {
        if (navigator.locks) navigator.locks.request(key, { ifAvailable: true }, lock => { if (lock) check(); });
        else check();
    }
    window.addEventListener('storage', event => {
        if (event.key && event.key !== key) return;
        badge();
        if (!read().items.some(item => item.id === active && item.enabled)) dismiss();
    });
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
    setInterval(tick, 15000);
    badge();
    tick();
}
