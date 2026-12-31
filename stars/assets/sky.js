export function setupSky(options) {
    const { byId: $, message, getZone } = options;
    $('tools-sky-links').append(...Array.from($('sky-links').children, node => node.cloneNode(true)));
    let chart, lunar, pendingDay, birthday, navigation = 0;
    $('birthday-chart').onclick = () => { birthday = $('birthday-input').value; };
    function zones() {
        if ($('sky-zones').children.length) return;
        const names = Intl.supportedValuesOf?.('timeZone') || ['Asia/Shanghai', 'America/New_York', 'Europe/London'];
        for (const name of new Set(['UTC', 'Asia/Shanghai', ...names])) $('sky-zones').append(new Option(name, name));
    }
    async function route(view) {
        const current = ++navigation;
        $('sky').hidden = !view;
        $('chart').hidden = $('moon').hidden = true;
        if (!view) return;
        $('sky-title').textContent = view === 'chart' ? '个人星盘' : '月相日历';
        for (const link of document.querySelectorAll('.sky-heading nav a')) {
            if (link.hash === location.hash) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        }
        message('sky-loading', '正在加载本地星历…');
        try {
            zones();
            if (view === 'chart') {
                if (!chart) {
                    const module = await import('./natal.js');
                    if (current !== navigation || location.hash !== '#chart') return;
                    chart = module.setupChart(options);
                }
                chart.show(birthday);
                birthday = null;
            } else {
                if (!lunar) {
                    const module = await import('./lunar.js');
                    if (current !== navigation || location.hash !== '#moon') return;
                    lunar = module.setupLunar(options);
                }
                lunar.show(pendingDay, getZone());
                pendingDay = null;
            }
            $(view).hidden = false;
            message('sky-loading');
        } catch (error) {
            if (current !== navigation) return;
            console.error('星历加载失败', error);
            message('sky-loading', '星历加载失败，请刷新页面重试。', 'error');
        }
    }
    async function decorate(grid, date, zone) {
        const first = grid.firstElementChild;
        const link = $('book-moon');
        link.hidden = false;
        link.textContent = '月相日历 →';
        link.onclick = () => { pendingDay = { date, zone }; };
        if (date < '1900-01-01' || date > '2100-12-31') {
            link.hidden = true;
            return;
        }
        try {
            const { decorateCalendar } = await import('./lunar.js');
            if (first === grid.firstElementChild) decorateCalendar(grid, date, zone, link);
        } catch { /* Keep the journal usable if the ephemeris cannot be loaded. */ }
    }
    return { route, decorate, reset() {
        pendingDay = birthday = null;
        chart?.reset();
        lunar?.reset();
    } };
}
