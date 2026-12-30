import { make, button } from './elements.js';
import { readArchives } from './archives.js';
import { localTimes } from './astro-math.js';
import { birthSky } from './astro-events.js';
import { comparison, relationshipNotes, signRange } from './orbit-reading.js';
import { setupTransits } from './transits.js';

function birthPicker({byId:$,message,getZone}) {
    const form=$('orbit-form'), dialog=$('orbit-birth'), source=$('orbit-source');
    const date=$('orbit-date'), time=$('orbit-time'), zone=$('orbit-zone'), unknown=$('orbit-unknown');
    const fold=$('orbit-fold'), fields=$('orbit-fields');
    const error=text=>message('orbit-error',text,'error');
    let choices, done;
    function resetFold() {
        fold.replaceChildren();
        $('orbit-fold-wrap').hidden=true;
        fold.required=false;
    }
    function update() {
        resetFold();
        const stored=choices[source.value];
        fields.hidden=!!stored;
        for (const control of fields.querySelectorAll('input')) control.disabled=!!stored;
        time.disabled=!!stored || unknown.checked;
        $('orbit-description').textContent=stored ?
            [stored.date,stored.unknown?'时间不详':stored.time+(stored.fold===1?'（第二次）':''),stored.zone].join('　') :
            '填写出生资料，或从上方选择本机档案。';
    }
    source.onchange=update;
    unknown.onchange=update;
    form.oninput=e=>{
        if (e.target!==fold) resetFold();
        error();
    };
    form.onsubmit=e=>{
        e.preventDefault();
        try {
            const stored=choices[source.value];
            const record=stored || {date:date.value,time:unknown.checked?'':time.value,unknown:unknown.checked,zone:zone.value.trim()};
            if (!stored && !record.unknown) {
                const times=localTimes(record.date,record.time,record.zone);
                if (times.length>1 && !fold.value) {
                    fold.replaceChildren(new Option('请选择',''));
                    times.forEach((t,i)=>fold.add(new Option('第 '+(i+1)+' 次 · UTC '+t.toISOString().slice(0,16).replace('T',' '),i)));
                    $('orbit-fold-wrap').hidden=false;
                    fold.required=true;
                    fold.focus();
                    return;
                }
                record.fold=Number(fold.value || 0);
            }
            const sky=birthSky(record);
            dialog.close();
            done({...sky,record});
        } catch (e) {
            error(e instanceof RangeError && /[\u4e00-\u9fff]/.test(e.message) ? e.message : '请核对日期、时间和出生地时区。');
        }
    };
    $('orbit-to-chart').onclick=()=>dialog.close();
    function open(title,initial,onPick) {
        done=onPick;
        form.reset();
        error();
        $('orbit-birth-title').textContent=title;
        choices={};
        source.replaceChildren(new Option('手动填写',''));
        if (initial) {
            choices.current=initial;
            source.add(new Option('正在使用的资料','current'));
        }
        try {
            readArchives().forEach((r,i)=>{
                choices['archive-'+i]=r;
                source.add(new Option(r.name,'archive-'+i));
            });
        } catch { error('无法读取本机档案，仍可手动填写。'); }
        date.value=initial?.date || '';
        time.value=initial?.time || '';
        zone.value=initial?.zone || getZone();
        unknown.checked=!!initial?.unknown;
        update();
        dialog.showModal();
    }
    return {open,close(){
        dialog.close();
        done=choices=null;
        source.replaceChildren();
        form.reset();
        $('orbit-description').textContent='';
    }};
}

const example = [
    {date:'1996-06-16',time:'08:20',zone:'Asia/Shanghai'},
    {date:'1994-02-24',time:'21:30',zone:'Asia/Shanghai'}
];
function label(birth) {
    const record=birth.record;
    return record.name || (record.date+' · '+(record.unknown?'时间不详':record.time)+' · '+record.zone);
}

function synastry({byId:$,preview},picker) {
    const stage=$('synastry');
    let pair=[null,null];
    function show(initial) {
        if (initial) pair[0]=initial;
        const demo=!pair.some(Boolean);
        const people=demo ? example.map(record=>({record,...birthSky(record)})) : pair;
        const [a,b]=people;
        const controls=make('div','orbit-people');
        const swap=button('⇄','orbit-swap',()=>{ pair.reverse(); show(); });
        swap.disabled=demo;
        swap.setAttribute('aria-label','交换内外盘');
        people.forEach((person,i)=>{
            const name=i?'B · 外盘':'A · 内盘';
            const pick=button('','orbit-person',()=>picker.open('选择 '+name,pair[i]?.record,next=>{
                pair[i]=next;
                show();
            }));
            pick.append(make('strong','',name),make('span','',demo?'选择出生资料':person ? label(person) : '添加另一份出生资料'),
                make('small','',person && !demo ? '更换':'＋'));
            if (i) controls.append(swap);
            controls.append(pick);
        });
        stage.replaceChildren(controls);
        if (!a || !b) {
            const empty=make('div','orbit-empty panel');
            empty.append(make('h2','','还差一份出生资料'),make('p','muted','可以选择已有档案，也可以临时填写对方允许你使用的资料。'),
                button('选择'+(a?' B ':' A ')+'的资料','button button-primary',()=>controls.querySelectorAll('.orbit-person')[a?1:0].click()));
            stage.append(empty);
        } else {
            let rows=[];
            const quick=make('div','orbit-inline');
            quick.append(make('p','muted',demo?'示例合盘仅供预览，选择上方 A 和 B 换成自己的资料。':'选择星体或相位，查看两人的具体落座。'));
            if (a.unknown || b.unknown) {
                const info=make('section','panel space-panel orbit-uncertain');
                info.append(make('h2','','当日落座对照'),make('p','muted','有一方出生时间不详。仅展示当天可能的落座，暂不绘制精确双盘和相位。'));
                for (const [i,body] of a.bodies.entries()) {
                    const row=make('div','sky-row');
                    row.append(make('span','','A · '+signRange(body)),make('strong','',body.name),make('span','','B · '+signRange(b.bodies[i])));
                    info.append(row);
                }
                stage.append(info);
            } else {
                const result=comparison({inner:a.bodies,outer:b.bodies,heading:'双人星盘叠加',controls:quick,
                    caption:demo?'✦　示例合盘　/　相位预览':'✦　双人合盘　/　十星体'});
                rows=result.rows;
                stage.append(result.hero);
            }
            stage.append(relationshipNotes(a,b,rows));
            const share=button('分享合盘摘要 ↗','button button-outline',()=>{
                const summary=[demo?'卜运居 · 示例合盘':'卜运居 · 双人合盘',
                    ...[a,b].map((p,i)=>(i?'B':'A')+'　'+p.bodies.slice(0,3).map(s=>s.name+' '+signRange(s)).join(' · ')),
                    ...rows.slice(0,3).map(r=>'A '+a.bodies[r.a].name+'　'+r.name+'　B '+b.bodies[r.b].name),
                    '仅供娱乐与交流。'];
                preview('双人合盘',summary.join('\n'),'只列双方落座和部分相位，已隐藏档案名称、出生日期、时间和地点。请先征得对方同意。');
            });
            const bar=make('div','plan-actions');
            bar.append(share,make('span','muted','按地心黄经对照。合相、对冲容许度 8°，刑相、拱相 6°，六合 4°。'));
            stage.append(bar);
        }
        if (!demo) stage.append(button('清空双人资料','text-button orbit-clear',()=>{ pair=[null,null]; show(); }));
        stage.append(make('p','muted','合盘用于交流和自我观察，无法推断对方的真实想法或关系结果。'));
    }
    return {show,reset(){pair=[null,null];stage.replaceChildren();}};
}

export function setupOrbits(options) {
    const picker=birthPicker(options);
    const pair=synastry(options,picker);
    const transits=setupTransits(options,picker);
    function leave() {
        picker.close();
        transits.leave();
    }
    return {show(view,initial) {
        const record=initial?.birth;
        const birth=record ? {record,...birthSky(record)} : null;
        if (view==='transits') transits.show(birth,initial?.day);
        else pair.show(birth);
    },leave,reset(){
        leave();
        transits.reset();
        pair.reset();
    }};
}
