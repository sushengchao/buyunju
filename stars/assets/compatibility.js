import { setupPairTools } from './pair-tools.js';
import { signs } from './zodiac-data.js';

function node(tag, content, className) {
    const element = document.createElement(tag);
    element.textContent = content;
    if (className) element.className = className;
    return element;
}

function matchCard(match, title) {
    const card = document.createElement('article');
    card.className = 'panel match-card';
    const header = document.createElement('header');
    header.append(node('h3', title));
    if (!match.disagreement) header.append(node('span', match.element, 'badge'));
    const rating = document.createElement('div');
    rating.className = 'match-rating';
    const stars = node('span', '★'.repeat(match.stars) + '☆'.repeat(5 - match.stars), 'match-stars');
    stars.setAttribute('aria-hidden', 'true');
    rating.append(stars, node('span', `${match.stars} / 5 星`), node('strong', match.label));
    card.append(header, rating);
    if (match.disagreement) {
        const reading = document.createElement('dl');
        reading.className = 'match-reading';
        for (const [label, text] of [['相处特点', match.description], ['常见分歧', match.disagreement], ['相处建议', match.tip]]) {
            const section = document.createElement('div');
            section.append(node('dt', label), node('dd', text));
            reading.append(section);
        }
        card.append(reading);
    } else {
        card.append(node('p', match.reason), node('p', match.description), node('p', `相处建议 · ${match.tip}`, 'match-tip'));
    }
    return card;
}

export function setupCompatibility(options) {
    const { byId, api, message, errorText } = options;
    const relation = byId('pair-relation');
    const tools = setupPairTools(options, () => load(true));
    const other = byId('compatibility-other');
    const submit = byId('compatibility-submit');
    let currentSign = null;
    let pending;

    for (const [code, name] of signs) other.add(new Option(name, code));

    function reset() {
        options.tasks.clear();
        byId('pair-url').hidden = true;
        pending?.abort();
        pending = null;
        submit.disabled = false;
        byId('compatibility-comparison').hidden = true;
        message('compatibility-status');
    }

    async function load(focusResult) {
        reset();
        const request = new AbortController();
        pending = request;
        const params = new URLSearchParams({ sign: currentSign, relation: relation.value });
        if (other.value) params.set('with', other.value);
        submit.disabled = true;
        message('compatibility-status', '正在生成配对建议…');
        try {
            const result = await api(`zodiac/compatibility?${params}`, { signal: request.signal });
            if (request !== pending) return;
            const entries = result.matches.map((match) => {
                const item = document.createElement('li');
                const card = matchCard(match, match.zodiacName);
                const compare = node('button', result.relationship + ' · ' + result.focus + ' ' + match.dimensions[result.focus] + ' 星 →', 'text-button');
                compare.onclick = () => { other.value = match.zodiacSign; tools.deselect(); load(true); };
                card.append(compare);
                item.append(card);
                return item;
            });
            byId('compatibility-list').replaceChildren(...entries);
            byId('compatibility-result-title').textContent = `${result.zodiacName}的推荐配对`;
            byId('compatibility-recommendations').hidden = false;
            if (result.comparison) {
                byId('compatibility-comparison-result').replaceChildren(matchCard(result.comparison,
                    `${result.zodiacName} × ${result.comparison.zodiacName}`));
                tools.display(result, params);
                const invite = new URLSearchParams(location.hash.split('?')[1]);
                options.tasks.show(result.zodiacSign, result.comparison.zodiacSign, params.get('relation'), result.relationship,
                    invite.get('with') === params.get('with') && invite.get('relation') === params.get('relation')
                        ? invite.get('task') : null);
                byId('pair-ask').onclick = () => options.assistant.open({
                    sign: result.zodiacSign, with: result.comparison.zodiacSign, relation: params.get('relation')
                });
                byId('compatibility-comparison').hidden = false;
            }
            byId('compatibility-note').textContent = result.note;
            byId('compatibility-note').hidden = false;
            message('compatibility-status');
            if (focusResult) {
                const heading = byId(result.comparison ? 'compatibility-comparison-title' : 'compatibility-result-title');
                heading.focus({ preventScroll: true });
                heading.scrollIntoView({ block: 'start' });
            }
        } catch (error) {
            if (request === pending) message('compatibility-status', errorText(error), 'error');
        } finally {
            if (request === pending) {
                pending = null;
                submit.disabled = false;
            }
        }
    }

    other.onchange = () => { tools.deselect(); reset(); };
    relation.onchange = () => load(false);
    byId('compatibility-form').addEventListener('submit', (event) => {
        event.preventDefault();
        load(true);
    });

    return {
        refresh() {
            tools.refresh(currentSign);
            options.tasks.refresh();
        },
        show(sign) {
            const query = new URLSearchParams(location.hash.split('?')[1]);
            const shared = sign && signs.has(query.get('with'));
            if (sign === currentSign && !shared) return;
            reset();
            currentSign = sign;
            tools.refresh(sign);
            other.value = shared ? query.get('with') : '';
            relation.value = shared ? query.get('relation') : 'LOVE';
            if (!relation.value) relation.value = 'LOVE';
            byId('compatibility').hidden = !sign;
            byId('compatibility-recommendations').hidden = true;
            byId('compatibility-note').hidden = true;
            byId('compatibility-own').textContent = signs.get(sign) || '';
            if (sign) load(Boolean(shared));
        }
    };
}
