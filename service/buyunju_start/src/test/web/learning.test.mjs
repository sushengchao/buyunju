import test from 'node:test';
import assert from 'node:assert/strict';
import { annualEntries, annualStats } from '../../../../../stars/assets/annual.js';
import { deck, groups, findCards, practice } from '../../../../../stars/assets/tarot-data.js';
import { illustration } from '../../../../../stars/assets/tarot-art.js';

test('review counts distinct days through leap day and uses only recorded mood scores', () => {
    const rows = annualEntries([
        { date:'2024-03-01', sign:'LEO', helpful:false },
        { date:'2024-02-29', sign:'LEO', note:'secret', mood:3, favorite:true },
        { date:'2024-02-28', sign:'ARIES', hasNote:true },
        { date:'2024-02-29', sign:'ARIES', mood:5, helpful:true },
        { date:'2024-03-02', sign:'ARIES', favorite:true },
        { date:'2024-03-03', sign:'LEO', mood:1 }
    ], 2024, '2024-12-31');
    assert.ok(rows.every(row => !('note' in row)));
    const stats = annualStats(rows);
    assert.equal(stats.days.length,4);
    assert.equal(stats.best,3);
    assert.equal(stats.start,'2024-02-28');
    assert.equal(stats.end,'2024-03-01');
    assert.equal(stats.notes,2);
    assert.equal(stats.favorites,2);
    assert.equal(stats.feedback,2);
    assert.equal(stats.helpful,1);
    assert.equal(stats.months.length,12);
    assert.equal(stats.months[0].average,null);
    assert.equal(stats.months[1].count,2);
    assert.equal(stats.months[1].average,'4.0');
    assert.equal(stats.months[2].count,2);
    assert.equal(stats.average,'3.0');
    assert.deepEqual(stats.histogram,[1,0,1,0,1]);
    const sign = annualStats(rows,'LEO');
    assert.equal(sign.days.length,3);
    assert.equal(sign.best,2);
    assert.equal(sign.average,'2.0');
    assert.equal(sign.helpful,0);
});

test('review discards invalid, empty and future entries and deduplicates dates per sign', () => {
    const entry = { date:'2023-02-28', sign:'LEO', mood:2 };
    const rows = annualEntries([null, {}, ...['2023-02-29','2023-04-31','2023-12-31','2022-12-31','2024-01-01',
        '2023-13-01','2023-2-2'].map(date => ({...entry,date})), { ...entry,sign:'INVALID' },
        { ...entry, date:'2023-01-01', mood:0, note:'  ' }, { ...entry, mood:6, helpful:'false' },
        entry,{ ...entry,mood:4 }],2023,'2023-06-30');
    assert.equal(rows.length,1);
    assert.equal(annualStats(rows).average,'4.0');
    assert.equal(annualStats(rows,'ARIES').samples,0);
});

test('favorites stay accessible without inventing a journal, streak or mood', () => {
    const only = annualEntries([{ date:'2024-08-01', sign:'LEO', favorite:true }],2024,'2024-08-01');
    const stats = annualStats(only);
    assert.equal(stats.favorites,1);
    assert.equal(stats.months[7].rows.length,1);
    assert.equal(stats.months[7].count,0);
    assert.equal(stats.days.length,0);
    assert.equal(stats.average,null);
    assert.equal(stats.best,0);
    assert.equal(annualStats([]).months.length,12);
});

test('all 78 cards have stable IDs, distinct names, artwork and both orientations', () => {
    assert.equal(deck.length,78);
    assert.equal(new Set(deck.map(c => c.name)).size,78);
    assert.deepEqual(groups.map((_,i) => deck.filter(c => c.group === i).length),[22,14,14,14,14]);
    deck.forEach((c,i) => {
        assert.equal(c.id,i);
        assert.ok(c.name && c.key && c.prompt && c.up && c.down && c.up !== c.down);
        const svg = decodeURIComponent(illustration(c));
        assert.ok(svg.startsWith('data:image/svg+xml') && svg.includes(c.name));
        assert.doesNotMatch(svg,/undefined|NaN/);
    });
    assert.equal(new Set(deck.map(illustration)).size,78);
});

test('library filters intersect status, group and text without changing progress', () => {
    const progress = { learned:new Set([0,1]), favorites:new Set([0,22]), mistakes:new Set([1]) };
    const search = (filter,group=null,query='') => findCards({filter,group,query},progress);
    assert.deepEqual(search('favorites',0),[deck[0]]);
    assert.deepEqual(search('mistakes'),[deck[1]]);
    assert.deepEqual(search('learned',null,' 愚者 '),[deck[0]]);
    assert.equal(search('unread').length,76);
    assert.equal(search('unread',0).length,20);
    assert.equal(search('all',2,'星币国王').length,0);
    assert.deepEqual(search('all',4,'星币国王'),[deck.at(-1)]);
    assert.ok(search('all',0,deck[0].down).includes(deck[0]));
    assert.equal(progress.learned.size,2);
});

test('practice uses at most five distinct matched cards with one correct same-suit option', () => {
    assert.deepEqual(practice([]),[]);
    for (const c of deck) {
        const round = practice([{...c}]);
        assert.equal(round.length,1);
        const {card,side,options} = round[0];
        assert.equal(card.id,c.id);
        assert.equal(options.length,4);
        assert.equal(new Set(options).size,4);
        assert.equal(options.filter(value => value === c[side]).length,1);
        assert.ok(options.every(value => deck.some(other => other.group === c.group && other[side] === value)));
    }
    const source = deck.filter(c => c.group === 2);
    const round = practice(source);
    assert.equal(round.length,5);
    assert.equal(new Set(round.map(q => q.card)).size,5);
    assert.ok(round.every(q => source.includes(q.card)));
});

