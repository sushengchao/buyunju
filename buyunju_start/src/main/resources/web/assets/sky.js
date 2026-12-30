export function setupSky(options) {
    const { byId: $, message, getZone } = options;
    $('tools-sky-links').append(...Array.from($('sky-links').children, node => node.cloneNode(true)));
    let chart, lunar, romance, pendingDay, birthday, keepsake, navigation = 0;
    let orbits, pendingOrbit;
    const titles = {chart:'个人星盘', moon:'月相日历', romance:'浪漫星空', transits:'个人行运', synastry:'双人合盘'};
    for (const view of ['transits','synastry']) {
        $('chart-'+view).onclick = () => { pendingOrbit = {birth:chart?.selection()}; };
    }
    $('moon-transits').onclick = () => { pendingOrbit = {day:lunar.selection()}; };
    $('birthday-chart').onclick = () => { birthday = $('birthday-input').value; };
    $('birthday-moon').onclick = () => { keepsake = {mode:'birth', date:$('birthday-input').value}; };
    $('chart-birth-moon').onclick = () => {
        keepsake = {mode:'birth', date:$('chart-date').value, zone:$('chart-zone').value.trim()};
    };
    $('moon-keepsake').onclick = () => { keepsake = {mode:'anniversary', ...lunar.selection()}; };
    $('pair-moons').onclick = () => { keepsake = {mode:'pair'}; };
    function zones() {
        if ($('sky-zones').children.length) return;
        const names = Intl.supportedValuesOf?.('timeZone') || ['Asia/Shanghai', 'America/New_York', 'Europe/London'];
        for (const name of new Set(['UTC', 'Asia/Shanghai', ...names])) $('sky-zones').append(new Option(name, name));
    }
    async function route(view) {
        const current = ++navigation;
        $('sky').hidden = !view;
        $('chart').hidden = $('moon').hidden = $('romance').hidden = true;
        $('transits').hidden = $('synastry').hidden = true;
        orbits?.leave();
        const initialOrbit = pendingOrbit;
        pendingOrbit = null;
        $('romance-modes').hidden = view !== 'romance';
        if (view !== 'romance') {
            romance?.leave();
            keepsake = null;
        }
        if (!view) return;
        $('sky-title').textContent = titles[view];
        for (const link of document.querySelectorAll('#sky .sky-heading nav a')) {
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
            } else if (view === 'transits' || view === 'synastry') {
                if (!orbits) {
                    const module = await import('./orbits.js');
                    if (current !== navigation || location.hash !== '#'+view) return;
                    orbits = module.setupOrbits(options);
                }
                orbits.show(view, initialOrbit);
            } else if (view === 'romance') {
                if (!romance) {
                    const module = await import('./romance.js');
                    if (current !== navigation || location.hash !== '#romance') return;
                    romance = module.setupRomance(options);
                }
                romance.show(keepsake);
                keepsake = null;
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
    return { route, decorate, moonSelection: () => lunar?.selection(), reset() {
        pendingDay = birthday = keepsake = pendingOrbit = null;
        orbits?.reset();
        romance?.reset();
        chart?.reset();
        lunar?.reset();
    } };
}
