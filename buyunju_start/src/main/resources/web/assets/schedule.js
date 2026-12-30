const pad = n => String(n).padStart(2, '0');
const stamp = d => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + '00';

function occurrence(item, now) {
    const date = new Date(now);
    const [hours, minutes] = item.time.split(':').map(Number);
    date.setHours(hours, minutes, 0, 0);
    return date;
}

export function due(item, now) {
    if (!item.enabled) return false;
    if (item.snooze) return item.snooze <= +now;
    if (item.at != null) return !item.last && item.at <= +now && +now - item.at < 86400000;
    if (item.weekday != null && now.getDay() !== item.weekday) return false;
    const target = occurrence(item, now);
    return target >= item.start && target > (item.last || 0) && now >= target;
}

const utcStamp = instant => new Date(instant).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

export function skyReminder(event, title) {
    const at = Math.floor(event.at / 60000) * 60000;
    return {id:'sky-' + at + '-' + event.i + '-' + event.type + '-' + (event.a ?? 'x') + '-' + (event.angle ?? 'x'),
        at, title, detail:'打开个人行运，查看此刻的星象。', enabled:true};
}

export function calendar(items, now) {
    const utc = utcStamp(now);
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Buyunju//Daily plans//ZH', 'CALSCALE:GREGORIAN'];
    for (const item of items.filter(row => row.enabled)) {
        if (item.at != null) {
            const title = item.title.replace(/[\r\n]/g,' ').replace(/[\\,;]/g, char=>'\\'+char);
            lines.push('BEGIN:VEVENT','UID:buyunju-'+item.id+'@local','DTSTAMP:'+utc,
                'DTSTART:'+utcStamp(item.at),'DURATION:PT10M','SUMMARY:'+title,
                'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0S','DESCRIPTION:'+title,
                'END:VALARM','END:VEVENT');
            continue;
        }
        const date = occurrence(item, now);
        if (date <= now) date.setDate(date.getDate() + 1);
        const weekly = item.weekday != null;
        if (weekly) date.setDate(date.getDate() + (item.weekday - date.getDay() + 7) % 7);
        lines.push('BEGIN:VEVENT', 'UID:buyunju-' + item.id + '@local', 'DTSTAMP:' + utc,
            'DTSTART:' + stamp(date), 'DURATION:PT10M', 'RRULE:FREQ=' + (weekly ? 'WEEKLY' : 'DAILY'),
            'SUMMARY:卜运居 · ' + item.title, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0S',
            'DESCRIPTION:' + item.title, 'END:VALARM', 'END:VEVENT');
    }
    return [...lines, 'END:VCALENDAR', ''].join('\r\n');
}
