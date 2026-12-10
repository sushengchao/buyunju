import { signs } from './daily.js';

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
    header.append(node('h3', title), node('span', match.element, 'badge'));
    const rating = document.createElement('div');
    rating.className = 'match-rating';
    const stars = node('span', '★'.repeat(match.stars) + '☆'.repeat(5 - match.stars), 'match-stars');
    stars.setAttribute('aria-hidden', 'true');
    rating.append(stars, node('span', `${match.stars} / 5 星`), node('strong', match.label));
    card.append(header, rating, node('p', match.reason), node('p', match.description), node('p', `相处建议 · ${match.tip}`, 'match-tip'));
    return card;
}

export function setupCompatibility({ byId, api, message, errorText, onSign }) {
    const mine = byId('compatibility-own');
    const other = byId('compatibility-other');
    const submit = byId('compatibility-submit');
    const useProfile = byId('compatibility-use-profile');
    let profileSign;
    let usingProfile = false;
    let pending;

    for (const [code, name] of signs) {
        mine.add(new Option(name, code));
        other.add(new Option(name, code));
    }

    function reset() {
        pending?.abort();
        pending = null;
        submit.disabled = false;
        byId('compatibility-empty').hidden = false;
        for (const id of ['compatibility-recommendations', 'compatibility-comparison', 'compatibility-note']) byId(id).hidden = true;
        message('compatibility-status');
    }

    mine.addEventListener('change', () => {
        usingProfile = false;
        reset();
    });
    other.addEventListener('change', reset);
    useProfile.addEventListener('click', () => {
        mine.value = profileSign || '';
        usingProfile = Boolean(profileSign);
        reset();
        mine.focus();
    });

    byId('compatibility-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        reset();
        const request = new AbortController();
        pending = request;
        const params = new URLSearchParams({ sign: mine.value });
        if (other.value) params.set('with', other.value);
        submit.disabled = true;
        message('compatibility-status', '正在生成配对建议…');
        try {
            const result = await api(`zodiac/compatibility?${params}`, { signal: request.signal });
            if (request !== pending) return;
            const entries = result.matches.map((match) => {
                const item = document.createElement('li');
                item.append(matchCard(match, match.zodiacName));
                return item;
            });
            byId('compatibility-list').replaceChildren(...entries);
            byId('compatibility-result-title').textContent = `${result.zodiacName}的推荐配对`;
            byId('compatibility-recommendations').hidden = false;
            if (result.comparison) {
                byId('compatibility-comparison-result').replaceChildren(matchCard(result.comparison,
                    `${result.zodiacName} × ${result.comparison.zodiacName}`));
                byId('compatibility-comparison').hidden = false;
            }
            byId('compatibility-empty').hidden = true;
            byId('compatibility-note').textContent = result.note;
            byId('compatibility-note').hidden = false;
            message('compatibility-status');
            if (location.hash === '#compatibility') {
                onSign(result.zodiacSign);
                byId(result.comparison ? 'compatibility-comparison-title' : 'compatibility-result-title').focus();
            }
        } catch (error) {
            if (request === pending) message('compatibility-status', errorText(error), 'error');
        } finally {
            if (request === pending) {
                pending = null;
                submit.disabled = false;
            }
        }
    });

    return {
        setProfile(code) {
            const next = signs.has(code) ? code : null;
            useProfile.hidden = !next;
            if (next !== profileSign && (usingProfile || !mine.value)) {
                mine.value = next || '';
                usingProfile = Boolean(next);
                reset();
            }
            profileSign = next;
        }
    };
}
