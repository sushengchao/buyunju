import { make, button } from './elements.js';
import { calendarStamp, localTimes, planets, skyBodies } from './astro-math.js';
import { moveDay, period, forecast, turningPoints } from './astro-events.js';
import { signs } from './orbit-wheel.js';
import { comparison, signRange } from './orbit-reading.js';
import { calendar, skyReminder } from './schedule.js';

function title(row) {
    const name=planets[row.i][1];
    if (row.type==='station') return name+(row.retrograde?'开始逆行':'恢复顺行');
    if (row.type==='ingress') return name+(row.retrograde?'逆行回到':'进入')+signs[row.sign];
    return '行运'+name+' '+row.name+' 本命'+planets[row.a][1];
}

function download(rows) {
    const items=rows.map(row=>skyReminder(row,title(row)));
    const file=new Blob([calendar(items,new Date())],{type:'text/calendar;charset=utf-8'});
    const a=make('a');
    a.download='卜运居-星象提醒.ics';
    a.href=URL.createObjectURL(file);
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}

const types={aspect:'个人相位',station:'逆行与顺行',ingress:'星体换座'};
function timeline(host,{events,upcoming},days,zone,outer,personal,reminders,inspect) {
    const status=make('p','muted');
    status.setAttribute('role','status');
    const stamp=row=>calendarStamp(row.at,zone);
    function exportFile(rows) {
        download(rows);
        status.textContent='已生成 '+rows.length+' 条星象的日历文件。请导入系统日历并检查通知设置。';
    }
    function actions(row) {
        const box=make('div','orbit-actions');
        const event=skyReminder(row,title(row));
        const alert=button('提醒我','text-button',()=>{
            if (!reminders.toggle(event)) {
                status.textContent='未能保存提醒，请确认事件尚未发生且浏览器允许本机存储。';
                return;
            }
            status.textContent=alert.getAttribute('aria-pressed')==='true' ?
                '已开启本机提醒。网页关闭后，请使用系统日历提醒。' : '已取消这条站内提醒。';
        });
        alert.dataset.event=event.id;
        alert.dataset.at=event.at;
        alert.setAttribute('aria-label',title(row)+' '+stamp(row)+' 站内提醒');
        const save=button('日历 ↓','text-button',()=>exportFile([row]));
        save.setAttribute('aria-label','添加到日历 · '+title(row)+' '+stamp(row));
        box.append(alert,save);
        return box;
    }
    const manage=button('提醒设置','text-button',reminders.open);
    function sync() {
        const active=new Set(reminders.events().map(item=>item.id));
        manage.textContent='提醒设置 · '+active.size;
        for (const btn of host.querySelectorAll('[data-event]')) {
            const enabled=active.has(btn.dataset.event);
            btn.hidden=!enabled && Number(btn.dataset.at)<=Date.now();
            btn.setAttribute('aria-pressed',String(enabled));
            btn.textContent=enabled?'✓ 已设置':'提醒我';
            btn.title=enabled?'点击取消这条提醒':'在事件发生时提醒';
        }
    }

    const block=make('section','panel space-panel orbit-stations');
    const top=make('div','sky-row');
    top.append(make('h2','','逆行与顺行'),manage);
    const explanation=make('p','muted');
    const mercury=make('div','orbit-mercury');
    const more=make('details','orbit-more');
    block.append(top,explanation,mercury,more,status);
    function directions(bodies,turns) {
        const retro=bodies.slice(2).filter(body=>body.retrograde).map(body=>body.name);
        explanation.textContent=(retro.length?'盘面逆行中　'+retro.join('、'):'盘面行星均为顺行')+
            '　·　水星当前或下一轮逆行，可能超出日历范围。以下均为估算时刻（'+zone+'）。';
        mercury.replaceChildren();
        for (const row of turns.filter(row=>row.i===2)) {
            const card=make('div','orbit-turn');
            const when=make('div');
            when.append(make('strong','',title(row)),make('p','orbit-sub',stamp(row)+' · '+signs[row.sign]));
            card.append(make('span','orbit-symbol','☿'),when,actions(row));
            mercury.append(card);
        }
        more.replaceChildren(make('summary','','其他行星的下一次转向'));
        for (const row of turns.filter(r=>r.i!==2).sort((a,b)=>a.at-b.at)) {
            const line=make('div','sky-row');
            line.append(make('span','',stamp(row)+'　'+title(row)+' · '+signs[row.sign]),actions(row));
            more.append(line);
        }
    }
    directions(outer,upcoming);
    function focusDate(date,event) {
        const snapshot=inspect(date,event);
        directions(snapshot.outer,turningPoints(snapshot.instant));
        sync();
        if (event) {
            const chart=host.previousElementSibling;
            chart.tabIndex=-1;
            chart.focus({preventScroll:true});
            chart.scrollIntoView({block:'start'});
        }
    }

    const track=make('section','panel space-panel orbit-track');
    const line=make('div','sky-row');
    const type=make('select'), body=make('select');
    type.setAttribute('aria-label','星象类型');
    body.setAttribute('aria-label','行运星体');
    type.add(new Option('全部星象',''));
    for (const [key,text] of Object.entries(types)) {
        if (personal || key!=='aspect') type.add(new Option(text,key));
    }
    body.add(new Option('全部星体',''));
    planets.forEach(([,name],i)=>body.add(new Option(name,i)));
    const filters=make('div','orbit-filters');
    let shown=[];
    const save=button('添加到日历 ↓','button button-outline',()=>exportFile(shown));
    filters.append(type,body,save);
    line.append(make('h2','','行运时间轴'),filters);
    const subtitle=make('p','muted',days[0].date+(days.length>1?' 至 '+days.at(-1).date:'')+'　·　'+zone+
        (personal?'　·　相位时间为精确交角的估算时刻。':'　·　选择准确的出生资料后可加入本命相位。'));
    const calendarGrid=make('div','orbit-days');
    const eventsBox=make('div','orbit-rows');
    const count=make('div','sky-row orbit-count');
    const caption=make('strong');
    caption.setAttribute('role','status');
    const clear=button('显示全部日期','text-button',()=>{selected='';focusDate(days[0].date);filter();});
    count.append(caption,clear);
    let selected='';
    const dated=events.map(r=>({...r,date:stamp(r).slice(0,10)}));
    function filter() {
        const matches=dated.filter(row=>(!type.value || row.type===type.value) && (!body.value || row.i===Number(body.value)));
        calendarGrid.replaceChildren();
        if (days.length>1) {
            const week='一二三四五六日';
            for (const c of week) calendarGrid.append(make('span','',c));
            days.forEach(({date},i)=>{
                const onDay=matches.filter(row=>row.date===date);
                const pick=button('','orbit-day',()=>{
                    selected=selected===date ? '' : date;
                    focusDate(selected || days[0].date);
                    filter();
                    calendarGrid.querySelector('[data-day="'+date+'"]').focus({preventScroll:true});
                });
                if (!i) pick.style.gridColumnStart=String((new Date(date).getUTCDay()+6)%7+1);
                pick.dataset.day=date;
                pick.setAttribute('aria-label',date+'，'+onDay.length+' 条星象');
                pick.setAttribute('aria-pressed',String(date===selected));
                pick.append(make('span','',date.slice(-2)==='01' ? Number(date.slice(5,7))+'/1' : Number(date.slice(-2))));
                const dots=make('span','orbit-dots');
                for (const key of Object.keys(types)) if (onDay.some(row=>row.type===key)) dots.append(make('i',key));
                pick.append(dots);
                calendarGrid.append(pick);
            });
        }
        shown=matches.filter(row=>!selected || row.date===selected);
        save.disabled=!shown.length;
        clear.hidden=!selected;
        caption.textContent=(selected || '所选范围')+'　·　'+shown.length+' 条';
        eventsBox.replaceChildren();
        eventsBox.scrollTop=0;
        if (!shown.length) eventsBox.append(make('p','muted','这段时间没有匹配的星象。试试调整筛选条件，或切换到 30 天。'));
        for (const row of shown) {
            const item=make('div','orbit-event');
            const detail=button('','orbit-jump',()=>focusDate(row.date,row));
            detail.setAttribute('aria-label','查看此刻星盘 · '+title(row)+' '+stamp(row));
            const text=row.type==='aspect' ? row.angle+'° · '+planets[row.a][3] :
                row.type==='station' ? signs[row.sign] : planets[row.i][3];
            detail.append(make('strong','',title(row)+' ↗'),make('span','orbit-sub',text));
            const when=make('time','',stamp(row));
            when.dateTime=new Date(row.at).toISOString();
            item.append(make('i',row.type),when,detail,actions(row));
            eventsBox.append(item);
        }
        sync();
    }
    type.onchange=body.onchange=filter;
    const key=make('div','orbit-key');
    for (const [id,name] of Object.entries(types)) {
        if (!personal && id==='aspect') continue;
        key.append(make('i',id),name);
    }
    track.append(line,subtitle);
    if (days.length>1) track.append(calendarGrid,key);
    track.append(count,eventsBox,make('p','muted','日历按当前筛选导出，含星体和事件时刻，不含姓名、出生时间或地点。站内提醒需保持网页打开。'));
    host.replaceChildren(block,track);
    filter();
    return sync;
}

export function setupTransits({byId:$,message,getZone,todayIn,getReminders},picker) {
    const date=$('transit-date'), zone=$('transit-zone'), form=$('transit-controls');
    const chart=$('transit-chart'), list=$('transit-events');
    const buttons=$('transit-range').querySelectorAll('button');
    let birth,worker,refresh,days=7,version=0;
    function leave() {
        version++;
        worker?.terminate();
        worker=null;
        refresh=null;
    }
    function reset() {
        leave();
        birth=null;
        date.value=zone.value='';
        days=7;
        chart.replaceChildren();
        list.replaceChildren();
    }
    function draw() {
        leave();
        chart.replaceChildren();
        list.replaceChildren();
        const current=version;
        const first=date.value;
        let tz,range;
        try {
            if (!zone.value.trim()) throw Error();
            tz=new Intl.DateTimeFormat('en',{timeZone:zone.value.trim()}).resolvedOptions().timeZone;
            range=period(first,tz,days);
        } catch {
            message('transit-status','请核对起始日和显示时区。可选择 1900 至 2100 年之间当地存在的日期。','error');
            return;
        }
        zone.value=tz;
        $('transit-prev').disabled=first==='1900-01-01';
        $('transit-next').disabled=range.at(-1).date==='2100-12-31';
        for (const button of buttons) button.setAttribute('aria-pressed',String(Number(button.dataset.days)===days));
        const natal=birth && !birth.unknown ? birth.bodies : [];
        const now=Date.now();
        function inspect(day,event) {
            const span=range.find(row=>row.date===day);
            const live=now>=span.start && now<span.end;
            const instant=event?.at ?? (live ? now : +(localTimes(day,'12:00',tz)[0] || span.start));
            const outer=skyBodies(new Date(instant));
            const controls=make('div','orbit-inline');
            controls.append(button(birth?'更换本命盘':'选择本命盘　✧','button button-primary',()=>{
                picker.open('选择本命盘',birth?.record,person=>{birth=person;draw();});
            }));
            if (birth) {
                controls.append(make('span','muted',birth.record.name || birth.record.date),
                    button('清除','text-button',()=>{birth=null;draw();}));
                if (birth.unknown) {
                    controls.append(make('p','muted','出生时间不详。太阳 '+signRange(birth.bodies[0])+'，月亮 '+signRange(birth.bodies[1])+'。仅显示公共星象。'));
                }
            } else controls.append(make('span','muted','加入出生资料，查看个人相位'));
            const heading=event ? title(event) : (live?'今日':'当日')+(natal.length?'个人星象':'星象');
            const caption='✦　'+calendarStamp(instant,tz)+'　·　'+tz;
            const result=comparison({inner:natal,outer,transit:true,heading,caption,controls,event});
            chart.replaceChildren(result.hero);
            return {instant,outer};
        }
        const {instant,outer}=inspect(first);
        const job={start:range[0].start,end:range.at(-1).end,natal,instant};
        list.append(make('p','muted','正在计算行运和星体转向…'));
        message('transit-status');
        function finish(data) {
            if (version!==current) return;
            worker?.terminate();
            worker=null;
            if (data.error) {
                list.replaceChildren(make('p','message','星象时间轴计算失败，请更换日期后重试。'));
                return;
            }
            refresh=timeline(list,data,range,tz,outer,natal.length>0,getReminders(),inspect);
        }
        function fallback() {
            if (version!==current) return;
            let result;
            try { result=forecast(job); } catch { result={error:true}; }
            finish(result);
        }
        try {
            worker=new Worker(new URL('./astro-worker.js',import.meta.url),{type:'module'});
            worker.onmessage=e=>finish(e.data);
            worker.onerror=e=>{e.preventDefault();fallback();};
            worker.postMessage(job);
        } catch { fallback(); }
    }
    function step(direction) {
        if (!form.reportValidity()) return;
        date.value=[moveDay(date.value,days*direction),'1900-01-01','2100-12-31'].sort()[1];
        draw();
    }
    $('transit-prev').onclick=()=>step(-1);
    $('transit-next').onclick=()=>step(1);
    $('transit-now').onclick=()=>{
        try { date.value=todayIn(zone.value.trim()); } catch { /* draw reports an invalid zone */ }
        draw();
    };
    form.onsubmit=e=>{e.preventDefault();draw();};
    date.onchange=()=>{ if (date.validity.valid) draw(); };
    for (const button of buttons) button.onclick=()=>{days=Number(button.dataset.days);draw();};
    for (const name of ['storage','sky-reminders','focus']) window.addEventListener(name,()=>refresh?.());
    return {reset,leave,show(person,day) {
        if (person) birth=person;
        zone.value=day?.zone || zone.value || getZone();
        date.value=day?.date || date.value || todayIn(zone.value);
        draw();
    }};
}
