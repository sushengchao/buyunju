import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarStamp, chart, delta, longitude, planets, skyBodies } from '../../main/resources/web/assets/astro-math.js';
import { birthSky, crossAspects, period, transitEvents, nextStations, turningPoints, forecast } from '../../main/resources/web/assets/astro-events.js';
import { calendar, due, skyReminder } from '../../main/resources/web/assets/schedule.js';

const utc = Date.parse;
const minute = 60000;
const april = utc('2024-04-01');
const may = utc('2024-05-01');
const birth = {date:'1996-06-16',time:'08:20',zone:'Asia/Shanghai',unknown:false};

test('birth longitudes match personal chart and reject ambiguous, missing and future local times',()=>{
    const inner=birthSky(birth).bodies;
    const map=chart(new Date('1996-06-16T00:20:00Z'),31.22,121.45);
    assert.deepEqual(inner,map.bodies.map(({house,...planet})=>planet));
    const fold={date:'2024-11-03',time:'01:30',zone:'America/New_York'};
    assert.throws(()=>birthSky(fold),/回拨/);
    assert.notEqual(birthSky({...fold,fold:0}).bodies[1].lon,birthSky({...fold,fold:1}).bodies[1].lon);
    assert.throws(()=>birthSky({...fold,date:'2024-03-10',time:'02:30'}),/跳过/);
    assert.throws(()=>birthSky(birth,new Date('1996-06-16T00:00:00Z')),/晚于/);
    const unknown=birthSky({...birth,unknown:true,time:''});
    assert.ok(unknown.unknown && unknown.bodies.every(b=>b.signs.length && !('lon' in b)));
});

test('synastry uses only inter-chart pairs with zodiac wrap and transit tolerances',()=>{
    const inner=[{lon:359},{lon:250}],outer=[{lon:1},{lon:59},{lon:89},{lon:119},{lon:179}];
    const pairs=crossAspects(inner,outer);
    assert.deepEqual(pairs.filter(r=>r.a===0).map(r=>r.angle).sort((a,b)=>a-b),[0,60,90,120,180]);
    assert.equal(pairs.find(r=>r.a===0 && r.b===0).orb,2);
    assert.deepEqual(crossAspects(inner,[]),[]);
    assert.equal(crossAspects([{lon:0}],[{lon:4}],3).length,0);
    assert.equal(crossAspects([{lon:0}],[{lon:4}]).length,1);
    assert.equal(crossAspects(outer,inner).length,pairs.length);
    assert.ok(pairs.every((r,i)=>!i || pairs[i-1].orb<=r.orb));
});

test('transit days follow civil time through DST, leap day, skipped dates and year boundaries',()=>{
    const ny='America/New_York';
    for (const [date,hours] of [['2024-03-10',23],['2024-11-03',25]]) {
        const [span]=period(date,ny,1);
        assert.equal((span.end-span.start)/3600000,hours);
    }
    assert.equal(period('2024-02-27','UTC',7)[2].date,'2024-02-29');
    assert.equal(period('2024-12-30','UTC',30).at(-1).date,'2025-01-28');
    assert.throws(()=>period('2011-12-30','Pacific/Apia',7));
    assert.throws(()=>period('2024-02-30','UTC',1));
    assert.throws(()=>period('2024-01-01','UTC',90));
    assert.throws(()=>period('2024-01-01','bad/zone',1));
    assert.equal(period('2100-12-31','UTC',7).length,1);
});

test('Mercury stations match Astrodienst Planetary Phenomena 2024 within three minutes',()=>{
    // https://www.astro.com/swisseph/ae/mercury2000.pdf#page=15  (UT)
    const turns=transitEvents(april,may).filter(r=>r.type==='station' && r.i===2);
    assert.equal(turns.length,2);
    const [back,direct]=turns;
    assert.ok(back.retrograde && !direct.retrograde);
    assert.ok(Math.abs(back.at-utc('2024-04-01T22:14:30Z'))<3*minute);
    assert.ok(Math.abs(direct.at-utc('2024-04-25T12:54:08Z'))<3*minute);
    assert.match(calendarStamp(back.at,'Asia/Shanghai'),/^2024-04-02/);
    assert.deepEqual(nextStations(2,april),turns);
    assert.deepEqual(turningPoints(back.at).slice(0,2),turns);
    assert.ok(turningPoints(direct.at)[0].at > direct.at);
    assert.deepEqual(turningPoints(utc('2024-04-12')).slice(0,2),turns);
    assert.equal(nextStations(2,may)[0].retrograde,true);
});

test('the same natal degree is crossed once in each direction near a station',()=>{
    const events=transitEvents(utc('2024-03-22'),utc('2024-04-21'),[{lon:25}]);
    const hits=events.filter(e=>e.type==='aspect' && e.i===2 && e.a===0);
    assert.deepEqual(hits.map(e=>[e.angle,e.retrograde]),[[0,false],[0,true]]);
    for (const hit of hits) assert.ok(Math.abs(delta(longitude('Mercury',new Date(hit.at)),25))<.00001);
});

test('ingresses detect the Aries seam and return to the preceding sign during retrograde',()=>{
    const equinox=transitEvents(utc('2024-03-19'),utc('2024-03-22')).find(r=>r.i===0);
    assert.equal(equinox.sign,0);
    const rows=transitEvents(utc('2024-08-01'),utc('2024-08-31'));
    const ingress=rows.find(e=>e.i===2 && e.retrograde && e.type==='ingress');
    assert.ok(ingress);
    assert.equal(ingress.sign,4);
    assert.equal(Math.floor(longitude('Mercury',new Date(ingress.at-10000))/30),5);
    assert.equal(Math.floor(longitude('Mercury',new Date(ingress.at+10000))/30),4);
});

test('thirty days of exact contacts are ordered, reproducible and computed against a fixed natal chart',()=>{
    const natal=skyBodies(new Date('1996-06-16T00:20:00Z'));
    const {events,upcoming}=forecast({start:april,end:may,natal,instant:april});
    assert.equal(new Set(upcoming.map(r=>r.i)).size,8);
    assert.ok(events.some(e=>e.type==='aspect'));
    assert.ok(events.every((row,i)=>row.at>=april && row.at<may && (!i || events[i-1].at<=row.at)));
    for (const event of events.filter(e=>e.type==='aspect')) {
        const current=longitude(planets[event.i][0],new Date(event.at));
        const offset=delta(current,natal[event.a].lon);
        assert.ok(Math.abs(Math.abs(offset)-event.angle)<.00001);
    }
    const mid=utc('2024-04-15');
    assert.deepEqual(events,[...transitEvents(april,mid,natal),...transitEvents(mid,may,natal)]);
    assert.throws(()=>transitEvents(april,utc('2024-06-15'),natal));
});

test('one-off reminders use UTC instants, support snooze, and do not repeat after delivery',()=>{
    const event={type:'aspect',i:1,a:0,angle:90,at:utc('2024-11-03T05:30:18Z'),name:'private',birth};
    const item=skyReminder(event,'行运月亮 刑相 本命太阳');
    assert.equal(due(item,new Date(item.at-1)),false);
    assert.equal(due(item,new Date(item.at)),true);
    assert.equal(due({...item,last:item.at},new Date(item.at+minute)),false);
    assert.equal(due({...item,last:item.at,snooze:item.at+10*minute},new Date(item.at+10*minute)),true);
    assert.equal(due(item,new Date(item.at+86400000)),false);
    const second=skyReminder({...event,at:event.at+3600000},item.title);
    assert.notEqual(item.id,second.id);
    const file=calendar([item,second],new Date(april));
    assert.match(file,/DTSTART:20241103T053000Z\r\n/);
    assert.match(file,/DTSTART:20241103T063000Z\r\n/);
    assert.equal(file.match(/BEGIN:VALARM/g).length,2);
    assert.doesNotMatch(file,/RRULE|private|1996|Shanghai/);
});
