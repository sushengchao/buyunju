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
    cancelFortuneRequest();
    session = next;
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
    historyView.reset();
    if (location.hash === '#history') historyView.show();
    if (!next && !location.hash.startsWith('#daily?')) clearFortune();
}

function updateAccount() {
    byId('account-button').firstChild.textContent = session ? '已登录 ' : '登录 ';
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

function renderRoute() {
    cancelFortuneRequest();
    const onProfile = location.hash === '#profile';
    const onHistory = location.hash === '#history';
    const onCompatibility = location.hash === '#compatibility';
    const onTools = location.hash === '#tools';
    const onColumns = location.hash === '#columns';
    const onBirthday = location.hash === '#birthday';
    const onDaily = location.hash.startsWith('#daily?');
    byId('fortune').dataset.view = onBirthday ? 'birthday' : onDaily ? 'daily' : 'home';
    byId('birthday').hidden = !onBirthday;
    byId('reading-title').textContent = onDaily ? '日运详情' : '今日星座运势';
    if (onBirthday) birthdayInput.max = todayIn(shanghai);
    dailyView.route(onDaily);
    byId('fortune').hidden = onProfile || onHistory || onCompatibility || onTools || onColumns;
    byId('profile').hidden = !onProfile;
    byId('history').hidden = !onHistory;
    byId('compatibility').hidden = !onCompatibility;
    byId('tools').hidden = !onTools;
    byId('columns').hidden = !onColumns;
    columnsView.route(onColumns);
    const activeLink = onColumns ? 'columns-link' : onTools ? 'tools-link' : onCompatibility ? 'compatibility-link'
        : onHistory ? 'history-link' : onProfile ? 'profile-link' : 'fortune-link';
    for (const link of ['fortune-link', 'columns-link', 'compatibility-link', 'tools-link', 'profile-link', 'history-link']) {
        byId(link).removeAttribute('aria-current');
    }
    byId(activeLink).setAttribute('aria-current', 'page');
    document.title = `卜运居 · ${onColumns ? '运势专栏' : onTools ? '免费测算' : onCompatibility ? '星座配对' : onHistory ? '历史记录' : onProfile ? '个人资料'
        : onBirthday ? '公历生日查星座' : byId('reading-title').textContent}`;
    if (onTools) byId('password-birth').max = todayIn(shanghai);
    if (onDaily || onBirthday || onCompatibility || onTools || onColumns) window.scrollTo(0, 0);
    if (onHistory) {
        window.scrollTo(0, 0);
        historyView.show();
    }
    if (onProfile) {
        window.scrollTo(0, 0);
        if (session && !profile) loadProfile();
    }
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
        link.href = dailyLink();
        link.onclick = () => { link.href = dailyLink(); };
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
    fortuneBirth.required = !withWeather || !profile?.birthDate;
    byId('birth-required').hidden = !fortuneBirth.required;
    byId('weather-birth-hint').hidden = fortuneBirth.required;
    refreshDates();
}

function showFortune(result, snapshot = null) {
    musicView.matchPage(result.zodiacSign);
    byId('result-date').textContent = `${result.date} · ${result.timezone}`;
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
    byId('result-title').focus();
}

function clearFortune() {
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
        if (withWeather) showFortune(result.reading, result);
        else window.location.hash = dailyHash(result.zodiacSign, result.date, result.timezone);
        message('fortune-status');
    } catch (error) {
        if (fortuneRequest !== request) return;
        if (withWeather && error.status === 401 && session === activeSession) setSession(null);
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
    compatibilityView.setProfile(data?.zodiacSign);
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
        fillProfile(profile);
        message('profile-status');
    } catch (error) {
        if (activeSession === session && error.name !== 'AbortError') handleProfileError(error);
    } finally {
        if (profileRequest === request) profileRequest = null;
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
        if (['#profile', '#history', '#compatibility', '#tools', '#columns'].includes(location.hash)) renderRoute();
        else location.hash = 'profile';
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
const dailyView = setupDaily({ byId, api, message, todayIn, showFortune, clearFortune });
const columnsView = setupColumns({ byId, api, message, errorText, today: () => todayIn(shanghai), onSign: musicView.matchPage });
const compatibilityView = setupCompatibility({ byId, api, message, errorText, onSign: musicView.matchPage });
const historyView = setupHistory({ byId, api, message, errorText,
    getToken: () => session?.accessToken,
    onUnauthorized: () => {
        setSession(null);
        message('history-guest-status', '登录已过期，请重新登录。', 'error');
    }
});

setupTools({ byId });
updateAccount();
renderRoute();
if (session && !profileRequest) loadProfile();
window.addEventListener('hashchange', renderRoute);
window.addEventListener('focus', refreshDates);
import { renderWeather, setupCitySearch, setupHistory } from './weather.js';
import { dailyHash, setupDaily } from './daily.js';
import { setupCompatibility } from './compatibility.js';
import { setupTools } from './tools.js';
import { setupColumns } from './columns.js';
import { setupMusic } from './music.js';
