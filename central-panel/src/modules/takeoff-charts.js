import {element as el} from '../design-system/components.js';
const fmt=n=>new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2}).format(n);
export function distributionView(d,unit,metric=''){
 const box=el('div','total-distribution'),bars=el('section','total-chart-card'),ring=el('section','total-chart-card');bars.append(el('h3','',metric+' · مقایسه'));ring.append(el('h3','',metric+' · سهم از کل'));
 const palette=['#8797ef','#91bcd9','#6aa99d','#c2a475','#b59bc9','#8d9fae'];
 const svg=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n};
 const chart=svg('svg',{viewBox:'0 0 120 120',role:'img','aria-label':'جمع '+fmt(d.total)+' '+unit});chart.append(svg('circle',{cx:60,cy:60,r:44,fill:'none',stroke:'var(--line)','stroke-width':17}));let offset=0;const legend=el('div','total-chart-legend');
 for(const [i,e] of d.entries.entries()){const color=palette[i%palette.length],bar=el('div','total-bar-row');bar.append(el('span','',e.label));const b=svg('svg',{viewBox:'0 0 100 8',preserveAspectRatio:'none','aria-hidden':'true'});b.append(svg('rect',{width:100,height:8,rx:3,fill:'var(--line)'}),svg('rect',{width:e.percent,height:8,rx:3,fill:color}));bar.append(b,el('strong','',fmt(e.value)+' '+unit+' · '+fmt(e.percent)+'٪'));bars.append(bar);
 if(e.percent>0){chart.append(svg('circle',{cx:60,cy:60,r:44,fill:'none',stroke:color,'stroke-width':17,pathLength:100,'stroke-dasharray':e.percent+' '+(100-e.percent),'stroke-dashoffset':-offset,transform:'rotate(-90 60 60)'}));offset+=e.percent}
 const l=el('div','total-legend-row'),sw=svg('svg',{viewBox:'0 0 10 10','aria-hidden':'true'});sw.append(svg('rect',{width:10,height:10,rx:2,fill:color}));l.append(sw,el('span','',e.label),el('strong','',fmt(e.percent)+'٪'));legend.append(l)}
 const center=svg('text',{x:60,y:57,'text-anchor':'middle',fill:'currentColor','font-size':13,'font-weight':700});center.textContent=fmt(d.total);const u=svg('text',{x:60,y:73,'text-anchor':'middle',fill:'currentColor','font-size':10});u.textContent=unit;chart.append(center,u);const wrap=el('div','total-donut');wrap.append(chart,legend);ring.append(wrap);box.append(bars,ring);return box
}
