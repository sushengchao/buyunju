// 公历日期与后端 ZodiacSign 的固定分界一致，起止日期均包含。
// 特征与对宫主要参考知乎文章 https://zhuanlan.zhihu.com/p/74686165。
export const zodiacProfiles = new Map([
    ['ARIES', {
        name: '白羊座', english: 'Aries', glyph: '♈', dates: '03-21 至 04-19',
        theme: 'fire', symbol: '公羊', modality: '基本', ruler: '火星', opposite: 'LIBRA',
        summary: '白羊座的核心意象是主动开局。遇到想做的事，常能迅速投入、排除干扰，也偏好把话说得明白。决定来得很快时，可以先想想遇到阻力要怎么调整。',
        work: '碰到一直没开头的项目时，先做一个可被讨论的样稿，再约定什么时候一起看反馈。',
        relationships: '想约人见面，可以直接发出邀约，同时留出一个对方方便的备选时段。'
    }],
    ['TAURUS', {
        name: '金牛座', english: 'Taurus', glyph: '♉', dates: '04-20 至 05-20',
        theme: 'earth', symbol: '公牛', modality: '固定', ruler: '金星', opposite: 'SCORPIO',
        summary: '金牛座常从实际体验判断一件事值不值得投入，比如质感、味道，或一项技能练熟后的手感。认定目标后容易稳步积累，也可以给新做法留一次试用机会。',
        work: '遇到需要长期维护的任务，先做一份能反复使用的清单，定期删去实际用不上的步骤。',
        relationships: '用一顿饭、一段散步或一次按约赴会表达关心，同时问问对方喜欢怎样的陪伴。'
    }],
    ['GEMINI', {
        name: '双子座', english: 'Gemini', glyph: '♊', dates: '05-21 至 06-20',
        theme: 'air', symbol: '双胞胎', modality: '变动', ruler: '水星', opposite: 'SAGITTARIUS',
        summary: '双子座的意象从好奇心出发，常先听、问和收集线索，再用谈话理清思路。遇到有道理的新观点也愿意调整判断。线索太多时，选一个问题继续查下去会更有收获。',
        work: '讨论过很多方案后，把已确认的结论和仍待解决的问题各写一列，再决定今天先处理哪一项。',
        relationships: '聊到新话题时，先问对方想把现在这一段讲完，还是愿意换一个方向。'
    }],
    ['CANCER', {
        name: '巨蟹座', english: 'Cancer', glyph: '♋', dates: '06-21 至 07-22',
        theme: 'water', symbol: '螃蟹', modality: '基本', ruler: '月亮', opposite: 'CAPRICORN',
        summary: '巨蟹座的意象来自熟悉关系里的安全感，重视彼此照应，也容易记住相处中的细节。希望被关心时，可以把需要具体说出来，让照顾成为双向的事。',
        work: '团队刚经历变动时，梳理谁需要知道哪些信息，再把帮助落实到一项明确的安排。',
        relationships: '关心一个人时，可以先问对方更想被倾听，还是希望你一起想办法。'
    }],
    ['LEO', {
        name: '狮子座', english: 'Leo', glyph: '♌', dates: '07-23 至 08-22',
        theme: 'fire', symbol: '狮子', modality: '固定', ruler: '太阳', opposite: 'AQUARIUS',
        summary: '狮子座的意象强调把想法做出来、展示出来，并用热情带动周围的人。作品得到具体回应时容易更有动力；遇到反馈冷淡时，可以先问大家实际看见了什么。',
        work: '演示一个成果时，讲清它解决了什么问题，并具体说明协作者承担了哪些工作。',
        relationships: '想给人鼓励时，提到一件你亲眼看见的小事，具体的肯定比泛泛的夸奖更容易被记住。'
    }],
    ['VIRGO', {
        name: '处女座', english: 'Virgo', glyph: '♍', dates: '08-23 至 09-22',
        theme: 'earth', symbol: '少女', modality: '变动', ruler: '水星', opposite: 'PISCES',
        summary: '处女座的意象重视秩序和责任，常用细细梳理的方式让一项工作更可靠。投入到细节后，可以回到团队最初的目标，确认哪些地方值得继续打磨。',
        work: '开始修订前写下两项验收标准，达到标准后提交一版，避免一直打磨别人看不到的细节。',
        relationships: '发现一个可以改进的地方时，先确认对方是在征求建议，再给出一项具体帮忙。'
    }],
    ['LIBRA', {
        name: '天秤座', english: 'Libra', glyph: '♎', dates: '09-23 至 10-23',
        theme: 'air', symbol: '天平', modality: '基本', ruler: '金星', opposite: 'ARIES',
        summary: '天秤座常从双方的位置看问题，善于找到可协商的部分。替别人分析时容易看清取舍，轮到自己却可能反复比较。先选一条最重要的标准，决定会更清楚。',
        work: '比较两个方案时，先约定共同的评分标准，再分别讨论成本、时间和风险。',
        relationships: '遇到分歧，可以各说一件自己最在意的事，再看看哪些地方有调整空间。'
    }],
    ['SCORPIO', {
        name: '天蝎座', english: 'Scorpio', glyph: '♏', dates: '10-24 至 11-21',
        theme: 'water', symbol: '蝎子', modality: '固定', ruler: '火星', modernRuler: '冥王星', opposite: 'TAURUS',
        summary: '天蝎座的意象强调投入的深度：会耐心追索问题背后的原因，也对关系里的变化很敏锐。观察可以帮助理解对方，在信任尚浅时，最好给自己的判断留一点待验证的空间。',
        work: '处理一个反复发生的问题时，先记录每次出现的共同条件，找一个线索做小范围验证。',
        relationships: '觉得一段对话有弦外之音时，先复述自己听到的内容，让对方有机会澄清。'
    }],
    ['SAGITTARIUS', {
        name: '射手座', english: 'Sagittarius', glyph: '♐', dates: '11-22 至 12-21',
        theme: 'fire', symbol: '弓箭手', modality: '变动', ruler: '木星', opposite: 'GEMINI',
        summary: '射手座的意象把好奇心放在远处，喜欢用新经验理解更大的世界，常比落实细节更早看见方向。承诺一件事时，先确定一个具体的下一步，会让远景更容易实现。',
        work: '看到有意思的新方向时，先安排一次短试验，约定用什么结果决定继续投入。',
        relationships: '提议一次新活动时，说清所需时间和费用，让同行的人能自在地作选择。'
    }],
    ['CAPRICORN', {
        name: '摩羯座', english: 'Capricorn', glyph: '♑', dates: '12-22 至 01-19',
        theme: 'earth', symbol: '海山羊', modality: '基本', ruler: '土星', opposite: 'CANCER',
        summary: '摩羯座的意象重视成果和责任，擅长把长目标拆成阶段，一步一步兑现承诺。计划排得很满时，可以也把休息算进去，让节奏可长期维持。',
        work: '把一个跨月目标拆成本周能交付的部分，给依赖他人的步骤安排一个明确的确认时间。',
        relationships: '除了把承诺兑现，也用一句话告诉对方你为什么在意这件事。'
    }],
    ['AQUARIUS', {
        name: '水瓶座', english: 'Aquarius', glyph: '♒', dates: '01-20 至 02-18',
        theme: 'air', symbol: '持水者', modality: '固定', ruler: '土星', modernRuler: '天王星', opposite: 'LEO',
        summary: '水瓶座的意象看重独立判断，也享受和人交换新想法。与价值观不同的人合作时，可以在保留各自立场的同时，先从一个双方都愿意试的做法开始。',
        work: '提出新流程时，先邀请受影响的人做一次小范围试用，再根据反馈调整规则。',
        relationships: '需要保留一点个人空间时，清楚说出自己的安排，也给对方留一个能相聚的时间。'
    }],
    ['PISCES', {
        name: '双鱼座', english: 'Pisces', glyph: '♓', dates: '02-19 至 03-20',
        theme: 'water', symbol: '两条鱼', modality: '变动', ruler: '木星', modernRuler: '海王星', opposite: 'VIRGO',
        summary: '双鱼座的意象重视想象与换位感受，容易从他人的位置理解一段经历。愿意体谅别人时，也可以想清楚自己的边界，把好意落到一件做得到的事上。',
        work: '灵感还没有成形时，可以先画出三个小草图，再选一个解释给同事听。',
        relationships: '如果愿意出一份力，可以先说自己今天能做到什么，再问对方最需要哪一种帮助。'
    }]
]);

export const zodiacElements = { fire: '火象', earth: '土象', air: '风象', water: '水象' };
export const signs = new Map([...zodiacProfiles].map(([code, profile]) => [code, profile.name]));

export function zodiacArtUrl(code) {
    return new URL(`./zodiac/${code.toLowerCase()}.webp`, import.meta.url).href;
}
