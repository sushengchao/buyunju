import { cards, dailyChoices, chooseCard, album, questions, elements, personality, quizRound, quizResult } from './explore-data.js';
import { cardBack, cardFace, zodiacDial } from './explore-art.js';
import { zodiacProfiles, zodiacArtUrl } from './zodiac-data.js';
import { make, button } from './elements.js';

function art(code) {
    const img = new Image();
    img.src = zodiacArtUrl(code);
    img.alt = '';
    return img;
}
function traitIcon(item) {
    const icon = make('span', 'trait-icon ' + item.key, item.trait);
    icon.setAttribute('aria-hidden', 'true');
    return icon;
}
function heading(text) {
    const node = make('h2', '', text);
    node.tabIndex = -1;
    return node;
}
function actions(...buttons) {
    const row = make('div', 'plan-actions');
    row.append(...buttons);
    return row;
}
function metric(value, max, label) {
    const bar = make('progress');
    bar.max = max;
    bar.value = value;
    bar.setAttribute('aria-label', label);
    return bar;
}

const key = 'buyunju.explore.v1';
const levels = { basic: '入门', advanced: '进阶' };
const slots = ['弯月', '星芒', '行星'];
const dayText = date => date.replaceAll('-', '.');
function readProgress() {
    const value = JSON.parse(localStorage.getItem(key) || '{}');
    const draws = {};
    for (const [day, id] of Object.entries(value.draws || {})) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isInteger(id) && cards[id]) draws[day] = id;
    }
    const favorites = Array.isArray(value.favorites) ? value.favorites.filter(id => Number.isInteger(id) && cards[id]) : [];
    const best = {};
    for (const level of Object.keys(levels)) {
        const n = value.best?.[level];
        if (Number.isInteger(n) && n >= 0 && n <= 10) best[level] = n;
    }
    return { draws, favorites, best };
}

export function setupExplore({ byId: $, message, preview, todayIn }) {
    const stage = $('explore-stage'), note = $('explore-note');
    let progress = { draws: {}, favorites: [], best: {} };
    let temporary = false, view, day, midnight, selected, starred = false;
    let test, quiz;

    function sync() {
        if (temporary) return;
        try { progress = readProgress(); }
        catch { temporary = true; }
    }
    function save() {
        if (temporary) return;
        try { localStorage.setItem(key, JSON.stringify(progress)); }
        catch { temporary = true; }
    }
    function display(...nodes) {
        stage.replaceChildren(...nodes);
        message('explore-status', temporary ? '浏览器存储不可用，本次进度仅在当前页面保留。' : '');
    }
    function focusHeading() {
        const title = stage.querySelector('h2');
        title?.focus({ preventScroll: true });
        if (stage.getBoundingClientRect().top < $('explore-title').getBoundingClientRect().height + 28) {
            stage.scrollIntoView({ block: 'start' });
        }
    }
    function share(title, text, scope) {
        return button('分享预览 ↗', 'text-button', () => preview(title, '卜运居 · ' + title + '\n' + text, scope));
    }
    function quickLinks() {
        const row = make('div', 'fun-more');
        for (const [href, code, title, detail] of [
            ['#chart', 'GEMINI', '个人星盘', '查看太阳、月亮和上升星座。'],
            ['#moon', 'PISCES', '月相日历', '在日历上查看月亮的盈亏。'],
            ['#quiz', 'SAGITTARIUS', '星座答题', '每轮 10 题，挑战你的星座知识。']
        ]) {
            const link = make('a');
            link.href = href;
            const text = make('div');
            text.append(make('strong', '', title), make('p', 'muted', detail));
            link.append(art(code), text, make('span', '', '↗'));
            row.append(link);
        }
        return row;
    }

    function reveal(index) {
        if (todayIn() !== day) return show('#explore');
        sync();
        const draws = chooseCard(progress.draws, day, index);
        if (draws !== progress.draws) {
            progress.draws = draws;
            save();
        }
        selected = null;
        drawCards(true);
        focusHeading();
    }
    function gallery(items, active) {
        const panel = make('section', 'fun-collection');
        const head = make('div', 'sky-row');
        const filter = button('★ 只看收藏', 'text-button', () => {
            starred = !starred;
            panel.replaceWith(gallery(items, active));
            stage.querySelector('.fun-collection button').focus({ preventScroll: true });
        });
        filter.setAttribute('aria-pressed', String(starred));
        head.append(make('h3', '', '我的卡册　' + items.length + ' / ' + cards.length), filter);
        panel.append(head);
        const list = make('div', 'fun-shelf');
        for (const item of items) {
            const favorite = progress.favorites.includes(item.card.id);
            if (starred && !favorite) continue;
            const btn = button('', '', () => {
                selected = item.date === day ? null : item;
                drawCards();
                focusHeading();
            });
            btn.setAttribute('aria-pressed', String(item.card.id === active?.id));
            btn.setAttribute('aria-label', [item.card.name, item.date, favorite ? '已收藏' : ''].join(' '));
            btn.append(cardFace(item.card), make('span', '', (favorite ? '★ ' : '') + dayText(item.date)));
            list.append(btn);
        }
        panel.append(list.childElementCount ? list : make('p', 'muted', '还没有收藏。在卡片详情里点「收藏」就能保存喜欢的星卡。'));
        return panel;
    }

    function drawCards(flip = false) {
        const items = album(progress.draws);
        const card = selected?.card || cards[progress.draws[day]];
        const panel = make('section', 'fun-hero fun-cards' + (card ? ' is-open' : ''));
        const copy = make('div', 'fun-copy');
        const deck = make('div', 'fun-deck');
        const date = dayText(selected?.date || day);
        copy.append(make('p', 'fun-kicker', '✦　' + date + (selected ? '　·　往日星卡' : '　·　每日抽卡')));
        if (!card) {
            const pool = dailyChoices(items, day);
            copy.append(heading(pool.length === 1 ? '点亮最后一张星卡' : '选一张今日星卡'),
                make('p', 'fun-lead', '凭第一感觉，点开一张星卡。带走一句寄语，试试卡片上的小行动。'));
            const count = make('div', 'fun-total');
            count.append(make('span', '', '收集进度'), make('strong', '', items.length + ' / ' + cards.length));
            copy.append(count, metric(items.length, cards.length, '星卡收集进度'),
                make('p', 'muted', '每天一次，按设备当地时间零点更新。'));
            for (let i = 0; i < pool.length; i++) {
                const slot = pool.length === 1 ? 1 : i;
                const pick = button('', 'fun-pick', () => reveal(i));
                pick.setAttribute('aria-label', '抽取第 ' + (i + 1) + ' 张卡 · ' + slots[slot]);
                pick.append(cardBack(slot));
                deck.append(pick);
            }
        } else {
            const profile = zodiacProfiles.get(card.code);
            copy.append(heading(card.name + ' · ' + card.keyword),
                make('p', 'fun-series', card.series + '系列　/　' + profile.name),
                make('p', 'fun-lead', card.thought));
            const task = make('div', 'fun-task');
            task.append(make('strong', '', '今日小行动'), make('p', '', card.action));
            const saved = progress.favorites.includes(card.id);
            const favorite = button(saved ? '★ 已收藏' : '☆ 收藏', 'button button-outline', () => {
                sync();
                const ids = new Set(progress.favorites);
                if (saved) ids.delete(card.id);
                else ids.add(card.id);
                progress.favorites = [...ids];
                save();
                drawCards();
                stage.querySelector('.fun-copy [aria-pressed]').focus({ preventScroll:true });
            });
            favorite.setAttribute('aria-pressed', String(saved));
            const row = actions(favorite, share('每日星卡', card.name + ' · ' + card.keyword + '\n' + card.thought +
                '\n今日小行动　' + card.action, '仅包含这张卡的寄语和行动，不附带卡册。'));
            if (selected) row.prepend(button('回到今天', 'button button-primary', () => {
                selected = null;
                drawCards();
                focusHeading();
            }));
            copy.append(task, row);
            const face = cardFace(card);
            if (flip) face.classList.add('fun-reveal');
            deck.append(face);
        }
        panel.append(copy, deck);
        display(panel, ...(items.length ? [gallery(items, card)] : []), quickLinks());
    }

    function intro(isTest) {
        const panel = make('section', 'fun-hero');
        const copy = make('div', 'fun-copy');
        copy.append(make('p', 'fun-kicker', isTest ? '✦　8 道情境题　·　约 2 分钟' : '✦　每轮 10 题　·　不限时'),
            heading(isTest ? '做选择时，你最看重什么？' : '你有多懂十二星座？'),
            make('p', 'fun-lead', isTest ? '如果周末突然多出半天，你想出门探险，还是留在家里做饭？从日常选择中，看看你更常用到行动、规划、创意还是共情。'
                : '从星座的象征和日期开始，或直接挑战守护星、对宫与星座模式。每题都有解析，答错的题可以单独重练。'));
        if (isTest) {
            const collage = make('div', 'element-art');
            for (const element of elements) collage.append(traitIcon(element));
            copy.append(actions(button('开始测试　→', 'button button-primary', () => {
                test = { index: 0, answers: [] };
                askPersonality();
            })));
            panel.append(copy, collage);
        } else {
            const row = actions();
            for (const [level, title] of Object.entries(levels)) {
                row.append(button(title + '挑战　→', 'button ' + (level === 'basic' ? 'button-primary' : 'button-outline'),
                    () => startQuiz(level)));
            }
            const score = Object.entries(levels).map(([id, title]) => title + ' ' +
                (progress.best[id] == null ? '未挑战' : progress.best[id] + ' / 10')).join('　·　');
            copy.append(row, make('p', 'muted fun-high', '本机最佳　' + score));
            panel.append(copy, zodiacDial());
        }
        display(panel);
    }

    function questionPanel(label, index, total, text) {
        const panel = make('section', 'panel space-panel fun-question');
        const head = make('div', 'sky-row');
        head.append(make('strong', 'fun-kicker', label), make('span', 'muted', '第 ' + (index + 1) + ' / ' + total + ' 题'));
        panel.append(head, metric(index + 1, total, '答题进度'), heading(text));
        return panel;
    }
    function option(i, text, action) {
        const btn = button('', 'fun-option', action);
        const letter = make('span', '', 'ABCD'[i]);
        letter.setAttribute('aria-hidden', 'true');
        btn.append(letter, make('span', '', text));
        return btn;
    }
    function askPersonality() {
        const { index, answers } = test;
        const question = questions[index];
        const last = index === questions.length - 1;
        const panel = questionPanel('趣味性格测试', index, questions.length, question.text);
        const options = make('div', 'fun-options');
        const next = button(last ? '查看我的结果' : '下一题　→', 'button button-primary', () => {
            test.index++;
            if (last) showPortrait();
            else askPersonality();
        });
        next.disabled = answers[index] == null;
        for (let i = 0; i < elements.length; i++) {
            const value = (i + index) % 4;
            const btn = option(i, question.options[value], () => {
                answers[index] = value;
                for (const item of options.children) item.setAttribute('aria-pressed', String(item === btn));
                next.disabled = false;
            });
            btn.setAttribute('aria-pressed', String(answers[index] === value));
            options.append(btn);
        }
        const previous = button(index ? '← 上一题' : '← 返回', 'text-button', () => {
            if (index === 0) {
                test = null;
                intro(true);
                focusHeading();
            } else {
                test.index--;
                askPersonality();
            }
        });
        panel.append(options, actions(previous, next));
        display(panel);
        focusHeading();
    }
    function showPortrait() {
        const { title, reading, tip, leaders, counts } = personality(test.answers);
        const label = leaders.map(el => el.trait).join(' × ');
        const panel = make('section', 'fun-hero fun-portrait');
        const copy = make('div', 'fun-copy');
        const idea = make('div', 'fun-task');
        idea.append(make('strong', '', '下次可以试试'), make('p', '', tip));
        copy.append(make('p', 'fun-kicker', '✦　' + label), heading(title), make('p', 'fun-lead', reading), idea,
            actions(button('再测一次', 'button button-outline', () => {
                test = { index: 0, answers: [] };
                askPersonality();
            }), share('趣味性格测试', '我的选择倾向是「' + label + '」，这次的称号是「' + title + '」。\n' + reading,
                '仅包含结果与解读，不附带你的具体选项。')));
        const stats = make('div', 'element-stats');
        const icons = make('div', 'element-leaders');
        for (const item of leaders) icons.append(traitIcon(item));
        stats.append(icons, make('h3', '', '你的 ' + questions.length + ' 次选择'));
        elements.forEach((item, i) => {
            const row = make('div', item.key);
            row.append(make('span', '', item.trait), metric(counts[i], questions.length, item.trait),
                make('strong', '', counts[i] + ' 次'));
            stats.append(row);
        });
        panel.append(copy, stats);
        display(panel);
        focusHeading();
    }

    function startQuiz(level, missed) {
        quiz = { level, review: !!missed, round: missed || quizRound(level), index: 0, answers: [] };
        askQuiz();
    }
    function restartQuiz() {
        quiz = null;
        intro(false);
        focusHeading();
    }
    function askQuiz() {
        const { round, index, answers, level, review } = quiz;
        const q = round[index];
        const label = review ? '错题重练' : levels[level] + '挑战';
        const panel = questionPanel(label, index, round.length, q.text);
        const options = make('div', 'fun-options');
        const feedback = make('div', 'fun-feedback');
        feedback.setAttribute('role', 'status');
        const next = button(index + 1 === round.length ? '查看成绩' : '下一题　→', 'button button-primary', () => {
            quiz.index++;
            if (quiz.index === round.length) endQuiz();
            else askQuiz();
        });
        next.hidden = true;
        function showAnswer(answer) {
            const correct = answer === q.answer;
            Array.from(options.children).forEach((item, i) => {
                item.disabled = true;
                if (q.options[i] === q.answer) item.classList.add('right');
                else if (q.options[i] === answer) item.classList.add('wrong');
            });
            const explanation = make('div');
            explanation.append(make('strong', '', correct ? '答对了！' : '正确答案是' + q.answer),
                make('p', '', q.explanation));
            feedback.append(art(q.code), explanation);
            next.hidden = false;
        }
        q.options.forEach((text, i) => {
            options.append(option(i, text, () => {
                if (answers[index] != null) return;
                answers[index] = text;
                showAnswer(text);
                next.focus({ preventScroll: true });
                next.scrollIntoView({ block: 'nearest' });
            }));
        });
        panel.append(options, feedback, actions(button('退出本轮', 'text-button', restartQuiz), next));
        display(panel);
        if (answers[index] != null) showAnswer(answers[index]);
        focusHeading();
    }

    function endQuiz() {
        const { level, review, round, answers } = quiz;
        const { correct, missed } = quizResult(round, answers);
        const label = review ? '错题重练' : levels[level] + '挑战';
        const score = correct + ' / ' + round.length;
        if (!review && correct > (progress.best[level] ?? -1)) {
            sync();
            progress.best[level] = Math.max(correct, progress.best[level] ?? 0);
            save();
        }
        const panel = make('section', 'fun-hero fun-score');
        const copy = make('div', 'fun-copy');
        copy.append(make('p', 'fun-kicker', '✦　星座答题　·　' + label),
            heading(!missed.length ? '全部答对了！' : correct >= round.length * .7 ? '离满分又近一步' : '挑战完成'),
            make('p', 'fun-lead', '本轮答对 ' + correct + ' 题' + (missed.length ? '，还有 ' + missed.length + ' 题可以再练一次。' : '。') +
                (review ? '重练不计入最高分。' : '本机最佳 ' + progress.best[level] + ' / 10。')));
        const row = actions();
        if (missed.length) row.append(button('重练错题', 'button button-primary', () => startQuiz(level, missed)));
        row.append(button('再来一轮', 'button button-outline', () => startQuiz(level)),
            button('换个难度', 'text-button', restartQuiz),
            share('星座答题', label + ' · 我答对了 ' + score + ' 题。你也来试试吧！', '仅包含本轮模式和成绩。'));
        copy.append(row);
        const ring = make('div', 'fun-ring');
        ring.style.setProperty('--score', (correct / round.length * 100) + '%');
        ring.append(make('strong', '', score), make('small', '', '本轮答对'));
        panel.append(copy, ring);
        const list = make('details', 'panel fun-review');
        list.open = !!missed.length;
        list.append(make('summary', '', '答题回顾 · ' + round.length + ' 题'));
        round.forEach((q, i) => {
            const right = q.answer === answers[i];
            const entry = make('div', right ? 'right' : 'wrong');
            entry.append(make('strong', '', (right ? '✓ ' : '✕ ') + q.text),
                make('p', '', '你的选择　' + answers[i] + (right ? '' : '　·　正确答案　' + q.answer)),
                make('p', 'muted', q.explanation));
            list.append(entry);
        });
        display(panel, list);
        focusHeading();
    }

    function refreshDay() {
        if (view === '#explore' && todayIn() !== day) show(view);
    }
    let tarot;
    async function show(hash) {
        clearTimeout(midnight);
        view = hash;

        if (hash === '#tarot') {
            display();
            note.textContent = '正在加载牌库…';
            try {
                const { setupTarot } = await import('./tarot.js');
                if (view !== hash) return;
                tarot ??= setupTarot({ stage, note, message });
                tarot.show();
            } catch (error) {
                if (view === hash) note.textContent = '牌库加载失败，请刷新页面重试。';
                console.error(error);
            }
            return;
        }
        sync();
        if (hash === '#explore') {
            day = todayIn();
            selected = null;
            starred = false;
            const next = new Date();
            next.setHours(24, 0, 0, 0);
            midnight = setTimeout(() => show(hash), next.getTime() - Date.now() + 100);
            note.textContent = '星卡仅供娱乐。卡册和收藏保存在当前浏览器，同一设备的其他用户也能看到。';
            drawCards();
        } else if (hash === '#personality') {
            note.textContent = '每题计入一种选择倾向，次数并列时展示组合结果。答案只用于本次测试。结果仅供娱乐与自我观察。';
            if (!test) intro(true);
            else if (test.index === questions.length) showPortrait();
            else askPersonality();
        } else {
            note.textContent = '题目取自本站十二星座资料。日期题采用站内固定公历分界，守护星题采用传统对应关系。最高分保存在当前浏览器。';
            if (!quiz) intro(false);
            else if (quiz.index === quiz.round.length) endQuiz();
            else askQuiz();
        }
    }
    window.addEventListener('focus', refreshDay);
    document.addEventListener('visibilitychange', refreshDay);
    window.addEventListener('storage', event => {
        if (view && (event.key === key || event.key === null)) {
            sync();
            if (view === '#explore') {
                selected = null;
                drawCards();
            } else if (view === '#quiz' && !quiz) intro(false);
        }
    });
    function leave() {
        clearTimeout(midnight);
        view = selected = test = quiz = tarot = null;
        stage.replaceChildren();
    }
    return { show, leave, reset() {
        const page = view;
        leave();
        if (page) show(page);
    } };
}
