import { moonContext, validateCards, questionLimit } from './spread-data.js';

export const journalKey='buyunju.tarot.journal.v1';
const dayPattern=/^\d{4}-\d\d-\d\d$/;
function dateValid(date) {
    return typeof date==='string' && dayPattern.test(date) && Number.isFinite(Date.parse(date)) &&
        new Date(date).toISOString().slice(0,10)===date;
}
export function reviewDate(date) {
    if (!dateValid(date)) throw Error('日期无效。');
    return new Date(Date.parse(date) + 7*86400000).toISOString().slice(0,10);
}

export function reviewState(entry,today) {
    return entry.reviewed ? 'done' : reviewDate(entry.date)<=today ? 'due' : 'later';
}

function check(entry) {
    validateCards(entry.kind,entry.cards);
    const text=(value,length)=>typeof value==='string' && value.length<=length;
    if (!/^[a-z0-9-]{1,70}$/.test(entry.id) || typeof entry.id!=='string' || !dateValid(entry.date) ||
        !Number.isInteger(entry.revision) || entry.revision<1 || !text(entry.question,questionLimit) ||
        !text(entry.action,180) || !text(entry.note,1000) || !text(entry.review,1000) ||
        !text(entry.ai,1200) || !['virtual','manual'].includes(entry.method) ||
        (entry.reviewed === null ? !!entry.review.trim() :
            !dateValid(entry.reviewed) || entry.reviewed < reviewDate(entry.date) || !entry.review.trim()) ||
        (entry.kind==='moon' ? !entry.moon || !dateValid(entry.moon.date) || !text(entry.moon.zone,80) ||
            !text(entry.moon.phase,8) || moonContext(entry.moon,entry.moon.zone).step !== entry.moon.step : entry.moon!==null)) {
        throw Error('日记内容不完整，请检查后重试。');
    }
}

export function readJournal(storage=localStorage) {
    const value=storage.getItem(journalKey);
    if (value===null) return [];
    const rows=JSON.parse(value);
    if (!Array.isArray(rows) || new Set(rows.map(row=>row.id)).size!==rows.length) throw Error('日记格式错误。');
    rows.forEach(check);
    return rows;
}

// New entries are inserted once. Reopening a record never rolls its cards or resets the review date.
export function changeJournal(original,next,storage=localStorage) {
    const rows=readJournal(storage);
    const index=rows.findIndex(row=>row.id===(original || next).id);
    if (original ? index<0 || rows[index].revision!==original.revision : index!==-1) {
        throw Error('日记已在其他页面修改，请重新打开后再试。');
    }
    let result;
    if (next) {
        const base=original ? rows[index] : next;
        result={...base,revision:(original?.revision || 0)+1,note:next.note,action:next.action,ai:base.ai || next.ai,
            review:next.review,reviewed:base.reviewed ?? next.reviewed};
        check(result);
        if (original) rows[index]=result;
        else rows.unshift(result);
    } else rows.splice(index,1);
    if (rows.length) storage.setItem(journalKey,JSON.stringify(rows));
    else storage.removeItem(journalKey);
    return result;
}

export function reviewCalendar(entry,now=new Date()) {
    const day=reviewDate(entry.date).replaceAll('-','');
    const stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Buyunju//Tarot//ZH','BEGIN:VEVENT',
        'UID:tarot-'+entry.id+'@buyunju.local','DTSTAMP:'+stamp,'DTSTART:'+day+'T200000','DURATION:PT10M',
        'SUMMARY:卜运居 · 回看塔罗日记','BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0S',
        'DESCRIPTION:回看七天前的记录','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
