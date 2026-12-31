import { make, button } from './elements.js';
import { deck, groups } from './tarot-data.js';
import { cardBack } from './explore-art.js';
import { spreads, describeCards, newDeck, orientations, questionLimit, moonContext, validateCards } from './spread-data.js';
import { face, renderJournal, renderReading } from './spread-reading.js';

const primary = 'button button-primary';
const outline = 'button button-outline';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const emptyFilters = () => ({kind:'', state:'', query:'', date:''});

function moonLabel(moon) {
    const label = make('div','spread-luna');
    label.append(make('span','',moon.date + '　' + moon.phase),make('span','',moon.zone));
    return label;
}

const motifs = {
    single:'M16 2Q18 14 29 16Q18 18 16 30Q14 18 3 16Q14 14 16 2Z M24 3V9M21 6H27',
    time:'M10 6H22V26H10Z M7 9L2 10L6 27L10 26 M25 9L30 10L26 27L22 26 M16 12L19 16L16 20L13 16Z',
    love:'M16 28L5 17C-4 6 10 0 16 10C22 0 36 6 27 17Z M16 13V21M12 17H20',
    choice:'M16 29V21L5 10M5 17V10H12 M16 21L27 10M20 10H27V17 M16 2L19 6L16 10L13 6Z',
    career:'M4 23L13 14L18 19L29 6M20 6H29V15 M4 28H29 M6 4V10M3 7H9',
    moon:'M15 3A13 13 0 1 0 29 18A11 11 0 0 1 15 3Z M24 2Q25 7 29 8Q25 9 24 14Q23 9 19 8Q23 7 24 2Z'
};
function glyph(id) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 32 32');
    svg.setAttribute('class','spread-glyph');
    svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',motifs[id]);
    svg.append(path);
    return svg;
}

function gallery(kind) {
    const {slots} = spreads[kind];
    const art = make('div','spread-gallery');
    art.setAttribute('aria-hidden','true');
    const fan = make('div','spread-fan');
    slots.forEach((slot, i) => {
        const img = cardBack((i+1) % 3);
        const offset = i - (slots.length-1)/2;
        img.style.setProperty('--tilt', offset*14+'deg');
        img.style.setProperty('--drop', Math.abs(offset)*10+'%');
        fan.append(img);
    });
    const path = make('div','spread-path');
    for (const slot of slots) path.append(make('span','',slot));
    art.append(fan, path);
    return art;
}

function placeCard(label, name, placeholder) {
    const select = make('select');
    select.name = name;
    select.setAttribute('aria-label', label);
    if (placeholder) {
        select.add(new Option(placeholder, ''));
        groups.forEach((title,index) => {
            const set = make('optgroup');
            set.label = title;
            deck.filter(c=>c.group === index).forEach(c=>set.append(new Option(c.name,c.id)));
            select.append(set);
        });
    } else {
        Object.entries(orientations).forEach(([key,title])=>select.add(new Option(title,key)));
    }
    return select;
}

function manualForm(kind, done) {
    const form = make('div', 'spread-manual');
    const status = make('p','message');
    status.setAttribute('role','status');
    status.dataset.kind = 'error';
    status.hidden = true;
    const fields = spreads[kind].slots.map((slot,i) => {
        const item = make('div', 'spread-manual-slot');
        const pic = make('div','spread-thumb');
        const selected = placeCard(slot + '牌名','card-'+i, '选择一张牌');
        const side = placeCard(slot + '朝向','side-'+i);
        const read = () => ({id:selected.value === '' ? null : Number(selected.value), side:side.value});
        function update() {
            status.hidden = true;
            pic.replaceChildren(selected.value === '' ? cardBack(1) : face(read()));
        }
        selected.onchange = side.onchange = update;
        update();
        item.append(pic,make('strong','',slot),selected,side);
        form.append(item);
        return read;
    });
    const submit = button('查看组合解读', primary, () => {
        const cards = fields.map(read=>read());
        try { validateCards(kind,cards); }
        catch (error) {
            status.hidden = false;
            status.textContent = error.message;
            return;
        }
        done(cards);
    });
    form.append(status, submit);
    return form;
}

function pickCards(host, kind, reversals, done, signal) {
    const slots = spreads[kind].slots;
    const picked = [];
    let page = 0;
    let cards;
    const pageSize = 13;
    const status = make('p','spread-step');
    status.setAttribute('role','status');
    const rack = make('div','spread-rack');
    const rail = make('div','spread-rail');
    const actions = make('div','plan-actions');
    const previous = button('‹ 上一组', 'text-button', ()=> { page--; update(); });
    const next = button('下一组 ›', 'text-button', ()=> { page++; update(); });
    const counter = make('span','muted');
    const nav = make('div','spread-pages');
    nav.append(previous,counter,next);
    const undo = button('撤销上一张', 'text-button', ()=> { picked.pop(); update(); });
    const auto = button('自动补齐', primary, () => {
        // The deck is already shuffled. Take the first unselected positions in order.
        for (let i=0; picked.length<slots.length; i++) if (!picked.includes(i)) picked.push(i);
        update();
    });
    const begin = button('开始翻牌', primary, ()=>done(picked.map(i=>cards[i])));
    const shuffle = button('重新洗牌', outline, mix);
    actions.append(auto,begin,undo,shuffle);
    host.append(status,rack,rail,nav,actions);

    function update() {
        const ready = picked.length === slots.length;
        status.textContent = ready ? '已选齐 ' + picked.length + ' 张牌，准备翻开。' :
            '已选 ' + picked.length + ' / ' + slots.length + '　为「' + slots[picked.length] + '」选一张牌';
        rack.replaceChildren(...slots.map((slot,i)=>{
            const item = make('div', picked[i] != null ? 'filled' : i === picked.length ? 'choosing' : '');
            item.append(picked[i] != null ? cardBack(1) : make('span','', String(i+1).padStart(2,'0')), make('strong','',slot));
            return item;
        }));
        auto.hidden = ready;
        undo.disabled = !picked.length;
        begin.hidden = !ready;
        previous.disabled = !page;
        next.disabled = (page+1)*pageSize >= cards.length;
        counter.textContent = (page+1) + ' / ' + Math.ceil(cards.length/pageSize);
        rail.replaceChildren(...cards.slice(page*pageSize,(page+1)*pageSize).map((_,i)=>{
            const index = page*pageSize + i;
            const place = picked.indexOf(index);
            const pick = button('', 'spread-pick', () => {
                if (pick.disabled || signal.aborted) return;
                picked.push(index);
                update();
                const target = picked.length === slots.length ? begin : rail.querySelector('button:enabled');
                (target || next).focus({preventScroll:true});
            });
            pick.setAttribute('aria-label', place < 0 ? '选择第 '+(index+1)+' 张牌' : '已选给'+slots[place]);
            pick.append(cardBack(1));
            pick.disabled = ready || place >= 0;
            if (place >= 0) pick.append(make('span','', '✓ ' + (place+1)));
            return pick;
        }));
    }
    function mix() {
        cards = newDeck(reversals);
        picked.length = page = 0;
        update();
        status.textContent = '正在洗牌…';
        host.classList.add('mixing');
        rail.inert = nav.inert = actions.inert = true;
        const timer = setTimeout(()=>{
            if (signal.aborted) return;
            host.classList.remove('mixing');
            rail.inert = nav.inert = actions.inert = false;
            update();
        },reduced() ? 0 : 850);
        signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
    }
    mix();
}

function reveal(host, entry, animate, ready, signal) {
    const rows = describeCards(entry.kind, entry.cards);
    const layout = make('div', 'spread-cards');
    layout.style.setProperty('--slots', rows.length);
    const all = button('全部翻开', primary, () => {
        all.disabled = true;
        flips.forEach((flip,i)=>setTimeout(flip, reduced() ? 0 : i*150));
    });
    let visible = 0;
    const flips = rows.map(({slot,card,side,meaning},i)=>{
        const col = make('div', 'spread-position');
        const caption = make('strong',entry.moon?.step === i ? 'active' : '',slot);
        const tile = button('', 'spread-turn', flip);
        tile.setAttribute('aria-label', '翻开「'+slot+'」的牌');
        const inner = make('span','spread-sides');
        inner.append(cardBack(1),face(entry.cards[i]));
        tile.append(inner);
        const hint = make('p','muted','点击翻开');
        col.append(caption,tile,hint);
        layout.append(col);
        function flip() {
            if (tile.disabled || signal.aborted) return;
            tile.disabled = true;
            tile.classList.add('turned');
            tile.setAttribute('aria-label', slot + ' · ' + card.name + ' · ' + side);
            const name = make('h3','',card.name);
            name.append(make('small',entry.cards[i].side,side));
            hint.replaceWith(name,make('p','spread-meaning',meaning));
            if (++visible === rows.length) {
                all.remove();
                if (!animate || reduced()) ready();
                else setTimeout(()=>{ if (!signal.aborted) ready(); },530);
            }
        }
        return flip;
    });
    host.append(layout);
    if (animate) host.append(all);
    else flips.forEach(flip=>flip());
}

export function setupSpreads({byId, api, message, preview, todayIn, assistant, getZone}) {
    const stage = byId('spread-stage');
    let kind = 'time', question = '', reversals = true, selection, moon, session;
    let filters = emptyFilters();
    const inJournal = () => location.hash === '#tarot-journal';

    function leave() {
        session?.abort();
        stage.replaceChildren();
        message('spread-status');
    }
    function start(scroll = true) {
        leave();
        session = new AbortController();
        if (scroll) {
            stage.tabIndex = -1;
            stage.focus({preventScroll:true});
            const {signal} = session;
            requestAnimationFrame(()=>{ if (!signal.aborted) stage.scrollIntoView({block:'start'}); });
        }
        return session.signal;
    }
    function choose(scroll = true) {
        const signal = start(scroll);
        moon = null;
        const menu = make('div','spread-menu');
        menu.setAttribute('role','group');
        menu.setAttribute('aria-label','选择牌阵');
        Object.entries(spreads).forEach(([id, item])=>{
            const tile = button('', 'spread-type', ()=>{
                if (kind === id) return;
                kind = id;
                choose(false);
                stage.querySelector('[aria-pressed=true]').focus({preventScroll:true});
            });
            tile.append(glyph(id),make('strong','',item.title),make('small','',item.slots.length+' 张'));
            tile.setAttribute('aria-pressed',String(kind === id));
            menu.append(tile);
        });

        const def = spreads[kind];
        const hero = make('section','panel spread-hero');
        const copy = make('div','spread-copy');
        const kicker = make('p','spread-kicker', '✦　' + def.theme + '　/　' + def.slots.length + ' 张');
        const path = def.slots.map(slot=>slot.split(' · ')[0]).join(' · ');
        copy.append(kicker,make('h2','',def.title),make('p','spread-mobile-slots',path),make('p','spread-intro',def.intro));
        const prompt = make('div','sky-row');
        const label = make('label','','带着什么问题来？（选填）');
        const input = make('textarea');
        Object.assign(input,{id:'spread-question',maxLength:questionLimit,rows:2,placeholder:def.example,value:question});
        input.oninput = () => { question = input.value; };
        label.htmlFor = input.id;
        prompt.append(label,button('用示例','text-button',()=>{
            input.value = question = def.example;
            input.focus();
        }));
        const check = make('label','spread-check');
        const down = make('input');
        down.type = 'checkbox';
        down.checked = reversals;
        down.onchange = () => { reversals = down.checked; };
        check.append(down,'在线抽牌包含逆位');
        const actions = make('div','plan-actions');
        const deal = button('开始洗牌　✧',primary,()=>draw('virtual'));
        const manual = button('录入实体牌',outline,()=>draw('manual'));
        actions.append(deal,manual);
        copy.append(prompt,input,check,actions);
        hero.append(copy, gallery(kind));
        stage.append(menu,hero);
        if (kind === 'moon') {
            deal.disabled = manual.disabled = true;
            const zone = selection?.zone || getZone();
            const day = selection?.date || todayIn(zone);
            import('./astro-math.js').then(({moonMonth})=>{
                if (signal.aborted) return;
                moon = moonContext(moonMonth(day.slice(0,7),zone).days[Number(day.slice(-2))-1],zone);
                const lunar = moonLabel(moon);
                const calendar = make('a','text-button','换日期 ↗');
                calendar.href = '#moon';
                lunar.append(calendar);
                prompt.before(lunar);
                deal.disabled = manual.disabled = false;
            }).catch(()=>{
                if (!signal.aborted) message('spread-status','无法取得月相，请去月相日历选择其他日期。','error');
            });
        }
    }

    function frame(entry, action) {
        const panel = make('section', 'panel spread-table');
        const row = make('div','sky-row');
        row.append(make('h2','',spreads[entry.kind].title), action);
        panel.append(row);
        if (entry.revision) panel.append(make('p','muted',entry.date + '　·　' + (entry.method==='manual' ? '实体牌' : '在线抽牌')));
        if (entry.moon) panel.append(moonLabel(entry.moon));
        if (entry.question) panel.append(make('p','spread-prose',entry.question));
        stage.append(panel);
        return panel;
    }
    function draw(method) {
        const signal = start();
        const data = {kind,question:question.trim(),moon,method};
        const panel = frame(data,button('← 更换牌阵','text-button',()=>choose()));
        function done(cards) {
            const id = crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
            open({...data, cards, id, date:todayIn(), action:'', note:'', review:'', reviewed:null, ai:''});
        }
        if (method === 'manual') {
            panel.append(make('p','spread-step','按抽牌顺序录入牌名和正逆位'), manualForm(kind,done));
        } else pickCards(panel,kind,reversals,done,signal);
    }
    function list(scroll = true) {
        start(scroll);
        renderJournal(stage,{open,todayIn},filters);
    }
    function open(entry, confirmation) {
        const signal = start(!confirmation);
        const journal = inJournal();
        const back = button(journal ? '← 返回日记列表' : '重新抽牌', 'text-button', ()=>{
            if (journal) list();
            else if (entry.revision || confirm('重新抽牌会放弃未保存的牌阵和感受，继续吗？')) {
                question = '';
                choose();
            }
        });
        const panel = frame(entry, back);
        reveal(panel,entry,!entry.revision && entry.method === 'virtual', ()=>{
            renderReading(stage,entry,{signal,api,assistant,todayIn,preview,saved:open,removed:()=>{
                if (journal) list();
                else { question = ''; choose(); }
                message('spread-status','已删除本机日记。','success');
            }});
            if (confirmation) {
                const editor = stage.querySelector('.spread-editor');
                const notice = make('div','spread-saved',confirmation);
                notice.setAttribute('role','status');
                const go = make('a','text-button','查看塔罗日记 ↗');
                go.href = '#tarot-journal';
                if (journal) notice.append(button('返回日记列表','text-button',()=>list()));
                else notice.append(go);
                editor.prepend(notice);
                editor.scrollIntoView({block:'nearest'});
            }
        },signal);
    }
    function show(hash, selected) {
        if (hash === '#tarot-journal') {
            filters = emptyFilters();
            list(false);
        } else {
            selection = selected;
            if (selection) kind = 'moon';
            question = '';
            choose(false);
        }
    }
    function reset() {
        leave();
        selection = moon = null;
        question = '';
        filters = emptyFilters();
        kind = 'time';
        reversals = true;
    }
    return {show, leave, reset};
}
