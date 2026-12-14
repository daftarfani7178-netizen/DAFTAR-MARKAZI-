'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const LIMIT=32*1024*1024;
function validName(name,ext){return typeof name==='string'&&name.length<=240&&name===path.win32.basename(name)&&name===path.posix.basename(name)&&!/[\x00-\x1f<>:"|?*]/.test(name)&&path.extname(name).toLowerCase()==='.'+ext}
function concreteHandlers(win){
 const {app,dialog}=require('electron');
 async function save(name,ext,bytes,title,label){
  if(!validName(name,ext)||!Buffer.isBuffer(bytes)||bytes.length>LIMIT)throw Error('نام یا اندازه فایل نامعتبر است.');
  const result=await dialog.showSaveDialog(win,{title,defaultPath:path.join(app.getPath('documents'),name),filters:[{name:label,extensions:[ext]}]});
  if(result.canceled||!result.filePath)return null;
  await fs.writeFile(result.filePath,bytes);return result.filePath;
 }
 return new Map([
 ['save-binary',async ({name,b64}={})=>{if(typeof b64!=='string'||b64.length>LIMIT*1.4||!/^[A-Za-z0-9+/]*={0,2}$/.test(b64))throw Error('داده فایل نامعتبر است.');return save(name,'xlsx',await require('./office-font.cjs').selectedOfficeFont(Buffer.from(b64,'base64'),'xlsx'),'ذخیره فایل اکسل','Excel Workbook')}],
 ['save-text',async ({name,text}={})=>{if(typeof text!=='string'||text.length>LIMIT)throw Error('داده پروژه نامعتبر است.');return save(name,'json',Buffer.from('\ufeff'+text,'utf8'),'ذخیره پروژه','Project JSON')}],
 ['open-text',async()=>{const r=await dialog.showOpenDialog(win,{title:'بازکردن پروژه',properties:['openFile'],filters:[{name:'Project JSON',extensions:['json']}]});if(r.canceled||!r.filePaths.length)return null;const p=r.filePaths[0],stat=await fs.stat(p);if(!stat.isFile()||stat.size>LIMIT||path.extname(p).toLowerCase()!=='.json')throw Error('فایل پروژه نامعتبر است.');return {path:p,data:(await fs.readFile(p,'utf8')).replace(/^\ufeff/,'')}}]
 ]);
}
function limitConcreteCounts(renderer, parseCount) {
  for (const name of ['calcFw', 'calcSf', 'calcVol', 'calcPost']) {
    const calculate = renderer[name];
    renderer[name] = (item, parameters) => calculate(
      parseCount(item.count) < 0 ? { ...item, count: 0 } : item,
      parameters,
    );
  }
}

function installConcreteCad() {
  const instructions = 'بعد از زدن «اتومتره»، اشیا را در AutoCAD انتخاب کنید و Enter بزنید. برای لغو از Esc استفاده کنید.';
  const errors = {
    NOT_CONNECTED: 'AutoCAD باز یا در دسترس نیست.', NO_DRAWING: 'در AutoCAD نقشه‌ای باز نیست.',
    MULTIPLE_CAD_INSTANCES: 'چند نمونه AutoCAD باز است؛ فقط نمونه موردنظر را باز نگه دارید.',
    UNSAVED_DRAWING: 'نقشهٔ باز باید قبلاً ذخیره شده باشد.', UNSAFE_SECURELOAD: 'مقدار SECURELOAD باید ۱ یا ۲ باشد.',
    BUSY: 'AutoCAD یا برداشت قبلی مشغول است. پس از پایان فرمان دوباره تلاش کنید.',
    TIMEOUT: 'AutoCAD در مهلت مقرر پاسخ نداد.', READER_MISSING: 'خوانندهٔ اتصال در دسترس نیست. پنل را دوباره اجرا کنید.',
    UNITLESS: 'واحد نقشه مشخص نیست. از چرخ‌دندهٔ کنار اتومتره واحد را انتخاب کنید.',
    UNSUPPORTED_ENTITY: 'یکی از اشیا برای برداشت طول مناسب نیست. خط، پلی‌لاین، قوس، دایره یا اندازهٔ خطی انتخاب کنید.',
    UNSUPPORTED_LENGTH: 'طول یکی از اشیا قابل برداشت نیست.', HATCH_BOUNDARY_UNAVAILABLE:'محیط Hatch وابسته قابل خواندن نیست. از مرز قابل اندازه‌گیری استفاده کنید.',
    SELECTION_CHANGED: 'نقشه یا انتخاب تغییر کرده است. دوباره اتومتره را بزنید.',
    DRAWING_CHANGED: 'نقشه یا تنظیمات آن تغییر کرده است. دوباره تلاش کنید.',
    SELECTION_LIMIT: 'حداکثر ۵۱۲ شیء را در هر برداشت طول انتخاب کنید.',
  };
  let unitless;
  const errorText = result => errors[result?.code] || 'خواندن از AutoCAD ناموفق بود.';
  const originalModes = window.modeOptions;
  window.modeOptions = (...args) => {
    const template = document.createElement('template');
    template.innerHTML = originalModes(...args);
    template.content.querySelector('[data-sm="att"]')?.closest('label').remove();
    const line=template.content.querySelector('[data-sm="line"]')?.closest('label');if(line){line.querySelector('b').textContent='Polyline';line.querySelector('small').textContent='Line، Polyline، Rectangle، Circle و Region'}const dim=template.content.querySelector('[data-sm="dim"]')?.closest('label');if(dim){dim.querySelector('b').textContent='Dimension';dim.querySelector('small').textContent='اندازه‌گذاری خطی و Arc'}
    const hatch=document.createElement('label');hatch.className='opt';const check=document.createElement('input');check.type='checkbox';check.dataset.sm='hatch';check.checked=(args[0]||state.settings.cadModes).includes('hatch');if(check.checked)check.setAttribute('checked','');const caption=document.createElement('span');caption.innerHTML='<b>Hatch</b><small>مجموع محیط مرزهای وابسته؛ نه طول محور دیوار</small>';hatch.append(check,caption);template.content.append(hatch);return template.innerHTML;
  };
  window.bindModeChecks=()=>{for(const cb of document.querySelectorAll('[data-sm]'))cb.onchange=()=>{const allowed=['line','dim','hatch'];const set=new Set(state.settings.cadModes.filter(x=>allowed.includes(x)));if(cb.checked)set.add(cb.dataset.sm);else set.delete(cb.dataset.sm);if(!set.size){cb.checked=true;set.add(cb.dataset.sm)}state.settings.cadModes=allowed.filter(x=>set.has(x));saveLocal()}};
  const originalSettings = window.openSettings;
  window.openSettings = () => {
    originalSettings();
    const cad = document.querySelector('#mBody [data-sm]')?.closest('.settings-sec');
    if (cad) {
      cad.querySelector('h4').textContent = 'برداشت طول از AutoCAD';
      cad.querySelector('p').textContent = instructions;
    }
  };
  const settingsButton = $('#btnSettings');
  settingsButton.removeEventListener('click', originalSettings);
  settingsButton.addEventListener('click', window.openSettings);

  window.openModeModal = () => {
    openModal('اتصال مستقیم به AutoCAD',
      `<p class="cad-note">${instructions}</p>
       <div class="settings-sec"><h4>منبع برداشت طول</h4>${modeOptions()}</div>
       <label class="field">واحد فقط برای نقشهٔ بدون واحد
         <select id="quickCadUnit" class="select"><option value="">انتخاب نشده</option>
         <option value="0.001">میلی‌متر</option><option value="0.01">سانتی‌متر</option><option value="1">متر</option></select>
       </label><div id="cadBox" class="cad-status" role="status">برای بررسی، «تست اتصال» را بزنید.</div>`,
      '<button class="btn small" id="cadTest" type="button">تست اتصال</button><button class="btn small" id="mDone" type="button">بستن</button>');
    bindModeChecks();
    $('#quickCadUnit').value = unitless ?? '';
    $('#quickCadUnit').onchange = event => { unitless = Number(event.target.value) || undefined; };
    $('#mDone').onclick = closeModal;
    $('#cadTest').onclick = async event => {
      const button = event.currentTarget, box = $('#cadBox');
      button.disabled = true;
      box.className = 'cad-status wait';
      box.textContent = 'در حال بررسی اتصال…';
      try {
        const result = await window.api.exactCadProbe();
        box.className = 'cad-status ' + (result.status === 'ready' ? 'ok' : 'err');
        box.textContent = result.status === 'ready'
          ? 'اتصال برقرار است. نسخهٔ ' + result.cadVersion + '، نقشهٔ ' + result.drawing
          : errorText(result);
      } catch {
        box.className = 'cad-status err';
        box.textContent = errorText();
      } finally { button.disabled = false; }
    };
  };

  window.runCad = async itemId => {
    const button = document.querySelector(`[data-cad-run="${itemId}"]`);
    const item = findItem(itemId), module = state.moduleId;
    if (!button || !item || button.disabled) return;
    const field = button.closest('[data-item]').querySelector('[data-f="a"]')?.closest('label')?.querySelector('.field-label');
    if (!field?.textContent.includes('طول')) {
      toast('این قلم فیلد طول ندارد. برای برداشت مقدار مستقیم، «متره دقیق / لیستوفر» را باز کنید.');
      return;
    }
    const previous = JSON.stringify(item);
    const unchanged = () => state.moduleId === module && state.page === 'section'
      && button.isConnected && findItem(itemId) === item && JSON.stringify(item) === previous;
    const modes=state.settings.cadModes.filter(mode=>['line','dim','hatch'].includes(mode));
    const types=[...(modes.includes('line')?['LINE','LWPOLYLINE','POLYLINE','CIRCLE','REGION']:[]),...(modes.includes('dim')?['LINEAR_DIMENSION','ARC']:[]),...(modes.includes('hatch')?['HATCH']:[])];
    if(!types.length){toast('حداقل یک منبع برداشت را از چرخ‌دنده انتخاب کنید.');return}
    const request = { mode: 'length', unitless, types };
    button.disabled = true;
    button.classList.add('busy');
    const caption = button.querySelector('span');
    const buttonText = caption?.textContent;
    if (caption) caption.textContent = 'انتخاب در AutoCAD…';
    try {
      const result = await window.api.exactCadRead({ ...request, pick: true });
      if (!unchanged()) return;
      if (result.status === 'cancelled') { toast('انتخاب از AutoCAD لغو شد.'); return; }
      if (result.status === 'empty') { toast('انتخابی از AutoCAD ثبت نشد.'); return; }
      if (result.status !== 'done') { toast(errorText(result)); return; }
      const rows = result.lines.filter(entry => types.includes(entry.type))
        .map(entry => ({ type: entry.type, layer: entry.handle, len: entry.length }));
      if (!rows.length) { toast('اشیای انتخاب‌شده با منبع برداشت تعیین‌شده سازگار نیستند.'); return; }
      openSumPicker(itemId, rows);
      if(rows.some(r=>r.type==='HATCH')){const warning=document.createElement('p');warning.className='cad-note';warning.textContent='Hatch = محیط مرزهای وابسته، نه طول محور دیوار. از جمع دوباره مرز و هاشور همان شکل خودداری کنید.';$('#mBody').prepend(warning)}
      $('#mBody th:nth-child(3)').textContent = 'شناسه';
      const apply = $('#cadApply'), applySelection = apply.onclick;
      let confirming = false;
      apply.onclick = async () => {
        if (confirming) return;
        confirming = true;
        apply.disabled = true;
        try {
          const selected = { documentId: result.documentId, handles: result.lines.map(line => line.handle) };
          const fresh = await window.api.exactCadRead({ ...request, selection: result.selection, selected });
          if (!apply.isConnected || $('#overlay').classList.contains('hidden')) return;
          if (fresh.status === 'cancelled') return;
          if (!unchanged()) { closeModal(); toast('قلم تغییر کرده است. دوباره برداشت کنید.'); return; }
          if (fresh.status === 'done') applySelection();
          else toast(errorText(fresh));
        } catch { toast(errorText()); }
        finally { confirming = false; apply.disabled = !$('#mBody .cadrow:checked'); }
      };
    } catch { toast(errorText()); }
    finally {
      if (caption) caption.textContent = buttonText;
      button.disabled = false;
      button.classList.remove('busy');
    }
  };
}

function concreteRendererScript() {
  return `(${limitConcreteCounts})(window, num); (${installConcreteCad})(); renderAll();`;
}

module.exports={concreteHandlers,validName,limitConcreteCounts,concreteRendererScript};
