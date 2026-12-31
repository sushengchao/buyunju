import { deck, groups, themes, findCards, practice } from './tarot-data.js';
import { illustration } from './tarot-art.js';
import { make, button } from './elements.js';

const key = 'buyunju.tarot.v1';
const pageSize = 12;
const states = { all:'全部状态', unread:'未学习', learned:'已学习', favorites:'我的收藏', mistakes:'错题' };
const sides = { up:'正位', down:'逆位' };

function readProgress(data) {
    const valid = id => Number.isInteger(id) && !!deck[id];
    const ids = values => new Set(Array.isArray(values) ? values.filter(valid) : []);
    return { last:valid(data?.last) ? data.last : 0, learned:ids(data?.learned),
        favorites:ids(data?.favorites), mistakes:ids(data?.mistakes) };
}
function image(card) {
    const img = make('img');
    img.alt = '';
    img.src = illustration(card);
    return img;
}
function picker(label, items, value, change) {
    const select = make('select');
    select.setAttribute('aria-label',label);
    for (const [id, name] of items) select.add(new Option(name, id));
    select.value = value;
    select.onchange = () => change(select.value);
    return select;
}
function guide() {
    const guide = make('details','tarot-guide');
    guide.append(make('summary','','入门指南 · 怎样读一张牌？'),
        make('p','','先看图，试着用一个词描述它，再读关键词和正位。切换到逆位，想想同一种特质发挥过头或受到阻碍时会怎样。'),
        make('p','','大阿尔卡那有 22 张，从愚者到世界，围绕人生主题与转折。小阿尔卡那分四组，每组从一到十，加上侍从、骑士、王后和国王。'));
    const suits = make('div');
    groups.slice(1).forEach((group,i) => suits.append(make('span','',group + ' · ' + themes[i+1])));
    guide.append(suits,make('p','','从下方牌库选一个牌组，读完标为已学，再用练习检验记忆。答错的牌会放入「错题」，下次答对后自动移出。'));
    return guide;
}

export function setupTarot({ stage, note, message }) {
    let progress, temporary = false, page = 0, side = 'up';
    const scope = { group:null, filter:'all', query:'' };
    const matches = () => findCards(scope,progress);
    function warn() {
        temporary = true;
        message('explore-status','无法保存到浏览器，本次学习进度仅在当前页面保留。');
    }
    function save() {
        if (temporary) return;
        try {
            const {last, learned, favorites, mistakes} = progress;
            localStorage.setItem(key, JSON.stringify({last, learned:[...learned], favorites:[...favorites], mistakes:[...mistakes]}));
        } catch { warn(); }
    }
    function focus() {
        const title = stage.querySelector('h2');
        title.tabIndex = -1;
        title.focus({preventScroll:true});
        if (stage.getBoundingClientRect().top < 60) stage.scrollIntoView({block:'start'});
    }

    function study() {
        const hero = make('section','panel tarot-hero');
        const library = make('section','panel space-panel tarot-library');
        const heading = make('div','sky-row');
        const start = button('','button button-primary', () => run(practice(matches())));
        const count = make('span','muted');
        count.setAttribute('role','status');
        const filters = make('div','tarot-filters');
        const grid = make('div','tarot-grid');
        const pager = make('div','tarot-pages');
        const search = make('input');
        search.type = 'search';
        search.placeholder = '搜索牌名、关键词或牌义';
        search.setAttribute('aria-label','搜索塔罗牌');
        search.value = scope.query;
        search.oninput = () => filter({query:search.value});
        const group = picker('牌组',[['','全部牌组'],...groups.entries()],scope.group ?? '',
            value => filter({group:value === '' ? null : Number(value)}));
        const state = picker('学习状态',Object.entries(states),scope.filter, value => filter({filter:value}));
        filters.append(search, group, state);
        const label = make('h2','','塔罗牌库 ');
        label.append(count);
        heading.append(label,start);
        library.append(heading, filters, grid, pager);
        stage.replaceChildren(hero,guide(),library);

        function filter(next) {
            Object.assign(scope,next);
            page = 0;
            const cards = matches();
            if (cards.length && !cards.includes(deck[progress.last])) {
                progress.last = cards[0].id;
                side = 'up';
            }
            refresh(cards);
        }
        function choose(card) {
            progress.last = card.id;
            side = 'up';
            save();
            page = Math.floor(matches().indexOf(card)/pageSize);
            refresh();
            focus();
        }
        function toggle(field) {
            const list = progress[field], id = progress.last;
            if (list.has(id)) list.delete(id);
            else list.add(id);
            save();
            refresh();
            hero.querySelector('.' + field).focus({preventScroll:true});
        }
        function present(cards) {
            const card = deck[progress.last], index = cards.indexOf(card);
            const viz = make('div','tarot-viz');
            const img = image(card);
            const move = step => {
                const target = index < 0 ? (step > 0 ? 0 : cards.length-1) : (index + step + cards.length) % cards.length;
                choose(cards[target]);
            };
            const prev = button('‹','',() => move(-1)), next = button('›','',() => move(1));
            prev.setAttribute('aria-label','上一张牌');
            next.setAttribute('aria-label','下一张牌');
            prev.disabled = next.disabled = !cards.length || (cards.length === 1 && index === 0);
            viz.append(prev,img,next);
            const copy = make('div','tarot-copy');
            const title = make('h2','',card.name);
            title.append(make('span','',card.key));
            const tabs = make('div','sky-pills');
            const reading = make('p','tarot-reading');
            reading.setAttribute('aria-live','polite');
            function orient(value) {
                side = value;
                img.classList.toggle('reversed',side === 'down');
                reading.textContent = card[side];
                for (const node of tabs.children) node.setAttribute('aria-pressed', String(node.textContent === sides[side]));
            }
            for (const [value, label] of Object.entries(sides)) tabs.append(button(label,'',() => orient(value)));
            orient(side);
            const question = make('p','tarot-prompt');
            question.append(make('strong','','✧　想一想　'),card.prompt);
            const actions = make('div','plan-actions');
            const learned = progress.learned.has(card.id), favorite = progress.favorites.has(card.id);
            const mark = button(learned ? '✓ 已学习' : '标为已学','button button-primary learned',() => toggle('learned'));
            const star = button(favorite ? '★ 已收藏' : '☆ 收藏','button button-outline favorites',() => toggle('favorites'));
            mark.setAttribute('aria-pressed', String(learned));
            star.setAttribute('aria-pressed', String(favorite));
            const meter = make('progress');
            meter.max = deck.length;
            meter.value = progress.learned.size;
            meter.setAttribute('aria-label','学习进度');
            const status = make('div','tarot-total');
            status.append(make('span','','已学 ' + progress.learned.size + ' / ' + deck.length), meter);
            actions.append(mark, star, status);
            copy.append(make('p','fun-kicker','✦　' + groups[card.group] + '　·　' + themes[card.group]),
                title, tabs, reading, question, actions);
            hero.replaceChildren(viz,copy);
        }
        function refresh(cards = matches()) {
            const pages = Math.ceil(cards.length/pageSize);
            page = Math.max(0,Math.min(page,pages-1));
            present(cards);
            start.disabled = !cards.length;
            start.textContent = cards.length ? '开始练习 · ' + Math.min(5,cards.length) + ' 题' : '开始练习';
            count.textContent = cards.length + ' 张';
            grid.replaceChildren();
            if (!cards.length) {
                const clear = button('查看全部','text-button',() => {
                    search.value = '';
                    group.value = '';
                    state.value = 'all';
                    filter({group:null,filter:'all',query:''});
                });
                grid.append(make('p','muted','当前筛选下没有牌。'),clear);
            }
            for (const card of cards.slice(page*pageSize,(page+1)*pageSize)) {
                const btn = button('','',() => choose(card));
                btn.setAttribute('aria-pressed',String(card.id === progress.last));
                btn.append(image(card),make('strong','',card.name));
                const flags = [progress.learned.has(card.id) ? '已学' : '', progress.favorites.has(card.id) ? '★' : '',
                    progress.mistakes.has(card.id) ? '错题' : ''].filter(Boolean);
                btn.append(make('span','',flags.join(' · ') || card.key));
                grid.append(btn);
            }
            function turn(delta) {
                page += delta;
                refresh();
                library.scrollIntoView({block:'start'});
                const target = delta > 0 ? pager.lastElementChild : pager.firstElementChild;
                (target.disabled ? pager.querySelector('button:enabled') : target)?.focus({preventScroll:true});
            }
            const back = button('上一页','text-button',() => turn(-1));
            const more = button('下一页','text-button',() => turn(1));
            back.disabled = page === 0;
            more.disabled = page >= pages-1;
            pager.hidden = pages < 2;
            pager.replaceChildren(back,make('span','', (page+1) + ' / ' + pages),more);
        }
        const cards = matches();
        page = Math.floor(cards.indexOf(deck[progress.last])/pageSize);
        refresh(cards);
    }

    function backToStudy() { study(); focus(); }
    function run(questions) {
        const missed = [];
        const exit = button('返回牌库','text-button',backToStudy);
        function ask(index) {
            const {card, side, options} = questions[index];
            const panel = make('section','panel space-panel fun-question');
            const head = make('div','sky-row');
            head.append(make('p','fun-kicker','牌义练习　' + (index+1) + ' / ' + questions.length),exit);
            const meter = make('progress');
            meter.max = questions.length;
            meter.value = index;
            meter.setAttribute('aria-label','练习进度');
            const list = make('div','fun-options');
            const feedback = make('div','fun-feedback');
            feedback.setAttribute('role','status');
            const footer = make('div','plan-actions');
            const last = index+1 === questions.length;
            const next = button(last ? '查看结果' : '下一题 →','button button-primary',() => last ? finish() : ask(index+1));
            next.disabled = true;
            footer.append(next);
            options.forEach((text,i) => {
                const choice = button('','fun-option',() => {
                    const correct = text === card[side];
                    if (correct) progress.mistakes.delete(card.id);
                    else {
                        missed.push(card);
                        progress.mistakes.add(card.id);
                        choice.classList.add('wrong');
                    }
                    save();
                    for (const [j,btn] of [...list.children].entries()) {
                        btn.disabled = true;
                        if (options[j] === card[side]) btn.classList.add('right');
                    }
                    meter.value = index+1;
                    const result = make('div');
                    result.append(make('strong','', (correct ? '答对了' : '已加入错题') + ' · ' + card.key),
                        make('p','',sides[side] + '　' + card[side]));
                    feedback.append(result);
                    next.disabled = false;
                    next.focus({preventScroll:true});
                });
                choice.append(make('span','',String.fromCharCode(65+i)),make('span','',text));
                list.append(choice);
            });
            panel.append(head,meter,make('h2','','「' + card.name + '」的' + sides[side] + '，对应哪种解读？'),list,feedback,footer);
            stage.replaceChildren(panel);
            focus();
        }
        function finish() {
            const panel = make('section','panel space-panel fun-question');
            const footer = make('div','plan-actions');
            const retry = button(missed.length ? '重练本轮错题' : '再练一轮','button button-primary',
                () => run(practice(missed.length ? missed : questions.map(q => q.card))));
            footer.append(retry,exit);
            panel.append(make('p','fun-kicker','✦　本轮完成'),make('h2','','答对 ' + (questions.length-missed.length) + ' / ' + questions.length + ' 题'),
                make('p','muted',missed.length ? '再温习一下 ' + missed.map(c => c.name).join('、') + '。' : '全部答对了，可以换个牌组继续学习。'),footer);
            stage.replaceChildren(panel);
            focus();
        }
        ask(0);
    }
    function show() {
        if (!temporary) {
            try { progress = readProgress(JSON.parse(localStorage.getItem(key) || '{}')); }
            catch { progress = readProgress(); warn(); }
        } else warn();
        note.textContent = '本站原创图示与牌义供文化学习和自我观察，不作预测。进度、收藏和错题仅存于当前浏览器，同一设备的其他用户也能看到。';
        study();
    }
    return { show };
}
