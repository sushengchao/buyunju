const byId = (id) => document.getElementById(id);
const shanghai = 'Asia/Shanghai';
const storageKey = 'buyunju.session';
const fortuneForm = byId('fortune-form');
const fortuneSubmit = byId('fortune-submit');
const fortuneDate = byId('fortune-date');
const fortuneBirth = byId('fortune-birth');
const fortuneTimezone = byId('fortune-timezone');
const birthdayInput = byId('birthday-input');
const profileForm = byId('profile-form');
const loginForm = byId('login-form');
const loginDialog = byId('login-dialog');
const basicResult = ['result-date', 'overall-summary', 'work-summary', 'relationships-summary']
    .map((id) => [id, byId(id).textContent]);

let session = readSession();
let profile = null;
let profileRequest = null;
let captcha = null;
let captchaTimer;
let captchaRequest = null;
let loginRequest = null;
let customFortuneDate = false;
let fortuneRequest = null;

class ApiError extends Error {
    constructor(status, message, code) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

async function api(path, { method = 'GET', body, token, signal } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(new URL(`api/v1/${path}`, document.baseURI), {
        method, headers, signal, cache: 'no-store',
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    if (response.status === 204) return null;
    const type = response.headers.get('Content-Type') || '';
    const result = type.includes('application/json') ? await response.json() : null;
    if (!response.ok || result === null) {
        throw new ApiError(response.status, result?.message || '服务暂时无法完成请求，请稍后重试。', result?.code);
    }
    return result;
}

function message(id, text = '', kind = '') {
    const element = byId(id);
    element.textContent = text;
    element.dataset.kind = kind;
    element.hidden = !text;
}

function errorText(error) {
    return error instanceof ApiError ? error.message : '连接服务失败，请检查网络后重试。';
}

function readSession() {
    try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey));
        return saved?.accessToken && saved.expiresAt > Date.now() ? saved : null;
    } catch {
        return null;
    }
}

function setSession(next) {
    assistant.reset();
    sky.reset();
    spreadView?.reset();
    exploreView?.reset();
    cancelFortuneRequest();
    todayView.clear();
    fortuneBirth.value = '';
    session = next;
    closePlans();
    annual.reset();
    notebook.clear(Boolean(next) && location.hash === '#history');
    compatibilityView.refresh();
    profile = null;
    profileRequest?.abort();
    profileRequest = null;
    try {
        if (next) sessionStorage.setItem(storageKey, JSON.stringify(next));
        else sessionStorage.removeItem(storageKey);
    } catch {
        // The current page can still use the session when storage is unavailable.
    }
    profileForm.reset();
    fillProfile(null);
    byId('history-filter').reset();
    if (!next && location.hash === '#history') {
        historyView.show();
        notebook.show(todayView.sign(), todayView.zone());
        message('history-guest-status', '登录已过期，请重新登录。', 'error');
    }
    if (!next && location.hash === '#annual') annual.expired();
    if (!next && !location.hash.startsWith('#daily?')) clearFortune();
}

function updateAccount() {
    byId('account-label').textContent = session ? '已登录' : '登录';
    byId('profile-guest').hidden = Boolean(session);
    byId('profile-content').hidden = !session;
    byId('logout-button').hidden = !session;
    byId('use-profile-birth').hidden = !profile?.birthDate;
    updateReadingMode();
}

function todayIn(timezone) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts();
    const part = (type) => parts.find((item) => item.type === type).value;
    return `${part('year')}-${part('month')}-${part('day')}`;
}

function refreshDates() {
    const today = todayIn(fortuneTimezone.value);
    const location = citySearch.getLocation();
    fortuneBirth.max = isWeatherMode() ? todayIn(location?.timezone || shanghai) : today;
    if (!customFortuneDate) fortuneDate.value = today;
    byId('timezone-text').textContent = fortuneTimezone.selectedOptions[0].textContent.split(' · ')[0];
    const localToday = todayIn(shanghai);
    birthdayInput.max = localToday;
    byId('password-birth').max = localToday;
    byId('profile-birth').max = localToday;
    const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'long', timeZone: shanghai }).format();
    byId('hero-date').dateTime = localToday;
    byId('hero-date').textContent = `${localToday.replaceAll('-', '.')}　${weekday}`;
}

function isZodiacHome() {
    return !location.hash || location.hash === '#fortune';
}

const toolPages = ['tools', 'birthday-code', 'blood-analysis'];
const activityTitles = {'#tarot':'塔罗学习', '#personality':'性格探索', '#quiz':'星座答题', '#explore':'每日星卡'};
const starActivities = ['#explore', '#quiz'];
function renderRoute() {
    assistant.reset();
    closePlans();
    cancelFortuneRequest();
    musicView.collapse();
    // 默认入口展示个性化首页，手动分享链接仍直接打开指定的运势。
    const fromHome = isZodiacHome();
    const hasSign = signs.has(profile?.zodiacSign);
    // 游客可以一键重访，但仍由本人点击进入详情。
    const recent = !session && todayView.sign();
    const recentLink = byId('recent-sign');
    recentLink.hidden = !recent;
    if (recent) {
        const zone = todayView.zone();
        recentLink.href = dailyHash(recent, todayIn(zone), zone);
        recentLink.textContent = `上次查看 · ${signs.get(recent)} →`;
    }
    const hash = location.hash;
    const onProfile = hash === '#profile';
    const onHistory = hash === '#history';
    const onAnnual = hash === '#annual';
    const toolPage = toolPages.find(id => hash === '#' + id);
    const onTools = Boolean(toolPage);
    const onSky = ['#chart', '#moon', '#romance', '#transits', '#synastry'].includes(hash);
    const onSpread = hash === '#spread' || hash === '#tarot-journal';
    const onExplore = Object.prototype.hasOwnProperty.call(activityTitles, hash);
    const onBirthday = hash === '#birthday';
    const onDaily = hash.startsWith('#daily?');
    const onWeather = hash === '#weather' || hash === '#reading';
    const loading = fromHome && profileRequest && !profile;
    if (onWeather) {
        fortuneForm.elements.readingMode.value = 'weather';
        updateReadingMode();
    }

    byId('fortune').hidden = onProfile || onHistory || onAnnual || onTools || onSky || onExplore || onSpread;
    byId('fortune').dataset.view = loading ? 'loading' : onBirthday ? 'birthday' : onDaily ? 'daily'
        : onWeather ? 'weather' : 'home';
    byId('profile-loading').hidden = !loading;
    const prompt = byId('profile-birth-prompt');
    prompt.hidden = !session || hasSign || Boolean(profileRequest);
    prompt.querySelector('span').textContent = profile
        ? '保存公历生日后，首页会显示你的今日运势。'
        : '暂时无法读取星座，可以先手动选择。';
    byId('birthday').hidden = !onBirthday;
    byId('reading').hidden = !onDaily && !onWeather;
    byId('reading-back').hidden = !onWeather;
    byId('reading-title').textContent = onWeather ? '天气与生日测算' : '星座运势';
    byId('profile').hidden = !onProfile;
    byId('history').hidden = !onHistory;
    byId('annual').hidden = !onAnnual;
    if (onAnnual) annual.show();
    else annual.leave();
    for (const id of toolPages) byId(id).hidden = id !== toolPage;
    sky.route(onSky ? hash.slice(1) : '');
    byId('explore-view').hidden = !onExplore;
    if (onExplore) showExplore(hash);
    else exploreView?.leave();
    byId('tarot-room').hidden = !onSpread;
    if (onSpread) showSpread(hash);
    else spreadView?.leave();
    const activeLink = onTools || (onExplore && !starActivities.includes(hash)) || onSpread ? 'tools-link' : onHistory || onAnnual ? 'history-link'
        : onProfile ? 'profile-link' : 'fortune-link';
    for (const link of document.querySelectorAll('.primary-nav a')) {
        if (link.id === activeLink) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    }
    const keepDailyPosition = dailyView.route(onDaily);
    const homeSign = fromHome ? todayView.sign() : null;
    const homeZone = todayView.zone();
    const homeHref = homeSign ? dailyHash(homeSign, todayIn(homeZone), homeZone) : '#sign-picker';
    todayView.home(homeSign, homeHref);
    const title = onAnnual ? '年度回顾' : onExplore ? activityTitles[hash] : onSky ? byId('sky-title').textContent : onTools ? byId(toolPage).querySelector('h1').textContent : onHistory ? '历史记录' : onProfile ? '个人资料'
        : onBirthday ? '公历生日查星座' : onWeather || onDaily ? byId('reading-title').textContent : '十二星座';
    document.title = '卜运居 · ' + (onSpread ? byId('spread-title').textContent : title);
    if (onBirthday) birthdayInput.max = todayIn(shanghai);
    if (toolPage === 'birthday-code') byId('password-birth').max = todayIn(shanghai);
    if (hash === '#sign-picker') byId('sign-picker').scrollIntoView();
    else if (fromHome || !keepDailyPosition) window.scrollTo(0, 0);
    if (onHistory) {
        if (session) assistant.loadMode();
        historyView.show();
        notebook.show(todayView.sign(), todayView.zone());
    } else notebook.leave();
    if (onProfile && session && !profile) loadProfile();
}

function isWeatherMode() {
    return fortuneForm.elements.readingMode.value === 'weather';
}

birthdayInput.addEventListener('input', () => {
    byId('birthday-result').hidden = true;
    message('birthday-status');
});

byId('birthday-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const birthDate = birthdayInput.value;
    const submit = byId('birthday-submit');
    const result = byId('birthday-result');
    result.hidden = true;
    submit.disabled = true;
    birthdayInput.disabled = true;
    message('birthday-status', '正在查询星座…');
    try {
        const data = await api('zodiac/lookup', { method: 'POST', body: { birthDate } });
        const heading = byId('birthday-sign');
        const link = byId('birthday-daily');
        const dailyLink = () => dailyHash(data.zodiacSign, todayIn(shanghai), shanghai);
        heading.textContent = data.zodiacName;
        byId('birthday-art').src = zodiacArtUrl(data.zodiacSign);
        link.href = dailyLink();
        link.onclick = (event) => {
            link.href = dailyLink();
            if (opensInPlace(event)) {
                todayView.rememberSign(data.zodiacSign);
                musicView.playSign(data.zodiacSign);
            }
        };
        result.hidden = false;
        message('birthday-status');
        if (location.hash === '#birthday') {
            musicView.matchPage(data.zodiacSign);
            heading.focus();
        }
    } catch (error) {
        message('birthday-status', errorText(error), 'error');
    } finally {
        submit.disabled = false;
        birthdayInput.disabled = false;
    }
});

function updateReadingMode() {
    const withWeather = isWeatherMode();
    byId('fortune-intro').textContent = withWeather
        ? '结合城市天气和公历生日，查看当天建议。'
        : '用公历生日查看指定日期的星座运势。';
    byId('fortune-date-field').hidden = withWeather;
    byId('weather-fields').hidden = !withWeather;
    fortuneDate.disabled = withWeather;
    byId('fortune-dates').classList.toggle('single-date', withWeather);
    byId('timezone-options').hidden = withWeather;
    byId('fortune-options').hidden = withWeather && !profile?.birthDate;
    const sign = todayView.sign();
    fortuneBirth.required = !withWeather || !sign;
    byId('weather-birth-hint').textContent = sign ? '留空使用' + signs.get(sign) + '。' : '';
    byId('birth-required').hidden = !fortuneBirth.required;
    byId('weather-birth-hint').hidden = fortuneBirth.required;
    refreshDates();
}

function showFortune(result, snapshot = null) {
    musicView.matchPage(result.zodiacSign);
    assistant.track(result, 'overall', snapshot);
    byId('reading-ask').hidden = false;
    const isToday = location.hash.startsWith('#daily?') && result.highlights && result.date === todayIn(result.timezone);
    if (isToday) {
        byId('today').dataset.theme = zodiacProfiles.get(result.zodiacSign).theme;
        todayView.show(result);
    }
    renderHighlights(byId('result-highlights'), isToday ? null : result, false, assistant);
    const dates = result.startDate ? `${result.startDate} 至 ${result.endDate}` : result.date;
    byId('result-date').textContent = `${dates} · ${result.timezone}`;
    byId('result-zodiac').textContent = result.zodiacName;
    byId('result-zodiac').hidden = false;
    for (const section of ['overall', 'work', 'relationships']) {
        byId(`${section}-summary`).textContent = result[section].summary;
        byId(`${section}-advice`).textContent = result[section].advice;
        byId(`${section}-advice`).hidden = false;
    }
    byId('result-note').textContent = result.note;
    byId('result-note').hidden = !result.note;
    renderWeather(byId('fortune-weather'), snapshot);
    const saved = byId('fortune-history-note');
    saved.replaceChildren();
    saved.hidden = !snapshot;
    if (snapshot?.historyId) {
        saved.append('已保存到');
        const link = document.createElement('a');
        link.href = '#history';
        link.textContent = '历史记录';
        saved.append(link, '。');
        historyView.reset();
        if (location.hash === '#history') historyView.show();
    } else if (snapshot) {
        saved.textContent = '登录后测算可保存历史记录。';
    }
    if (!location.hash.startsWith('#daily?')) byId('result-title').focus();
}

function clearFortune() {
    assistant.reset();
    byId('reading-ask').hidden = true;
    todayView.clear();
    renderHighlights(byId('result-highlights'), null);
    for (const [id, text] of basicResult) byId(id).textContent = text;
    for (const id of ['result-zodiac', 'result-note', 'fortune-history-note', 'overall-advice', 'work-advice', 'relationships-advice']) {
        byId(id).textContent = '';
        byId(id).hidden = true;
    }
    renderWeather(byId('fortune-weather'), null);
}

function cancelFortuneRequest() {
    if (!fortuneRequest) return;
    fortuneRequest.abort();
    fortuneRequest = null;
    fortuneSubmit.disabled = false;
    message('fortune-status');
}

fortuneForm.addEventListener('input', cancelFortuneRequest);
fortuneForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (fortuneRequest) return;
    const withWeather = isWeatherMode();
    const location = citySearch.getLocation();
    if (withWeather && !location) {
        message('fortune-status', '请先搜索并选择城市。', 'error');
        byId('city-query').focus();
        return;
    }
    const body = {};
    if (fortuneBirth.value) body.birthDate = fortuneBirth.value;
    if (withWeather) {
        body.locationId = location.id;
        body.activity = byId('weather-activity').value;
        if (!body.birthDate && !profile?.birthDate) body.sign = todayView.sign();
    } else {
        body.timezone = fortuneTimezone.value;
        if (fortuneDate.value) body.targetDate = fortuneDate.value;
    }
    if (body.targetDate && body.targetDate < body.birthDate) {
        message('fortune-status', '测算日期不能早于公历生日。', 'error');
        fortuneDate.focus();
        return;
    }
    const request = new AbortController();
    fortuneRequest = request;
    fortuneSubmit.disabled = true;
    const activeSession = session;
    const submittedRoute = window.location.hash;
    clearFortune();
    message('fortune-status', withWeather ? '正在获取天气并生成建议…' : '正在生成运势…');
    try {
        const result = await api(withWeather ? 'fortunes/weather' : 'fortunes/daily', {
            method: 'POST', body, token: withWeather ? activeSession?.accessToken : undefined, signal: request.signal
        });
        if (fortuneRequest !== request || submittedRoute !== window.location.hash) return;
        if (withWeather) {
            todayView.saveCity(result.location, body.activity);
            todayView.rememberSign(result.reading.zodiacSign);
            showFortune(result.reading, result);
        } else {
            todayView.rememberSign(result.zodiacSign);
            window.location.hash = dailyHash(result.zodiacSign, result.date, result.timezone);
        }
        message('fortune-status');
    } catch (error) {
        if (fortuneRequest !== request) return;
        if (withWeather && error.status === 401 && session === activeSession) setSession(null);
        if (withWeather && error.code === 'WEATHER_UNAVAILABLE') {
            const timezone = location.timezone;
            const date = todayIn(timezone);
            try {
                const query = new URLSearchParams({ sign: todayView.sign(), date, timezone });
                const basic = body.birthDate
                    ? await api('fortunes/daily', { method: 'POST', signal: request.signal,
                        body: { birthDate: body.birthDate, targetDate: date, timezone } })
                    : await api('fortunes/daily?' + query, { token: activeSession?.accessToken, signal: request.signal });
                if (fortuneRequest !== request) return;
                showFortune(basic);
                message('fortune-status', '天气暂不可用，已显示基础运势，本次未写入历史。');
                return;
            } catch (fallbackError) {
                if (fortuneRequest !== request) return;
                message('fortune-status', errorText(fallbackError), 'error');
                return;
            }
        }
        message('fortune-status', errorText(error), 'error');
    } finally {
        if (fortuneRequest === request) {
            fortuneRequest = null;
            fortuneSubmit.disabled = false;
        }
    }
});

fortuneTimezone.addEventListener('change', refreshDates);
fortuneDate.addEventListener('change', () => { customFortuneDate = Boolean(fortuneDate.value); });
for (const mode of fortuneForm.elements.readingMode) mode.addEventListener('change', updateReadingMode);
byId('use-profile-birth').addEventListener('click', () => {
    cancelFortuneRequest();
    if (profile?.birthDate) fortuneBirth.value = profile.birthDate;
    fortuneBirth.focus();
});

function fillProfile(data) {
    todayView.restore();
    byId('chart-profile').hidden = !data?.birthDate;
    byId('romance-profile').hidden = !data?.birthDate ||
        !!document.querySelector('#romance-modes [data-mode=anniversary][aria-pressed=true]');
    const fields = profileForm.elements;
    fields.nickname.value = data?.nickname || '';
    fields.gender.value = data?.gender || '';
    fields.birthDate.value = data?.birthDate || '';
    fields.occupation.value = data?.occupation || '';
    fields.hobbies.value = data?.hobbies?.join('、') || '';
    byId('profile-name').textContent = data?.nickname || data?.username || '我的账户';
    byId('profile-avatar').textContent = data?.nickname ? Array.from(data.nickname)[0] : '✦';
    byId('profile-username').textContent = data?.username ? `@${data.username}` : '';
    byId('profile-age').textContent = data?.age == null ? '待填写' : `${data.age} 岁`;
    byId('profile-zodiac').textContent = data?.zodiacName || '待填写';
    byId('profile-fields').disabled = !data;
    byId('profile-retry').hidden = true;
    musicView.matchProfile(data?.zodiacSign);
    updateAccount();
}

function handleProfileError(error) {
    if (error.status === 401 || error.status === 203) {
        setSession(null);
        if (location.hash === '#profile') {
            message('profile-guest-status', '登录已过期，请重新登录。', 'error');
        }
        return;
    }
    message('profile-status', errorText(error), 'error');
    byId('profile-retry').hidden = Boolean(profile);
}

async function loadProfile() {
    if (!session || profileRequest) return;
    const activeSession = session;
    const request = new AbortController();
    profileRequest = request;
    byId('profile-retry').hidden = true;
    message('profile-status', '正在加载资料…');
    try {
        const data = await api('me/profile', { token: activeSession.accessToken, signal: request.signal });
        if (activeSession !== session) return;
        profile = data;
        if (location.hash === '#history') notebook.profileReady(profile.zodiacSign);
        fillProfile(profile);
        message('profile-status');
    } catch (error) {
        if (activeSession === session && error.name !== 'AbortError') handleProfileError(error);
    } finally {
        if (profileRequest === request) profileRequest = null;
        if (isZodiacHome() || location.hash === '#sign-picker' || location.hash.startsWith('#daily?')) renderRoute();
    }
}

profileForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const activeSession = session;
    if (!activeSession || !profile || profileRequest) return;
    const fields = profileForm.elements;
    const hobbies = fields.hobbies.value.split(/[、，,\n]+/).map((value) => value.trim()).filter(Boolean);
    if (hobbies.length > 20 || hobbies.some((value) => Array.from(value).length > 40)) {
        message('profile-status', '最多可填写 20 项爱好，每项不超过 40 个字符。', 'error');
        fields.hobbies.focus();
        return;
    }
    const body = {
        nickname: fields.nickname.value.trim() || null, gender: fields.gender.value || null,
        birthDate: fields.birthDate.value || null, occupation: fields.occupation.value.trim() || null, hobbies
    };
    const request = new AbortController();
    profileRequest = request;
    byId('profile-fields').disabled = true;
    message('profile-status', '正在保存资料…');
    try {
        const result = await api('me/profile', { method: 'PUT', body, token: activeSession.accessToken, signal: request.signal });
        if (activeSession !== session) return;
        profile = result;
        fillProfile(profile);
        message('profile-status', '个人资料已保存。', 'success');
    } catch (error) {
        if (activeSession === session && error.name !== 'AbortError') handleProfileError(error);
    } finally {
        if (profileRequest === request) {
            profileRequest = null;
            byId('profile-fields').disabled = !profile;
            if (isZodiacHome() || location.hash === '#sign-picker') renderRoute();
        }
    }
});

function clearCaptcha(placeholder) {
    captcha = null;
    clearTimeout(captchaTimer);
    byId('captcha-image').hidden = true;
    byId('captcha-image').removeAttribute('src');
    byId('captcha-placeholder').textContent = placeholder;
    byId('captcha-placeholder').hidden = false;
    byId('login-submit').disabled = true;
}

async function refreshCaptcha(preserveMessage = false) {
    if (!loginDialog.open || captchaRequest || loginRequest) return;
    clearCaptcha('正在加载…');
    loginForm.elements.captchaCode.value = '';
    if (!preserveMessage) message('login-status');
    const request = new AbortController();
    captchaRequest = request;
    byId('captcha-button').disabled = true;
    try {
        const result = await api('auth/captcha', { method: 'POST', signal: request.signal });
        if (captchaRequest !== request || !loginDialog.open) return;
        captcha = result.captchaId;
        byId('captcha-image').src = `data:image/png;base64,${result.imageBase64}`;
        byId('captcha-image').hidden = false;
        byId('captcha-placeholder').hidden = true;
        byId('login-submit').disabled = false;
        captchaTimer = setTimeout(() => {
            clearCaptcha('验证码已过期');
            message('login-status', '请点击验证码区域重新获取。', 'error');
        }, result.expiresIn * 1000);
    } catch (error) {
        if (captchaRequest !== request || !loginDialog.open) return;
        clearCaptcha('点击重试');
        message('login-status', errorText(error), 'error');
    } finally {
        if (captchaRequest === request) {
            captchaRequest = null;
            byId('captcha-button').disabled = false;
        }
    }
}

function openLogin() {
    if (loginDialog.open) return;
    loginDialog.showModal();
    refreshCaptcha();
}

loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!captcha || loginRequest) return;
    const fields = loginForm.elements;
    const body = {
        username: fields.username.value.trim(), password: fields.password.value,
        captchaId: captcha, captchaCode: fields.captchaCode.value.trim()
    };
    const request = new AbortController();
    loginRequest = request;
    clearCaptcha('验证中…');
    byId('captcha-button').disabled = true;
    message('login-status', '正在登录…');
    let requestNewCaptcha = false;
    try {
        const result = await api('auth/login', { method: 'POST', body, signal: request.signal });
        if (loginRequest !== request || !loginDialog.open) return;
        setSession({ accessToken: result.accessToken, expiresAt: Date.now() + result.expiresIn * 1000 });
        loadProfile();
        message('profile-guest-status');
        loginDialog.close();
        if (!['#history', '#annual'].includes(location.hash) && !location.hash.startsWith('#daily?')) history.replaceState(null, '', '#fortune');
        renderRoute();
    } catch (error) {
        if (loginRequest !== request || !loginDialog.open) return;
        message('login-status', errorText(error), 'error');
        clearCaptcha('刷新验证码');
        requestNewCaptcha = error.status !== 429 && error.status !== 503;
    } finally {
        if (loginRequest === request) {
            loginRequest = null;
            byId('captcha-button').disabled = false;
            if (requestNewCaptcha) refreshCaptcha(true);
        }
    }
});

loginDialog.addEventListener('close', () => {
    captchaRequest?.abort();
    loginRequest?.abort();
    captchaRequest = null;
    loginRequest = null;
    loginForm.reset();
    clearCaptcha('加载验证码');
    byId('captcha-button').disabled = false;
    message('login-status');
});

byId('account-button').addEventListener('click', () => {
    if (session) location.hash = 'profile';
    else openLogin();
});
byId('profile-login').addEventListener('click', openLogin);
byId('history-login').addEventListener('click', openLogin);
byId('close-login').addEventListener('click', () => loginDialog.close());
byId('captcha-button').addEventListener('click', () => refreshCaptcha());
byId('profile-retry').addEventListener('click', loadProfile);
byId('logout-button').addEventListener('click', () => {
    setSession(null);
    message('profile-guest-status', '已退出登录。', 'success');
    byId('profile-login').focus();
});

const citySearch = setupCitySearch({ byId, api, message, errorText, onLocation: () => {
    cancelFortuneRequest();
    refreshDates();
} });
const musicView = setupMusic({ byId, message });
const assistant = setupAssistant({ byId, api, todayIn, message, errorText, getProfile: () => profile,
    getSign: () => todayView.sign(), collapseMusic: musicView.collapse });
const todayView = setupToday({ byId, api, todayIn, assistant, citySearch, getProfile: () => profile,
    getToken: () => session?.accessToken, onCityChange: updateReadingMode });
const zodiacGuide = setupZodiacGuide({ byId, playSign: musicView.playSign });
import { setupNotebook, guestEntries } from './notebook.js';
import { setupAnnual } from './annual.js';
import { setupSky } from './sky.js';
import { setupTasks } from './pair-tasks.js';
import { setupReminders } from './reminders.js';
import { setupPreview } from './share-preview.js';
function onUnauthorized() {
    setSession(null);
}
const { preview, closePlans } = setupPreview(byId);
let exploreView, spreadView, spreadMoon;
byId('moon-spread').onclick = () => { spreadMoon = sky.moonSelection(); };
async function showSpread(hash) {
    byId('spread-title').textContent = hash === '#spread' ? '塔罗牌阵' : '塔罗日记';
    for (const link of document.querySelectorAll('#tarot-room nav a')) {
        if (link.hash === hash) link.setAttribute('aria-current','page');
        else link.removeAttribute('aria-current');
    }
    const moon = spreadMoon;
    spreadMoon = null;
    try {
        if (!spreadView) {
            message('spread-status','正在加载牌阵…');
            const { setupSpreads } = await import('./spreads.js');
            if (location.hash !== hash) return;
            spreadView ??= setupSpreads({byId, api, message, preview, todayIn, assistant, getZone:todayView.zone});
        }
        spreadView.show(hash,moon);
    } catch (error) {
        console.error(error);
        message('spread-status','牌阵加载失败，请刷新页面重试。','error');
    }
}
async function showExplore(hash) {
    const stars = starActivities.includes(hash);
    const view = byId('explore-view'), back = view.querySelector('header .text-button');
    back.href = stars ? '#fortune' : '#tools';
    back.textContent = stars ? '← 星座问答' : '← 探索';
    byId('explore-title').textContent = activityTitles[hash];
    const links = stars ? starActivities : ['#personality', '#tarot'];
    view.querySelector('nav').replaceChildren(...links.map(target => {
        const link = document.createElement('a');
        link.href = target;
        link.textContent = activityTitles[target];
        if (target === hash) link.setAttribute('aria-current', 'page');
        return link;
    }));
    try {
        if (!exploreView) {
            message('explore-status', '正在加载' + activityTitles[hash] + '…');
            const { setupExplore } = await import('./explore.js');
            if (location.hash !== hash) return;
            exploreView ??= setupExplore({ byId, message, preview, todayIn });
        }
        exploreView.show(hash);
    } catch (error) {
        console.error(error);
        message('explore-status', activityTitles[hash] + '加载失败，请刷新页面重试。', 'error');
    }
}
const bookOptions = { byId, api, message, errorText, getToken: () => session?.accessToken, openLogin, todayIn, onUnauthorized,
    preview, modelAvailable: assistant.modelAvailable, collapseMusic: musicView.collapse, getSign: () => todayView.sign() };
const sky = setupSky({ byId, api, message, todayIn, getZone: todayView.zone,
    getReminders: () => reminders, preview,
    getBirthday: () => profile?.birthDate, openDay: (date, zone) => notebook.openDay(date, zone) });
const notebook = setupNotebook({ ...bookOptions, sky });
const annual = setupAnnual({ ...bookOptions, getZone: todayView.zone, guestEntries, openDay: notebook.openDay });
const tasks = setupTasks(bookOptions);
const compatibilityView = setupCompatibility({ ...bookOptions, assistant, tasks });
const reminders = setupReminders({ byId, collapseMusic: musicView.collapse, goToToday: notebook.goToToday, choosePair: tasks.choose });
const dailyView = setupDaily({ byId, api, message, todayIn, showFortune, clearFortune,
    getToken: () => session?.accessToken, rememberSign: todayView.rememberSign,
    showGuide(sign) {
        zodiacGuide.show(sign);
        compatibilityView.show(sign);
    },
    playSign: musicView.playSign
});
const historyView = setupHistory({ byId, api, message, errorText,
    getToken: () => session?.accessToken,
    onUnauthorized
});

byId('recent-sign').addEventListener('click', (event) => {
    if (opensInPlace(event)) musicView.playSign(todayView.sign());
});

for (const button of document.querySelectorAll('.zodiac-shortcuts button')) {
    button.addEventListener('click', () => {
        const target = byId(button.getAttribute('aria-controls'));
        target.scrollIntoView();
        byId(target.getAttribute('aria-labelledby')).focus({ preventScroll: true });
    });
}

setupTools({ byId });
todayView.restore();
updateAccount();
if (session) loadProfile();
renderRoute();
window.addEventListener('hashchange', renderRoute);
function refreshToday() {
    refreshDates();
    const zone = todayView.zone();
    const date = todayIn(zone);
    if (isZodiacHome() && todayView.sign()) {
        const recent = byId('recent-sign');
        const href = dailyHash(todayView.sign(), date, zone);
        if (recent.hash !== href) {
            recent.href = href;
            todayView.home(todayView.sign(), href);
        }
    }
}
window.addEventListener('focus', refreshToday);
document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshToday();
});
import { renderWeather, setupCitySearch, setupHistory } from './weather.js';
import { renderHighlights, setupToday } from './today.js';
import { dailyHash, opensInPlace, setupDaily } from './daily.js';
import { setupCompatibility } from './compatibility.js';
import { setupTools } from './tools.js';
import { signs, zodiacArtUrl, zodiacProfiles } from './zodiac-data.js';
import { setupMusic } from './music.js';
import { setupZodiacGuide } from './zodiac-guide.js';
import { setupAssistant } from './assistant.js';
