import assert from 'node:assert/strict';
import test from 'node:test';
import { searchCities } from '../../../../../stars/assets/city-search.js';
import { cities } from '../../../../../stars/assets/cities.js';
import { calendarLoader } from '../../../../../stars/assets/notebook.js';

test('city search prefers exact aliases and keeps all preset coordinates searchable', () => {
    for (const [name, lat, lng, tz] of cities) {
        const { rows } = searchCities(name);
        assert.ok(rows.some(r => r.latitude === lat && r.longitude === lng && r.timezone === tz), name);
    }
    const { rows, count } = searchCities('  SHANGHAI ');
    assert.ok(count >= 1);
    assert.equal(rows[0].name, 'Shanghai');
    assert.equal(rows[0].timezone, 'Asia/Shanghai');
    assert.equal(searchCities('佛山').rows[0].name, '佛山');
    const many = searchCities('an');
    assert.ok(many.count > 15);
    assert.equal(many.rows.length, 15);
    assert.equal(searchCities('no_such_city').count, 0);
});

test('calendar reuses public data only for matching sign, month and timezone', async () => {
    const calls = [];
    const load = calendarLoader(async path => {
        calls.push(path);
        return [{ date: '2024-02-29', keyword: '好奇', advice: '试试' }];
    });
    const feb = ['LEO', '2024-02', 'Asia/Shanghai'];
    const first = await load(...feb);
    assert.equal(await load(...feb), first);
    await load('LEO', '2024-02', 'UTC');
    await load('ARIES', '2024-02', 'Asia/Shanghai');
    await load('LEO', '2024-03', 'Asia/Shanghai');
    assert.equal(calls.length, 4);
    assert.ok(calls.every(path => path.startsWith('fortunes/calendar?')));
    await load('LEO', '2024-04', 'Asia/Shanghai');
    assert.notEqual(await load(...feb), first);
});

test('failed and aborted calendar requests do not poison the next selection', async () => {
    let attempts = 0;
    const load = calendarLoader(async () => {
        if (++attempts === 1) throw new Error('unavailable');
        return [{ date: '2024-03-01' }];
    });
    const args = ['LEO', '2024-03', 'UTC'];
    await assert.rejects(load(...args), /unavailable/);
    await load(...args, AbortSignal.abort());
    await load(...args);
    assert.equal(attempts, 3);
});

