const birthdayReadings = {
    1: ['主动', '把一件拖延的事拆成第一步，今天由你来发起。'],
    2: ['协作', '和同伴各说一个需要，再定一个双方都能做到的安排。'],
    3: ['表达', '用几句话、一张图或一段语音分享最近一个想法。'],
    4: ['秩序', '给手头的任务排个顺序，先完成最明确的一项。'],
    5: ['探索', '为一个新想法留出十分钟，试过之后再决定要不要继续。'],
    6: ['照顾', '主动问候一个在意的人，也给自己留一点休息时间。'],
    7: ['观察', '找一段安静的时间，写下一个问题和你目前掌握的线索。'],
    8: ['执行', '挑一个目标，写下完成标准和一个可检验的进度点。'],
    9: ['整理', '选一件已经告一段落的事，记录收获并安排收尾。']
};

const bloodReadings = {
    A: ['民间血型文化常用「细心、有条理」来描绘 A 型。', '合作时可以先约定分工和截止时间，也给临时调整留一点余地。'],
    B: ['民间血型文化常用「随性、爱尝试」来描绘 B 型。', '有新想法时，可以先问问同伴是否也愿意尝试，再一起安排时间。'],
    O: ['民间血型文化常用「直率、行动积极」来描绘 O 型。', '给出意见之前，可以先复述对方的想法，让彼此都有表达的机会。'],
    AB: ['民间血型文化常用「善于观察、重视独处」来描绘 AB 型。', '需要独处或思考时，可以说清预计何时回复，减少对方的猜测。']
};

function calculateBirthdayPassword(birthday) {
    let digits = birthday.replaceAll('-', '').split('').map(Number);
    const steps = [];
    while (digits.length > 1) {
        const sum = digits.reduce((total, digit) => total + digit, 0);
        steps.push(digits.join(' + ') + ' = ' + sum);
        digits = String(sum).split('').map(Number);
    }
    return { number: digits[0], calculation: steps.join(' → ') };
}

export function setupTools({ byId }) {
    const birthday = byId('password-birth');
    const birthdayResult = byId('password-result');
    birthday.addEventListener('input', () => { birthdayResult.hidden = true; });
    byId('password-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const { number, calculation } = calculateBirthdayPassword(birthday.value);
        const [theme, prompt] = birthdayReadings[number];
        const title = byId('password-result-title');
        title.textContent = `生日密码 ${number}`;
        byId('password-calculation').textContent = calculation;
        byId('password-description').textContent = `这个数字对应的主题是「${theme}」。`;
        byId('password-prompt').textContent = prompt;
        birthdayResult.hidden = false;
        title.focus();
    });

    const bloodType = byId('blood-type');
    const bloodResult = byId('blood-result');
    bloodType.addEventListener('change', () => { bloodResult.hidden = true; });
    byId('blood-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const [description, prompt] = bloodReadings[bloodType.value];
        const title = byId('blood-result-title');
        title.textContent = `${bloodType.value} 型血`;
        byId('blood-description').textContent = description;
        byId('blood-prompt').textContent = prompt;
        bloodResult.hidden = false;
        title.focus();
    });
}
