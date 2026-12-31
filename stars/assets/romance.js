import { make } from './elements.js';
import { readArchives } from './archives.js';
import { themes, keepsakeMoon } from './romance-data.js';
import { createPoster } from './moon-poster.js';
import { zodiacProfiles } from './zodiac-data.js';
import { disc } from './lunar.js';

const zodiac = [...zodiacProfiles.values()];
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function setupRomance({ byId:$, message, todayIn, getZone, getBirthday }) {
    const canvas = $('moon-poster'), poster = createPoster(canvas), preview = $('poster-preview');
    const words = $('poster-message'), dateCheck = $('poster-date'), save = $('poster-save'), share = $('poster-share');
    const zones = [$('zone-a'),$('zone-b')];
    const readings = $('moon-readings');
    let mode, form, drafts, layout, palette, size, paused, url, snapshot, records, version=0;
    const fields = [0,1].map((i) => {
        const row = make('div','poster-fields');
        const label = make('label'), nameLabel = make('label');
        const prompt = make('span'), namePrompt = make('span');
        const date = make('input'), name = make('input');
        date.type = 'date';
        date.id = 'keepsake-date-' + i;
        date.min = '1900-01-01';
        date.max = '2100-12-31';
        name.id = 'keepsake-name-' + i;
        name.autocomplete = 'off';
        const archive = make('select');
        archive.setAttribute('aria-label',i ? '从档案读取对方生日' : '从档案读取我的生日');
        archive.onchange = () => {
            const record = records[Number(archive.value)];
            if (!archive.value || !record) return;
            date.value = record.date;
            zones[i].value = record.zone;
            archive.value = '';
            update();
        };
        label.append(prompt,date);
        nameLabel.append(namePrompt,name);
        row.append(label,nameLabel,archive);
        $('moon-people').append(row);
        for (const input of [date,name,zones[i]]) input.oninput = update;
        return {row, label:prompt, namePrompt, name, date, archive};
    });
    for (const [id,key,change] of [
        ['romance-modes','mode',value => switchMode(value)],
        ['poster-layout','layout',value => {layout=value; paused=reduce(); update();}],
        ['poster-palettes','palette',value => {palette=value; update();}],
        ['poster-size','size',value => {size=value; update();}]
    ]) {
        for (const btn of $(id).children) btn.onclick = () => change(btn.dataset[key]);
    }
    function mark(group,key,current) {
        for (const btn of $(group).children) btn.setAttribute('aria-pressed',String(btn.dataset[key]===current));
    }
    function newForm(next) {
        return {
            people:themes[next].labels.map(()=>({name:'',date:'',zone:getZone()||'Asia/Shanghai'})),
            phrase:0, words:themes[next].lines[0], dates:false
        };
    }
    function switchMode(next,target) {
        mode=next;
        form = drafts[mode] ??= newForm(mode);
        const theme = themes[mode];
        if (target?.date) {
            form = drafts[mode] = newForm(mode);
            form.people[0].date = target.date;
            form.people[0].zone = target.zone || form.people[0].zone;
        }
        const anniversary = mode==='anniversary';
        mark('romance-modes','mode',mode);
        $('romance-heading').textContent = theme.title;
        $('zone-first').textContent = anniversary ? '纪念地时区' : '我的时区';
        $('zone-second').hidden = mode!=='pair';
        $('romance-profile').hidden = !getBirthday() || anniversary;
        $('romance-zones').open = false;
        $('poster-layout').hidden = mode!=='pair';
        fields.forEach(({row,label,date,name,namePrompt,archive},i)=>{
            const person = form.people[i];
            row.hidden = !person;
            if (!person) return;
            label.textContent = theme.labels[i];
            namePrompt.textContent = anniversary ? '纪念日名称' : i ? '对方昵称' : '我的昵称';
            name.maxLength = mode==='pair' ? 8 : 16;
            name.placeholder = theme.names[i] + '（选填）';
            name.value = person.name;
            date.value = person.date;
            zones[i].value = person.zone;
            archive.hidden = anniversary || !records.length;
            archive.replaceChildren(new Option('从星盘档案填入生日和时区',''));
            if (!archive.hidden) records.forEach((r,j)=>archive.add(new Option(r.name,String(j))));
        });
        words.value = form.words;
        dateCheck.checked = form.dates;
        update();
    }
    function facts(people) {
        readings.replaceChildren();
        for (const person of people) {
            const {day,name,date,zone} = person;
            const row = make('article','panel moon-reading');
            const text = make('div');
            text.append(make('p','muted',name + ' · ' + date + ' · ' + zone),
                make('h3','',day.phase + '　' + (day.fraction*100).toFixed(1) + '% 亮面'),
                make('p','muted','月龄 ' + day.age.toFixed(1) + ' 天　·　月亮在' + zodiac[day.sign].name));
            row.append(disc(day,136),text);
            readings.append(row);
        }
    }
    function update() {
        version++;
        message('poster-status');
        const theme = themes[mode];
        const people = form.people;
        people.forEach((person,i)=>{
            person.name = fields[i].name.value;
            person.date = fields[i].date.value;
            person.zone = zones[i].value;
        });
        form.words = words.value;
        form.dates = dateCheck.checked;
        $('zone-caption').textContent = [...new Set(people.map(p=>p.zone.trim()))].join(' · ');
        $('poster-stage').classList.toggle('portrait',size==='wallpaper');
        mark('poster-palettes','palette',palette);
        mark('poster-layout','layout',layout);
        mark('poster-size','size',size);
        const example = people.every(p=>!p.date);
        const missing = people.findIndex(p=>!p.date);
        const ready = missing===-1;
        const active = [];
        let problem;
        for (const [i,p] of people.entries()) {
            if (!p.date && !example) continue;
            try {
                const info = keepsakeMoon(p.date || theme.dates[i],p.zone,mode,todayIn);
                active.push({...info,name:p.name.trim() || theme.names[i]});
            } catch (error) {
                problem=theme.labels[i] + ' · ' + error.message;
                break;
            }
        }
        const view = active.length===2 ? layout : 'twin';
        $('poster-example').hidden = ready && !problem;
        $('poster-example').textContent = problem ? '请检查资料' : example ? '示例预览' : '等待另一份生日';
        $('poster-pause').hidden = view!=='orbit' || !!problem;
        $('poster-pause').textContent = paused ? '继续旋转' : '暂停';
        save.disabled = share.disabled = !ready || !!problem;
        $('poster-zoom').disabled = $('poster-check').disabled = !!problem;
        save.textContent = size==='wallpaper' ? '保存壁纸 ↓' : '保存海报 ↓';
        const prompt = example ? '填写' + (mode==='pair' ? '两个生日' : theme.labels[0]) + '后即可保存，也可以先填入示例。'
            : ready ? '' : '请继续填写' + theme.labels[missing] + '。';
        message('romance-status',problem || prompt,problem ? 'error' : '');
        if (problem) {
            poster.clear();
            canvas.setAttribute('aria-label',problem);
            readings.replaceChildren();
            return;
        }
        poster.update({mode,people:active,words:form.words,showDate:form.dates,layout:view,palette,size,
            paused:paused || preview.open || document.hidden});
        canvas.setAttribute('aria-label',(example?'示例 · ':'') + active.map(p=>p.name + ' · ' + p.day.phase).join('，'));
        facts(example ? [] : active);
    }
    $('romance-sample').onclick = () => {
        form.people.forEach((_,i)=>{
            fields[i].date.value = themes[mode].dates[i];
            zones[i].value='Asia/Shanghai';
        });
        update();
    };
    $('romance-profile').onclick = () => {
        if (getBirthday()) fields[0].date.value=getBirthday();
        update();
    };
    $('romance-clear').onclick = () => {
        delete drafts[mode];
        layout='twin';
        size='square';
        palette='dawn';
        switchMode(mode);
    };
    $('poster-phrase').onclick = () => {
        const lines = themes[mode].lines;
        form.phrase=(form.phrase+1)%lines.length;
        words.value=lines[form.phrase];
        update();
    };
    $('poster-pause').onclick = () => {paused=!paused; update();};
    words.oninput = dateCheck.onchange = update;

    function download(blob) {
        const link = make('a');
        link.href=URL.createObjectURL(blob);
        link.download = '卜运居-' + (size==='square'?'月相海报':'月相壁纸') + '.png';
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    }
    function output(action) {
        if (action==='zoom') {
            $('preview-save').disabled=true;
            $('preview-size').textContent='正在生成预览…';
            preview.showModal();
            update();
        }
        const stamp=version;
        message('poster-status');
        canvas.toBlob(async blob => {
            if (version!==stamp) return;
            if (!blob) {
                if (action==='zoom') $('preview-size').textContent='无法生成预览，请重试。';
                else message('poster-status','未能生成图片，请重试。','error');
                return;
            }
            if (action==='zoom') {
                snapshot=blob;
                url=URL.createObjectURL(blob);
                $('poster-full').src=url;
                $('preview-save').disabled=save.disabled;
                $('preview-size').textContent=(save.disabled?'示例 · ':'') + 'PNG　1080 × ' + canvas.height;
            } else if (action==='share') {
                const file=new File([blob],'月相纪念.png',{type:'image/png'});
                try {
                    if (!navigator.canShare({files:[file]})) throw Error();
                    await navigator.share({files:[file]});
                } catch (error) {
                    if (error.name!=='AbortError' && version===stamp) message('poster-status','当前设备无法直接分享图片，请先保存图片。','error');
                }
            } else download(blob);
        },'image/png');
    }
    save.onclick = () => output('download');
    share.hidden=!(navigator.share && navigator.canShare);
    share.onclick = () => output('share');
    $('poster-zoom').onclick = $('poster-check').onclick = () => output('zoom');
    $('preview-save').onclick = () => { if (snapshot) download(snapshot); };
    $('preview-close').onclick = () => preview.close();
    preview.onclose = () => {
        URL.revokeObjectURL(url);
        snapshot=url=null;
        $('poster-full').removeAttribute('src');
        if (mode && location.hash==='#romance') update();
    };
    document.addEventListener('visibilitychange',()=>{
        if (mode && location.hash==='#romance' && layout==='orbit' && !preview.open) update();
    });
    function leave() {
        version++;
        preview.close();
        poster.clear();
    }
    function reset() {
        leave();
        drafts = {};
        records = [];
        mode = form = null;
        size='square';
        palette='dawn';
        layout='twin';
        paused=reduce();
        for (const field of fields) {
            field.date.value = field.name.value = '';
            field.archive.replaceChildren();
        }
        words.value='';
        readings.replaceChildren();
    }
    reset();
    return {leave,reset,show(target) {
        try { records=readArchives(); } catch { records=[]; }
        switchMode(target?.mode || mode || 'pair',target);
    }};
}
