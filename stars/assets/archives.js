import { make, button } from './elements.js';
import { localTimes } from './astro-math.js';

const key = 'buyunju.chart.archive.v1';

function validRecord(row) {
    if (!row || typeof row.name !== 'string' || !row.name.trim() || row.name.length > 24 ||
        typeof row.place !== 'string' || (row.city != null && typeof row.city !== 'string') ||
        typeof row.zone !== 'string' || typeof row.unknown !== 'boolean' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(row.date) || row.date < '1900-01-01' || row.date > '2100-12-31') return false;
    if (!row.unknown && (!Number.isFinite(row.lat) || Math.abs(row.lat) >= 90 || !Number.isFinite(row.lng) ||
        Math.abs(row.lng) > 180 || ![0,1].includes(row.fold) || !/^\d{2}:\d{2}$/.test(row.time))) return false;
    if (row.unknown && (row.time !== '' || row.lat !== null || row.lng !== null)) return false;
    try {
        localTimes(row.date,row.unknown ? '12:00' : row.time,row.zone);
        return true;
    } catch { return false; }
}

export function readArchives(storage = localStorage) {
    const raw = storage.getItem(key);
    const records = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(records) || !records.every(validRecord) ||
        new Set(records.map(r => r.name)).size !== records.length) throw Error('无法读取本机档案。');
    return records;
}

// Compare the original before editing so another tab's changes are never silently overwritten.
export function writeArchive(original, next, storage = localStorage) {
    const rows = readArchives(storage);
    if (original) {
        const index = rows.findIndex(row => row.name === original.name);
        if (index < 0 || JSON.stringify(rows[index]) !== JSON.stringify(original)) {
            throw Error('档案已在其他页面更改，请重新打开后再操作。');
        }
        rows.splice(index,1);
    }
    if (next) {
        if (!validRecord(next)) throw Error('请检查档案名称与出生资料。');
        if (rows.some(row => row.name === next.name)) throw Error('已有同名档案，请使用其他名称。');
        rows.unshift(next);
    }
    if (rows.length) storage.setItem(key,JSON.stringify(rows));
    else storage.removeItem(key);
}

function describe(row) {
    const moment = row.unknown ? '出生时间不详' : row.time + (row.fold === 1 ? '（第二次）' : '');
    const city = row.place === 'search' ? row.city : row.place === 'manual' ? '' : row.place;
    const place = city ? city + ' · ' : '';
    return row.date + '　' + moment + '　' + place + row.zone;
}

export function setupArchives($, message, restore) {
    const list = $('archive-list'), dialog = $('archive-dialog'), input = $('archive-name');
    let current, loaded, editing, original;
    const status = (text='', kind='') => message('archive-status',text,kind);
    function reset() {
        current = loaded = editing = original = null;
        $('archive-actions').hidden = true;
        dialog.close();
        input.value = '';
        $('archive-caption').textContent = '';
        $('archives').open = false;
        status();
    }
    function edit(row, rename) {
        original = rename ? row : loaded;
        editing = row;
        input.value = original?.name || '';
        $('archive-title').textContent = rename ? '修改档案名称' : original ? '更新星盘档案' : '保存星盘档案';
        $('archive-caption').textContent = describe(row);
        $('archive-submit').textContent = rename ? '确认改名' : original ? '更新原档案' : '保存到本机';
        $('archive-copy').hidden = rename || !original;
        message('archive-error');
        dialog.showModal();
        input.focus();
        input.select();
    }
    function remove(row) {
        if (!confirm('删除本机档案「' + row.name + '」？删除后无法恢复。')) return;
        try {
            writeArchive(row,null);
            if (loaded?.name === row.name) {
                loaded = null;
                $('archive-save').textContent = '保存到档案';
            }
            refresh();
            status('已删除本机档案。','success');
        } catch (e) { status(e.message,'error'); }
    }
    function refresh() {
        list.replaceChildren();
        status();
        try {
            const rows = readArchives();
            $('archive-count').textContent = rows.length + ' 份';
            if (!rows.length) list.append(make('p','muted','还没有档案。完成排盘后，点「保存到档案」即可在这里重开。'));
            for (const row of rows) {
                const box = make('div','archive-row');
                const label = make('div');
                label.append(make('strong','',row.name),make('small','',describe(row)));
                const open = button('打开星盘','button button-outline',() => {
                    loaded = row;
                    status();
                    restore(row);
                });
                box.append(label,open,button('改名','text-button',() => edit(row,true)),
                    button('删除','text-button',() => remove(row)));
                list.append(box);
            }
        } catch {
            $('archive-count').textContent = '暂不可用';
            list.append(make('p','muted','无法读取本机档案，请检查浏览器存储设置。仍可使用临时排盘。'));
        }
    }
    $('archive-save').onclick = () => edit(current,false);
    $('archive-form').onsubmit = event => {
        event.preventDefault();
        const name = input.value.trim();
        if (!name) return message('archive-error','请输入档案名称。','error');
        const row = {...editing,name};
        const copy = event.submitter === $('archive-copy');
        try {
            writeArchive(copy ? null : original,row);
        } catch (error) {
            const text = error.name === 'Error' ? error.message : '未能保存，请检查本机存储权限和剩余空间。';
            return message('archive-error',text,'error');
        }
        if (editing === current || loaded?.name === original?.name) {
            loaded = row;
            $('archive-save').textContent = '更新档案';
        }
        dialog.close();
        refresh();
        $('archives').open = true;
        status('「' + name + '」已保存在本机。','success');
        $('archives').scrollIntoView({block:'nearest'});
    };
    return { refresh, reset, ready(row) {
        current = row;
        $('archive-actions').hidden = false;
        $('archive-save').textContent = loaded ? '更新档案' : '保存到档案';
        status();
    } };
}
