'use strict';
const { execFile } = require('node:child_process');
const { createHash, randomBytes } = require('node:crypto');
const path = require('node:path');
const { promisify } = require('node:util');
const { createCadContract } = require('../shared/exact-cad-contract.cjs');

const run = promisify(execFile);
const reader = path.join(__dirname, '.exact-cad-bin', 'exact-cad-reader.exe');
const contract = createCadContract();
const {createTableSession}=require('./cad-table-session.cjs');
const {normalizeCadShapes}=require('../shared/shape-library.cjs');
const { planarNet } = require('../shared/planar-net.cjs');
const units = [0.001, 0.01, 1];
const {normalizeTypes}=require('../shared/cad-entity-filter.cjs');
const safeText = (value, limit) => typeof value === 'string' && value.trim() && value.length <= limit && !/[\x00-\x1f]/.test(value);
const errorResult = code => ({ status: 'error', code });
const validHandle = handle => typeof handle === 'string' && /^[a-f0-9]{1,32}$/i.test(handle);
const validDocument = id => typeof id === 'string' && /^[A-F0-9]{64}$/.test(id);

function lengthSelectionArgument(selected, selection) {
  const { documentId, handles } = selected ?? {};
  if (!selection || !validDocument(documentId) || !Array.isArray(handles) || !handles.length
    || handles.length > 512 || !handles.every(validHandle)) return null;
  const normalized = handles.map(handle => handle.toUpperCase());
  if (new Set(normalized).size !== normalized.length) return null;
  return documentId + ':' + normalized.join(',');
}

function validateConnection(raw, requestId) {
  if (raw?.version !== 1 || raw.requestId !== requestId || raw.mode !== 'status' || raw.status !== 'ready'
    || !safeText(raw.cadVersion, 64) || !Number.isInteger(raw.insunits) || raw.insunits < 0)
    return errorResult('INVALID_RESPONSE');
  return { status: 'ready', drawing: raw.drawing, cadVersion: raw.cadVersion, insunits: raw.insunits, ...(raw.secureLoad===0?{securityWarning:'SECURELOAD_DISABLED'}:{}) };
}

function validateLiveResponse(raw, requestId, mode, openings = [], expectedSelection) {
  if (!raw || raw.requestId !== requestId || raw.mode !== mode || !Array.isArray(raw.entities)) throw Error('Wrong request');
  if (raw.areaResult === null) {
    raw = { ...raw };
    delete raw.areaResult;
  }
  const selection = createHash('sha256').update(JSON.stringify([raw.documentId, raw.insunits, raw.confirmedMetersPerUnit,
    raw.entities.map(e => [e.handle.toUpperCase(), e.type, e.area, e.length, e.preview]).sort(),
    Array.isArray(raw.polygons) ? raw.polygons.map(p => [p.handle, p.elevation, p.points]).sort() : []
  ])).digest('hex');
  if (expectedSelection && selection !== expectedSelection) throw Error('CAD selection changed');
  let details;
  if (raw.status === 'done' && mode === 'area' && (raw.entities.length > 1 || openings.length)) {
    const ids = raw.entities.map(e => e.handle.toUpperCase());
    const selected = openings.map(h=>h.toUpperCase()).sort();
    if (new Set(ids).size !== ids.length || new Set(selected).size !== selected.length || selected.some(h=>!ids.includes(h))) throw Error('Wrong area identity');
    const native = raw.areaResult;
    if (native?.method === 'cad-boolean-net') {
      const { outerArea, openingArea, netArea, openingHandles } = native;
      if (![outerArea, openingArea, netArea].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0)
        || !Array.isArray(openingHandles) || JSON.stringify([...openingHandles].sort()) !== JSON.stringify(selected)
        || Math.abs(outerArea - openingArea - netArea) > 1e-8 * Math.max(outerArea, 1e-6))
        throw Error('Inconsistent native area');
      const bounds = raw.entities.reduce((sum,e)=>{
        const role = selected.includes(e.handle.toUpperCase()) ? 'opening' : 'outer';
        sum[role] += e.area;
        return sum;
      },{outer:0,opening:0});
      if (outerArea > bounds.outer + 1e-8 * Math.max(bounds.outer, 1e-6)
        || openingArea > bounds.opening + 1e-8 * Math.max(bounds.opening, 1e-6)
        || (!selected.length && openingArea !== 0)) throw Error('Invalid native area bounds');
      details = native;
    } else {
      if (native !== undefined || !Array.isArray(raw.polygons) || raw.polygons.length !== raw.entities.length) throw Error('Missing polygon data');
      if (new Set(raw.polygons.map(p=>p.handle.toUpperCase())).size!==ids.length || raw.polygons.some(p=>!ids.includes(p.handle.toUpperCase()))) throw Error('Wrong polygon identity');
      for (const p of raw.polygons) {
        const a = planarNet([p]).netArea, e = raw.entities.find(e => e.handle.toUpperCase() === p.handle.toUpperCase());
        if (Math.abs(a - e.area) > 1e-8 * Math.max(1, a, e.area)) throw Error('Polygon area disagrees with CAD');
      }
      details = planarNet(raw.polygons, openings);
      raw = { ...raw, areaResult: { method:'planar-linear-net', handles:ids, netArea:details.netArea } };
    }
  }
  const r = contract.measure(raw, { requestId, mode, documentId: raw.documentId });
  const factor = r.metersPerUnit;
  const preview = e => {
    if (!e.preview) return {};
    const {layer,paths}=e.preview;
    const meta={layer:safeText(layer,256)?layer:''};
    if(Array.isArray(paths)&&paths.length<=128&&paths.every(line=>Array.isArray(line)&&line.length>=2&&line.length<=4096&&line.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))))meta.paths=paths;
    return meta;
  };
  const lines = mode === 'length' && r.status === 'done'
    ? [...new Map(raw.entities.map(e => [e.handle.toUpperCase(), { handle: e.handle.toUpperCase(), type: e.type, length: e.length * factor, ...preview(e) }])).values()]
    : undefined;
  return { ...r, drawing: raw.drawing, selection, ...(raw.insunits===0?{unitless:true}:{}), ...(mode==='area' && raw.polygons?.length?{polygons:raw.polygons}:{}),
    ...(raw.preselected===true?{preselected:true}:{}),
    ...(lines ? { lines } : {}),
    ...(mode==='area' && r.status==='done' ? { candidates: raw.entities.map(e=>({handle:e.handle.toUpperCase(),type:e.type,area:e.area*factor*factor,...preview(e)})) } : {}),
    ...(details ? { outerArea: details.outerArea*factor*factor, openingArea:details.openingArea*factor*factor,
      openingHandles: openings.map(h=>h.toUpperCase()) } : {}) };
}

function createExactCad({runReader=run, platform=process.platform, connectionMs=10000, extractionMs=10000, tableExtractionMs=30000, pickMs=180000}={}) {
  let current;
  async function query(operation, argument, {safePick=false,types}={}) {
    if (platform !== 'win32') return { error: errorResult('WINDOWS_ONLY') };
    if (current) return { error: errorResult('BUSY') };
    const requestId = randomBytes(16).toString('hex');
    const interactive = operation === 'area-pick'||operation === 'length-pick'||operation==='table-pick'||operation==='shapes-pick';
    const controller = new AbortController();
    current = { controller, interactive, safePick:interactive&&safePick, phase:'connecting', cancelled: false };
    let deadline, timedOut=false, stderr, onData;
    const tableOperation=operation==='table-pick'||operation==='table-verify'||operation==='shapes-pick'||operation.startsWith('total-');
    const extractionLimit=tableOperation?tableExtractionMs:extractionMs;
    const arm=(ms=connectionMs)=>{clearTimeout(deadline);deadline=setTimeout(()=>{timedOut=true;if(!(current.safePick&&current.phase==='picking'))controller.abort()},ms);deadline.unref()};
    try {
      const args = [requestId, operation];
      if (types) args.push(argument||'',types.join(','));else if (argument) args.push(argument);
      const reading = runReader(reader, args, {
        shell: false, windowsHide: true, timeout: interactive ? 0 : extractionLimit, maxBuffer: tableOperation||types?.length?4*1024*1024:512*1024, signal: controller.signal,
      });
      if(interactive){
        arm();let message='';stderr=reading.child.stderr.setEncoding('utf8');onData=chunk=>{
          message+=chunk;const lines=message.split(/\r?\n/);message=lines.pop();
          for(const line of lines){
            if(controller.signal.aborted)break;
            if(line==='PICKING'&&current.phase==='connecting'){current.phase='picking';arm(pickMs);}
            if(line==='EXTRACTING'&&current.phase!=='extracting'){current.phase='extracting';if(current.cancelled&&!current.safePick)controller.abort();else arm(extractionLimit);}
          }
        };stderr.on('data',onData);
      }
      const {stdout}=await reading;
      if(current.cancelled)return {error:{status:'cancelled'}};
      if(timedOut)return {error:errorResult('TIMEOUT')};
      let raw;try{raw=JSON.parse(stdout)}catch{return {error:errorResult('INVALID_RESPONSE')}}
      if (raw?.code === 'SELECTION_CANCELLED') return { error: { status: 'cancelled' } };
      if (raw?.code) return { error: errorResult(raw.code) };
      if (!validDocument(raw?.documentId) || !safeText(raw.drawing, 256))
        return { error: errorResult('INVALID_RESPONSE') };
      return { raw, requestId };
    } catch (error) {
      if(timedOut&&!current.cancelled)return {error:errorResult('TIMEOUT')};
      if (controller.signal.aborted || current.cancelled) return { error: { status: 'cancelled' } };
      return { error: errorResult(error.code === 'ENOENT' ? 'READER_MISSING' : error.killed ? 'TIMEOUT' : 'READ_FAILED') };
    } finally {
      clearTimeout(deadline);
      if(stderr&&onData)stderr.removeListener('data',onData);
      current = undefined;
    }
  }
  const tableSession=createTableSession(query);
  return {
    cancel() {
      tableSession.cancel();
      if (current) {
        current.cancelled = true;
        // During the actual on-screen prompt, AutoCAD owns selection cleanup.
        if (current.phase!=='picking'&&!current.safePick) current.controller.abort();
      }
      return { status: 'cancelled' };
    },
    table:tableSession.read,
    tableVerify:tableSession.verify,
    async shapes(){
      tableSession.cancel();
      const {raw,requestId,error}=await query('shapes-pick');
      if(error)return error;
      try{
        if(raw.version!==1||raw.requestId!==requestId||raw.mode!=='shapes'||![null,0,1,2].includes(raw.secureLoad)||
           !['done','empty'].includes(raw.status)||!Array.isArray(raw.rejected)||raw.rejected.length>512)throw Error('INVALID_RESPONSE');
        const annotations=raw.rejected.filter(item=>item?.reason==='ANNOTATION').length;
        return {status:raw.status,shapes:normalizeCadShapes(raw.shapes),annotations,rejected:raw.rejected.length-annotations};
      }catch{return errorResult('INVALID_RESPONSE')}
    },
    async totalSelection(request) {
      const {mode,unitless}=request??{};
      if(!['blocks','polygons','routes'].includes(mode)||(unitless!==undefined&&!units.includes(unitless)))return errorResult('INVALID_REQUEST');
      const {raw,requestId,error}=await query('total-'+mode);if(error)return error;
      try{return require('./total-selection.cjs').validateTotalSelection(raw,requestId,mode,unitless)}catch{return errorResult('INVALID_RESPONSE')}
    },
    async attributes() {
      const {raw,requestId,error}=await query('attributes');if(error)return error;
      if(raw?.version!==1||raw.requestId!==requestId||raw.mode!=='attributes'||!['done','empty'].includes(raw.status)||!validDocument(raw.drawingKey)||!Array.isArray(raw.blocks)||raw.blocks.length>512)return errorResult('INVALID_RESPONSE');
      const seen=new Set();for(const b of raw.blocks){if(!validHandle(b.handle)||seen.has(b.handle.toUpperCase())||!safeText(b.name,256)||!b.attributes||typeof b.attributes!=='object'||Array.isArray(b.attributes)||Object.keys(b.attributes).length>64||Object.entries(b.attributes).some(([k,v])=>!safeText(k,128)||typeof v!=='string'||v.length>512))return errorResult('INVALID_RESPONSE');seen.add(b.handle.toUpperCase());}
      return {status:raw.status,documentId:raw.documentId,drawingKey:raw.drawingKey,drawing:raw.drawing,blocks:raw.blocks};
    },
    async probe() {
      const { raw, requestId, error } = await query('status');
      return error ?? validateConnection(raw, requestId);
    },
    async read(request) {
      const { mode, unitless, openings = [], selection, pick = false, selected } = request ?? {};
      if (!['length', 'area'].includes(mode) || (unitless !== undefined && !units.includes(unitless)) || !Array.isArray(openings) || openings.length > 64 || !openings.every(validHandle) || (mode !== 'area' && openings.length) || (selection !== undefined && (typeof selection !== 'string' || !/^[a-f0-9]{64}$/.test(selection))))
        return errorResult('INVALID_REQUEST');
      const verification = selected === undefined ? undefined : lengthSelectionArgument(selected, selection);
      if (typeof pick !== 'boolean' || (pick && (openings.length || selection !== undefined || selected !== undefined))
        || (selected !== undefined && (openings.length || !verification))) return errorResult('INVALID_REQUEST');
      const operation = mode==='area'&&request.directCurrent===true&&selection&&!openings.length ? 'area-current' : pick ? mode+'-pick' : verification ? mode+'-verify' : mode;
      const argument = verification ?? openings.map(handle => handle.toUpperCase()).join(',');
      let types;try{types=normalizeTypes(mode,request.types)}catch{return errorResult('INVALID_REQUEST')}
      const { raw, requestId, error } = await query(operation, argument,{safePick:pick&&request.safePick===true,types});
      if (error) return error;
      if(types&&(!Array.isArray(raw.entities)||raw.entities.some(e=>!types.includes(e.type))))return errorResult('INVALID_RESPONSE');
      if(!types?.includes('HATCH')&&mode==='length'&&raw.entities?.some(e=>e.type==='HATCH'))return errorResult('INVALID_RESPONSE');
      if (raw.status === 'done' && raw.insunits === 0 && unitless === undefined)
        return { status: 'error', code: 'UNITLESS' };
      if (raw.insunits === 0 && unitless !== undefined) raw.confirmedMetersPerUnit = unitless;
      try {
        return validateLiveResponse(raw, requestId, mode, openings, selection);
      } catch (error) {
        const codes = { 'CAD selection changed': 'SELECTION_CHANGED', 'Noncoplanar polygons': 'NONCOPLANAR',
          'Self-intersecting polygon': 'SELF_INTERSECTION', 'Opening outside outer surface': 'OPENING_OUTSIDE' };
        return { status: 'error', code: codes[error.message] ?? 'INVALID_RESPONSE' };
      }
    },
  };
}
module.exports = { createExactCad, validateConnection, validateLiveResponse, lengthSelectionArgument };
