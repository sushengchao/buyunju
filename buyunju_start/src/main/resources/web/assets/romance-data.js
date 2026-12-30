import { moonMonth } from './astro-math.js';

export const themes = {
    birth: {
        title:'出生那天的月亮', labels:['我的生日'], names:['我的月亮'], dates:['1998-06-03'],
        lines:['那一年，月亮见证了你的到来。','愿你像月亮一样，拥有自己的圆缺与光芒。','抬头看月亮，也记得看看一路走来的自己。']
    },
    pair: {
        title:'两个人的月亮', labels:['我的生日','对方生日'], names:['我','你'], dates:['1998-06-03','2000-02-25'],
        lines:['在不同的时间，我们曾被同一轮月亮照亮。','相隔万里，仍可共赏一轮月。','在星河的两端，写下同一个想念。']
    },
    anniversary: {
        title:'纪念这一天', labels:['纪念日期'], names:['我们的纪念日'], dates:['2024-04-24'],
        lines:['把这一天的月光，留给以后的我们。','那天的故事，月亮也记得。','岁月有回声，月光有归处。']
    }
};

export function keepsakeMoon(date, zone, mode, todayIn) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < '1900-01-01' || date > '2100-12-31') {
        throw Error('日期范围为 1900 至 2100 年。');
    }
    let tz;
    try {
        tz = new Intl.DateTimeFormat('en',{timeZone:zone.trim()}).resolvedOptions().timeZone;
    } catch { throw Error('请在时区设置中选择有效时区。'); }
    if (mode !== 'anniversary' && date > todayIn(tz)) throw Error('生日不能晚于当地今天。');
    const day = moonMonth(date.slice(0,7),tz).days[Number(date.slice(8))-1];
    if (day?.date !== date) throw Error('请检查日期。');
    if (day.skipped) throw Error('所选时区跳过了这一天，请检查日期或时区。');
    return {date,zone:tz,day};
}
