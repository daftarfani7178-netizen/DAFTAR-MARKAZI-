import {icon} from '../design-system/icons.js';

function vector(name,attrs){
 const svg=document.createElementNS('http://www.w3.org/2000/svg',name);
 for(const [key,value] of Object.entries(attrs))svg.setAttribute(key,value);
 return svg;
}

export function progressDial(value){
 const dial=vector('svg',{viewBox:'0 0 80 80',class:'progress-dial','aria-hidden':true});
 const circle={cx:40,cy:40,r:33,fill:'none','stroke-width':7,pathLength:100};
 const completed=Math.max(0,Math.min(100,value));
 dial.append(vector('circle',{...circle,stroke:'var(--dm-border)'}),
  vector('circle',{...circle,stroke:'currentColor','stroke-linecap':'round',
   'stroke-dasharray':completed+' 100',transform:'rotate(-90 40 40)',opacity:completed?1:0}));
 return dial;
}

// Show approved periods in ledger order. Missing values break the line.
export function progressHistory({trend,node,pct,num}){
 const chart=node('section','work-history');
 const top=node('div','history-heading');
 top.append(icon('monthly-trend'),node('h3','','روند پیشرفت پروژه'));
 const selector=node('select');
 selector.setAttribute('aria-label','بازهٔ صورت‌وضعیت‌ها');
 for(const [limit,label] of [[0,'همهٔ دوره‌ها'],[6,'۶ دورهٔ آخر'],[12,'۱۲ دورهٔ آخر']])
  if(!limit||trend.length>limit)selector.add(new Option(label,limit));
 if(selector.options.length>1)top.append(selector);
 const graphic=node('div','history-plot'),readout=node('div','history-values'),cursor=node('input');
 cursor.type='range';
 cursor.setAttribute('aria-label','مرور دوره‌های تأییدشده');
 chart.append(top,graphic,cursor,readout);
 const signals=[['financial','مالی'],['physical','فیزیکی']];
 function draw(){
  const rows=trend.slice(-Number(selector.value));
  const values=rows.flatMap(row=>signals.map(([key])=>row[key])).filter(Number.isFinite);
  const min=values.reduce((v,n)=>Math.min(v,n),0),max=values.reduce((v,n)=>Math.max(v,n),100);
  const x=i=>rows.length===1?300:12+576*i/(rows.length-1);
  const y=v=>12+126*(max-v)/(max-min);
  const plot=vector('svg',{viewBox:'0 0 600 152',preserveAspectRatio:'none','aria-hidden':true});
  for(let i=0;i<=4;i++){
   const h=y(min+(max-min)*i/4);
   plot.append(vector('line',{x1:0,x2:600,y1:h,y2:h,stroke:'var(--dm-border)','stroke-dasharray':'3 5'}));
  }
  const marker=vector('line',{y1:0,y2:152,stroke:'var(--dm-muted)','stroke-dasharray':'4 4'});
  plot.append(marker);
  const dots=signals.map(([key])=>{
   let move=true,d='';
   rows.forEach((row,i)=>{
    if(!Number.isFinite(row[key])){move=true;return}
    // Make a single approved point between missing periods visible as well.
    if(move&&!Number.isFinite(rows[i+1]?.[key]))d+='M'+(x(i)-1)+' '+y(row[key])+' L'+(x(i)+1)+' '+y(row[key])+' ';
    d+=(move?'M':'L')+x(i)+' '+y(row[key])+' ';
    move=false;
   });
   const color='var(--history-'+key+')';
   const dot=vector('circle',{r:5,fill:color,stroke:'var(--dm-surface)','stroke-width':2});
   plot.append(vector('path',{d,fill:'none',stroke:color,'stroke-width':3,'stroke-linejoin':'round','vector-effect':'non-scaling-stroke',pathLength:1}),dot);
   return dot;
  });
  graphic.replaceChildren(plot);
  cursor.min=0;cursor.max=rows.length-1;cursor.value=cursor.max;
  cursor.hidden=rows.length===1;
  function show(i){
   const row=rows[i],month=row.month.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
   marker.setAttribute('x1',x(i));marker.setAttribute('x2',x(i));
   readout.replaceChildren(node('strong','',month));
   signals.forEach(([key,label],j)=>{
    const value=row[key],dot=dots[j];
    dot.setAttribute('visibility',Number.isFinite(value)?'visible':'hidden');
    dot.setAttribute('cx',x(i));dot.setAttribute('cy',Number.isFinite(value)?y(value):0);
    readout.append(node('span','history-'+key,label+' '+pct(value)));
   });
   readout.append(node('span','muted','کارکرد تجمعی '+num(row.gross)+' ریال'));
   cursor.setAttribute('aria-valuetext',[...readout.children].map(n=>n.textContent).join("، "));
  }
  cursor.oninput=()=>show(Number(cursor.value));
  graphic.onpointermove=e=>{
   if(e.pointerType!=='mouse')return;
   const rect=graphic.getBoundingClientRect();
   if(!rect.width)return;
   const pos=((e.clientX-rect.left)/rect.width*600-12)/576;
   const i=Math.round(Math.max(0,Math.min(1,pos))*(rows.length-1));
   if(i!==Number(cursor.value)){cursor.value=i;show(i)}
  };
  show(rows.length-1);
 }
 selector.onchange=draw;
 draw();
 return chart;
}
