import test from 'node:test';
import assert from 'node:assert/strict';
import { cards, dailyChoices, chooseCard, album, questions, elements, personality,
    quizRound, quizResult } from '../../../../../stars/assets/explore-data.js';
import { zodiacProfiles } from '../../../../../stars/assets/zodiac-data.js';

test('daily draw is stable across refresh and completes the collection before repeating', () => {
    assert.equal(cards.length, 24);
    assert.equal(new Set(cards.map(card => card.name)).size, 24);
    for (const code of zodiacProfiles.keys()) {
        assert.equal(cards.filter(card => card.code === code).length, 2);
    }
    let draws = {};
    for (let i = 0; i < cards.length; i++) {
        const day = new Date(Date.UTC(2024, 1, 28 + i)).toISOString().slice(0, 10);
        const choices = dailyChoices(album(draws), day);
        assert.deepEqual(dailyChoices(album({ ...draws }), day), choices);
        assert.equal(new Set(choices).size, Math.min(3, cards.length - i));
        const slot = i % choices.length;
        draws = chooseCard(draws, day, slot);
        assert.equal(draws[day], choices[slot]);
        assert.deepEqual(chooseCard(draws, day, (i + 1) % 3), draws);
    }
    assert.equal(album(draws).length, 24);
    const next = chooseCard(draws, '2024-03-23', 0);
    assert.notEqual(next['2024-03-23'], draws['2024-03-22']);
    assert.equal(album(next).length, 24);
    assert.equal(album(next)[0].date, '2024-03-23');
});

test('album keeps the newest date per card even with unordered and invalid entries', () => {
    const draws = { '2024-06-01': 3, '2025-04-09': 0, '2023-12-01': 0, '2025-04-10': 83, '2025-04-08': 3 };
    assert.deepEqual(album(draws), [
        { date: '2025-04-09', card: cards[0] },
        { date: '2025-04-08', card: cards[3] }
    ]);
});

test('personality results use all choices, including two-way and four-way ties', () => {
    assert.equal(questions.length, 8);
    for (const question of questions) {
        assert.equal(new Set(question.options).size, 4);
        assert.ok(question.options.every(Boolean));
    }
    const names = new Set();
    for (let i = 0; i < 4; i++) {
        const answers = Array(8).fill(i);
        const result = personality(answers);
        names.add(result.title);
        assert.equal(result.counts[i], 8);
        assert.equal(result.leaders[0], elements[i]);
        for (let j = 0; j < i; j++) {
            const tie = answers.slice().fill(j, 4);
            const mixed = personality(tie);
            assert.equal(mixed.leaders.length, 2);
            assert.deepEqual(mixed, personality(tie.reverse()));
            names.add(mixed.title);
        }
    }
    names.add(personality([0,1,2,3,0,1,2,3]).title);
    assert.equal(names.size, 11);
    assert.throws(() => personality([1, 2]));
});

test('both zodiac rounds have ten distinct signs and one valid answer per question', () => {
    for (const level of ['basic','advanced']) {
        for (let i = 0; i < 40; i++) {
            const round = quizRound(level);
            assert.equal(round.length, 10);
            assert.equal(new Set(round.map(q => q.code)).size, 10);
            assert.equal(new Set(round.map(q => q.text)).size, 10);
            for (const q of round) {
                assert.equal(new Set(q.options).size, 4);
                assert.ok(q.options.every(Boolean) && q.options.includes(q.answer));
                assert.ok(q.explanation.includes(q.answer));
            }
        }
    }
});

test('wrong answers can be retried on their own without changing the original score', () => {
    const round = quizRound('advanced');
    const answers = round.map(q => q.answer);
    answers[4] = round[4].options.find(option => option !== answers[4]);
    const result = quizResult(round, answers);
    assert.equal(result.correct, 9);
    assert.deepEqual(result.missed, [round[4]]);
    assert.equal(quizResult(result.missed, [round[4].answer]).correct, 1);
    assert.equal(result.correct, 9);
});

