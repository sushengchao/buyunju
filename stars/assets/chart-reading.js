import { zodiacProfiles, zodiacArtUrl } from './zodiac-data.js';
import { degrees } from './astro-math.js';
import { drawWheel } from './chart-wheel.js';

const signs = [...zodiacProfiles.values()];
const codes = [...zodiacProfiles.keys()];
const traits = ['从小处开始，在行动中找答案','用稳定的节奏积累安全感','通过交流和提问打开思路',
    '关注情绪与归属，先找到熟悉的支点','主动表达，在回应中建立信心','理清细节，把想法落实成步骤',
    '听取不同意见，在关系中寻找平衡','深入理解动机，重视信任与承诺','走向新环境，主动拓宽眼界',
    '设立清楚的目标，耐心推进长期计划','保持独立思考，尝试不同的办法','用想象与共情理解周围的人'];
const readings = {
    Sun: [
        '有了想法就想马上动手。给自己一个可以独立尝试的小目标，看看第一步能带来什么。',
        '做出看得见、摸得着的成果，可能比一时的热闹更让你满足。给喜欢的事留一段固定时间。',
        '好奇心带你认识世界。把最近学到的事讲给别人听，也许会发现真正吸引你的问题。',
        '你可能在照顾别人和营造归属感时感到充实。也为自己保留一个不必照顾谁的晚上。',
        '当创意被看见，表达的欲望往往更强。选一件自己欣赏的作品，说说它对你的意义。',
        '你可能很享受把复杂的事理顺。试着在动手前就定下一个满意的标准。',
        '协调不同意见时，你常有发挥的空间。做决定前，也给自己的偏好留一票。',
        '比起浅尝辄止，你或许更喜欢把一个问题研究到底。留意什么值得你长期投入。',
        '换一个环境或角度，往往能唤起探索欲。下次出发前，想想最想弄明白的事。',
        '长期目标让努力有了方向。回头看看已经走过的路，给阶段性的成果也留点庆祝时间。',
        '你或许乐于挑战习惯做法。把一个与众不同的想法变成小实验，听听真实反馈。',
        '想象力和共情可能是你的表达方式。试着给一个模糊的感受找到具体的画面。'
    ],
    Moon: [
        '情绪来得快时，先给自己一点活动空间。散散步，再决定还有哪些话想说。',
        '熟悉的气味、一顿热饭或规律的作息，可能比复杂的道理更容易让你安定下来。',
        '把心里的事写下来或讲出来，可能会让纷乱的感受变得清楚。找个愿意听你慢慢说的人。',
        '熟悉的空间和可信任的人容易带来安全感。试着直接说出此刻最想得到的照顾。',
        '被认真回应对你可能很重要。告诉亲近的人，哪一句肯定让你记了很久。',
        '感到不安时，你可能想先整理手边的事。做完一件小事后，给情绪本身也留一点时间。',
        '关系里的气氛容易牵动心情。即使和别人意见不同，也可以温和地说出自己的需要。',
        '情绪深的时候，信任和隐私都很重要。给自己时间，想清楚愿意与谁分享多少。',
        '心里发闷时，换条路线或去没去过的地方，可能比原地反复琢磨更能让你舒展。',
        '有计划时容易感到踏实。把休息也写进日程，让自己偶尔可以放下责任。',
        '你或许需要先独处，才能看清自己的感受。可以提前告诉对方什么时候愿意继续聊。',
        '别人的情绪可能在你心里停留很久。留点安静时间，分清哪些感受来自自己。'
    ],
    Asc: [
        '初次见面时，你可能习惯率先开口。抛出一个具体提议，再听听对方的想法。',
        '你给人的第一印象可能是稳重、慢热。用熟悉的小事开场，让交流自然展开。',
        '轻快的提问容易成为你的开场方式。沿着对方感兴趣的细节追问，话题会更有深度。',
        '进入新环境时，你可能先观察气氛，再决定怎样靠近。一个细小的照顾就能传达善意。',
        '鲜明的表达容易让人记住你。介绍自己的兴趣后，也邀请对方说说得意的事。',
        '你可能先留意到没被解决的细节。先问对方是否需要帮忙，再分享你的观察。',
        '你可能很快找到彼此的共同点。轻松的问候之后，不妨也说说自己的真实偏好。',
        '初次相处时，你或许更愿意先听再说。适度分享一件自己的小事，能让对方更放松。',
        '新鲜事容易点燃你的热情。聊聊最近的见闻，给对方留一点接话的余地。',
        '清楚的安排可能让人觉得你很可靠。偶尔说一句轻松的话，也能拉近距离。',
        '独特的观察角度可能是你的第一张名片。把新点子和一件日常小事联系起来。',
        '你可能很快察觉周围人的感受。认真倾听时，也别忘了表达自己的边界。'
    ]
};
const houses = ['自我与外在形象','收入与个人资源','表达与学习','家庭与根基','创意与乐趣','日常与习惯',
    '伙伴与合作','共享资源与信任','远行与探索','职业与公众形象','社群与愿景','独处与内在生活'];
const interactions = {
    0: '两个主题容易一起出现，试着分辨各自的需要。', 60: '两个主题之间有合作的机会，可以主动牵线。',
    90: '两个主题可能彼此牵制，不妨先理清优先级。', 120: '两种倾向容易相互支持，可以有意识地发挥长处。',
    180: '不同的需要容易把注意力拉向两端，试着给两边都留出空间。'
};
function el(tag, text = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
}

function names(indices) {
    return indices.map(i => signs[i].name).join(' / ');
}

function describe(body) {
    const candidates = body.signs || [body.sign];
    if (candidates.length > 1) return '这一天发生换座，需要出生时刻才能进一步区分。';
    if (readings[body.id]) return readings[body.id][candidates[0]];
    return body.theme + '方面，可以试着' + traits[candidates[0]] + '。';
}

function trio(map, container) {
    const rising = map.asc == null ? null : { id:'Asc', sign: Math.floor(map.asc/30), lon: map.asc };
    for (const [title, body] of [['太阳', map.bodies[0]],['月亮', map.bodies[1]],['上升', rising]]) {
        const card = el('article');
        const index = body?.signs ? body.signs.length === 1 ? body.signs[0] : null : body?.sign;
        if (index != null) {
            const image = el('img');
            image.src = zodiacArtUrl(codes[index]);
            image.alt = '';
            card.append(image);
        }
        const h = el('h3', body ? names(body.signs || [body.sign]) : '时间不详');
        card.append(el('small', title + (body?.lon != null ? ' · ' + degrees(body.lon) : '')), h,
            el('p', body ? describe(body) : '上升点随当地时间和地点变化，补充出生时刻和坐标后可查看。'));
        container.append(card);
    }
}

export function renderChart($, map, caption, personal) {
    const partial = map.asc == null;
    const wheel = $('wheel'), insight = $('chart-insight'), main = $('chart-main'), list = $('chart-list');
    const tabs = document.querySelectorAll('#chart-data [data-layer]');
    const save = $('chart-export');
    save.hidden = !personal || partial;
    save.onclick = null;
    $('map-heading').textContent = partial ? '当天可能的落座' : personal ? '我的本命盘' : '此刻星空 · 上海';
    $('map-caption').textContent = caption;
    main.hidden = $('chart-data').hidden = !personal;
    for (const node of [main, wheel, list, insight]) node.replaceChildren();
    if (personal) trio(map, main);

    let graphic;
    function pick(i) {
        const body = map.bodies[i];
        graphic?.highlight(i);
        const title = body.name + ' · ' + names(body.signs || [body.sign]) + (partial ? '' :
            ' ' + degrees(body.lon) + ' · 第 ' + body.house + ' 宫' + (body.retrograde ? ' · 逆行' : ''));
        insight.replaceChildren(el('strong',title),el('p',describe(body) + (partial ? '' : '可结合「' + houses[body.house-1] + '」来观察。')));
    }
    if (partial) {
        const summary = el('div');
        summary.className = 'possible-signs';
        for (const body of map.bodies.slice(0,2)) {
            const item = el('section');
            item.append(el('span',body.glyph + '\uFE0E'), el('small',body.name), el('strong', names(body.signs)));
            summary.append(item);
        }
        wheel.append(summary);
        insight.textContent = '按出生地当天逐小时取样。出现两个星座时表示当天可能换座。出生时间不详，未推算上升点、宫位和相位。';
    } else {
        graphic = drawWheel(map, pick);
        wheel.append(graphic.svg);
        if (personal) save.onclick = graphic.download;
        const angles = '上升 ' + signs[Math.floor(map.asc/30)].name + ' ' + degrees(map.asc) +
            '　·　天顶 ' + signs[Math.floor(map.mc/30)].name + ' ' + degrees(map.mc);
        insight.append(el('strong',angles), el('p', '点选星体，查看落座与相关相位。蓝线表示六合或拱相，红线表示刑相或对冲。'));
    }
    function show(type) {
        for (const tab of tabs) {
            tab.hidden = partial && tab.dataset.layer !== 'bodies';
            tab.setAttribute('aria-pressed', String(tab.dataset.layer === type));
        }
        list.replaceChildren();
        function row(title, text, detail, action) {
            const item = el(action ? 'button' : 'div');
            item.append(el('strong', title), el('span',text), el('small',detail));
            if (action) item.onclick = action;
            list.append(item);
        }
        if (type === 'bodies') {
            map.bodies.forEach((body,i) => {
                const label = partial ? names(body.signs) : signs[body.sign].name + ' ' + degrees(body.lon);
                row(body.glyph + '\uFE0E  ' + body.name + (body.retrograde ? ' ℞' : ''), label,
                    partial ? describe(body) : '第 ' + body.house + ' 宫 · ' + body.theme + '  ↗', partial ? null : () => {
                        pick(i);
                        $('chart-map').scrollIntoView({block:'center'});
                    });
            });
            if (!partial) {
                for (const [name, lon, hint] of [['上升 ASC',map.asc,'东方地平线'],['天顶 MC',map.mc,'当地子午圈']]) {
                    row(name, signs[Math.floor(lon/30)].name + ' ' + degrees(lon), hint);
                }
            }
        } else if (type === 'houses') {
            houses.forEach((name,i) => {
                const occupants = map.bodies.filter(body => body.house === i+1).map(body=>body.name);
                row('第 ' + (i+1) + ' 宫', signs[(Math.floor(map.asc/30)+i)%12].name + ' · ' + name,
                    occupants.join('、') || '无星体落入');
            });
        } else {
            for (const item of map.aspects) {
                const first = map.bodies[item.a], second = map.bodies[item.b];
                row(first.name + ' · ' + second.name, item.name + ' ' + item.angle + '°　偏差 ' + item.orb.toFixed(1) + '°',
                    first.theme + '与' + second.theme + '。' + interactions[item.angle]);
            }
            if (!map.aspects.length) list.append(el('p','当前容许度内没有主要相位。'));
        }
    }
    for (const tab of tabs) tab.onclick = personal ? () => show(tab.dataset.layer) : null;
    if (personal) show('bodies');
}
