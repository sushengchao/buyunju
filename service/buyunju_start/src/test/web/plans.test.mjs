import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekStats, shift, reflect } from '../../../../../stars/assets/weekly.js';
import { taskFor } from '../../../../../stars/assets/pair-tasks.js';
import { due, calendar } from '../../../../../stars/assets/schedule.js';

test('seven days cross months, do not count other signs, empty rows or favorites as journal days', () => {
    const rows = [
        { date: '2024-02-24', sign: 'ARIES', mood: 3 },
        { date: '2024-02-25', sign: 'LEO', mood: 4 },
        { date: '2024-02-26', sign: 'ARIES', favorite: true },
        { date: '2024-02-27', sign: 'ARIES', helpful: false },
        { date: '2024-02-28', sign: 'ARIES', note: '  ' },
        { date: '2024-02-29', sign: 'ARIES', note: '散步', helpful: true },
        { date: '2024-03-01', sign: 'ARIES', mood: 1 },
        { date: '2024-03-02', sign: 'ARIES', mood: 4 }
    ];
    const result = weekStats('2024-03-02', 'ARIES', rows);
    assert.equal(result.days[0].date, '2024-02-25');
    assert.equal(result.count, 4);
    assert.equal(result.samples, 2);
    assert.equal(result.average, '2.5');
    assert.deepEqual(result.useful.map(d => d.date), ['2024-02-29']);
    assert.equal(weekStats('2025-01-01', 'ARIES', []).average, '—');
    assert.equal(shift('2025-01-01', -1), '2024-12-31');
});

test('only matched days are cited in a recurring activity', () => {
    const summary = reflect({ '2025-01-01': '散步', '2025-01-02': '学习', '2025-01-03': '散步' });
    assert.deepEqual(summary.dates, ['2025-01-01', '2025-01-03']);
    assert.match(summary.text, /散步/);
});

test('invited partner sees the same task and there are seven distinct days for each relationship', () => {
    for (const kind of ['WORK', 'LOVE', 'MARRIAGE', 'CRUSH', 'FRIEND', 'FAMILY']) {
        const titles = new Set();
        for (let i = 0; i < 7; i++) {
            const date = shift('2025-01-01', -i);
            const task = taskFor('LEO', 'ARIES', kind, date);
            assert.deepEqual(task, taskFor('ARIES', 'LEO', kind, date));
            titles.add(task[0]);
        }
        assert.equal(titles.size, 7);
    }
});

test('reminders ignore past times on first enable, respect weekdays and snooze across midnight', () => {
    const sunday = new Date(2025, 0, 5, 23, 59);
    const item = { enabled: true, time: '23:58', weekday: 0, start: +sunday };
    assert.equal(due(item, sunday), false);
    item.start -= 120000;
    assert.equal(due(item, sunday), true);
    item.last = +sunday;
    assert.equal(due(item, sunday), false);
    item.snooze = +sunday + 600000;
    assert.equal(due(item, new Date(item.snooze - 1)), false);
    assert.equal(due(item, new Date(item.snooze)), true);
    item.enabled = false;
    assert.equal(due(item, new Date(item.snooze)), false);
    delete item.snooze;
    item.enabled = true;
    assert.equal(due(item, new Date(2025, 0, 6, 23, 59)), false);
    assert.equal(due(item, new Date(2025, 0, 12, 23, 58)), true);
});

test('calendar starts at the next device-local occurrence and excludes disabled reminders', () => {
    const file = calendar([
        { id: 'week', title: '一周回顾', weekday: 0, time: '20:00', enabled: true },
        { id: 'journal', title: '日记', time: '18:00', enabled: true },
        { id: 'task', title: '任务', time: '10:00', enabled: false }
    ], new Date(2025, 0, 5, 20, 10));
    assert.match(file, /DTSTART:20250112T200000/);
    assert.match(file, /DTSTART:20250106T180000/);
    assert.equal(file.match(/BEGIN:VALARM/g).length, 2);
    assert.ok(!file.includes('任务'));
    assert.ok(file.endsWith('END:VCALENDAR\r\n'));
});

