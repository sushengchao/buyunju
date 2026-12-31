import { disc } from './lunar.js';

const palettes = {
    dawn: ['#080e29','#2f326d','#87caff','#ffbbba','#8675fe'],
    rose: ['#1b1029','#6f355d','#ffd195','#ffacde','#f08896'],
    aurora: ['#031825','#164062','#70ffdc','#b0a2ff','#3aabcd']
};
const tau = 2*Math.PI;
const font = '"Microsoft YaHei UI","PingFang SC",sans-serif';

function layer(width, height = width) {
    const el = document.createElement('canvas');
    el.width = width;
    el.height = height;
    return el;
}

function glow(ctx,x,y,r,color) {
    const g = ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,color.slice(0,7) + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x-r,y-r,2*r,2*r);
}

function ellipse(ctx,x,y,a,b,angle,color,width=1) {
    ctx.beginPath();
    ctx.ellipse(x,y,a,b,angle,0,tau);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
}

function glint(ctx,x,y,r) {
    ctx.fillStyle = '#fff3ce';
    ctx.beginPath();
    ctx.moveTo(x-r,y);
    ctx.quadraticCurveTo(x,y,x,y-r*1.35);
    ctx.quadraticCurveTo(x,y,x+r,y);
    ctx.quadraticCurveTo(x,y,x,y+r*1.35);
    ctx.quadraticCurveTo(x,y,x-r,y);
    ctx.fill();
}

// Use the site's landscape as a texture. Only the mountains occupy the lower sky.
function background(h,colors,image) {
    const backdrop = layer(1080,h), ctx = backdrop.getContext('2d');
    const [top,mid,left,right,haze] = colors;
    const g = ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0,top);
    g.addColorStop(.7,mid);
    g.addColorStop(1,top);
    ctx.fillStyle = g;
    ctx.fillRect(0,0,1080,h);
    const y = h*.428;
    glow(ctx,185,y-100,560,left+'54');
    glow(ctx,900,y+135,570,right+'66');
    glow(ctx,520,y+20,550,haze+'88');
    if (image) {
        const ridges = layer(1080,425);
        const c = ridges.getContext('2d');
        c.drawImage(image,0,image.naturalHeight*.56,image.naturalWidth,image.naturalHeight*.44,0,0,1080,425);
        const fade = c.createLinearGradient(0,0,0,425);
        fade.addColorStop(0,'#0000');
        fade.addColorStop(.27,'#000');
        c.globalCompositeOperation = 'destination-in';
        c.fillStyle = fade;
        c.fillRect(0,0,1080,425);
        ctx.globalCompositeOperation = 'luminosity';
        ctx.globalAlpha = .85;
        ctx.drawImage(ridges,0,h-425);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        const shade = ctx.createLinearGradient(0,h-360,0,h);
        shade.addColorStop(0,top+'00');
        shade.addColorStop(.54,top+'80');
        shade.addColorStop(1,top+'da');
        ctx.fillStyle = shade;
        ctx.fillRect(0,h-360,1080,360);
    }
    let seed = 191;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i=0; i<h*1.15; i++) {
        const x=random()*1080, sy=random()*(h-170), r=.4+random()**7*2.6;
        if (r>2.8) glow(ctx,x,sy,14,left+'aa');
        ctx.fillStyle = 'rgba(240,244,255,' + (.2+random()*.78) + ')';
        ctx.beginPath();
        ctx.arc(x,sy,r,0,tau);
        ctx.fill();
    }
    for (const [x,dy,r] of [[134,-196,10],[231,186,8],[914,-141,12],[822,227,6],[611,-226,7]]) {
        glow(ctx,x,y+dy,r*3,'#ffe7b980');
        glint(ctx,x,y+dy,r);
    }
    ellipse(ctx,540,y,494,193,-.23,'#d3cfff7a',1.5);
    ellipse(ctx,540,y,464,227,.32,'#ffecbf7a',1.3);
    ctx.setLineDash([2,10]);
    ellipse(ctx,540,y,433,246,-.35,'#ffe9c994',2);
    ctx.setLineDash([]);
    for (let i=0;i<120;i++) {
        const a=tau*i/120;
        const r=i%5===0 ? 293 : 299;
        ctx.strokeStyle = i%5===0 ? '#fff0c7ad' : '#d6deff6b';
        ctx.beginPath();
        ctx.moveTo(540+r*Math.cos(a),y+r*Math.sin(a));
        ctx.lineTo(540+306*Math.cos(a),y+306*Math.sin(a));
        ctx.stroke();
    }
    return backdrop;
}

// A single neutral disc texture, shaded by the same projected terminator as the calendar.
function moon(day,tone,image) {
    let texture;
    if (image) {
        texture = layer(540);
        const ctx = texture.getContext('2d');
        const w = image.naturalWidth, h = image.naturalHeight, side = h*.322;
        ctx.drawImage(image,w*.701-side/2,h*.382-side/2,side,side,0,0,540,540);
        ctx.globalCompositeOperation = 'color';
        ctx.fillStyle = tone;
        ctx.fillRect(0,0,540,540);
    }
    const globe = disc(day,540,texture);
    const ctx = globe.getContext('2d');
    ctx.globalCompositeOperation = 'source-atop';
    const shade = ctx.createRadialGradient(270,260,150,270,270,270);
    shade.addColorStop(0,tone+'06');
    shade.addColorStop(.9,'#09163d38');
    shade.addColorStop(1,tone+'80');
    ctx.fillStyle = shade;
    ctx.fillRect(0,0,540,540);
    return globe;
}

function line(ctx,text,y,size,color,spacing=0,maxWidth=908) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = '500 ' + size + 'px ' + font;
    ctx.letterSpacing = spacing+'px';
    ctx.fillText(text,540,y,maxWidth);
}

// User text is drawn as plain text and never becomes part of an SVG, URL or filename.
function lettering(h,model) {
    const layerText = layer(1080,h), ctx = layerText.getContext('2d');
    const { mode,people,words,showDate } = model;
    const pair = mode === 'pair';
    const header = {birth:'BIRTH MOON',pair:'TWIN MOONS',anniversary:'ANNIVERSARY'}[mode];
    const y = h*.428, base = y + (h>1080 ? 418 : 284);
    line(ctx,'✦   ' + header + '   ✦',y-(h>1080 ? 415 : 380),23,'#e6ddfe',7);
    const title = people.map(p=>p.name).join('  ×  ');
    ctx.shadowColor = '#070921';
    ctx.shadowBlur = 16;
    line(ctx,title,base,58,'#fff1d5',5);
    const captions = people.map(p=>(showDate ? p.date.replaceAll('-','.') + '  ' : '') + p.day.phase);
    line(ctx,captions.join('     ✧     '),base+66,29,'#e1e6ff',2);
    const chars = Array.from(words.trim().replace(/\s+/g,' '));
    const count = Math.ceil(chars.length / 28);
    const step = count ? Math.ceil(chars.length / count) : 0;
    for (let i=0; i<count; i++) {
        line(ctx,chars.slice(i*step,(i+1)*step).join(''),base+151+i*46-(count-1)*19,32,'#fff7f1',1);
    }
    ctx.shadowBlur = 0;
    line(ctx,'卜 运 居   ·   浪 漫 星 空',h-53,20,'#c1c9eb',3);
    if (pair && model.layout==='merge') line(ctx,'双 月 叠 影',y-264,20,'#e9ddff',3);
    return layerText;
}

export function createPoster(canvas) {
    const ctx = canvas.getContext('2d');
    const image = new Image();
    image.src = new URL('./celestial-landscape.webp',import.meta.url).href;
    let landscape, model, sky, type, moons, skyKey, moonKey;
    let frame, start, angle=0;
    const h = () => canvas.height;
    image.decode().then(()=> {
        landscape = image;
        skyKey = moonKey = null;
        if (model) update(model);
    }).catch(()=>{}); // The procedural calendar texture is available even if the backdrop fails.

    function paint() {
        const y = h()*.428;
        ctx.drawImage(sky,0,0);
        const orbit = model.layout==='orbit', merge = model.layout==='merge';
        const pair = moons.length===2;
        const dx = !pair || merge ? 0 : orbit ? Math.cos(angle)*227 : 214;
        const dy = orbit ? Math.sin(angle)*155 : 0;
        const radius = !pair || merge ? 219 : orbit ? 148 : 169;
        moons.forEach((item,i) => {
            const direction = i ? 1 : -1;
            const x=540+direction*dx, cy=y+direction*dy;
            const color = palettes[model.palette][i+2];
            glow(ctx,x,cy,radius*1.48,color+'8c');
            ellipse(ctx,x,cy,radius+12,radius+12,0,color+'80',1);
        });
        moons.forEach((item,i)=>{
            const direction = i ? 1 : -1;
            const x=540+direction*dx, cy=y+direction*dy;
            ctx.globalCompositeOperation = i && merge ? 'lighten' : 'source-over';
            ctx.drawImage(item,x-radius,cy-radius,radius*2,radius*2);
        });
        ctx.globalCompositeOperation = 'source-over';
        if (pair && !merge) glint(ctx,540,y,17);
        ctx.drawImage(type,0,0);
    }
    function stop() {
        cancelAnimationFrame(frame);
        frame = start = null;
    }
    function rotate(t) {
        if (start != null) angle = (angle + Math.min(100,t-start)*tau/16000) % tau;
        start = t;
        paint();
        frame = requestAnimationFrame(rotate);
    }
    function update(value) {
        model = value;
        const height = model.size==='wallpaper' ? 1920 : 1080;
        if (canvas.height !== height) canvas.height=height;
        const colors = palettes[model.palette];
        const key = model.palette + height;
        if (skyKey !== key) {
            sky = background(height,colors,landscape);
            skyKey = key;
        }
        const bodies = model.palette + model.people.map(p=>+p.day.time).join('/');
        if (bodies !== moonKey) {
            moons = model.people.map((p,i)=>moon(p.day,colors[i+2],landscape));
            moonKey = bodies;
        }
        if (model.layout!=='orbit') angle=0;
        else if (model.paused && !angle) angle=.65;
        type = lettering(height,model);
        paint();
        if (model.layout==='orbit' && !model.paused) {
            if (!frame) frame=requestAnimationFrame(rotate);
        } else stop();
    }
    return { update, clear() {
        stop();
        model = type = null;
        ctx.clearRect(0,0,canvas.width,canvas.height);
    } };
}
