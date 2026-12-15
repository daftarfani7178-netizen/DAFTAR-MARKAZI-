import {cadUnits} from './takeoff-units.js';
import {planarNet} from '../../shared/planar-net.cjs';

export function cadAmount(source,handles){
 const area=source.mode==='area', scale=(source.metersPerUnit??1)**(area?2:1);
 if(!handles?.length)return 0;
 if(handles.length===source.handles.length)return source.value/scale;
 if(area){
  if(!source.polygons)throw Error('برای این انتخاب، برداشت مجدد انجام دهید');
  return planarNet(source.polygons.filter(p=>handles.includes(p.handle.toUpperCase()))).netArea;
 }
 return source.parts.filter(p=>handles.includes(p.handle)).reduce((n,p)=>n+p.length,0)/scale;
}
export function cadTransfer(mode,raw,field,from,to){
 const units=cadUnits(mode);
 const find=u=>units.find(([id])=>id===u)?.[2];
 const factor=from?find(from):field.factor;
 const target=from?find(to):field.factor;
 if(!(factor>0&&target>0&&Number.isFinite(raw)&&raw>=0))throw Error('واحد یا مقدار برداشت معتبر نیست');
 const precise=v=>Number(v.toPrecision(15));
 return {canonical:precise(raw*factor),shown:precise(raw*factor/target),unit:from?to:field.unit};
}
export const preciseCad=v=>Number(v).toLocaleString('en-US',{useGrouping:false,maximumSignificantDigits:15});
