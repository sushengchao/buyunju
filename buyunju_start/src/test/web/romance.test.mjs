import test from 'node:test';
import assert from 'node:assert/strict';
import { keepsakeMoon, themes } from '../../main/resources/web/assets/romance-data.js';
import { readArchives, writeArchive } from '../../main/resources/web/assets/archives.js';
import { calendarStamp, moonMonth } from '../../main/resources/web/assets/astro-math.js';

const today = () => '2026-03-14';

test('birthdays and anniversaries use the same local noon, phase and illumination as the calendar', () => {
    const east = keepsakeMoon('2024-04-24','asia/shanghai','birth',today);
    const west = keepsakeMoon('2024-04-24','America/New_York','pair',today);
    assert.equal(east.zone,'Asia/Shanghai');
    assert.equal(east.day.phase,'满月');
    assert.equal(west.day.phase,'亏凸月');
    assert.equal(calendarStamp(east.day.time,east.zone),'2024-04-24 12:00');
    assert.equal(calendarStamp(west.day.time,west.zone),'2024-04-24 12:00');
    assert.notEqual(+east.day.time,+west.day.time);
    assert.equal(east.day.fraction,moonMonth('2024-04',east.zone).days[23].fraction);
    const leap = keepsakeMoon('2024-02-29','UTC','anniversary',today);
    assert.equal(leap.day.date,'2024-02-29');
    assert.equal(keepsakeMoon('2100-12-31','UTC','anniversary',today).day.date,'2100-12-31');
});

test('skipped civil days, invalid zones, malformed dates and future birthdays cannot be exported', () => {
    for (const date of ['1900-02-29','2001-04-31','2025-00-22','2024-02-00','2024-13-01','1899-12-31','2101-01-01','2023-3-8']) {
        assert.throws(()=>keepsakeMoon(date,'UTC','anniversary',today));
    }
    assert.throws(()=>keepsakeMoon('2011-12-30','Pacific/Apia','pair',today),/跳过/);
    assert.throws(()=>keepsakeMoon('2011-12-30','Unknown/Zone','birth',today),/时区/);
    for (const mode of ['birth','pair']) {
        assert.throws(()=>keepsakeMoon('2026-03-15','Asia/Shanghai',mode,today),/晚于/);
    }
    const atDateLine = zone => zone==='Pacific/Kiritimati' ? '2026-03-15' : '2026-03-14';
    assert.doesNotThrow(()=>keepsakeMoon('2026-03-15','Pacific/Kiritimati','pair',atDateLine));
});

test('each theme has a valid demo, labels and an editable inscription', () => {
    for (const [mode,theme] of Object.entries(themes)) {
        assert.equal(theme.dates.length,mode==='pair' ? 2 : 1);
        assert.equal(theme.labels.length,theme.dates.length);
        assert.equal(theme.names.length,theme.dates.length);
        assert.ok(theme.lines.length>1 && theme.lines.every(line=>line.length<=56));
        for (const date of theme.dates) assert.ok(keepsakeMoon(date,'Asia/Shanghai',mode,today).day);
    }
});

function local() {
    const data=new Map();
    return { getItem:key=>data.get(key) ?? null, setItem:(key,value)=>data.set(key,value),
        removeItem:key=>data.delete(key), size:()=>data.size };
}
const original = { name:'秋天',date:'2024-11-03',time:'01:30',unknown:false,fold:1,place:'manual',
    zone:'America/New_York',lat:40.7,lng:-74 };
const unknown = { name:'冬天',date:'2000-02-29',time:'',unknown:true,fold:0,place:'',zone:'UTC',lat:null,lng:null };

test('archive read, update, rename, copy and delete preserve ambiguous times and unknown-time records', () => {
    const storage=local();
    assert.deepEqual(readArchives(storage),[]);
    writeArchive(null,original,storage);
    writeArchive(null,unknown,storage);
    assert.deepEqual(readArchives(storage),[unknown,original]);
    const edited = {...original,name:'新名字',lat:40.8};
    writeArchive(original,edited,storage);
    assert.deepEqual(readArchives(storage),[edited,unknown]);
    assert.throws(()=>writeArchive(null,edited,storage),/同名/);
    assert.throws(()=>writeArchive(unknown,edited,storage),/同名/);
    assert.throws(()=>writeArchive(original,null,storage),/更改/);
    assert.deepEqual(readArchives(storage),[edited,unknown]);
    writeArchive(edited,null,storage);
    writeArchive(unknown,null,storage);
    assert.equal(storage.size(),0);
});

test('bad records and unavailable storage do not overwrite existing archives', () => {
    const storage = local();
    writeArchive(null,original,storage);
    for (const data of [{name:'   '},{name:'a'.repeat(25)},{date:'2001-02-29'},{lat:91},{lng:Infinity},
        {time:'25:00'},{zone:'Invalid/Zone'},{fold:2},{unknown:true}]) {
        assert.throws(()=>writeArchive(original,{...original,...data},storage));
    }
    assert.deepEqual(readArchives(storage),[original]);
    for (const bad of ['null','broken','{}','[{}]',JSON.stringify([original,original])]) {
        assert.throws(()=>writeArchive(null,unknown,{getItem:()=>bad,setItem:()=>assert.fail()}));
    }
    assert.throws(()=>writeArchive(null,unknown,{...storage,setItem:()=>{throw Error('quota');}}),/quota/);
    assert.deepEqual(readArchives(storage),[original]);
});
