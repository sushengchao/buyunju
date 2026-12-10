import { signs } from './daily.js';

export function setupColumns({ byId, api, message, errorText, today, onSign }) {
    const form = byId('columns-form');
    const sign = byId('columns-sign');
    const date = byId('columns-date');
    const result = byId('columns-result');
    const heading = byId('columns-result-title');
    const list = byId('columns-list');
    let request;

    for (const [code, name] of signs) sign.add(new Option(name, code));

    function cancel() {
        request?.abort();
        request = null;
        message('columns-status');
    }

    form.addEventListener('input', () => {
        cancel();
        result.hidden = true;
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        cancel();
        const pending = new AbortController();
        request = pending;
        result.hidden = true;
        message('columns-status', '正在加载专栏…');

        const query = new URLSearchParams({ sign: sign.value, date: date.value });
        try {
            const data = await api('fortunes/columns?' + query, { signal: pending.signal });
            if (pending.signal.aborted) return;
            onSign(data.zodiacSign);
            heading.textContent = `${data.zodiacName} · ${data.date}`;
            list.replaceChildren(...data.columns.map(renderColumn));
            message('columns-status');
            result.hidden = false;
            heading.focus();
        } catch (error) {
            if (!pending.signal.aborted) message('columns-status', errorText(error), 'error');
        } finally {
            if (request === pending) request = null;
        }
    });

    return {
        route(active) {
            if (active && !date.value) date.value = today();
            if (!active) cancel();
        }
    };
}

function renderColumn({ id, title, summary, advice }) {
    const card = document.createElement('article');
    card.className = 'panel column-card';
    card.dataset.theme = id;
    const heading = document.createElement('h3');
    heading.textContent = title;
    const description = document.createElement('p');
    description.textContent = summary;
    const suggestion = document.createElement('p');
    suggestion.className = 'column-tip';
    suggestion.textContent = advice;
    card.append(heading, description, suggestion);
    return card;
}
