export const TONES=Object.freeze(['neutral','success','warning','danger','info']);
export const BUTTON_VARIANTS=Object.freeze(['primary','secondary','ghost','danger']);
export const COLOR_TOKENS=Object.freeze([
 ['پس‌زمینه','--dm-bg'],['سایدبار','--dm-sidebar'],['سطح','--dm-surface'],['حاشیه','--dm-border'],['متن','--dm-text'],['متن کم‌رنگ','--dm-muted'],['اصلی','--dm-accent'],['موفقیت','--dm-success'],['هشدار','--dm-warning'],['خطا','--dm-danger'],['اطلاع','--dm-info']
].map(Object.freeze));
export const toneOf=value=>TONES.includes(value)?value:'neutral';
export const variantOf=value=>BUTTON_VARIANTS.includes(value)?value:'secondary';
export const normalizeText=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/\u200c/g,' ').replace(/\s+/g,' ').trim();
export function selectRows(rows,columns,query='',sortKey='',direction='asc'){
 const allowed=columns.find(c=>c.key===sortKey&&c.sortable);
 const filtered=rows.filter(row=>columns.some(col=>normalizeText(row[col.key]).includes(normalizeText(query))));
 if(!allowed)return filtered;
 const cmp=new Intl.Collator('fa',{numeric:true,sensitivity:'base'});
 return [...filtered].sort((a,b)=>{
 const av=a[sortKey],bv=b[sortKey];
 const order=typeof av==='number'&&typeof bv==='number'?av-bv:cmp.compare(String(av??''),String(bv??''));
 return direction==='desc'?-order:order;
 });
}
export function nextTab(index,key,length,rtl=true){
 if(!Number.isInteger(length)||length<1)return 0;
 if(key==='Home')return 0;
 if(key==='End')return length-1;
 const delta=key==='ArrowRight'?(rtl?-1:1):key==='ArrowLeft'?(rtl?1:-1):0;
 return (index+delta+length)%length;
}
export function progressValue(value){const n=Number(value);return Number.isFinite(n)?Math.min(100,Math.max(0,n)):0}
