import { deck, groups, shuffle } from './tarot-data.js';

// Slot order is also the order preserved in the diary, including for physical cards.
export const spreads = {
    single: {
        title:'单张牌', theme:'今日思考', slots:['今日提示'],
        intro:'带着一个小问题抽一张牌，想想今天能做的一件事。',
        example:'今天我最值得多看一眼的事情是什么？'
    },
    time: {
        title:'三张牌阵', theme:'时间脉络', slots:['过去','现在','未来'],
        intro:'回望来时的路，理清此刻的感受，再为接下来的选择留一点空间。',
        example:'最近反复困扰我的事，下一步可以怎么做？'
    },
    love: {
        title:'感情牌阵', theme:'相处与沟通', slots:['自己','对方','相处建议'],
        intro:'看见自己的需求，分清想象和事实，再找一句适合开口的话。',
        example:'我希望被理解的部分，该怎样说出来？'
    },
    choice: {
        title:'选择牌阵', theme:'两种可能', slots:['选择 A','选择 B','衡量标准'],
        intro:'心里先定好 A 和 B，分别看看两种选择，再找出真正看重的条件。',
        example:'A 是留在熟悉的环境，B 是尝试新方向。我在意什么？'
    },
    career: {
        title:'事业牌阵', theme:'工作与成长', slots:['现状','挑战','行动'],
        intro:'梳理手里的资源和卡住的地方，把目标拆成一个可以验证的小步骤。',
        example:'手头这个项目一直没进展，我可以先做什么？'
    },
    moon: {
        title:'月相牌阵', theme:'一个月亮周期', slots:['新月 · 许愿','上弦 · 行动','满月 · 回望','下弦 · 放下'],
        intro:'顺着月亮的盈亏，给一个愿望安排开始、尝试、回顾和放下的时刻。',
        example:'这个月亮周期里，哪件事值得我持续投入？'
    }
};

export const questionLimit = 120;
export const orientations = {up:'正位',down:'逆位'};
export function newDeck(reversals = true) {
    return shuffle(deck).map(card => ({id:card.id,side:reversals && Math.random() < .5 ? 'down' : 'up'}));
}

export function validateCards(kind,cards) {
    if (typeof kind !== 'string' || !Object.hasOwn(spreads,kind) || !Array.isArray(cards) ||
        cards.length !== spreads[kind].slots.length || Array.from(cards).some(row=>!row ||
            !Number.isInteger(row.id) || !deck[row.id] || typeof row.side !== 'string' || !Object.hasOwn(orientations,row.side))) {
        throw Error('请为每个牌位选择一张有效的牌和朝向。');
    }
    if (new Set(cards.map(c=>c.id)).size !== cards.length) throw Error('同一张牌不能放在两个牌位，请重新选择。');
}

export function describeCards(kind,cards) {
    validateCards(kind,cards);
    return cards.map(({id,side},i)=>{
        const card=deck[id];
        return {card,slot:spreads[kind].slots[i],side:orientations[side],meaning:card[side]};
    });
}

const lenses = ['从更长的时间看，你想保留什么原则？','如果只做一次很小的尝试，哪一步今天就能完成？',
    '留意情绪和需要，哪一件事让你感到被理解？','把已经确认的事实和自己的推测分开写下来。','先看手边可用的时间和资源，再定一个实际目标。'];

function combine(kind,keys,moon) {
    const [a,b,c,d]=keys;
    switch (kind) {
        case 'single': return '今天先留意「'+a+'」。试着用它描述眼前的一件事，看看第一反应和仔细观察之后有什么差别。';
        case 'time': return '把过去的「'+a+'」与现在的「'+b+'」放在一起看。哪些旧习惯仍在起作用？把「'+c+'」当成接下来可以尝试的方向，给自己一次小范围的试验。';
        case 'love': return '先从「'+a+'」说出自己的需要。对方位置上的「'+b+'」只是一个可以向对方求证的角度。带着「'+c+'」去听答案，可以问“这件事里，你最希望我理解什么？”';
        case 'choice': return '分别从「'+a+'」看 A，从「'+b+'」看 B。把「'+c+'」写成一条两边都适用的标准，列出各自的收获、代价，以及哪一项还缺证据。';
        case 'career': return '当前的线索是「'+a+'」，挑战落在「'+b+'」。用「'+c+'」设计一个十分钟能启动的动作，结束时检查它有没有缓解刚才的阻力。';
        case 'moon': return '从「'+a+'」定下一个愿望，把「'+b+'」变成一次尝试。用「'+c+'」回看收获，再看看哪些与「'+d+'」有关的负担可以放下。' +
            (moon ? '所选日期是'+moon.phase+'，可以先从「'+keys[moon.step]+'」这一步开始。' : '');
    }
}

export function interpret({kind,cards,moon}) {
    const rows=describeCards(kind,cards);
    const keys=rows.map((row,i)=>cards[i].side==='up' ? row.card.key : row.card.key+'的盲点');
    const reversed=cards.filter(c=>c.side==='down');
    const suits=rows.map(row=>row.card.group);
    const frequent=suits.find(group=>suits.filter(g=>g===group).length>=2);
    const pivot = kind==='moon' && moon ? moon.step : cards.length-1;
    const focus=rows[pivot].card;
    let connection='';
    if (frequent != null) connection=groups[frequent]+'出现了 '+suits.filter(g=>g===frequent).length+' 次。'+lenses[frequent];
    else if (rows.length>1) connection=lenses[focus.group];
    if (reversed.length) {
        const names = reversed.map(c=>deck[c.id].name).join('、');
        connection+=names+'处于逆位。可以想想，哪些期待给自己添了压力？';
    }
    return {summary:combine(kind,keys,moon),connection,prompt:focus.prompt};
}

export function moonContext(day,zone) {
    const step=['新月','娥眉月','上弦月','盈凸月','满月','亏凸月','下弦月','残月'].indexOf(day.phase);
    if (day.skipped || step<0) throw Error('所选日期没有可用月相。');
    return {date:day.date,zone,phase:day.phase,step:Math.floor(step/2)};
}

// This is the entire user message displayed for consent and sent to the existing public assistant endpoint.
export function modelPrompt(entry,includeQuestion) {
    const lines=describeCards(entry.kind,entry.cards).map(row=>
        row.slot+' · '+row.card.name+'（'+row.side+'）'+row.meaning);
    const prompt = ['请用塔罗意象做自我反思。结合牌位、正逆位与给定牌义，说明牌之间的联系，提出一步行动和一个反思问题。不要预言或推测他人想法。',
        spreads[entry.kind].title+(entry.moon?' · '+entry.moon.phase:''),...lines];
    if (includeQuestion && entry.question) prompt.push('我想探讨的问题　'+entry.question);
    return prompt.join('\n');
}
export function shareReading(entry) {
    return ['卜运居 · '+spreads[entry.kind].title,...describeCards(entry.kind,entry.cards).map(row=>
        row.slot+'　'+row.card.name+' · '+row.side),'仅供娱乐与自我观察。'].join('\n');
}
