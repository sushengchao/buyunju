import { zodiacProfiles, zodiacElements } from './zodiac-data.js';

// Saved draws reference stable card numbers. Keep the two series in this order.
export const cards = [
    ['ARIES', '初燃', '勇气', '第一步可以很小，小到不必等准备好。', '给最想做的事留五分钟，先做一份粗糙的开头。'],
    ['TAURUS', '麦穗', '积累', '昨天练过的手艺，今天还在你的指尖。', '翻出上周的作品，只挑一个地方再打磨一次。'],
    ['GEMINI', '来信', '好奇', '一句好问题，可能换来一个没听过的故事。', '问一位朋友，最近有什么小事让你笑了很久？'],
    ['CANCER', '暖巢', '归属', '熟悉的角落，也能容得下今天的新心情。', '在常坐的位置放一件你看了会开心的小东西。'],
    ['LEO', '金冠', '表达', '认真做过的事，值得你亲口说一说。', '向一个信任的人展示最近的成果，说说最满意的细节。'],
    ['VIRGO', '刻度', '清晰', '把终点描述清楚，路上就少一次犹豫。', '给今天的头号任务写一句「做到这里就算完成」。'],
    ['LIBRA', '和弦', '协作', '两个人的节拍，可以从一次小小的配合开始。', '和搭档各说一件自己方便接手的事，再分一次工。'],
    ['SCORPIO', '深泉', '专注', '安静待上一会儿，细节会慢慢浮出来。', '关掉无关页面，给一个没想通的问题留十分钟。'],
    ['SAGITTARIUS', '远帆', '探索', '一条没走过的小路，也算一次出发。', '选一个好奇的地方，找出那里最吸引你的一个角落。'],
    ['CAPRICORN', '山径', '耐心', '山顶还在云里，脚下这一级台阶已经很清楚。', '把一个月的计划拆小，圈出明天之前能完成的一步。'],
    ['AQUARIUS', '新轨', '灵感', '熟悉的事换个顺序，可能会露出新的入口。', '试着用画图代替文字，向自己解释一个点子。'],
    ['PISCES', '潮音', '想象', '一个刚冒头的念头，也值得一页空白。', '随手记下今天最想留住的一种声音、一种颜色。'],
    ['ARIES', '余烬', '节奏', '收一收脚步，明天重新起跑时会更从容。', '给今天定一个收尾时间，把没做完的事写到明天。'],
    ['TAURUS', '晚庭', '安定', '当你放慢一点，熟悉的味道也有层次。', '放下手机，仔细尝一尝今天第一口喜欢的食物。'],
    ['GEMINI', '双星', '倾听', '有些话，留出一小段安静才听得完整。', '下次想接话时稍等两秒，听听对方还有什么想说。'],
    ['CANCER', '月港', '照顾', '照顾别人的同时，你也可以说出自己的需要。', '把一句「都行」换成一个具体又真实的偏好。'],
    ['LEO', '夜灯', '欣赏', '你注意到的那一点好，或许对方自己都没发现。', '想一件别人为你做过的小事，说清它帮到了哪里。'],
    ['VIRGO', '留白', '松弛', '空出一格，才有地方安放临时的好天气。', '把一项可做可不做的安排从今天的清单里划掉。'],
    ['LIBRA', '静衡', '取舍', '面对两个喜欢的选择，你最想留下哪种感受？', '写下此刻最在乎的一条标准，再看一次备选项。'],
    ['SCORPIO', '潜影', '觉察', '把猜测和亲眼见到的事分开，心里会更有底。', '选一件在意的事，写下你知道的和还想确认的。'],
    ['SAGITTARIUS', '星图', '方向', '回头看看走过的路，常会认出自己的方向。', '翻一张旧照片，想想当时哪份热情你还想保留。'],
    ['CAPRICORN', '雪峰', '回望', '走到这里，你已经跨过了不少当初觉得难的地方。', '列出三件现在做起来比去年更顺手的事。'],
    ['AQUARIUS', '极光', '不同', '你习以为常的独特视角，也许正是别人想听的。', '给最近的一次讨论补充一个不同角度的例子。'],
    ['PISCES', '浮岛', '边界', '你能理解别人的心情，也能为自己留一块安静的地方。', '留十分钟不回消息，去做一件只有自己喜欢的事。']
].map(([code, name, keyword, thought, action], id) => ({
    code, name, keyword, thought, action, id, series: id < 12 ? '晨光' : '月夜'
}));

export function album(draws) {
    // Only the most recent appearance of each card is shown. Sort at most 24 dates.
    const latest = new Map();
    for (const [date, id] of Object.entries(draws)) {
        if (Number.isInteger(id) && cards[id] && date > (latest.get(id) || '')) latest.set(id, date);
    }
    return Array.from(latest, ([id, date]) => ({ date, card: cards[id] }))
        .sort((a, b) => b.date.localeCompare(a.date));
}

function shuffle(values, random = Math.random) {
    const items = [...values];
    for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
}

export function dailyChoices(items, day) {
    const collected = new Set(items.map(entry => entry.card.id));
    const unseen = cards.filter(card => !collected.has(card.id));
    const pool = unseen.length ? unseen : cards.filter(card => card.id !== items[0].card.id);
    // Keep the same arrangement when a visitor reloads before choosing a card.
    let seed = Date.parse(day) / 86400000;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    return shuffle(pool, random).slice(0, 3).map(card => card.id);
}

export function chooseCard(draws, day, index) {
    if (cards[draws[day]]) return draws;
    const id = dailyChoices(album(draws), day)[index];
    if (id == null) throw new RangeError('这张卡已经换了位置，请重新选择。');
    return { ...draws, [day]: id };
}

export const elements = [
    { key: 'fire', name: '火象', trait: '行动', code: 'ARIES' },
    { key: 'earth', name: '土象', trait: '规划', code: 'TAURUS' },
    { key: 'air', name: '风象', trait: '创意', code: 'GEMINI' },
    { key: 'water', name: '水象', trait: '共情', code: 'PISCES' }
];

// Values follow element order. The UI rotates their positions between questions.
export const questions = [
    ['周末突然空出一个下午，你最想怎么过？', '带上钥匙就出门，去没逛过的街区', '做一道收藏了很久的菜', '翻翻近期展览，找一点新灵感', '找个舒服的地方，和想念的人聊聊天'],
    ['朋友说想一起办一场小型聚会，你会先做什么？', '在群里发出第一轮邀请', '对一遍人数、时间和预算', '想个大家一听就想来的主题', '问问新朋友喜欢怎样的气氛'],
    ['准备学一项新技能，你通常从哪里开始？', '跟着示范直接试一次', '挑一套循序渐进的入门课程', '看不同人的做法，拼出自己的版本', '找个喜欢的老师或搭子一起练'],
    ['原定的旅行计划遇上大雨，你的第一反应是？', '就近找个室内场馆，马上出发', '查好交通和开放时间再调整', '把今天改成一场雨天摄影挑战', '看看同行的人想休息还是继续玩'],
    ['读完一本喜欢的书，你会怎么推荐？', '挑最精彩的一段当场读给朋友听', '写一份简短的阅读路线', '把书里的世界和另一部作品连起来讲', '说一说哪个角色最让你牵挂'],
    ['给自己布置一个小角落，你最想放什么？', '伸手就能用的运动或创作装备', '能把东西分门别类的收纳架', '随时可以贴灵感碎片的软木板', '柔软的靠垫和一盏暖灯'],
    ['团队卡在一道难题上，你愿意接下哪件事？', '先做个简单样品让大家试试', '把已知条件和缺口一项项列出来', '换个问法，看看能否绕开难点', '听听每个人的顾虑，找出共同点'],
    ['回想一次很棒的经历，什么最让你回味？', '鼓起勇气跨出第一步的瞬间', '看着计划一点点变成现实', '路上碰到的意外发现', '和身边人会心一笑的默契']
].map(([text, ...options]) => ({ text, options }));

const portraits = {
    '0': ['追光先锋', '你常常愿意先动手，在尝试中找到方向。遇到大家都在观望的时候，你的一小步很容易带动全场。', '出发前，给同行的人留一句「你准备好了吗？」'],
    '1': ['星图绘制师', '你喜欢把想法拆成看得见的步骤。别人还在想终点时，你已经留意到路上哪里需要补给。', '给下一份计划留半小时，装下意外的好点子。'],
    '2': ['云端漫游者', '你擅长在不相干的事物之间找到联系，一段闲聊也能变成创意的起点。', '从收藏夹里选一个灵感，给它做个能看见的雏形。'],
    '3': ['潮汐倾听者', '你容易记住别人说话时的细节，也很在意相处的气氛。有人找你聊天，也许只是想被认真听见。', '下次安排聚会，先说出一个你自己也想去的地方。'],
    '01': ['筑梦领航员', '你愿意带头出发，也会替计划搭好台阶。在需要把讨论变成实际成果时，你的优势特别明显。', '把下一次尝试拆成两步，完成第一步就找个人试用。'],
    '02': ['彗星发明家', '新点子让你兴奋，你也乐意亲手验证它。别人眼里的临时变化，常是你发挥创意的机会。', '在切换到下一个灵感前，给手上的实验写一句结论。'],
    '03': ['暖阳同行者', '你常把关心变成一个具体行动。察觉到气氛变化时，你可能是第一个走过去打招呼的人。', '动手帮忙前，先问一句对方更希望你怎么陪伴。'],
    '12': ['轨道设计师', '你享受新鲜的想法，也在意它能不能落地。你很适合把一场热闹的讨论变成清晰的路线图。', '试着把熟悉的流程缩短一步，看看能省下什么。'],
    '13': ['月湾守护者', '你善于把细心藏进日常安排里。一次恰好的提醒、一份提前备好的东西，都能让身边的人感到踏实。', '也替自己预约一段不会被打扰的时间。'],
    '23': ['星海叙事者', '你会留意言语背后的感受，也喜欢换个角度讲故事。你的一个比喻，可能让复杂的心事变得容易说出口。', '问问朋友，你说的画面和对方心里的像不像。'],
    '0123': ['四季旅行家', '这次你在四种做法之间切换得很均衡。不同的场合会让你想尝试不同的角色。', '下次面对选择，留意自己最享受哪一种角色。']
};

export function personality(answers) {
    const counts = [0, 0, 0, 0];
    if (answers.length !== questions.length) throw new RangeError('请答完所有问题。');
    for (const value of answers) {
        if (!Number.isInteger(value) || !elements[value]) throw new RangeError('选项无效。');
        counts[value]++;
    }
    const top = Math.max(...counts);
    const indices = counts.flatMap((n, i) => n === top ? [i] : []);
    const [title, reading, tip] = portraits[indices.join('')];
    return { title, reading, tip, counts, leaders: indices.map(i => elements[i]) };
}

const profiles = [...zodiacProfiles.values()];
const allNames = profiles.map(p => p.name);
const basic = [
    p => [p.name + '属于哪一象？', zodiacElements[p.theme], Object.values(zodiacElements),
        zodiacElements[p.theme] + '星座包括' + profiles.filter(s => s.theme === p.theme).map(s => s.name).join('、') + '。'],
    p => ['哪个星座以「' + p.symbol + '」为象征？', p.name, allNames,
        p.name + '的象征是' + p.symbol + '，符号为 ' + p.glyph + '。'],
    p => ['按站内公历分界，' + p.dates + ' 对应哪个星座？', p.name, allNames,
        p.name + '的固定日期范围为 ' + p.dates + '，包含首尾两天。'],
    p => ['英文名 ' + p.english + ' 对应哪个星座？', p.name, allNames,
        p.english + ' 是' + p.name + '的英文名，它的象征是' + p.symbol + '。']
];
const advanced = [
    p => [p.name + '的对宫是哪一个？', zodiacProfiles.get(p.opposite).name, allNames,
        p.name + '和' + zodiacProfiles.get(p.opposite).name + '在黄道上相隔六个星座，互为对宫。'],
    p => [p.name + '的传统守护星是哪一颗？', p.ruler, profiles.map(s => s.ruler),
        p.name + '的传统守护星是' + p.ruler + (p.modernRuler ? '，现代占星也会提到' + p.modernRuler : '') + '。'],
    p => ['哪个星座同时属于' + zodiacElements[p.theme] + '与' + p.modality + '星座？', p.name, allNames,
        p.name + '属于' + zodiacElements[p.theme] + '，按模式划分为' + p.modality + '星座。']
];

export function quizRound(level) {
    const types = level === 'advanced' ? advanced : basic;
    const order = shuffle(types);
    return shuffle(zodiacProfiles.keys()).slice(0, 10).map((code, i) => {
        const [text, answer, pool, explanation] = order[i % order.length](zodiacProfiles.get(code));
        const others = shuffle(new Set(pool)).filter(value => value !== answer).slice(0, 3);
        return { code, text, answer, options: shuffle([answer, ...others]), explanation };
    });
}

export function quizResult(round, answers) {
    const missed = round.filter((q, i) => answers[i] !== q.answer);
    return { correct: round.length - missed.length, missed };
}
