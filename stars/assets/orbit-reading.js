import { make, button } from './elements.js';
import { describe } from './chart-reading.js';
import { crossAspects } from './astro-events.js';
import { orbitWheel, signs, position, aspectColor } from './orbit-wheel.js';
import { aspects } from './astro-math.js';

const advice = {
    0:'两个主题靠得很近。先各写一句自己的期待，找出重合的部分。',
    60:'试试把两件小事连起来，让一边的经验帮上另一边的忙。',
    90:'当两种需求同时出现，先排个顺序，给暂时搁下的那件事留出时间。',
    120:'从已经顺手的一件事出发，看看其中哪种做法可以再次使用。',
    180:'给两种不同的立场都留一点空间，想想哪些事可以轮流决定。'
};
const pairAdvice = {
    0:'相近的表达可能让彼此感觉熟悉。先听完对方的想法，再说说自己的理解。',
    60:'找一件可以互相搭把手的事，先问问对方希望得到怎样的支持。',
    90:'如果两边节奏不一样，可以各说一个底线，再商量能调整的部分。',
    120:'从一次配合顺畅的经历聊起，说说当时对方做了什么让你觉得舒服。',
    180:'先交换立场复述对方的需要，让对方有机会补充，再商量折中办法。'
};

export const signRange = body => (body.signs || [body.sign]).map(i=>signs[i]).join(' / ');
const orbText = pair => '偏差 '+pair.orb.toFixed(2)+'°';
function detail(left,right,pair,transit) {
    const link = pair.name+' · '+pair.angle+'°　'+orbText(pair);
    const message = transit ? '把「'+right.theme+'」和「'+left.theme+'」放在一起考虑。' :
        'A 的「'+left.theme+'」与 B 的「'+right.theme+'」可以成为一个话题。';
    return [link,message+(transit ? advice : pairAdvice)[pair.angle]];
}

// A single interactive wheel serves both a daily snapshot and a synastry chart.
export function comparison({inner,outer,transit,heading,controls,caption,event}) {
    const personal = inner.length>0;
    const labels = transit ? [personal?'本命':'','行运'] : ['A','B'];
    const rows = personal ? crossAspects(inner,outer,transit ? 3 : Infinity) : aspects(outer);
    const left = personal ? inner : outer;
    const rowTitle = row => (personal ? labels[0]+' ' : '') + left[row.a].name+'　'+row.name+'　'+
        (personal ? labels[1]+' ' : '')+outer[row.b].name;
    const hero = make('section','orbit-hero panel');
    const info = make('div','orbit-info');
    const copy = make('div','orbit-focus');
    copy.setAttribute('aria-live','polite');
    const menu = make('div','orbit-aspects');
    const picks = [];
    const wheel = orbitWheel(inner, outer, rows, labels, select);
    const update = pair=>picks.forEach((pick,i)=>pick.setAttribute('aria-pressed',String(rows[i]===pair)));
    function showPair(pair) {
        wheel.highlight(null,null,pair);
        update(pair);
        const a=left[pair.a], b=outer[pair.b];
        const [label,reading]=detail(a,b,pair,transit);
        const meta = make('span','orbit-kicker',label);
        meta.style.color=aspectColor(pair.angle);
        copy.replaceChildren(meta,make('h3','',rowTitle(pair)),make('p','orbit-sub',position(a)+'　·　'+position(b)),
            make('p','orbit-prose',reading));
    }
    function select(ring,i) {
        update(null);
        const body=(ring ? outer : left)[i];
        wheel.highlight(ring,i);
        const name=labels[ring]+' '+body.name+(body.retrograde?' · 逆行':'');
        copy.replaceChildren(make('span','orbit-kicker',body.theme),make('h3','',name+'　'+signRange(body)),
            make('p','orbit-sub',position(body)),make('p','orbit-prose',describe(body)));
        if (!personal) {
            const related=rows.filter(row=>row.a===i || row.b===i);
            copy.append(make('p','orbit-sub',related.map(rowTitle).join('　·　') || '当前没有主要相位'));
        }
    }
    for (const row of rows) {
        const pick=button('','orbit-aspect',()=>showPair(row));
        const symbol=make('span','',row.angle+'°');
        symbol.style.color=aspectColor(row.angle);
        pick.append(symbol,make('strong','',rowTitle(row)),make('small','',orbText(row)));
        menu.append(pick);
        picks.push(pick);
    }
    info.append(make('p','orbit-kicker',caption),make('h2','',heading));
    if (controls) info.append(controls);
    info.append(copy);
    const head=make('div','sky-row');
    head.append(make('h3','',(personal?'跨盘相位':'星体相位')+' · '+rows.length),
        make('small','muted',personal && transit?'容许度 3°':'按角度偏差排序'));
    info.append(head,menu);
    if (event && event.type!=='aspect') select(1,event.i);
    else if (rows.length) showPair(rows.find(r=>r.a===event?.a && r.b===event?.i) || rows[0]);
    else {
        select(1,0);
        menu.append(make('p','muted','当前范围内没有主要相位，点选星盘中的星体查看落座。'));
    }
    hero.append(wheel.art,info);
    return {hero,rows};
}

const topics = [
    [1,'情绪需求','当我情绪低落时，什么样的陪伴会让我感觉安心？'],
    [2,'沟通方式','重要的事，我们想当面聊，还是先各自写下来？'],
    [4,'相处差异','如果一个人想马上动手，另一个人想再等等，怎么安排比较舒服？']
];
const speech = [
    '倾向先表达想法，再补细节','喜欢留一点时间把话想清楚','边聊边整理思路',
    '在熟悉的氛围里更容易说出感受','愿意用故事和例子表达','习惯先弄清细节和步骤',
    '愿意听完两边的看法再回应','重视话背后的动机和信任','倾向先聊方向和可能性',
    '偏好明确目标和下一步','喜欢从不同角度追问','常借助画面和感受表达'
];
const pace = [
    '想从小事立刻开始','更愿意按稳定的节奏推进','喜欢保留多种做法','习惯先照顾好熟悉的人和事',
    '愿意主动带头','在意准备和细节','做决定前想先对齐双方意见','倾向集中力量处理关键问题',
    '喜欢边尝试边调整方向','更习惯按计划分步推进','需要自主安排的空间','行动节奏容易随感受变化'
];

export function relationshipNotes(a,b,rows) {
    const grid=make('div','orbit-notes');
    for (const [i,title,question] of topics) {
        const section=make('article','panel space-panel');
        section.append(make('span','orbit-kicker',a.bodies[i].glyph+'　'+a.bodies[i].name),make('h2','',title));
        for (const [k,sky] of [a,b].entries()) {
            const body=sky.bodies[i];
            const sign=body.sign ?? body.signs[0];
            const sentence=body.signs?.length>1 ? '当天发生换座，出生时间不详，暂不判断。' :
                i===1 ? describe(body) : (i===2 ? speech : pace)[sign]+'。';
            const line=make('p','orbit-prose');
            line.append(make('strong','',(k?'B':'A')+' · '+signRange(body)+'　'),sentence);
            section.append(line);
        }
        const connected=rows.find(r=>r.a===i && r.b===i) || rows.find(r=>r.a===i || r.b===i);
        if (connected) {
            const x=a.bodies[connected.a],y=b.bodies[connected.b];
            section.append(make('p','orbit-sub','A '+x.name+'与 B '+y.name+'形成'+connected.name+'。'+pairAdvice[connected.angle]));
        }
        section.append(make('blockquote','',question));
        grid.append(section);
    }
    return grid;
}
