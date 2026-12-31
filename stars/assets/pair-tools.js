import { signs } from './zodiac-data.js';

function poster(title, result) {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 1280;
    const ctx = canvas.getContext('2d');
    const bg = ctx.createLinearGradient(0, 0, 960, 1280);
    bg.addColorStop(0, '#231734');
    bg.addColorStop(1, '#674780');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 960, 1280);
    ctx.strokeStyle = '#e8c899';
    ctx.strokeRect(38, 38, 884, 1204);
    ctx.textAlign = 'center';
    function line(text, y, size, color = '#ffefd6') {
        ctx.font = size + 'px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = color;
        ctx.fillText(text, 480, y, 795);
    }
    const pair = result.comparison;
    line('✦   卜 运 居    /    ' + result.relationship + '配对   ✦', 145, 34);
    line(title, 292, 76);
    line('★'.repeat(pair.stars) + '☆'.repeat(5 - pair.stars), 390, 50, '#edc17b');
    line(pair.label, 465, 40);
    Object.entries(pair.dimensions).forEach(([key, value], i) =>
        line(key + '     ' + '★'.repeat(value) + '☆'.repeat(5 - value), 585 + i * 70, 35));
    line('相处建议  ·  ' + result.focus, 935, 36, '#edc17b');
    const lines = pair.tip.match(/.{1,23}/gu) || [];
    lines.forEach((text, i) => line(text, 1005 + i * 47, 32));
    line('星座解读仅供娱乐与交流', 1190, 25);
    const link = document.createElement('a');
    link.download = title + '.png';
    link.href = canvas.toDataURL();
    link.click();
}

export function setupPairTools({ byId: $, api, message, errorText, getToken, openLogin, onUnauthorized }, compare) {
    const list = $('contacts'), name = $('contact-name'), other = $('compatibility-other');
    const relation = $('pair-relation'), remove = $('remove-contact');
    let contacts = [], request;
    function deselect() {
        list.value = name.value = '';
        remove.disabled = true;
        message('contact-status');
    }
    function render(rows) {
        contacts = rows;
        list.replaceChildren(new Option('常用对象', ''));
        for (const item of rows) list.add(new Option(item.name + ' · ' + signs.get(item.sign), item.id));
        deselect();
    }
    async function sync(method = 'GET') {
        const token = getToken();
        if (!token) return openLogin();
        const id = list.value;
        if (method === 'PUT' && (!other.value || !name.value.trim())) {
            return message('contact-status', '请选择对方星座并填写称呼。', 'error');
        }
        if (method === 'DELETE' && !confirm('删除所选常用对象？')) return;
        request?.abort();
        const controller = request = new AbortController();
        const body = method === 'PUT' ? { name: name.value.trim(), sign: other.value, relation: relation.value } : undefined;
        try {
            const rows = await api('me/contacts' + (method === 'DELETE' ? '/' + id : ''),
                { method, token, body, signal: controller.signal });
            if (controller.signal.aborted) return;
            render(rows || contacts.filter(item => item.id !== id));
            if (method !== 'GET') message('contact-status', method === 'PUT' ? '已保存到常用对象。' : '已删除。');
        } catch (error) {
            if (controller.signal.aborted) return;
            if (error.status === 401 || error.status === 203) onUnauthorized();
            message('contact-status', errorText(error), 'error');
        }
    }
    list.onchange = () => {
        const item = contacts.find(c => c.id === list.value);
        if (!item) return deselect();
        other.value = item.sign;
        relation.value = item.relation;
        name.value = item.name;
        remove.disabled = false;
        compare();
    };
    $('save-contact').onclick = () => sync('PUT');
    remove.onclick = () => sync('DELETE');
    return {
        deselect,
        refresh(sign) {
            request?.abort();
            render([]);
            list.hidden = name.hidden = remove.hidden = !getToken();
            $('save-contact').textContent = getToken() ? '保存对象' : '登录保存常用对象';
            if (sign && getToken()) sync();
        },
        display(result, params) {
            const pair = result.comparison;
            const title = result.zodiacName + ' × ' + pair.zodiacName;
            $('compatibility-comparison-title').textContent = result.relationship + '配对 · 重点看' + result.focus;
            const card = $('compatibility-comparison-result').firstElementChild;
            const ratings = document.createElement('div');
            ratings.className = 'pair-ratings';
            for (const [label, value] of Object.entries(pair.dimensions)) {
                const cell = document.createElement('span');
                cell.textContent = label + ' ' + '★'.repeat(value) + '☆'.repeat(5 - value);
                if (label === result.focus) cell.className = 'focus';
                ratings.append(cell);
            }
            card.querySelector('.match-reading').before(ratings);
            for (const text of ['给你 · ' + pair.yourAdvice, '给对方 · ' + pair.theirAdvice, pair.reason, pair.strengths + result.scoring]) {
                const p = document.createElement('p');
                p.textContent = text;
                card.append(p);
            }
            $('pair-poster').onclick = () => poster(title, result);
            $('pair-share').onclick = async () => {
                const url = new URL(location.pathname, location.origin);
                url.hash = 'daily?' + params;
                try {
                    if (navigator.share) return await navigator.share({ title, url: url.href });
                    await navigator.clipboard.writeText(url.href);
                    message('compatibility-status', '已复制配对链接。');
                } catch (error) {
                    if (error.name === 'AbortError') return;
                    const input = $('pair-url');
                    input.value = url.href;
                    input.hidden = false;
                    input.select();
                }
            };
        }
    };
}
