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
    if (item.weekday != null && now.getDay() !== item.weekday) return false;
    const target = occurrence(item, now);
    return target >= item.start && target > (item.last || 0) && now >= target;
}

export function calendar(items, now) {
    const utc = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Buyunju//Daily plans//ZH', 'CALSCALE:GREGORIAN'];
    for (const item of items.filter(row => row.enabled)) {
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
