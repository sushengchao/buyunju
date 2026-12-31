import test from 'node:test';
import assert from 'node:assert/strict';
import { chart, aspects, localTimes, daySpan, unknownTime, moonMonth, degrees, calendarStamp } from '../../../../../stars/assets/astro-math.js';
import * as A from '../../../../../stars/assets/vendor/astronomy-2.1.19.js';
import { labelAngles } from '../../../../../stars/assets/chart-wheel.js';

test('historical wall times include DST gaps, duplicates, non-hour offsets and skipped dates', () => {
    assert.deepEqual(localTimes('2024-03-10', '02:30', 'America/New_York'), []);
    assert.deepEqual(localTimes('2024-11-03', '01:30', 'America/New_York').map(d => d.toISOString()),
        ['2024-11-03T05:30:00.000Z', '2024-11-03T06:30:00.000Z']);
    assert.equal(localTimes('1990-07-01', '12:00', 'Asia/Shanghai')[0].toISOString(), '1990-07-01T03:00:00.000Z');
    assert.equal(localTimes('2000-01-01', '00:00', 'Asia/Kathmandu')[0].toISOString(), '1999-12-31T18:15:00.000Z');
    assert.equal(daySpan('2011-12-30', 'Pacific/Apia'), null);
    const [start, end] = daySpan('2024-03-10', 'America/New_York');
    assert.equal(end - start, 23 * 3600000);
    assert.throws(() => localTimes('2001-02-29', '12:00', 'UTC'));
    assert.throws(() => localTimes('2000-01-01', '00:00', 'Invalid/Zone'));
});

test('USNO April 2024 phases match to within 2 minutes and dates change by zone', () => {
    const april = moonMonth('2024-04', 'UTC');
    assert.equal(april.days.length, 30);
    const times = ['02T03:15', '08T18:21', '15T19:13', '23T23:49'];
    assert.deepEqual(april.events.map(e => e.phase), ['下弦月', '新月', '上弦月', '满月']);
    april.events.forEach((e,i) => assert.ok(Math.abs(e.time - Date.parse('2024-04-' + times[i] + 'Z')) < 120000));
    const shanghai = moonMonth('2024-04', 'Asia/Shanghai');
    assert.equal(shanghai.days[8].event.phase, '新月');
    assert.equal(shanghai.days[23].event.phase, '满月');
    assert.ok(shanghai.days[23].fraction > .99);
    assert.equal(moonMonth('2024-02', 'UTC').days.length, 29);
    assert.equal(moonMonth('2024-12', 'UTC').events.length, 5);
    assert.equal(moonMonth('2011-12', 'Pacific/Apia').days[29].skipped, true);
});

test('true ecliptic tropical positions and whole-sign houses at J2000', () => {
    const time = new Date('2000-01-01T12:00Z');
    const map = chart(time, 51.48, 0);
    assert.equal(map.bodies.length, 10);
    assert.ok(Math.abs(map.bodies[0].lon - 280.37) < .03);
    assert.ok(Math.abs(map.bodies[1].lon - 223.32) < .05);
    assert.ok(Math.abs(map.asc - 24.27) < .12);
    assert.ok(Math.abs(map.mc - 279.61) < .08);
    assert.equal(map.bodies[0].house, 10);
    assert.equal(map.bodies[1].house, 8);
    assert.equal(degrees(359.99999), '29°59′');
    assert.throws(() => chart(time, 90, 0));
    assert.throws(() => chart(time, 12, 181));
});

test('ascendant is on eastern horizon and MC is on meridian for both hemispheres', () => {
    const time = new Date('2026-12-24T15:12Z');
    for (const [lat, lng] of [[31.2,121.46],[-33.9,151.2],[0,0],[72,19],[-70,-100]]) {
        const { asc, mc } = chart(time, lat, lng);
        function horizon(deg) {
            const eq = A.RotateVector(A.Rotation_ECT_EQD(time), A.VectorFromSphere(new A.Spherical(0, deg, 1), time));
            return A.RotateVector(A.Rotation_EQD_HOR(time, new A.Observer(lat, lng, 0)), eq);
        }
        assert.ok(Math.abs(horizon(asc).z) < 1e-8 && horizon(asc).y < 0);
        assert.ok(Math.abs(horizon(mc).y) < 1e-8);
    }
});

test('overlapping wheel badges separate across 0° without shifting actual longitudes', () => {
    const coordinates = [2, 359, 0, 1, 358, 200, 120, 80, 275, 159];
    const bodies = coordinates.map(lon => ({ lon }));
    const labels = labelAngles(bodies);
    assert.deepEqual(bodies.map(body => body.lon), coordinates);
    assert.equal(labels[5], 200);
    for (let i = 0; i < labels.length; i++) {
        for (let j = i + 1; j < labels.length; j++) {
            const distance = Math.abs(labels[i] - labels[j]) % 360;
            assert.ok(Math.min(distance, 360 - distance) > 14.9);
        }
    }
});

test('unknown time preserves sign changes, without inventing axes or houses', () => {
    const map = unknownTime('2024-03-20','UTC');
    assert.deepEqual(map.bodies[0].signs, [11, 0]);
    assert.equal(map.asc, undefined);
    assert.equal(map.bodies[1].house, undefined);
    assert.equal(map.aspects, undefined);
    assert.equal(calendarStamp(localTimes('2024-01-01','00:00','Asia/Shanghai')[0], 'Asia/Shanghai'), '2024-01-01 00:00');
    assert.equal(aspects([{lon:359},{lon:1}])[0].orb, 2);
    assert.equal(aspects([{lon:30},{lon:120}])[0].angle, 90);
    assert.equal(aspects([{lon:30},{lon:71}]).length, 0);
});

