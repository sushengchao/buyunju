import { labelAngles } from './chart-wheel.js';
import { degrees } from './astro-math.js';
import { zodiacProfiles } from './zodiac-data.js';
import { make, button } from './elements.js';

export const signs = [...zodiacProfiles.values()].map(p=>p.name);
export const position = body => signs[body.sign]+' '+degrees(body.lon);
export const aspectColor = angle => angle===0 ? '#ffda91' : angle===90 || angle===180 ? '#ff93bc' : '#84dbff';
const colors = ['#82f4ee','#d4b4ff'];
const themes = ['#ffb289','#9edfc1','#e0c0ff','#87cdff'];

// The two rings share the same zodiac, with 0° Aries on the left.
// Only the labels are separated. Small dots and connecting lines keep the measured longitude.
export function orbitWheel(inner,outer,aspects,titles,select) {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','-292 -292 584 584');
    svg.setAttribute('role','group');
    svg.setAttribute('aria-label',titles.filter(Boolean).join('与')+' · 点选星体');
    function add(tag,attrs,parent=svg) {
        const node=document.createElementNS(ns,tag);
        for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
        parent.append(node);
        return node;
    }
    function xy(deg,r) {
        const a=deg*Math.PI/180;
        return [-r*Math.cos(a),r*Math.sin(a)];
    }
    function line([x1,y1],[x2,y2],stroke,width=1,opacity=1) {
        return add('line',{x1,y1,x2,y2,stroke,opacity,'stroke-width':width});
    }
    function dot([cx,cy],r,stroke,fill='none',parent=svg) {
        return add('circle',{cx,cy,r,stroke,fill},parent);
    }
    function text([x,y],value,fill,size,parent=svg) {
        const node=add('text',{x,y:y+size*.34,fill,'font-size':size,'text-anchor':'middle'},parent);
        node.textContent=value;
    }
    for (const r of [283,274,265,223,215,171,159,106,98]) dot([0,0],r,'#acbeff55');
    dot([0,0],274,'#bcceff88','#0c133569');
    for (let i=0;i<360;i+=2) {
        line(xy(i,274),xy(i,i%10===0 ? 264 : 270),'#d0dfff',i%10===0 ? 1.6 : 1,.75);
    }
    [...zodiacProfiles.values()].forEach(({glyph},i)=>{
        const angle=i*30;
        line(xy(angle,98),xy(angle,265),'#8fa3ee',1,.34);
        const d='M'+xy(angle,244).join(' ')+' A244 244 0 0 0 '+xy(angle+30,244).join(' ');
        add('path',{d,fill:'none',stroke:themes[i%4],opacity:.085,'stroke-width':40});
        dot(xy(angle,274),2.5,'none','#e3bcff');
        text(xy(angle+15,244),glyph+'\uFE0E',themes[i%4],29);
    });
    const lines=aspects.map(({a,b,angle})=>{
        const node=line(xy((inner.length ? inner : outer)[a].lon,98),xy(outer[b].lon,inner.length?159:98),aspectColor(angle),1.8,.62);
        if (angle===60 || angle===90) node.setAttribute('stroke-dasharray','5 4');
        return node;
    });
    const badges=[];
    for (const [ring,bodies] of [inner,outer].entries()) {
        if (!bodies.length) continue;
        const labels=labelAngles(bodies);
        const color=colors[ring];
        bodies.forEach((body,i)=>{
            const coord=xy(labels[i],!inner.length ? 151 : ring ? 192 : 131);
            const point=xy(body.lon,inner.length && ring ? 159 : 98);
            line(point,coord,color,1.3,.8);
            dot(point,3.8,'#112340',color);
            const title=titles[ring]+' · '+body.name+' · '+position(body)+(body.retrograde?' · 逆行':'');
            const badge=add('g',{tabindex:0,role:'button','aria-label':title,'aria-pressed':'false'});
            add('title',{},badge).textContent=title;
            dot(coord,inner.length && !ring ? 16 : 20,color,ring?'#352961':'#103a51',badge);
            text(coord,body.glyph+'\uFE0E',color,inner.length && !ring ? 24 : 28,badge);
            if (body.retrograde) text([coord[0]+15,coord[1]-12],'R','#ffd29d',12,badge);
            badge.onclick=()=>select(ring,i);
            badge.onkeydown=e=>{
                if (e.key==='Enter' || e.key===' ') {
                    e.preventDefault();
                    select(ring,i);
                }
            };
            badges.push({badge,ring,i});
        });
    }
    if (!inner.length) text([0,0],'✦','#fce3ab',32);
    function highlight(ring,index,pair) {
        for (const {badge,ring:r,i} of badges) {
            const selected=pair ? (r===0 ? pair.a : pair.b)===i || (!inner.length && pair.a===i) : r===ring && i===index;
            badge.setAttribute('aria-pressed',String(selected));
        }
        lines.forEach((line,i)=>{
            const active=pair ? aspects[i]===pair : (ring===0 ? aspects[i].a : aspects[i].b)===index ||
                (!inner.length && aspects[i].a===index);
            line.setAttribute('opacity',active ? '1' : '.25');
            line.setAttribute('stroke-width',active ? '3.2' : '1.5');
        });
    }
    const art=make('div','orbit-art');
    const legend=make('div','orbit-legend');
    titles.forEach((name,i)=>{
        if (!name) return;
        const label=make('span','',name);
        label.style.color=colors[i];
        legend.append(label);
    });
    legend.append(make('span','','R 逆行'));
    const reset=button('显示全部连线','text-button',()=>{
        for (const link of lines) {
            link.setAttribute('opacity','.62');
            link.setAttribute('stroke-width','1.8');
        }
        badges.forEach(({badge})=>badge.setAttribute('aria-pressed','false'));
    });
    if (lines.length) legend.append(reset);
    art.append(svg,legend);
    return {art,highlight};
}
