import test from 'node:test';
import assert from 'node:assert/strict';
import { deck } from '../../main/resources/web/assets/tarot-data.js';
import { moonMonth } from '../../main/resources/web/assets/astro-math.js';
import { spreads, newDeck, describeCards, validateCards, interpret, moonContext,
    modelPrompt, shareReading, questionLimit } from '../../main/resources/web/assets/spread-data.js';
import { changeJournal, readJournal, reviewDate, reviewState, reviewCalendar, journalKey }
    from '../../main/resources/web/assets/spread-journal.js';

const up = id => ({id, side:'up'});
const down = id => ({id, side:'down'});
function entry(kind = 'time') {
    return {
        id:'test-1', date:'2024-12-26', method:'manual', kind,
        cards:[up(0),down(22),up(23),down(77)].slice(0,spreads[kind].slots.length),
        question:'私人问题', note:'私人日记', action:'私人行动', ai:'私人回答', review:'', reviewed:null,
        moon:kind==='moon' ? {date:'2024-04-08',zone:'UTC',phase:'新月',step:0} : null
    };
}
function storage() {
    const records = new Map();
    return {
        getItem:key=>records.get(key) ?? null,
        setItem:(key,value)=>records.set(key,value),
        removeItem:key=>records.delete(key)
    };
}

test('a virtual draw has 78 unique cards, honors upright mode and leaves the study deck in order', () => {
    const ids = deck.map(c=>c.id);
    for (const allowReverse of [false, true]) {
        const cards = newDeck(allowReverse);
        assert.equal(cards.length,78);
        assert.deepEqual(cards.map(c=>c.id).sort((a,b)=>a-b),ids);
        assert.ok(cards.every(c=>c.side==='up' || (allowReverse && c.side==='down')));
        assert.deepEqual(deck.map(c=>c.id),ids);
    }
});

test('all six spreads preserve card order, use orientation-specific meanings and have distinct readings', () => {
    const summaries = new Set();
    for (const kind of ['single','time','love','choice','career','moon']) {
        const reading = entry(kind);
        const cards = describeCards(kind,reading.cards);
        assert.deepEqual(cards.map(c=>c.slot),spreads[kind].slots);
        for (const [i,c] of cards.entries()) {
            const original = reading.cards[i];
            assert.equal(c.card.id,original.id);
            assert.equal(c.meaning,deck[original.id][original.side]);
        }
        const combo = interpret(reading);
        assert.ok(combo.summary && combo.prompt);
        assert.ok(!combo.summary.includes('undefined'));
        if (cards.length>1) assert.match(combo.connection,/权杖出现了 2 次.*逆位/);
        summaries.add(combo.summary);
    }
    assert.equal(summaries.size,6);
    assert.notDeepEqual(interpret(entry('single')),interpret({...entry('single'),cards:[down(0)]}));
});

test('physical entries reject incomplete selections, duplicates of either orientation and unknown identifiers', () => {
    assert.throws(()=>validateCards('choice',[up(0),down(0),up(1)]),/同一张/);
    for (const cards of [null,[],new Array(1),[null],[up(-1)],[up(78)],[up('0')],[{id:0,side:['up']}],
        [{id:0,side:'prototype'}],[{id:1,side:'toString'}],[up(0),up(1)]]) {
        assert.throws(()=>validateCards('single',cards));
    }
    assert.throws(()=>validateCards('constructor',[up(0)]));
    assert.doesNotThrow(()=>validateCards('time',[down(77),up(0),up(23)]));
});

test('lunar spread follows the selected calendar day in its own timezone and highlights the correct slot', () => {
    for (const [zone,day] of [['UTC',8],['Asia/Shanghai',9]]) {
        const moon = moonContext(moonMonth('2024-04',zone).days[day-1],zone);
        assert.equal(moon.date,'2024-04-0'+day);
        assert.equal(moon.zone,zone);
        assert.equal(moon.phase,'新月');
        assert.equal(moon.step,0);
    }
    const moon = moonContext({date:'2024-04-23',phase:'满月'},'UTC');
    const reading = entry('moon');
    const combo = interpret({...reading,moon});
    assert.equal(combo.prompt,deck[reading.cards[2].id].prompt);
    assert.match(combo.summary,/满月/);
    assert.throws(()=>moonContext({skipped:true},'UTC'));
});

test('AI request fits the assistant API, includes the question only on opt-in and never sends notes', () => {
    const reading = {...entry('moon'),review:'私人回顾'};
    const plain = modelPrompt(reading,false);
    assert.match(plain,/新月.*许愿/);
    assert.match(plain,/逆位/);
    assert.doesNotMatch(plain,/私人|UTC|2024/);
    assert.equal(modelPrompt(reading,true).split('私人').length,2);
    assert.ok(modelPrompt(reading,true).endsWith(reading.question));
    const longest = c=>c.name.length+Math.max(c.up.length,c.down.length);
    reading.cards = [...deck].sort((a,b)=>longest(b)-longest(a)).slice(0,4)
        .map(c=>c.up.length>c.down.length ? up(c.id) : down(c.id));
    reading.question = '问'.repeat(questionLimit);
    assert.ok(modelPrompt(reading,true).length<=500);
});

test('share preview and exported calendar omit personal content and selected lunar day', () => {
    const reading = entry('moon');
    const payload = shareReading(reading);
    assert.match(payload,/月相牌阵/);
    assert.match(payload,/逆位/);
    assert.doesNotMatch(payload,/私人|2024|UTC/);
    const ics = reviewCalendar(reading,new Date('2024-12-26T10:00:00Z'));
    assert.match(ics,/DTSTART:20250102T200000\r\n/);
    assert.match(ics,/BEGIN:VALARM\r\n/);
    assert.doesNotMatch(ics,/私人|月相牌阵|愚者|20240408|逆位/);
});

test('review opens seven calendar days later across year boundaries and leap days', () => {
    assert.equal(reviewDate('2024-02-23'),'2024-03-01');
    assert.equal(reviewDate('2024-12-26'),'2025-01-02');
    assert.throws(()=>reviewDate('2023-02-29'));
    assert.equal(reviewState(entry(),'2025-01-01'),'later');
    assert.equal(reviewState(entry(),'2025-01-02'),'due');
    assert.equal(reviewState(entry(),'2026-01-02'),'due');
    assert.equal(reviewState({...entry(),reviewed:'2025-01-03'},'2025-01-04'),'done');
});

test('journal edits preserve original cards, date, question, AI and lunar data, reject stale saves and allow removal', () => {
    const local = storage();
    const first = changeJournal(null,entry('moon'),local);
    const other = changeJournal(null,{...entry(),id:'test-2'},local);
    assert.deepEqual(readJournal(local),[other,first]);
    assert.throws(()=>changeJournal(null,first,local));
    assert.throws(()=>changeJournal(first,{...first,review:'太早',reviewed:'2024-12-27'},local));
    const edits = {note:'修改',review:'已完成',reviewed:'2025-01-02'};
    const saved = changeJournal(first,{...entry(),...edits,cards:[],question:'改写',ai:'',date:'2025-01-02'},local);
    assert.deepEqual(saved,{...first,...edits,revision:2});
    assert.throws(()=>changeJournal(first,null,local),/其他页面/);
    assert.throws(()=>changeJournal(first,first,local),/其他页面/);
    assert.deepEqual(readJournal(local),[other,saved]);
    changeJournal(other,null,local);
    changeJournal(saved,null,local);
    assert.equal(local.getItem(journalKey),null);
});

test('a saved built-in reading can acquire its first AI interpretation without changing the draw', () => {
    const local = storage();
    const original = changeJournal(null,{...entry(),ai:''},local);
    const next = changeJournal(original,{...original,ai:'新解读'},local);
    assert.deepEqual(next,{...original,ai:'新解读',revision:2});
    assert.deepEqual(readJournal(local),[next]);
});

test('invalid journal data and failed writes never get replaced with a fresh journal', () => {
    const local = storage();
    const good = {...entry(),revision:1};
    for (const value of ['[','null','{}','[null]',JSON.stringify([good,good]),
        JSON.stringify([{...good,question:'a'.repeat(121)}]),JSON.stringify([{...good,cards:[]}])]) {
        local.setItem(journalKey,value);
        assert.throws(()=>readJournal(local));
        assert.throws(()=>changeJournal(null,entry(),local));
        assert.equal(local.getItem(journalKey),value);
    }
    local.removeItem(journalKey);
    local.setItem = ()=>{throw Error('quota');};
    assert.throws(()=>changeJournal(null,entry(),local),/quota/);
    assert.deepEqual(readJournal(local),[]);
});
