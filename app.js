let ROLE='';
function isAdmin(){return ROLE==='admin'}
/* ===== 权限配置：管理员可自由收放哪些功能模块开放给 chensimin（保存在本浏览器） ===== */
const PERM_KEY='hongtu_perm_chensimin',PERM_MODS=[['memberImportCard','数据同步（详细面板）'],['congratsCard','喜报生成器'],['treeCard','树形预览'],['detailCard','数据明细'],['configCard','染色配置 / ZXM 导出'],['cashCard','会员现金表'],['queryCard','区间查询'],['newGuestCard','新客记录'],['overviewCard','总览'],['teamCard','店群汇总'],['alertCard','预警清单'],['trendCard','趋势图']];
let PERM={};try{PERM=JSON.parse(localStorage.getItem(PERM_KEY)||'{}')||{}}catch(e){PERM={}}
function savePerm(){try{localStorage.setItem(PERM_KEY,JSON.stringify(PERM))}catch(e){}}
function can(mod){return isAdmin()||mod==='proxy'||PERM[mod]===true}
function applyPerms(){const on=(el,v)=>el&&el.classList.toggle('perm-ok',!!v);
 on(document.querySelector('.rail-item[data-view="proxy"]'),true);
 PERM_MODS.forEach(([k])=>{const v=can(k);on(document.getElementById(k),v);on(document.querySelector(`.rail-item[data-view="${k}"]`),v);document.querySelectorAll(`[data-help="${k}"]`).forEach(e=>on(e,v))});
 document.querySelectorAll('[data-help="proxy"]').forEach(e=>on(e,true));
 const ng=can('newGuestCard');on(document.querySelector('.ng-actions'),ng);on(document.getElementById('ngRailToggle'),ng)}
function openPerm(){if(!isAdmin())return;const b=document.getElementById('permBody');b.innerHTML=PERM_MODS.map(([k,n])=>`<label class="perm-row"><input type="checkbox" data-perm="${k}" ${PERM[k]===true?'checked':''}> ${n}</label>`).join('');document.getElementById('permModal').style.display='flex'}
function closePerm(){const m=document.getElementById('permModal');if(m)m.style.display='none'}
function permAll(v){if(!isAdmin())return;PERM_MODS.forEach(([k])=>PERM[k]=!!v);savePerm();openPerm()}

const LS='hongtu_zxm_style_v1';
let rows=[], headers=[], members=new Map(), children=new Map(), roots=[], orphanIds=[], manualParents=new Map(), collapsed=new Set(), loaded=false;
const defaults=['#e0f2fe','#fef9c3','#dcfce7','#ede9fe','#fce7f3','#f1f5f9'];
function esc(v){return String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}
function clean(v){if(v===undefined||v===null)return '';let s=String(v).trim();if(!s||s==='#N/A'||s==='#NA'||s==='N/A'||s==='undefined'||s==='null')return '';return s}
function display(v){return clean(v)||'暂无'}
function norm(v){return clean(v).toUpperCase()}
function nodeText(m){return `${display(m.account)}  ${display(m.name)}  ${display(m.store)}  ${display(m.balance)}`}
function initStyles(){
 const grid=document.getElementById('singleGrid');grid.innerHTML='';
 for(let i=1;i<=6;i++){grid.insertAdjacentHTML('beforeend',`<div class="config-box"><div class="style-row"><input type="text" id="single_${i}" placeholder="匹配词 ${i}" style="flex:1"><div id="preview_single_${i}" class="style-preview" style="background:${defaults[i-1]};color:#000"><span data-on-dblclick="triggerColor('bg_single_${i}')">示例</span><span data-on-dblclick="triggerColor('font_single_${i}')">样式</span></div></div><input id="bg_single_${i}" class="hidden-picker" type="color" value="${defaults[i-1]}"><input id="font_single_${i}" class="hidden-picker" type="color" value="#000000"></div>`)}
 loadStyles();
 document.querySelectorAll('input,textarea').forEach(el=>el.addEventListener('input',saveStyles));
 for(let i=1;i<=6;i++){document.getElementById('bg_single_'+i).addEventListener('change',()=>updateStyle('single_'+i));document.getElementById('font_single_'+i).addEventListener('change',()=>updateStyle('single_'+i));}
 ['multi_1','multi_2'].forEach(k=>{document.getElementById('bg_'+k).addEventListener('change',()=>updateStyle(k));document.getElementById('font_'+k).addEventListener('change',()=>updateStyle(k));});
}
function triggerColor(id){document.getElementById(id).click()}
function updateStyle(k){const p=document.getElementById('preview_'+k);if(p){p.style.background=document.getElementById('bg_'+k).value;p.style.color=document.getElementById('font_'+k).value}saveStyles()}
function saveStyles(){const d={};document.querySelectorAll('input[type=text],textarea,input[type=color]').forEach(e=>d[e.id]=e.value);localStorage.setItem(LS,JSON.stringify(d))}
function loadStyles(){try{const d=JSON.parse(localStorage.getItem(LS)||'{}');Object.entries(d).forEach(([id,v])=>{const e=document.getElementById(id);if(e)e.value=v})}catch(e){};for(let i=1;i<=6;i++)updateStyle('single_'+i);updateStyle('multi_1');updateStyle('multi_2')}
function dateText(v){
 let d=null;
 if(v instanceof Date&&!isNaN(v)) d=v;
 else if(typeof v==='number'&&v>20000&&v<80000) d=new Date(Math.round((v-25569)*864e5));
 else if(typeof v==='string'){
  const s=v.trim();
  // Excel 日期有时会被导出为文本形式的序列号，而不是日期单元格。
  if(/^\d{5}(?:\.\d+)?$/.test(s)){const n=Number(s);if(n>20000&&n<80000)d=new Date(Math.round((n-25569)*864e5))}
  if(!d){
   const m=s.match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})(?:日)?(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
   if(m){const y=+m[1],mo=+m[2],day=+m[3],hh=+(m[4]||0),mm=+(m[5]||0),ss=+(m[6]||0);if(mo>=1&&mo<=12&&day>=1&&day<=new Date(y,mo,0).getDate()&&hh<24&&mm<60&&ss<60)d=new Date(y,mo-1,day,hh,mm,ss)}
   if(!d){const us=s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);if(us){const mo=+us[1],day=+us[2],y=+us[3],hh=+(us[4]||0),mm=+(us[5]||0),ss=+(us[6]||0);if(mo>=1&&mo<=12&&day>=1&&day<=new Date(y,mo,0).getDate()&&hh<24&&mm<60&&ss<60)d=new Date(y,mo-1,day,hh,mm,ss)}}
  }
 }
 if(!d)return clean(v);
 const t=new Date(Math.round(d.getTime()/1000)*1000),p=pad2;
 const day=`${t.getFullYear()}-${p(t.getMonth()+1)}-${p(t.getDate())}`,tm=`${p(t.getHours())}:${p(t.getMinutes())}:${p(t.getSeconds())}`;
 return tm==='00:00:00'?day:`${day} ${tm}`;
}
function applyMembers(list,sheetName,persist,note){
 _lvCache=null;pcClear();list.forEach(m=>{m.plans={};m.planLog=[]});members.clear();list.forEach(m=>{const f=FIXED_PROFILES[String(m.account||'').trim()];if(f){m.name=f.name;m.store=f.store}});children.clear();roots=[];orphanIds=[];manualParents.clear();collapsed.clear();
 list.forEach(m=>{const key=norm(m.account);if(!key||members.has(key))return;members.set(key,{account:clean(m.account),newInviteCode:clean(m.newInviteCode||m.inviteCode||''),name:clean(m.name),store:clean(m.store),storeLevel:clean(m.storeLevel),balance:clean(m.balance),parentRaw:clean(m.parentRaw),recharge:Number(m.recharge)||0,withdraw:Number(m.withdraw)||0,actualWithdraw:Number(m.actualWithdraw)||0,validOverride:typeof m.validOverride==='boolean'?m.validOverride:undefined,exp:expClean(m.exp),push:pushClean(m.push),firstCharge:m.firstCharge?clean(m.firstCharge):'',registered:m.registered?clean(m.registered):'',plans:(m.plans&&typeof m.plans==='object')?m.plans:{},planLog:Array.isArray(m.planLog)?m.planLog.map(x=>({t:clean(x.t),month:clean(x.month),old:x.old==null?null:Number(x.old),nw:x.nw==null?null:Number(x.nw),auto:!!x.auto,reason:clean(x.reason)})):[],adjusts:Array.isArray(m.adjusts)?m.adjusts.map(a=>({date:a.date?clean(a.date):'',amount:Number(a.amount)||0,note:a.note?clean(a.note):''})):[],cycle:(m.cycle!=null&&m.cycle!==''&&Number.isInteger(Number(m.cycle)))?Number(m.cycle)%10:7,teamName:m.teamName?clean(m.teamName):'',rowIndex:m.rowIndex||0})});
 const rootKey=norm('root'); if(!members.has(rootKey)){loaded=false;return false}
 autoRooted=[];members.forEach((m,key)=>{if(key===rootKey)return;const p=norm(m.parentRaw);if(!p||p===key||!members.has(p)){autoRooted.push(key);attach(rootKey,key);return}attach(p,key)});
 loaded=true;memberSheetName=sheetName;document.getElementById('fileBadge').textContent='● 会员已载入'+(note||'');document.getElementById('fileBadge').className='badge ok';document.getElementById('countBadge').textContent='会员：'+members.size;document.getElementById('rootBadge').textContent='根节点：root';document.getElementById('orphanBadge').textContent='自动挂到 root：'+autoRooted.length;document.getElementById('orphanBadge').className='badge '+(autoRooted.length?'warn':'ok');document.getElementById('orphanBadge').title=autoRooted.length?'找不到上级的会员已自动挂到 root：'+autoRooted.map(k=>members.get(k).account).join('、'):'';
 if(persist)saveMembers();renderTree();renderDetail();document.getElementById('exportBtn').disabled=orphanIds.length>0; if(orphanIds.length)openOrphanModal();
 return true;
}

/* 职级 = “数据明细”表里第二列的掌柜等级（按整棵会员树、不受筛选影响，实时计算） */
let _lvCache=null;
function memberRankName(account){
 const key=norm(account);
 if(!_lvCache){
  const memo=new Map();
  const calc=id=>{
   if(memo.has(id))return memo.get(id);
   const m=members.get(id),valid=isValidMember(m);
   const o={valid,teamValid:valid?1:0,lv:0};memo.set(id,o);
   const kids=(children.get(id)||[]).map(calc);
   kids.forEach(k=>o.teamValid+=k.teamValid);
   const dv=kids.filter(k=>k.valid).length,dc=kids.filter(k=>k.lv>=1).length;
   LEVELS.forEach((L,i)=>{if((i===0?dv:dc)>=L.direct&&o.teamValid>=L.team)o.lv=i+1});
   return o};
  members.forEach((m,id)=>calc(id));_lvCache=memo;
 }
 const o=_lvCache.get(key);if(!o)return '';
 return o.lv?LEVELS[o.lv-1].name:'见习掌柜';
}
function attach(p,c){if(!children.has(p))children.set(p,[]);children.get(p).push(c)}
function openOrphanModal(){const box=document.getElementById('orphanList');box.innerHTML=orphanIds.map(key=>{const m=members.get(key);return `<div class="orphan-row" data-key="${esc(key)}"><div><b>${esc(m.account)}</b><div style="font-size:11px;color:#64748b">原上级：${esc(m.parentRaw)||'暂无'}</div></div><input class="parent-input" placeholder="填写父账号，如 root" value=""><div class="error-text"></div></div>`}).join('');document.getElementById('orphanModal').style.display='flex'}
function closeOrphanModal(){document.getElementById('orphanModal').style.display='none'}
function saveOrphanParents(){let bad=false;document.querySelectorAll('.orphan-row').forEach(row=>{const key=row.dataset.key;const input=row.querySelector('.parent-input');const err=row.querySelector('.error-text');const p=norm(input.value);err.textContent='';if(!p){err.textContent='请填写父账号';bad=true;return}if(p===key){err.textContent='父账号不能是自己';bad=true;return}if(!members.has(p)){err.textContent='该父账号不在会员表中';bad=true;return}manualParents.set(key,p)});if(bad)return;children.clear();orphanIds.forEach(key=>{const m=members.get(key);m.parentRaw=manualParents.get(key);});members.forEach((m,key)=>{if(key!==norm('root'))attach(norm(m.parentRaw),key)});orphanIds=[];document.getElementById('orphanBadge').textContent='异常父级：0';document.getElementById('orphanBadge').className='badge ok';document.getElementById('exportBtn').disabled=false;closeOrphanModal();saveMembers();renderTree();renderDetail()}
function orderedKids(id){return (children.get(id)||[]).slice()}
function renderTree(){const box=document.getElementById('treePreview');if(!loaded){box.innerHTML='<div class="empty">同步后显示树型结构</div>';return}let out=[];function walk(id,prefix,last,isRoot){const m=members.get(id);if(!m)return;const label=nodeText(m)+(isExpActive(m)?'  【体验】':'');out.push((isRoot?'':'')+prefix+(isRoot?'':'')+label);if(collapsed.has(id))return;const kids=orderedKids(id);kids.forEach((k,i)=>walk(k,prefix+(isRoot?'':'')+'  ',i===kids.length-1,false))}walk(norm('root'),'','',true);box.innerHTML='<div class="root">'+esc(out[0])+'</div>'+(out.length>1?'<div>'+esc(out.slice(1).join('\n')).replaceAll('\n','<br>')+'</div>':'')}
function toggleAll(expand){collapsed.clear();if(!expand)members.forEach((m,k)=>{if((children.get(k)||[]).length)collapsed.add(k)});renderTree()}
function getRules(){const rules=[];[1,2].forEach(i=>{const v=document.getElementById('multi_'+i).value.trim();if(v)rules.push({keys:v.split(/[\s,，\n]+/).filter(Boolean),bg:document.getElementById('bg_multi_'+i).value,font:document.getElementById('font_multi_'+i).value})});for(let i=1;i<=6;i++){const v=document.getElementById('single_'+i).value.trim();if(v)rules.push({keys:[v],bg:document.getElementById('bg_single_'+i).value,font:document.getElementById('font_single_'+i).value})}return rules}
/* ZXM 节点文字：账号 姓名 店铺 余额 注册日期 个人现金 团队现金（染色匹配仍按前四项）；现金 = 总充值 − 总提现，团队含本人 */
let _zxmTeam=null;
function zxmCash(id){const m=members.get(id);return Math.round(((Number(m.recharge)||0)-(Number(m.withdraw)||0))*100)/100}
function zxmTeamCash(id,seen){if(_zxmTeam.has(id))return _zxmTeam.get(id);seen=seen||new Set();if(seen.has(id))return 0;seen.add(id);let t=zxmCash(id);orderedKids(id).forEach(k=>t+=zxmTeamCash(k,seen));t=Math.round(t*100)/100;_zxmTeam.set(id,t);return t}
function zxmText(id,m){if(!_zxmTeam)_zxmTeam=new Map();const reg=clean(m.registered).slice(0,10)||'暂无';return `${nodeText(m)}  ${reg}  ${zxmCash(id).toFixed(2)}  ${zxmTeamCash(id).toFixed(2)}`}
let zxmKeep=null;
function buildZXMNode(id,rules){const m=members.get(id);if(!m)return null;const matchTxt=nodeText(m),txt=zxmText(id,m);let bg='',font='#000000';for(const r of rules){if(r.keys.some(k=>matchTxt.includes(k))){bg=r.bg;font=r.font;break}}const node={id:'n'+Math.floor(Math.random()*999999999),data:{text:txt,background:bg,fillColor:bg,color:font,fontColor:font,richText:{ops:[{insert:txt,attributes:{color:font,background:bg}},{insert:'\n'}]}}};const kids=orderedKids(id).filter(k=>!zxmKeep||zxmKeep.has(k));if(kids.length)node.children={normal:kids.map(k=>buildZXMNode(k,rules)).filter(Boolean)};return node}
/* 余额 = 树节点末尾显示的数值（总余额 + 商品总价值）；自己为0且整支下级都为0的才过滤 */
function zxmBalanceOf(id){const n=Number(String(members.get(id).balance??'').replace(/,/g,''));return Number.isFinite(n)?n:0}
function zxmExclusive(id){const a=document.getElementById('zxmFilter'),b=document.getElementById('zxmFilterValid');if(id==='zxmFilter'&&a.checked)b.checked=false;if(id==='zxmFilterValid'&&b.checked)a.checked=false}
function zxmKeepValid(rootId){const keep=new Set();(function walk(id,seen){if(seen.has(id))return false;seen.add(id);const m=members.get(id);let any=!!m&&id!==norm('root')&&isValidMember(m);for(const k of orderedKids(id)){if(walk(k,seen))any=true}if(any||id===rootId)keep.add(id);return any})(rootId,new Set());return keep}
function zxmKeepSet(rootId){const keep=new Set();(function walk(id,seen){if(seen.has(id))return false;seen.add(id);let any=zxmBalanceOf(id)!==0||members.get(id).validOverride===true;for(const k of orderedKids(id)){if(walk(k,seen))any=true}if(any||id===rootId)keep.add(id);return any})(rootId,new Set());return keep}
function exportZXM(){if(!can('configCard'))return;if(!loaded)return alert('请先同步数据');if(orphanIds.length)return alert('请先处理异常父级');const rules=getRules();
 const acct=clean(document.getElementById('zxmAccount').value),rootId=acct?norm(acct):norm('root');
 if(!members.has(rootId))return alert(`未找到会员账号“${acct}”，请检查输入`);
 const f0=document.getElementById('zxmFilter').checked,fv=document.getElementById('zxmFilterValid').checked,filt=f0||fv;
 _zxmTeam=new Map();zxmKeep=fv?zxmKeepValid(rootId):f0?zxmKeepSet(rootId):null;
 const root=buildZXMNode(rootId,rules);const cnt=zxmKeep?zxmKeep.size:(function c(id){return 1+orderedKids(id).reduce((t,k)=>t+c(k),0)})(rootId);zxmKeep=null;const content={ver:2,contents:[{id:'main',title:acct?`鸿途会员树_${members.get(rootId).account}`:'鸿途会员树',type:'mind',root,config:{template:'right',theme:'classical22'}}]};const zip=new JSZip();zip.file('content.json',JSON.stringify(content));zip.file('manifest.json','{}');zip.file('metadata.json',JSON.stringify({type:'mindmap',creator:'3.8.2'}));zip.generateAsync({type:'blob'}).then(blob=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='鸿途会员树_'+(acct?acct+'_':'')+(fv?'去无效_':f0?'去0会员_':'')+new Date().toISOString().slice(0,10)+'.zxm';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}).catch(e=>alert('ZXM 生成失败：'+e.message))}

/* ================= 发货明细汇总 / 本地保存 / 备份 ================= */

let ship={days:{}}, curMonth='', dayOffset=0;
const fmt=c=>(c/100).toFixed(2);
const pad2=n=>String(n).padStart(2,'0');
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){alert('浏览器本地保存失败（存储已满或被禁用）：'+e.message+'\n请尽快点击右上角“备份全部数据”。');return false}}
function lsGet(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}}
function saveMembers(){pcClear();return dbSafe(idbKV('members',{sheetName:memberSheetName,savedAt:new Date().toISOString(),list:Array.from(members.values())}))}
function fmtTime(t){const d=new Date(t);return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`}
function findDate(t){const m=String(t??'').match(/(\d{4})\s*[-\/.年]\s*(\d{1,2})\s*[-\/.月]\s*(\d{1,2})/);if(!m)return null;const y=+m[1],mo=+m[2],d=+m[3];if(mo<1||mo>12||d<1||d>31)return null;return `${y}-${pad2(mo)}-${pad2(d)}`}
function num(v){if(v===''||v===null||v===undefined)return NaN;return Number(v)}

/* ===== 本地数据库（IndexedDB）：每日汇总 days、会员缓存/同步记录 kv ===== */
const DB_NAME='hongtu_ext_v1';let db=null,dbOk=true,dbReady=null;
let DAYS=new Map(),SYNC={};
/* days 记录：{d:'2026-10-30', n:订单数, accounts:{会员ID:{q:件数,s:销售额(分),c:0,p:预计利润(分)}}} */
function idbOpen(){return new Promise((res,rej)=>{try{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('days',{keyPath:'d'});d.createObjectStore('kv')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}})}
function idbRun(stores,fn){return new Promise((res,rej)=>{if(!dbOk||!db)return res();const t=db.transaction(stores,'readwrite');fn(t);t.oncomplete=()=>res();t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})}
const idbPutDays=arr=>idbRun(['days'],t=>{const s=t.objectStore('days');arr.forEach(o=>s.put(o))});
const idbDelDays=keys=>idbRun(['days'],t=>{const s=t.objectStore('days');keys.forEach(k=>s.delete(k))});
const idbKV=(k,v)=>idbRun(['kv'],t=>t.objectStore('kv').put(v,k));
const idbReset=()=>idbRun(['days','kv'],t=>{t.objectStore('days').clear();t.objectStore('kv').clear()});
function idbAll(store){return new Promise((res,rej)=>{const r=db.transaction(store).objectStore(store).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function idbGet(k){return new Promise((res,rej)=>{const r=db.transaction('kv').objectStore('kv').get(k);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function dbSafe(p){try{await p}catch(e){dbOk=false;alert('数据保存到浏览器失败：'+(e&&e.message||e))}}
async function loadDB(){
 try{db=await idbOpen();
  (await idbAll('days')).forEach(o=>DAYS.set(o.d,o));
  SYNC=(await idbGet('sync'))||{};
  {const oi=(await idbGet('orderIds'))||{};ORDER_IDS=new Map(Object.entries(oi).map(([d,v])=>[d,new Set(v)]))}
  const m=await idbGet('members');
  rebuildShip();
  if(m&&Array.isArray(m.list)&&m.list.length)applyMembers(m.list,m.sheetName||'会员表',false,'（本地缓存）');else renderDetail();
 }catch(e){dbOk=false;console.warn(e);alert('此浏览器无法使用本地数据库（IndexedDB），数据只会保存在当前页面里。');rebuildShip();renderDetail()}
 renderSyncStatus();
 const age=SYNC.time?Date.now()-SYNC.time:Infinity;
 let auto=false;try{auto=localStorage.getItem('hongtu_autosync')==='1'}catch(e){}
 const ab=document.getElementById('autoSync');if(ab)ab.checked=auto;
 if(auto&&age>20*60*1000)setTimeout(()=>syncAll(),300);
}
/* 把每日汇总整理成 ship.days，供月份统计和提成周期使用 */
function rebuildShip(){EXPV++;pcClear();const days={};DAYS.forEach(r=>{days[r.d]={accounts:r.accounts}});ship={days}}
function monthOrderCount(mk){let n=0;DAYS.forEach(r=>{if(r.d.slice(0,7)===mk)n+=r.n||0});return n}

function dayDate(){return addDay(todayStr(),-dayOffset)}
function dayLabelText(){const d=dayDate(),rel=dayOffset===0?'今天':dayOffset===1?'昨天':dayOffset===2?'前天':dayOffset+'天前';return `${rel} ${d.slice(5)}`}
function dayNav(dir){dayOffset=Math.max(0,dayOffset+dir);renderDetail()}

function readBuf(file){return new Promise((res,rej)=>{const r=new FileReader();r.onload=e=>res(new Uint8Array(e.target.result));r.onerror=()=>rej(new Error('文件读取失败'));r.readAsArrayBuffer(file)})}
function showLogs(logs){document.getElementById('shipLog').innerHTML=logs.map(l=>`<div class="badge ${l.cls}">${esc(l.text)}</div>`).join('')}

/* ===== 同步 ===== */
let syncing=false;
function renderSyncStatus(){
 try{if(typeof refreshActiveModule==='function')refreshActiveModule();if(typeof refreshBkBar==='function')refreshBkBar();if(typeof updateAlertBadge==='function')updateAlertBadge()}catch(e){}
 const e=document.getElementById('syncStatus');if(!e)return;
 e.textContent=SYNC.time?'上次同步：'+fmtTime(SYNC.time)+(SYNC.ok===false?'（有失败项）':''):'尚未同步';
 e.className='badge '+(SYNC.time?(SYNC.ok===false?'warn':'ok'):'');
}
function setBusy(b,msg){syncing=b;['syncBtn','fullSyncBtn','sampleBtn'].forEach(id=>{const x=document.getElementById(id);if(x)x.disabled=b});const e=document.getElementById('syncStatus');if(b&&e){e.textContent=msg||'同步中…';e.className='badge'}}
function prevMonthStart(){const n=new Date();return dstr(n.getFullYear(),n.getMonth(),1).replace(/^(\d+)-00-/,(m,y)=>`${+y-1}-12-`)}
/* 订单同步：
   · 增量模式（平常）：只读“比上次时间戳更新”的订单。后台按时间倒序，从第一页往后读，遇到整页都是已读过的就停；
     已读订单编号只记最近两天（今天、昨天），新订单直接累加进当天汇总，不会重复计算。
   · 全量/补拉模式：首次、补拉日期、或没有已读记录时，从起点日期起重新汇总并覆盖该日期之后的每日汇总。 */
let ORDER_IDS=new Map();
async function saveOrderIds(){const o={};ORDER_IDS.forEach((s,d)=>{o[d]=[...s]});await dbSafe(idbKV('orderIds',o))}
async function syncOrders(token,forceFrom,logs){
 const today=todayStr(),idHorizon=addDay(today,-1);
 const incremental=!forceFrom&&SYNC.orderDay&&SYNC.orderIdsOk;
 let cutoff='';
 if(!incremental){
  if(forceFrom)cutoff=forceFrom;
  else if(SYNC.orderDay){cutoff=addDay(today,-1);const c2=addDay(SYNC.orderDay,-1);if(c2<cutoff)cutoff=c2}
  else cutoff=prevMonthStart();
  if(cutoff>idHorizon)cutoff=idHorizon;
 }
 const horizon=incremental?addDay(SYNC.orderDay,-1):cutoff;
 const PAGE=incremental?1000:3000;
 const newIds=new Map(),agg=new Map();let pages=0,total=0,added=0,excluded=0,invalid=0,firstOk=false,maxT=SYNC.orderTs||'';
 const seenBefore=(d,id)=>incremental&&ORDER_IDS.has(d)&&ORDER_IDS.get(d).has(id);
 const seenNow=(d,id)=>newIds.has(d)&&newIds.get(d).has(id);
 for(let page=1;page<=300;page++){
  setBusy(true,incremental?`同步订单增量：第 ${page} 页…`:`同步订单：第 ${page} 页…`);
  let u8;
  try{u8=await apiFetch(`${ORDER_PATH}?page=${page}&pageSize=${PAGE}`,token,true)}
  catch(err){if(err instanceof AuthError||page===1)throw err;logs.push({cls:'warn',text:`订单第 ${page} 页读取失败（${err.message}），已使用前 ${page-1} 页。`});break}
  const P=parseOrderRows(u8);invalid+=P.invalid;pages++;
  if(!P.rows.length)break;
  firstOk=true;
  let fresh=0,minD='9999-99-99';
  for(const r of P.rows){
   if(r.d<minD)minD=r.d;
   if(r.t&&r.t>maxT)maxT=r.t;
   if(r.d<horizon)continue;
   if(seenBefore(r.d,r.id)||seenNow(r.d,r.id))continue;
   let s=newIds.get(r.d);if(!s)newIds.set(r.d,s=new Set());s.add(r.id);
   fresh++;total++;
   if(typeof OSTAT==='object'&&OSTAT){const k=(r.st||'（无状态）')+(r.cancel?'｜排除':'｜计入');OSTAT[k]=(OSTAT[k]||0)+1}
   if(r.cancel){excluded++;continue}
   let dd=agg.get(r.d);if(!dd)agg.set(r.d,dd={d:r.d,n:0,accounts:{}});
   const a=dd.accounts[r.m]||(dd.accounts[r.m]={q:0,s:0,c:0,p:0});
   a.q+=r.q;a.s+=r.s;a.p+=r.p;dd.n++;added++;
  }
  if(incremental){if(!fresh)break}
  else if(minD<cutoff)break;
  else if(!fresh)break;
 }
 if(!firstOk){logs.push({cls:'warn',text:'订单接口没有返回任何订单，已保留原有订单数据。'});return false}
 const put=[];
 if(incremental){
  agg.forEach((dd,d)=>{const ex=DAYS.get(d);
   if(ex){const n=JSON.parse(JSON.stringify(ex));n.n=(n.n||0)+dd.n;for(const [m,v] of Object.entries(dd.accounts)){const a=n.accounts[m]||(n.accounts[m]={q:0,s:0,c:0,p:0});a.q+=v.q;a.s+=v.s;a.p+=v.p}put.push(n)}
   else put.push(dd)});
  put.forEach(r=>DAYS.set(r.d,r));
  await dbSafe(idbPutDays(put));
  newIds.forEach((s,d)=>{const o=ORDER_IDS.get(d)||new Set();s.forEach(x=>o.add(x));ORDER_IDS.set(d,o)});
 }else{
  const del=[];DAYS.forEach((r,d)=>{if(d>=cutoff)del.push(d)});
  put.push(...agg.values());
  del.forEach(d=>DAYS.delete(d));put.forEach(r=>DAYS.set(r.d,r));
  await dbSafe(idbDelDays(del));await dbSafe(idbPutDays(put));
  ORDER_IDS=new Map();newIds.forEach((s,d)=>{ORDER_IDS.set(d,s)});
 }
 [...ORDER_IDS.keys()].forEach(d=>{if(d<idHorizon)ORDER_IDS.delete(d)});
 await saveOrderIds();
 SYNC.orderDay=today;SYNC.orderIdsOk=true;if(maxT)SYNC.orderTs=maxT;
 rebuildShip();
 if(incremental)logs.push({cls:'ok',text:`✓ 订单（增量）：新增 ${added} 笔有效订单（排除取消/退款/关闭 ${excluded} 笔），读取 ${pages} 页；本次时间戳：${SYNC.orderTs||'—'}。`+(invalid?` ${invalid} 行日期或店主ID缺失已跳过。`:'')});
 else logs.push({cls:'ok',text:`✓ 订单（全量）：从 ${cutoff} 起重新汇总 ${put.length} 天、${added} 笔有效订单（共读取 ${total} 行，排除取消/退款/关闭 ${excluded} 笔${invalid?`，${invalid} 行日期或店主ID缺失已跳过`:''}）；时间戳：${SYNC.orderTs||'—'}。此后每次同步只读取新增订单。`});
 return true;
}
let OSTAT=null;
async function syncAll(opts){OSTAT={};
 if(syncing)return;opts=opts||{};
 await dbReady;
 REREAD_TS=opts.from?new Date(opts.from+'T00:00:00+08:00').getTime():null;
 const logs=[];let ok=true;
 setBusy(true,'读取登录状态…');
 try{
  const token=await getToken();
  if(!token)throw new AuthError('没有找到后台的登录状态');
  /* 1. 店铺 */
  let shopMap=new Map();
  try{setBusy(true,'同步店铺…');shopMap=await fetchShopMap(token);logs.push({cls:'ok',text:`✓ 店铺：${shopMap.size} 家`})}
  catch(e){if(e instanceof AuthError)throw e;ok=false;logs.push({cls:'warn',text:'店铺名称同步失败：'+e.message+'（店铺名称暂用上次的）'});members.forEach((m,k)=>{if(m.store)shopMap.set(k,m.store)})}
  /* 2. 会员 */
  try{
   setBusy(true,'同步会员…');
   const P=parseMemberBytes(await apiFetch(memberPath(clean(document.getElementById('rootId').value)),token,true),shopMap);
   if(!P.list.length)throw new Error('会员导出是空的');
   P.list.forEach(m=>{const o=members.get(norm(m.account));if(o){m.adjusts=o.adjusts||[];m.cycle=o.cycle??7;m.validOverride=o.validOverride;m.exp=o.exp;m.push=o.push||[];m.teamName=o.teamName||'';m.plans={};m.planLog=[]}});
   if(!P.list.some(m=>norm(m.account)==='ROOT'))P.list.unshift({account:'root',name:'root',store:'',balance:'',parentRaw:'',recharge:0,withdraw:0,firstCharge:'',registered:'',plans:{},adjusts:[],cycle:7,rowIndex:-1});
   applyMembers(P.list,'后台同步',true,'');
   localStorage.setItem('hongtu_rootid',clean(document.getElementById('rootId').value));logs.push({cls:'ok',text:`✓ 会员：${P.list.length-1} 人（导出范围：${clean(document.getElementById('rootId').value)?'仅 '+clean(document.getElementById('rootId').value)+' 的分支':'全部会员'}）`+(autoRooted.length?`；其中 ${autoRooted.length} 人的上级不在名单内，已挂到 root`:'')});
   if(P.missing.length)logs.push({cls:'warn',text:'会员表缺少列：'+P.missing.join('、')});
  }catch(e){if(e instanceof AuthError)throw e;ok=false;logs.push({cls:'err',text:'✗ 会员同步失败：'+e.message})}
  /* 3. 订单 */
  try{if(!await syncOrders(token,opts.from||'',logs))ok=false}
  catch(e){if(e instanceof AuthError)throw e;ok=false;logs.push({cls:'err',text:'✗ 订单同步失败：'+e.message})}
  try{recordTiers()}catch(e){}
  try{setBusy(true,'抓取新客…');await captureNewGuests(token);logs.push({cls:'ok',text:`✓ 新客记录：${Object.keys(NG.recs).length} 位`})}catch(e){if(e instanceof AuthError)throw e;logs.push({cls:'warn',text:'新客记录抓取失败：'+e.message})}
  try{setBusy(true,'读取提现记录…');await withdrawCache(token,m=>setBusy(true,m));logs.push({cls:'ok',text:'✓ 提现记录已更新（用于总览的本月总提现）'})}catch(e){if(e instanceof AuthError)throw e;logs.push({cls:'warn',text:'提现记录读取失败：'+e.message})}
  try{updateLedger()}catch(e){}
  try{recordEvents()}catch(e){}
  if(OSTAT&&Object.keys(OSTAT).length)SYNC.ostat={t:Date.now(),c:OSTAT};OSTAT=null;
  SYNC.time=Date.now();SYNC.ok=ok;await dbSafe(idbKV('sync',SYNC));
  if(DAYS.size){const ks=Object.keys(ship.days).sort();const last=ks[ks.length-1];if(last&&(!curMonth||curMonth<last.slice(0,7)))curMonth=last.slice(0,7)}
 }catch(e){
  ok=false;
  if(e instanceof AuthError)logs.push({cls:'err',text:'✗ 后台登录已失效或未登录：请点“打开后台页面”，登录管理员账号后，再回来点“立即同步”。（登录一次大约能用几天；本工具不会保存你的密码。）'});
  else logs.push({cls:'err',text:'✗ 同步失败：'+e.message});
 }
 REREAD_TS=null;
 setBusy(false);renderSyncStatus();renderDetail();showLogs(logs);try{afterSyncExtras(ok,logs)}catch(e){}
}
function fullSync(){if(!isAdmin())return;const v=clean(document.getElementById('backFrom').value);if(!v)return alert('请先选一个起始日期：会从该日期起全量重读订单、充值、提现数据。');if(!confirm(`将从 ${v} 起全量重读数据：\n· 订单：重新拉取并覆盖该日期之后已有的每日汇总\n· 充值、提现记录：从该日起重读并覆盖缓存里的同一条记录（更早的沿用缓存）\n· 店铺、会员：本来每次都是整份更新\n继续吗？`))return;syncAll({from:v})}
function openAdmin(){chrome.tabs.create({url:BASE+'/'})}

function monthKeys(){const set=new Set(Object.keys(ship.days).map(d=>d.slice(0,7)));members.forEach(m=>{if(m.plans)Object.keys(m.plans).forEach(k=>set.add(k))});if(!set.size){const n=new Date();set.add(`${n.getFullYear()}-${pad2(n.getMonth()+1)}`)}return Array.from(set).sort()}
function monthLabel(mk){const ks=monthKeys();const years=new Set(ks.map(k=>k.slice(0,4)));const [y,m]=mk.split('-');return years.size>1?`${y}年${+m}月份`:`${+m}月份`}
function monthStats(mk){const t={};for(const [d,day] of Object.entries(ship.days)){if(d.slice(0,7)!==mk)continue;for(const [k,v] of Object.entries(day.accounts)){const o=t[k]||(t[k]={q:0,s:0,c:0,p:0});o.q+=v.q;o.s+=v.s;o.c+=v.c;o.p+=v.p}}return t}
const LEVELS=[
 {name:'铜牌掌柜',rate:5,salary:50,direct:3,team:5},{name:'银牌掌柜',rate:6,salary:80,direct:1,team:10},{name:'金牌掌柜',rate:7,salary:200,direct:3,team:30},{name:'钻石掌柜',rate:10,salary:400,direct:4,team:100},{name:'星耀掌柜',rate:12,salary:800,direct:5,team:500},
 {name:'王者掌柜',rate:15,salary:2000,direct:7,team:1200},{name:'皇冠掌柜',rate:18,salary:5000,direct:10,team:3500},{name:'全球合伙人',rate:21,salary:10000,direct:15,team:15000},{name:'首席合伙人',rate:25,salary:20000,direct:20,team:30000},{name:'全球联席主席',rate:30,salary:40000,direct:30,team:50000}];
const VALID_RECHARGE=500;
/* 会员是否有效：默认累计充值 ≥ 500；可在代理详情里手动改成“有效/无效”（validOverride），手动设置优先 */
function autoValid(m){return (Number(m.recharge)||0)>=VALID_RECHARGE}
/* 体验会员：m.exp={days,markedAt,grace,ended}；从“勾选日-容差”起的第一个有订单日算第 1 天，连续 days 个自然日；体验中不算有效，到期回到自动判定 */
let EXPV=0,EXPIDX=null,EXPIDXV=-1;
function expClean(e){if(!e||typeof e!=='object')return undefined;const o={days:Math.max(1,Math.min(365,parseInt(e.days)||10)),markedAt:e.markedAt?clean(e.markedAt):'',grace:Math.max(0,Math.min(60,parseInt(e.grace)||0))};if(e.ended)o.ended=clean(e.ended);if(e.start)o.start=clean(e.start);return o}
function expIdx(){if(EXPIDX&&EXPIDXV===EXPV)return EXPIDX;const m=new Map();Object.keys(ship.days).sort().forEach(d=>{const ac=ship.days[d].accounts||{};for(const k in ac){const a=ac[k];if((a.q||0)>0||(a.c||0)>0){let l=m.get(k);if(!l)m.set(k,l=[]);l.push(d)}}});EXPIDX=m;EXPIDXV=EXPV;return m}
function expState(m,on){const e=m&&m.exp;if(!e||e.ended)return null;const th=addDay(e.markedAt||todayStr(),-(e.grace||0)),ds=expIdx().get(norm(m.account))||[];let s='';for(const d of ds){if(d>=th){s=d;break}}
 if(!s)return {st:'wait'};const t=on||todayStr(),day=Math.round((Date.parse(t)-Date.parse(s))/864e5)+1;if(day>e.days)return {st:'end',start:s};return {st:'run',day,start:s,end:addDay(s,e.days-1)}}
function isExpActive(m,on){const s=expState(m,on);return !!s&&s.st!=='end'}
function isValidMember(m,on){if(m.exp&&!m.exp.ended){const s=expState(m,on);return s&&s.st==='end'?autoValid(m):false}return typeof m.validOverride==='boolean'?m.validOverride:autoValid(m)}
function expLedgerReset(id){try{updateLedger();const e=(SYNC.vl.m||{})[id];if(e){e[0]='';e[1]=0}dbSafe(idbKV('sync',SYNC))}catch(x){}}
/* 到期处理：清掉手动“有效”，回到自动判定（体验记录保留作历史） */
function expApply(){let ch=false;members.forEach((m,id)=>{if(m.exp&&!m.exp.ended){const s=expState(m);if(s&&s.st==='end'){m.exp.ended=todayStr();m.exp.start=s.start;m.validOverride=undefined;expLedgerReset(id);ch=true}}});if(ch){_lvCache=null;saveMembers()}return ch}
function expToggle(account){if(!isAdmin())return;const id=norm(account),m=members.get(id);if(!m)return;
 if(m.exp&&!m.exp.ended){m.exp=undefined;m.validOverride=undefined;expLedgerReset(id)}
 else{if(m.validOverride!==true)return;m.exp={days:10,markedAt:todayStr(),grace:0};try{updateLedger();const e=SYNC.vl.m[id];if(e){e[0]='';e[1]=1}dbSafe(idbKV('sync',SYNC))}catch(x){}}
 _lvCache=null;saveMembers();renderDetail()}
function expSet(account,k,v){if(!isAdmin())return;const m=members.get(norm(account));if(!m||!m.exp||m.exp.ended)return;const n=parseInt(v);if(k==='days')m.exp.days=Math.max(1,Math.min(365,n||10));else m.exp.grace=Math.max(0,Math.min(60,n||0));_lvCache=null;saveMembers();renderDetail()}
/* 流量管理（原“推流”）：m.push=[{id,pct(可为负，-100~1000),start,end,add,created,cancelled,batch,note}]；月目标不变，当天流量调整额从进度中剔除，规划不重算。add=每天加额，按起始日当天的日均规划×幅度锁定 */
let PUSH_OPEN='';
function pfp(p){return (p>0?'+':'')+p+'%'}
function recTxt(r){return r.fixed?((r.add>0?'+':'')+r.add+'元/天'):pfp(r.pct)}
function pushClean(a){return Array.isArray(a)?a.map(x=>({id:clean(x.id)||String(Math.random()).slice(2,10),pct:Number(x.pct)||0,start:clean(x.start),end:clean(x.end),add:x.add==null||x.add===''?null:Number(x.add),created:clean(x.created),cancelled:x.cancelled?clean(x.cancelled):'',fixed:!!x.fixed,batch:x.batch?clean(x.batch):'',note:x.note?clean(x.note):''})).filter(x=>(x.fixed?(x.add!=null&&x.add!==0):(x.pct!==0&&x.pct>=-100&&x.pct<=1000))&&/^\d{4}-\d{2}-\d{2}$/.test(x.start)&&/^\d{4}-\d{2}-\d{2}$/.test(x.end)):[]}
function pushDayBase(m,date){const ep=effPlan(m,date.slice(0,7));if(!ep)return null;const dim=lastDay(+date.slice(0,4),+date.slice(5,7));let v=ep.v;
 if(!ep.manual&&date<=todayStr()){const h=(SYNC.tierHist||{})[norm(m.account)];if(h&&h.length){const tv=tierAt(h,date);if(tv)v=tv}}/* 补锁定时，自动规划按起始日当天的等级取值，而不是打开时的余额 */
 return v/dim}
function pushStatus(r){if(r.cancelled)return 'cancel';const t=todayStr();return t<r.start?'wait':t>r.end?'end':'run'}
function pushAmt(m,r){if(r.add!=null)return {v:r.add,est:false};const b=pushDayBase(m,r.start);return {v:b==null?0:Math.round(b*r.pct)/100,est:true}}
function pushDays(r){return Math.round((Date.parse(r.end)-Date.parse(r.start))/864e5)+1}
function pushTick(){let ch=false;members.forEach(m=>{(m.push||[]).forEach(r=>{if(r.add==null&&!r.cancelled&&todayStr()>=r.start){const b=pushDayBase(m,r.start);r.add=b==null?0:Math.round(b*r.pct)/100;ch=true}})});if(ch)saveMembers();return ch}
function pushRuns(m){return (m.push||[]).filter(r=>pushStatus(r)==='run')}
function pushSummary(m){const L=(m.push||[]);if(!L.length)return '暂无';const run=pushRuns(m),w=L.filter(r=>pushStatus(r)==='wait').length;if(!run.length&&!w)return '无进行中（历史 '+L.length+' 条）';return (run.length?`进行中 ${run.length} 条：`+run.map(r=>`${recTxt(r)} ${r.start.slice(5)}~${r.end.slice(5)}（每天 ${pushAmt(m,r).v>=0?'+':''}${pushAmt(m,r).v.toFixed(2)}）`).join('；'):'')+(w?`${run.length?'；':''}未开始 ${w} 条`:'')}
function pushToggle(account){PUSH_OPEN=PUSH_OPEN===account?'':account;renderDetail()}
function pushAdd(account){if(!isAdmin())return;const m=members.get(norm(account));if(!m)return;const g=id=>document.getElementById(id).value.trim(),pct=Number(g('pfPct')),s=g('pfS'),e=g('pfE'),t=todayStr();
 if(!(pct!==0&&pct>=-100&&pct<=1000)){showToast('请填写流量幅度（%），范围 -100 ~ 1000，不能为 0');return}if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!/^\d{4}-\d{2}-\d{2}$/.test(e)){showToast('请选择开始和结束日期');return}
 if(s<t){showToast('开始日期不能早于今天');return}if(e<s){showToast('结束日期不能早于开始日期');return}
 const r={id:String(Date.now()),pct,start:s,end:e,add:null,created:t,cancelled:''};if(s===t){const b=pushDayBase(m,s);r.add=b==null?0:Math.round(b*pct)/100}
 (m.push=m.push||[]).push(r);saveMembers();renderDetail();showToast('已添加流量调整'+(pushDayBase(m,s)==null?'（该月暂无规划盈利，每天加额按 0 计）':''))}
function pushCancel(account,id){if(!isAdmin())return;const m=members.get(norm(account));if(!m)return;const r=(m.push||[]).find(x=>x.id===id);if(!r||!['wait','run'].includes(pushStatus(r)))return;if(!confirm('确定取消这条推流？'))return;r.cancelled=todayStr();if(r.add==null&&todayStr()>=r.start){const b=pushDayBase(m,r.start);r.add=b==null?0:Math.round(b*r.pct)/100}saveMembers();renderDetail()}
function pushNet(m){return pushRuns(m).reduce((a,r)=>a+pushAmt(m,r).v,0)}
function pushIcon(m){if(!pushRuns(m).length)return '📊';const n=pushNet(m);return n>0?'🔥':n<0?'🧊':'⚖️'}
function pushBox(m){const L=m.push||[],run=pushRuns(m),adm=isAdmin(),acc=esc(m.account);if(!adm&&!run.length)return '';
 const stTxt=run.length?`${recTxt(run[0])} ${run[0].start.slice(5)}~${run[0].end.slice(5)}${run.length>1?' 等'+run.length+'条':''}`:'';
 let pop='';if(adm&&PUSH_OPEN===m.account){const t=todayStr(),base=pushDayBase(m,t),tot=run.reduce((a,r)=>a+pushAmt(m,r).v,0);
  const rows=L.slice().reverse().map(r=>{const s=pushStatus(r),a=pushAmt(m,r),nm={wait:'未开始',run:'进行中',end:'已结束',cancel:'已取消'}[s];return `<div class="push-row ${s}"><b>${recTxt(r)}</b> ${r.start.slice(5)}~${r.end.slice(5)}（${pushDays(r)} 天）<br>每天 ${a.v>=0?'+':''}${a.v.toFixed(2)}${a.est?'（预估，起始日当天锁定）':''} · 合计 ${a.v>=0?'+':''}${(a.v*pushDays(r)).toFixed(2)} · <span class="ps">${nm}</span>${['wait','run'].includes(s)?` <a href="#" data-on-click="event.preventDefault();pushCancel('${acc}','${r.id}')">取消</a>`:''}</div>`}).join('');
  pop=`<div class="push-pop"><div class="push-hd">📊 流量管理（月目标不变，当天加减额从进度中剔除；幅度可为负）</div>${base==null?'':`<div class="push-sum">今日日均规划 ${base.toFixed(2)}${run.length?` + 推流 ${tot.toFixed(2)} = <b>${(base+tot).toFixed(2)}</b>`:''}</div>`}<div class="push-list">${rows||'<div style="color:#94a3b8">暂无推流记录</div>'}</div><div class="push-form"><label>幅度<input type="number" id="pfPct" min="-100" max="1000" step="1" placeholder="如 30 或 -50">%</label><label>开始<input type="date" id="pfS" min="${t}" value="${t}"></label><label>结束<input type="date" id="pfE" min="${t}" value="${t}"></label><button type="button" class="btn-blue" data-on-click="pushAdd('${acc}')">添加</button></div></div>`}
 return `<div class="push-wrap">${adm?`<button type="button" class="push-btn${run.length?' on':''}" data-on-click="pushToggle('${acc}')">${pushIcon(m)} 流量管理</button>`:'<span class="push-btn on">${pushIcon(m)} 流量管理</span>'}${stTxt?`<span class="exp-st" style="color:#c2410c" title="${esc(pushSummary(m))}">${esc(stTxt)}</span>`:''}${pop}</div>`}
document.addEventListener('click',e=>{if(PUSH_OPEN&&!(e.target.closest&&e.target.closest('.push-wrap'))){PUSH_OPEN='';const p=document.querySelector('.push-pop');if(p)p.remove()}});
function expLabel(m){const s=expState(m);if(!s)return '';return s.st==='wait'?'待首单（同步到首单后开始计天）':`第 ${s.day}/${m.exp.days} 天（首单 ${s.start.slice(5)}，到期 ${s.end.slice(5)}）`}
const dstr=(y,m,d)=>`${y}-${pad2(m)}-${pad2(d)}`;
const lastDay=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
const addDay=(t,n)=>new Date(Date.parse(t)+n*864e5).toISOString().slice(0,10);
function todayStr(){const n=new Date();return dstr(n.getFullYear(),n.getMonth()+1,n.getDate())}
function autoPlan(b){const n=Number(String(b??'').replace(/,/g,''));if(!Number.isFinite(n)||n<1000)return null;return n<1500?249:n<2500?375:n<3500?624:n<5000?873:1248}
const nextMonthStr=()=>{const t=todayStr();let y=+t.slice(0,4),m=+t.slice(5,7)+1;if(m>12){y++;m=1}return y+'-'+String(m).padStart(2,'0')};
/* 手动规划沿用：取“不晚于该月”的最近一次手动记录（数值=手动值；'auto'=手动恢复自动，停止沿用）；没有手动记录时，仅当前月和下一个月（模拟）按余额自动生成 */
function effPlan(m,month){if(!m||norm(m.account)==='ROOT')return null;/* 月规划只按余额自动生成（已取消手动规划）；仅当前月和下月（模拟） */
 if(month!==todayStr().slice(0,7)&&month!==nextMonthStr())return null;const a=autoPlan(m.balance);return a==null?null:{v:a,manual:false}}
function periodRange(ds){let y=+ds.slice(0,4),m=+ds.slice(5,7),d=+ds.slice(8,10);const p2=n=>String(n).padStart(2,'0'),nm=(yy,mm)=>mm===12?[yy+1,1]:[yy,mm+1],pm=(yy,mm)=>mm===1?[yy-1,12]:[yy,mm-1];
 if(d>=27){const [ny,nn]=nm(y,m);return [`${y}-${p2(m)}-27`,`${ny}-${p2(nn)}-06`]}
 if(d>=17)return [`${y}-${p2(m)}-17`,`${y}-${p2(m)}-26`];
 if(d>=7)return [`${y}-${p2(m)}-07`,`${y}-${p2(m)}-16`];
 const [py,pn]=pm(y,m);return [`${py}-${p2(pn)}-27`,`${y}-${p2(m)}-06`]}
const LEGACY='0000-00-00';let RCX=null;
function rcxBuild(all){const per=new Map();all.forEach(x=>{let o=per.get(x[0]);if(!o)per.set(x[0],o={});o[x[1]]=(o[x[1]]||0)+x[2]});const r=new Map();per.forEach((o,id)=>{let cum=0;for(const d of Object.keys(o).sort()){cum+=o[d];if(cum>=VALID_RECHARGE-1e-9){r.set(id,d);break}}});RCX=r}
/* 有效会员台账：SYNC.vl={start,m:{id:[成为有效的日期,是否已锁定]}}；首次建立时现有有效会员都记为很早以前；手动调拨只有首次生效 */
function updateLedger(){const t=todayStr();let L=SYNC.vl;const init=!L||!L.m;if(init)L=SYNC.vl={start:t,m:{}};let ch=init;
 const since=id=>{const c=RCX&&RCX.get(id);return c&&c>=L.start?c:t};
 members.forEach((m,id)=>{if(id==='ROOT')return;if(isExpActive(m)){const x=L.m[id];if(!x||x[0]||!x[1]){L.m[id]=['',1];ch=true}return}const ov=typeof m.validOverride==='boolean';let e=L.m[id];
  if(!e){if(init)e=[isValidMember(m)?LEGACY:'',ov?1:0];else if(ov)e=[m.validOverride?since(id):'',1];else e=[autoValid(m)?since(id):'',0];L.m[id]=e;ch=true;return}
  if(!e[1]){if(ov){e[0]=m.validOverride?(e[0]||since(id)):'';e[1]=1;ch=true}else if(!e[0]&&autoValid(m)){e[0]=since(id);ch=true}}});
 if(ch)try{dbSafe(idbKV('sync',SYNC))}catch(e){}}
function ledgerManual(id){updateLedger();const e=(SYNC.vl.m||{})[id],m=members.get(id);if(!e||!m||e[1])return;e[1]=1;e[0]=isValidMember(m)?(e[0]||todayStr()):'';try{dbSafe(idbKV('sync',SYNC))}catch(x){}}
function recordTiers(){pcClear();const H=SYNC.tierHist=SYNC.tierHist||{},t=todayStr();members.forEach((m,id)=>{if(id==='ROOT'||String(m.balance??'').trim()==='')return;const tier=autoPlan(m.balance)||0,h=H[id]=H[id]||[],l=h[h.length-1];if(!l)h.push([t,tier]);else if(l[1]!==tier){if(l[0]===t)l[1]=tier;else h.push([t,tier])}})}
function tierAt(h,date){let r=h[0][1];for(const e of h){if(e[0]<=date)r=e[1];else break}return r}

let PCM=new Map(),FOD=null;function pcClear(){PCM=new Map();FOD=null}
/* 进度条“起算日”：①会员本月第一次有订单的那天（若更早的订单数据有覆盖，就说明本月之前没做过）；②本月内连续 ≥3 天无订单后再次出单的那天，按新加入处理。取最晚的那一天；没有则从 1 号起算 */
function fodInfo(){if(FOD)return FOD;const days=Object.keys(ship.days||{}).sort(),map={};days.forEach(d=>{const A=(ship.days[d]||{}).accounts||{};for(const k in A){if(map[k])continue;const a=A[k];if(a&&((a.q||0)>0||(a.c||0)>0))map[k]=d}});FOD={first:days[0]||'',map};return FOD}
function progStart(id,month,dim,lastD){const fi=fodInfo(),fd=fi.first;if(!fd)return 1;const dt=d=>month+'-'+String(d).padStart(2,'0'),h=date=>{const a=((ship.days[date]||{}).accounts||{})[id];return !!a&&((a.q||0)>0||(a.c||0)>0)};let S=1;
 const F=fi.map[id];if(F&&F>fd&&F>=month+'-01'&&F<=dt(lastD))S=+F.slice(8,10);
 for(let d=Math.max(S+1,1);d<=lastD;d++){if(!h(dt(d)))continue;let gap=true;for(let k=1;k<=3;k++){const p=addDay(dt(d),-k);if(p<fd||h(p)){gap=false;break}}if(gap)S=d}
 return S}
function planCalc(id,m,month){const k=todayStr()+'|'+id+'|'+month,h=PCM.get(k);if(h!==undefined)return h;const v=planCalcRaw(id,m,month);if(PCM.size>60000)PCM=new Map();PCM.set(k,v);return v}
function planCalcRaw(id,m,month){
 const ep=effPlan(m,month);if(!ep)return null;
 const y0=+month.slice(0,4),mo=+month.slice(5,7),dim=new Date(y0,mo,0).getDate(),bd=todayStr(),inMonth=bd.slice(0,7)===month;
 const dt=d=>month+'-'+String(d).padStart(2,'0'),act=d=>{const a=((ship.days[dt(d)]||{}).accounts||{})[id];return a?(a.p||0)/100:0},has=d=>{const a=((ship.days[dt(d)]||{}).accounts||{})[id];return !!a&&((a.q||0)>0||(a.c||0)>0)};
 const bday=inMonth?+bd.slice(8,10):(bd.slice(0,7)>month?dim+1:1),past=Math.min(bday-1,dim);
 const h=ep.manual?null:(SYNC.tierHist||{})[id],C=ep.manual||!h||!h.length||bd>=todayStr()?ep.v:(tierAt(h,bd)||ep.v);
 let target=0,real=0,fillN=0,hi=0,lo=0,realAct=0,ded=0,targetW=0,realW=0;
 const lastD=inMonth?Math.min(bday,dim):past,S=lastD>=1?progStart(id,month,dim,lastD):1;
 /* 每天的流量调整额（推流/限流）：只用来从“进度”里剔除，不改规划；取消的记录只算到取消前一天 */
 const fl=new Array(dim+2).fill(0);let flowTot=0;(m.push||[]).forEach(r=>{if(r.cancelled&&r.cancelled<=r.start)return;let e=r.end;if(r.cancelled){const c1=addDay(r.cancelled,-1);if(c1<e)e=c1}const ms=month+'-01',me=dt(dim),a=r.start>ms?r.start:ms,b=e<me?e:me;if(a>b)return;const v=pushAmt(m,r).v;for(let d=+a.slice(8,10);d<=+b.slice(8,10);d++){fl[d]+=v;flowTot+=v}});
 for(let d=1;d<=dim;d++){
  const t=(d>past||!h)?C:tierAt(h,dt(d));if(!t)continue;
  const rate=(t>C?C:t)/dim;target+=rate;if(d>=S)targetW+=rate;
  if(d>past)continue;
  realAct+=act(d);let inc=0;
  if(t>C){inc=C/dim;if(d>=S)hi++}else{if(t<C&&d>=S)lo++;if(has(d)){const e=Math.max(0,act(d)-fl[d]);inc=e;ded+=act(d)-e}else{inc=rate;if(d>=S)fillN++}}
  real+=inc;if(d>=S)realW+=inc}
 target=Math.round(target*100)/100;real=Math.round(real*100)/100;targetW=Math.round(targetW*100)/100;realW=Math.round(realW*100)/100;
 realAct=Math.round(realAct*100)/100;ded=Math.round(ded*100)/100;flowTot=Math.round(flowTot*100)/100;
 const left=Math.max(0,dim-past),need=Math.round((target-real)*100)/100,todayAct=(inMonth&&bday<=dim)?act(bday):0,todayReal=(inMonth&&bday<=dim&&has(bday))?Math.max(0,todayAct-fl[bday]):0;
 const avg=target<=0?null:need<=0?0:left<=0?null:Math.round(need/left*100)/100;
 const notes=[];if(S>1)notes.push(`进度从 ${month}-${String(S).padStart(2,'0')} 起算（首单日或断档 3 天后重新开单）：折算目标 ${targetW.toFixed(2)}（${dim-S+1}/${dim} 天），此前收入不计入进度`);if(fillN)notes.push(`${fillN} 天无订单，按每日规划 ${(target/dim).toFixed(2)} 虚拟计入`);if(lo)notes.push(`${lo} 天处于较低等级，按低等级规划计`);if(hi)notes.push(`${hi} 天曾处于更高等级，按当前等级日均 ${(C/dim).toFixed(2)} 计入`);
 if(ded)notes.push(`进度已剔除流量调整影响 ${ded>0?'-':'+'}${Math.abs(ded).toFixed(2)}（月目标不变）`);notes.push(`本月实际已实现收益 ${(realAct+todayAct).toFixed(2)}（纯真实，含今天）`);let tip;if(target<=0)tip='规划盈利为 0';else if(need<=0)tip=`已达成目标（超额 ${(-need).toFixed(2)}）`;else if(left<=0)tip=`本月已无剩余天数，仍差 ${need.toFixed(2)}`;else tip=`日均：${avg}（剩余 ${left} 天，含今天；还需 ${need.toFixed(2)}）`;
 const winN=dim-S+1,elapsedW=inMonth?Math.max(0,bday-S):(bd.slice(0,7)>month?winN:0),pctW=targetW>0?(realW+(todayReal&&bday>=S?todayReal:0))/targetW*100:0;
 return {S,targetW,pctW,elapsedW,winN,plan:C,target,real,realAct,todayAct,ded,flow:flowTot,pct:target>0?(real+todayReal)/target*100:0,avg,adj:fillN>0||hi>0||lo>0,tip:(notes.length?notes.join('；')+`｜目标 ${(S>1?targetW:target).toFixed(2)}，截至昨天用于进度 ${(S>1?realW:real).toFixed(2)}｜`:'')+tip}}
function baseDate(){const e=document.getElementById('baseDate');return (e&&e.value)||todayStr()}
/* 发薪日尾号 dg：每月 dg、dg+10、dg+20 日发（0＝10/20/30，遇小月取月末）；每期 = 上一个发薪日次日 ~ 本次发薪日 */
function payDates(y,m,dg){const ds=dg===0?[10,20,30]:[dg,dg+10,dg+20];return ds.map(d=>dstr(y,m,Math.min(d,lastDay(y,m))))}
function cyclePeriod(base,dg){const [y,m]=base.split('-').map(Number);let all=[];
 for(const o of [-1,0,1]){const t=new Date(Date.UTC(y,m-1+o,1));all.push(...payDates(t.getUTCFullYear(),t.getUTCMonth()+1,dg))}
 all=[...new Set(all)].sort();const end=all.find(d=>d>=base),i=all.indexOf(end);return {start:addDay(all[i-1],1),end}}
function rangeProfit(a,b){const t={};let n=0;for(const [d,day] of Object.entries(ship.days)){if(d<a||d>b)continue;n++;for(const [k,v] of Object.entries(day.accounts))t[k]=(t[k]||0)+v.p}return {t,n,total:Math.round((Date.parse(b)-Date.parse(a))/864e5)+1}}
function memberFilterState(){
 const raw=clean(document.getElementById('acctFilter')?.value||''),start=clean(document.getElementById('memberDateStart')?.value||''),end=clean(document.getElementById('memberDateEnd')?.value||'');
 const hasDate=!!(start||end);let acctIds=null,acctError='';
 if(raw){const q=norm(raw);if(!members.has(q)){acctIds=new Set();acctError=`未找到账号“${raw}”，请检查输入`}else{acctIds=new Set();(function w(id){if(acctIds.has(id))return;acctIds.add(id);orderedKids(id).forEach(w)})(q)}}
 let dateIds=null,dateInvalid='';
 const startStamp=start?normalizeFilterDateTime(start,false):'',endStamp=end?normalizeFilterDateTime(end,true):'';
 if(hasDate){if(start&&end&&startStamp>endStamp)dateInvalid='起始时间不能晚于结束时间';dateIds=new Set();if(!dateInvalid)members.forEach((m,id)=>{if(id===norm('root'))return;const fc=validMemberDateTime(m.firstCharge),reg=validMemberDateTime(m.registered),effective=fc||reg;if(effective&&(!startStamp||effective>=startStamp)&&(!endStamp||effective<=endStamp))dateIds.add(id)})}
 const ids=new Set();members.forEach((m,id)=>{if(id===norm('root')){ids.add(id);return}if(acctIds&&!acctIds.has(id))return;if(dateIds&&!dateIds.has(id))return;ids.add(id)});
 return {ids,raw,start,end,hasDate,acctError,dateInvalid,acctIds,dateIds};
}
function normalizeFilterDateTime(v,isEnd){
 const s=String(v??'').trim();if(!s)return '';
 const m=s.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
 if(m)return `${m[1]} ${m[2]}:${m[3]}:${m[4]|| (isEnd?'59':'00')}`;
 const d=s.match(/^(\d{4}-\d{2}-\d{2})$/);
 if(d)return `${d[1]} ${isEnd?'23:59:59':'00:00:00'}`;
 return '';
}
function validMemberDateTime(v){
 const s=String(v??'').trim();if(!s)return '';
 let m=s.match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})(?:日)?(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
 if(m){const y=+m[1],mo=+m[2],d=+m[3],hh=+(m[4]||0),mm=+(m[5]||0),ss=+(m[6]||0);if(mo<1||mo>12||d<1||d>new Date(y,mo,0).getDate()||hh>23||mm>59||ss>59)return '';return `${y}-${pad2(mo)}-${pad2(d)} ${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`}
 m=s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
 if(m){const mo=+m[1],d=+m[2],y=+m[3],hh=+(m[4]||0),mm=+(m[5]||0),ss=+(m[6]||0);if(mo<1||mo>12||d<1||d>new Date(y,mo,0).getDate()||hh>23||mm>59||ss>59)return '';return `${y}-${pad2(mo)}-${pad2(d)} ${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`}
 if(/^\d{5}(?:\.\d+)?$/.test(s)){const n=Number(s);if(n>20000&&n<80000){const d=new Date(Math.round((n-25569)*864e5));return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())} 00:00:00`}}
 return '';
}
function clearMemberDateFilter(){document.getElementById('memberDateStart').value='';document.getElementById('memberDateEnd').value='';renderDetail()}
function getDetailData(){
 const filters=memberFilterState(),active=filters.ids,stats=monthStats(curMonth),arr=[],seen=new Set(),kidsMap=new Map();
 // Reattach an included descendant to the nearest included ancestor, so excluded members do not contribute to filtered team totals.
 function addKid(p,c){if(!kidsMap.has(p))kidsMap.set(p,[]);kidsMap.get(p).push(c)}
 if(loaded){
  active.forEach(id=>{if(id===norm('root')||!members.has(id))return;let p=norm(members.get(id).parentRaw),guard=new Set([id]);while(p&&!active.has(p)&&members.has(p)&&!guard.has(p)){guard.add(p);p=norm(members.get(p).parentRaw)}if(!p||!active.has(p)||guard.has(p))p=norm('root');addKid(p,id)});
  (function walk(id){const m=members.get(id);if(!m||seen.has(id)||!active.has(id))return;seen.add(id);if(!(id===norm('root')&&filters.raw&&norm(filters.raw)!==norm('root')))arr.push({id,m});(kidsMap.get(id)||[]).sort((a,b)=>(members.get(a).rowIndex||0)-(members.get(b).rowIndex||0)).forEach(walk)})(norm('root'));
  // Any selected nodes disconnected by damaged parent links remain visible as independent rows.
  active.forEach(id=>{if(id!==norm('root')&&!seen.has(id)&&members.has(id)){(function walk2(k){if(seen.has(k))return;const m=members.get(k);if(!m||!active.has(k))return;seen.add(k);arr.push({id:k,m});(kidsMap.get(k)||[]).forEach(walk2)})(id)}})
 }
 const kids=id=>(kidsMap.get(id)||[]).filter(k=>active.has(k));
 const team=new Map();function sub(id){if(team.has(id))return team.get(id);team.set(id,0);let t=stats[id]?stats[id].p:0;kids(id).forEach(k=>t+=sub(k));team.set(id,t);return t}
 /* 掌柜等级及团队统计均按当前账号范围与时间范围筛选后的会员计算。 */
 const info=new Map();function calc(id){if(info.has(id))return info.get(id);const m=members.get(id),rc=Number(m.recharge)||0,wd=Number(m.withdraw)||0,valid=isValidMember(m);const o={rc,wd,valid,teamValid:valid?1:0,teamRc:rc,teamWd:wd,lv:0,level:'见习掌柜',directValid:0,directCopper:0};info.set(id,o);const childInfo=kids(id).map(calc);childInfo.forEach(k=>{o.teamValid+=k.teamValid;o.teamRc+=k.teamRc;o.teamWd+=k.teamWd});o.directValid=childInfo.filter(k=>k.valid).length;o.directCopper=childInfo.filter(k=>k.lv>=1).length;LEVELS.forEach((L,i)=>{const cnt=i===0?o.directValid:o.directCopper;if(cnt>=L.direct&&o.teamValid>=L.team)o.lv=i+1});if(o.lv)o.level=LEVELS[o.lv-1].name;return o}
 const cyc={};function cycleInfo(c){if(cyc[c])return cyc[c];const r=cyclePeriod(baseDate(),c),rp=rangeProfit(r.start,r.end),tm=new Map();const sb=id=>{if(tm.has(id))return tm.get(id);tm.set(id,0);let x=active.has(id)?(rp.t[id]||0):0;kids(id).forEach(k=>x+=sb(k));tm.set(id,x);return x};return cyc[c]={r,rp,sb}}
 const dayAcc=(ship.days[dayDate()]||{}).accounts||{};
 const list=arr.map(({id,m})=>{const o=stats[id]||{s:0,c:0,p:0},i=calc(id),dp=(dayAcc[id]&&dayAcc[id].p)||0;const cy=Number.isInteger(m.cycle)&&m.cycle>=0&&m.cycle<=9?m.cycle:7,ci=cycleInfo(cy),base=ci.sb(id)-(active.has(id)?(ci.rp.t[id]||0):0),rate=i.lv?LEVELS[i.lv-1].rate:0,comm=Math.round(base*rate/1000)/100;const ctip=`当前提成周期 ${ci.r.start} ~ ${ci.r.end}（每月${payDates(2000,1,cy).map(x=>+x.slice(8)).join('/')}日发）｜筛选范围内团队(不含本人)盈利 ${fmt(base)}｜比例 ${rate/10}%｜该周期已导入 ${ci.rp.n}/${ci.rp.total} 天`;return {key:id,isRoot:id===norm('root'),account:m.account,store:clean(m.store),uname:clean(m.name),s:o.s,c:o.c,p:o.p,dp,team:sub(id),rc:i.rc,withdraw:i.wd,teamRc:i.teamRc,teamWd:i.teamWd,plan:(ep=>ep?ep.v:null)(effPlan(m,curMonth)),tq:(a=>a?((a.q||0)>0||(a.c||0)>0?1:0):0)(((ship.days[todayStr()]||{}).accounts||{})[id]),pc:id===norm('root')?null:planCalc(id,m,curMonth),balance:m.balance,firstCharge:m.firstCharge||'',registered:m.registered||'',adj:(m.adjusts||[]).reduce((t,a)=>t+Math.round((Number(a.amount)||0)*100),0)/100,adjN:(m.adjusts||[]).length,cycle:cy,commission:comm,ctip:ctip,level:i.level,salary:i.lv?LEVELS[i.lv-1].salary:0,tip:`筛选范围内团队有效人数 ${i.teamValid}｜直推有效 ${i.directValid}｜直推铜牌及以上 ${i.directCopper}`}});
 const unmatched=Object.keys(stats).filter(k=>!members.has(k)).map(k=>({key:k,...stats[k]}));
 const labels=[];if(filters.raw)labels.push(filters.acctError||`账号 ${filters.raw} 及其下级`);if(filters.hasDate)labels.push(filters.dateInvalid||`时间 ${filters.start?filters.start.replace('T',' '):'不限'} 至 ${filters.end?filters.end.replace('T',' '):'不限'}（首充优先，无效时用注册时间）`);
 return {list,unmatched,filters,label:labels.join('；')};
}
function renderDetail(){
 if(document.getElementById('proxyAccount')&&clean(document.getElementById('proxyAccount').value))renderProxyDetail();
 try{detFillTeams()}catch(e){}
 const ks=monthKeys(),dk=ks.slice(),nmS=nextMonthStr();{const cmS=todayStr().slice(0,7);if(!dk.includes(cmS))dk.push(cmS);if(!dk.includes(nmS))dk.push(nmS);dk.sort()}if(!dk.includes(curMonth))curMonth=ks[ks.length-1];
 const sel=document.getElementById('detailMonth');sel.innerHTML=dk.map(k=>`<option value="${k}"${k===curMonth?' selected':''}>${monthLabel(k)}${k>todayStr().slice(0,7)?'（模拟）':''}</option>`).join('');
 document.getElementById('monthCell').textContent=monthLabel(curMonth)+(curMonth>todayStr().slice(0,7)?'（模拟）':'');{const dl=document.getElementById('dayLabel');dl.textContent=dayLabelText();dl.title=dayDate();document.getElementById('dayDown').disabled=dayOffset===0}
 const days=Object.keys(ship.days).filter(d=>d.slice(0,7)===curMonth).sort();
 document.getElementById('dayChips').innerHTML=DAYS.size?`<span class="chip ship-count">已汇总 ${DAYS.size} 天订单（本月共 ${monthOrderCount(curMonth)} 单）</span>`:'<span style="color:#94a3b8;font-size:12px">尚未同步订单</span>';
 const body=document.getElementById('detailBody'),note=document.getElementById('unmatchedNotice');
 if(!loaded){document.getElementById('filterNote').innerHTML='';body.innerHTML='<tr><td colspan="20" class="empty">请先点击右上角“立即同步”获取会员和订单数据</td></tr>';note.innerHTML=days.length?'<div class="notice">订单数据已暂存，同步会员后会自动汇总到下表。</div>':'';return}
 const wrap=document.querySelector('.data-table-wrap'),st=wrap.scrollTop,sl=wrap.scrollLeft;
 const gd=getDetailData(),unmatched=gd.unmatched,list=gd.list,fl={label:gd.label,msg:gd.filters.dateInvalid||gd.filters.acctError};const blank='……';
 const cell=(v,calc)=>`<td class="num${calc?' calc':''}${v===0?' zero':''}">${fmt(v)}</td>`;
 const money=v=>`<td class="num calc${v===0?' zero':''}">${v.toFixed(2)}</td>`;
 const planTd=r=>r.isRoot?`<td>${blank}</td>`:`<td class="num calc plan-cell${r.plan==null?' empty':''}" data-k="${esc(r.key)}" title="月规划盈利按余额自动生成">${r.plan==null?blank:r.plan.toFixed(2)}${(()=>{const mm=members.get(norm(r.key));return mm&&pushRuns(mm).length?`<span class="push-fire" data-k="${esc(r.key)}" title="${esc('流量管理中：'+pushSummary(mm)+'｜双击查看代理详情')}">${pushIcon(mm)}</span>`:''})()}</td>`;
 const progTd=r=>{const g=r.isRoot?null:r.pc;if(!g)return `<td class="prog-cell">${blank}</td>`;const w=Math.max(0,Math.min(100,g.pctW));return `<td class="prog-cell" title="${esc(g.tip)}"><div class="prog"><i class="${(curMonth===todayStr().slice(0,7)&&!r.tq)?'red':g.adj?'adj':g.pctW>=100?'done':''}" style="width:${w}%"></i><span>${g.pctW.toFixed(1)}%</span></div></td>`};
 const balTd=v=>{const t=String(v??'').trim();if(t==='')return '<td class="num zero">——</td>';const n=Number(t.replace(/,/g,''));return Number.isFinite(n)?`<td class="num">${n.toFixed(2)}</td>`:`<td>${esc(t)}</td>`};
 const rows=detailView(list);
 body.innerHTML=rows.map(r=>`<tr><td>${esc(r.account)}${(()=>{const mm=members.get(norm(r.account));return mm&&isExpActive(mm)?'<span class="exp-tag" title="'+esc(expLabel(mm))+'">体验</span>':''})()}</td><td class="calc" title="${esc(r.tip)}">${esc(r.level)}</td><td class="txt" title="${esc(r.store)}">${esc(r.store)}</td><td class="txt" title="${esc(r.uname||'未实名')}">${r.uname?esc(r.uname):'未实名'}</td>${balTd(r.balance)}${planTd(r)}${progTd(r)}${cell(r.p,1)}${cell(r.dp,1)}${r.isRoot?`<td>${blank}</td>`:money(r.rc)}${r.isRoot?`<td>${blank}</td>`:money(r.withdraw)}${money(r.teamRc)}${money(r.teamWd)}${cell(r.s,1)}${cell(r.team,1)}${money(r.salary)}<td class="num calc${r.commission===0?' zero':''}" title="${esc(r.ctip)}">${r.commission.toFixed(2)}</td><td><select class="cy-select" data-k="${esc(r.key)}">${[0,1,2,3,4,5,6,7,8,9].map(c=>`<option value="${c}"${c===r.cycle?' selected':''}>${c}</option>`).join('')}</select></td>${r.isRoot?`<td>${blank}</td>`:`<td class="num calc adj-cell${r.adj<0?' neg':''}${r.adj===0?' zero':''}" data-k="${esc(r.key)}" title="双击录入/查看手动调整（共 ${r.adjN} 条）">${r.adj.toFixed(2)}</td>`}<td class="num${r.firstCharge?'':' zero'}">${r.firstCharge?esc(r.firstCharge):'——'}</td></tr>`).join('');
 if(!list.length)body.innerHTML=`<tr><td colspan="20" class="empty">${esc(fl.msg||'没有数据')}</td></tr>`;document.getElementById('filterNote').innerHTML=fl.msg?`<div class="notice">⚠️ ${esc(fl.msg)}</div>`:(fl.label?`<div class="notice info">🔍 ${esc(fl.label)}；团队统计按筛选后的会员计算</div>`:'');wrap.scrollTop=st;wrap.scrollLeft=sl;
 if(unmatched.length){let P=0,S=0;unmatched.forEach(u=>{P+=u.p;S+=u.s});const names=unmatched.slice(0,15).map(u=>`${esc(u.key)}（盈利 ${fmt(u.p)}）`).join('、');note.innerHTML=`<div class="notice">⚠️ 本月有 <b>${unmatched.length}</b> 个下单店主不在当前会员树中，未计入下表（合计销售额 ${fmt(S)}，盈利 ${fmt(P)}）：${names}${unmatched.length>15?' 等':''}。这些账号可能是已被删除的会员，或不在会员导出范围内。</div>`}else note.innerHTML='';
}
function downloadBlob(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}
function exportSummary(){if(!can('detailCard'))return;
 if(!loaded)return alert('请先同步数据');
 const gd=getDetailData(),fl={label:gd.label},list=gd.list;
 const head=['会员ID','掌柜等级','店铺名称','用户姓名','账号余额','月规划盈利','月盈利进度','当月已实现盈利','当天盈利（'+dayDate()+'）','累计充值','累计提现','团队累计充值','团队累计提现','当月总销售额','团队本月已实现盈利','工资','提成','提成周期','手动调整','首充时间'];
 const aoa=[['月份',monthLabel(curMonth),'提成基准日',baseDate(),...(fl.label?['筛选',fl.label]:[])],head,...detailView(list).map(r=>[r.account,r.level,r.store,r.uname||'未实名',(String(r.balance??'').trim()!==''&&Number.isFinite(Number(r.balance)))?Number(r.balance):(r.balance||''),r.plan==null?'':r.plan,(()=>{const g=r.isRoot?null:r.pc;return g&&r.plan>0?Math.round(g.pct)/100:''})(),r.p/100,r.dp/100,r.isRoot?'':r.rc,r.isRoot?'':r.withdraw,r.teamRc,r.teamWd,r.s/100,r.team/100,r.salary,r.commission,r.cycle,r.isRoot?'':r.adj,r.firstCharge])];
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(aoa),'数据明细');
 const adjRows=[];list.forEach(r=>(members.get(r.key).adjusts||[]).forEach(a=>adjRows.push([r.account,a.date,a.amount,a.note])));
 if(adjRows.length)XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['会员ID','日期','金额','说明'],...adjRows]),'手动调整明细');
 downloadBlob(new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),`鸿途数据明细_${curMonth}.xlsx`);
}

function buildBackup(){return {app:'鸿途会员树',version:3,exportedAt:new Date().toISOString(),members:{sheetName:memberSheetName,list:Array.from(members.values())},days:Array.from(DAYS.values()),sync:SYNC,style:lsGet(LS)||{},perm:PERM}}
function backupAll(){if(!isAdmin())return;
 const n=new Date();
 const data=buildBackup();try{bkSetMeta({m:Date.now()})}catch(e){}
 downloadBlob(new Blob([JSON.stringify(data)],{type:'application/json'}),`鸿途会员树备份_${n.getFullYear()}-${pad2(n.getMonth()+1)}-${pad2(n.getDate())}_${pad2(n.getHours())}${pad2(n.getMinutes())}.json`);
}
function restoreBackup(file){if(!isAdmin())return;
 const r=new FileReader();r.onload=async e=>{try{
  const d=JSON.parse(e.target.result);
  if(d.app!=='鸿途会员树')throw new Error('这不是本工具导出的备份文件');
  if(d.perm&&typeof d.perm==='object'){PERM=d.perm;savePerm()}
  const hasD=Array.isArray(d.days),hasM=d.members&&Array.isArray(d.members.list)&&d.members.list.length;
  if(!hasD&&!hasM)throw new Error('备份文件里没有可恢复的数据（旧版网页的备份不能用于本扩展）');
  if(!confirm(`将用备份覆盖当前数据。\n备份时间：${fmtTime(d.exportedAt)}\n每日订单汇总：${hasD?d.days.length:0} 天　会员数：${hasM?d.members.list.length:0}\n\n确定恢复吗？`))return;
  await dbReady;
  if(hasD){DAYS=new Map(d.days.map(o=>[o.d,o]));SYNC=d.sync||{};SYNC.orderIdsOk=false;ORDER_IDS=new Map();await dbSafe(idbKV('orderIds',{}));await dbSafe(idbRun(['days'],t=>t.objectStore('days').clear()));await dbSafe(idbPutDays(d.days));await dbSafe(idbKV('sync',SYNC));rebuildShip()}
  curMonth='';
  if(d.style&&Object.keys(d.style).length){localStorage.setItem(LS,JSON.stringify(d.style));loadStyles()}
  if(hasM){applyMembers(d.members.list,d.members.sheetName||'会员表',true,'（来自备份）')}else renderDetail();
  renderSyncStatus();alert('恢复完成');
 }catch(err){alert('恢复失败：'+err.message)}};r.readAsText(file)
}


(function(){
 document.getElementById('detailMonth').addEventListener('change',e=>{curMonth=e.target.value;renderDetail()});
 document.getElementById('restoreInput').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)restoreBackup(f)});
 try{document.getElementById('rootId').value=localStorage.getItem('hongtu_rootid')||''}catch(e){}
 document.getElementById('syncBtn').addEventListener('click',()=>syncAll());
 document.getElementById('fullSyncBtn').addEventListener('click',fullSync);
 document.getElementById('openAdminBtn').addEventListener('click',openAdmin);
})();

document.getElementById('detailBody').addEventListener('change',e=>{const t=e.target;if(t.classList&&t.classList.contains('cy-select')){const m=members.get(t.dataset.k);if(m){m.cycle=Number(t.value);saveMembers();renderDetail()}return}});
{const bd=document.getElementById('baseDate');bd.value=todayStr();bd.addEventListener('change',()=>renderDetail())}
/* ===== 手动调整 ===== */
let adjKey=null,adjDraft=[];
function adjSum(){return adjDraft.reduce((t,a)=>{const v=parseFloat(a.amount);return t+(Number.isFinite(v)?Math.round(v*100):0)},0)/100}
function updateAdjTotal(){const t=adjSum(),e=document.getElementById('adjTotal');e.textContent=t.toFixed(2);e.style.color=t<0?'#dc2626':''}
function renderAdj(){
 document.getElementById('adjList').innerHTML=adjDraft.map((a,i)=>`<div class="adj-row"><input type="date" value="${esc(a.date)}" data-i="${i}" data-f="date"><input type="number" step="0.01" value="${esc(String(a.amount))}" placeholder="可为负数" data-i="${i}" data-f="amount"><input type="search" class="adj-note" value="${esc(a.note)}" placeholder="说明（可选）" data-i="${i}" data-f="note"><button class="adj-del" data-on-click="adjDel(${i})">删除</button></div>`).join('');
 updateAdjTotal();
}
function subIds(id){const out=[],seen=new Set([id]),st=[id];while(st.length){const x=st.pop();(children.get(x)||[]).forEach(k=>{if(!seen.has(k)){seen.add(k);out.push(k);st.push(k)}})}return out}
function openAdj(key){const m=members.get(key);if(!m)return;adjKey=key;adjDraft=(m.adjusts||[]).map(a=>({date:a.date,amount:a.amount,note:a.note}));
 if(!adjDraft.length)adjDraft.push({date:todayStr(),amount:'',note:''});
 document.getElementById('adjTitle').textContent=`手动调整 · ${m.account}${m.name?'（'+m.name+'）':''}`;document.getElementById('adjError').textContent='';renderAdj();
 document.getElementById('adjModal').style.display='flex';setTimeout(()=>{const x=document.querySelector('#adjList input[data-f="amount"]');if(x)x.focus()},0)}
function closeAdj(){document.getElementById('adjModal').style.display='none';adjKey=null}
function adjAdd(){adjDraft.push({date:todayStr(),amount:'',note:''});renderAdj();const xs=document.querySelectorAll('#adjList input[data-f="amount"]');xs[xs.length-1].focus()}
function adjDel(i){adjDraft.splice(i,1);renderAdj()}
function saveAdj(){
 const m=members.get(adjKey);if(!m)return closeAdj();
 const out=[];let bad=-1;
 adjDraft.forEach((a,i)=>{const hasAmt=String(a.amount).trim()!=='',hasNote=String(a.note).trim()!=='';if(!hasAmt&&!hasNote)return;
  const v=parseFloat(a.amount);if(!hasAmt||!Number.isFinite(v)){if(bad<0)bad=i;return}
  out.push({date:a.date||todayStr(),amount:Math.round(v*100)/100,note:String(a.note).trim()})});
 if(bad>=0){document.getElementById('adjError').textContent=`第 ${bad+1} 条的金额无效，请填写数字（可为负数）。`;const xs=document.querySelectorAll('#adjList input[data-f="amount"]');xs[bad].classList.add('bad');xs[bad].focus();return}
 out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
 m.adjusts=out;saveMembers();closeAdj();renderDetail();
}
document.getElementById('adjList').addEventListener('input',e=>{const t=e.target,i=+t.dataset.i,f=t.dataset.f;if(!f||!adjDraft[i])return;adjDraft[i][f]=t.value;t.classList.remove('bad');if(f==='amount')updateAdjTotal()});
document.getElementById('detailBody').addEventListener('dblclick',e=>{const fr=e.target.closest&&e.target.closest('.push-fire');if(fr){const mm=members.get(norm(fr.dataset.k));if(mm)goProxy(mm.account);return}const td=e.target.closest&&e.target.closest('td.adj-cell');if(td)openAdj(td.dataset.k)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('adjModal').style.display==='flex')closeAdj()});
function toggleTreeCard(){const b=document.getElementById('treeBody'),h=document.getElementById('treeHead'),open=b.style.display==='none';b.style.display=open?'block':'none';h.classList.toggle('open',open);document.getElementById('treeHint').textContent=open?'点击收起':'点击展开'}
document.getElementById('acctFilter').addEventListener('input',()=>{renderDetail();document.querySelector('.data-table-wrap').scrollTop=0});
['memberDateStart','memberDateEnd'].forEach(id=>document.getElementById(id).addEventListener('change',()=>{renderDetail();document.querySelector('.data-table-wrap').scrollTop=0}));

function switchModule(view,button){if(!can(view))return;
 const root=document.querySelector('.container');root.classList.toggle('module-mode',view!=='proxy');
 document.querySelectorAll('.module-card').forEach(el=>el.classList.toggle('active-module',el.id===view));
 document.querySelectorAll('.rail-item[data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===view));
 {const tb=document.getElementById('ngRailToggle');if(tb){tb.textContent=view==='newGuestCard'?'▲':'▼';tb.title=view==='newGuestCard'?'返回代理详情':'切换到新客记录'}}
 if(view==='newGuestCard')renderNewGuests();
 if(view==='proxy'){renderProxyDetail()}else{const el=document.getElementById(view);if(el)el.scrollIntoView({behavior:'smooth',block:'start'});if(typeof moduleOpened==='function')moduleOpened(view)}
}
function proxyMoney(v){const n=Number(v)||0;return n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}
function proxyValue(v){const s=String(v??'').trim();return s?esc(s):'暂无数据'}
const proxyHistory=[];
let proxyDirectFilter={v:true,e:true,x:true},proxyExpanded=false,proxyLastAccount='';
const pfCat=m=>isExpActive(m)?'e':isValidMember(m)?'v':'x',pfPass=m=>!!proxyDirectFilter[pfCat(m)],pfName=()=>{const a=[['v','有效'],['e','体验'],['x','无效']].filter(k=>proxyDirectFilter[k[0]]);return a.length===3?'全部':a.length?a.map(k=>k[1]).join('+'):'未选'}
function setProxyFilter(k,on){if(proxyDirectFilter.hasOwnProperty(k))proxyDirectFilter[k]=!!on;proxyExpanded=false;renderProxyDetail()}
function showToast(msg){const t=document.createElement('div');t.textContent=msg;t.style.cssText='position:fixed;left:50%;top:22px;transform:translateX(-50%);background:#0f172a;color:#fff;padding:8px 16px;border-radius:8px;font-size:13px;z-index:10000;box-shadow:0 6px 20px rgba(0,0,0,.25)';document.body.appendChild(t);setTimeout(()=>t.remove(),2200)}
/* 双击“会员账号”表头：复制该代理名下全部下级（不含本人，含各代子孙），按当前下拉筛选（全部/仅有效/仅无效），树型顺序，一行一个 */
function avgDailyFn(){const mk=curMonth;return id=>{const g=planCalc(id,members.get(id),mk);if(!g||g.avg==null)return null;const m=members.get(id),t=addDay(todayStr(),1),pu=(m.push||[]).filter(r=>!r.cancelled&&r.start<=t&&t<=r.end).reduce((s,r)=>s+pushAmt(m,r).v,0);return Math.max(0,Math.round(g.avg*100)/100)}}
function pushTomorrow(id){const m=members.get(id),t=addDay(todayStr(),1);return Math.round((m.push||[]).filter(r=>!r.cancelled&&r.start<=t&&t<=r.end).reduce((s,r)=>s+pushAmt(m,r).v,0)*100)/100}
async function copySubtree(account,ev){
 if(ev&&ev.target&&ev.target.closest&&ev.target.closest('select,label,input'))return;
 const start=norm(account);if(!members.has(start))return;
 const out=[],seen=new Set([start]),avgOf=avgDailyFn(),tmr=addDay(todayStr(),1),catT=mm=>isExpActive(mm,tmr)?'e':isValidMember(mm,tmr)?'v':'x';
 (function w(id){orderedKids(id).forEach(k=>{if(seen.has(k))return;seen.add(k);const m=members.get(k);if(m&&proxyDirectFilter[catT(m)])out.push([m.account,(()=>{const n=Number(String(m.balance??'').replace(/,/g,''));return Number.isFinite(n)?n.toFixed(2):'0.00'})(),memberRankName(m.account),avgOf(k),pushTomorrow(k)]);w(k)})})(start);
 if(!out.length)return showToast('没有符合条件的账号可复制');
 out.sort((a,b)=>(b[3]==null?-1:b[3])-(a[3]==null?-1:a[3]));
 const text=out.map(r=>[r[0],r[1],r[2],r[3]==null?'':r[3].toFixed(2),r[4].toFixed(2)].join('\t')).join('\n');
 try{await navigator.clipboard.writeText(text)}catch(e){const ta=document.createElement('textarea');ta.value=text;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy')}catch(x){}ta.remove()}
 showToast(`已复制 ${out.length} 个账号（账号/余额/掌柜等级/标准日均（不含流量调整）/明天的推流额，按日均从大到小；${pfName()}，含各代下级）`);
}
function openProxyDetail(account){
 const input=document.getElementById('proxyAccount');
 const current=norm(clean(input.value)),target=norm(clean(account));
 if(current&&current!==target)proxyHistory.push(input.value);
 input.value=account;renderProxyDetail();
}
function proxyGoBack(){
 const input=document.getElementById('proxyAccount');
 const previous=proxyHistory.pop();
 if(previous!==undefined){input.value=previous;renderProxyDetail()}
}
function toggleProxyDirect(button){
 const table=button.closest('.proxy-section')?.querySelector('.proxy-table');
 if(!table)return;
 const expand=button.dataset.expanded!=='true';proxyExpanded=expand;
 table.querySelectorAll('tr[data-extra-direct="true"]').forEach(row=>row.hidden=!expand);
 button.dataset.expanded=String(expand);
 button.textContent=expand?'收起多余下级':'展开全部下级';
}
function renderProxyDetail(){
 try{expApply();pushTick()}catch(e){}
 const input=document.getElementById('proxyAccount'),host=document.getElementById('proxyDetailContent'),status=document.getElementById('proxyStatus');
 const q=norm(clean(input.value));if(q!==proxyLastAccount){proxyLastAccount=q;proxyDirectFilter={v:true,e:true,x:true};proxyExpanded=false}if(!loaded){status.textContent='尚未载入会员表';host.innerHTML='<div class="proxy-empty"><div class="proxy-empty-icon">♙</div><h3>请先同步数据</h3><p>点击右上角“立即同步”获取后台数据后，即可查询代理详情。</p></div>';return}
 if(!q){status.textContent='等待查询';host.innerHTML='<div class="proxy-empty"><div class="proxy-empty-icon">⌕</div><h3>查询代理详情</h3><p>请输入会员账号，查看个人信息、团队规模、资金汇总及盈利数据。</p></div>';return}
 const m=members.get(q);if(!m){status.textContent='未找到账号';host.innerHTML=`<div class="proxy-no-data">未找到会员账号“${esc(input.value)}”，请检查账号是否正确。</div>`;return}
 const all=[],seen=new Set();function walk(id){if(seen.has(id))return;seen.add(id);const mm=members.get(id);if(mm)all.push({id,m:mm});orderedKids(id).forEach(walk)}walk(q);
 const descendants=all.filter(x=>x.id!==q),direct=orderedKids(q).map(id=>({id,m:members.get(id)})).filter(x=>x.m),month=monthStats(curMonth),today=(ship.days[dayDate()]||{}).accounts||{};
 const sum=(arr,fn)=>arr.reduce((a,x)=>a+(Number(fn(x))||0),0),rc=Number(m.recharge)||0,wd=Number(m.withdraw)||0,bal=String(m.balance??'').trim();
 const selfStats=month[q]||{s:0,c:0,p:0},selfDay=(today[q]||{}).p||0;
 const teamStats=sum(all,x=>(month[x.id]||{}).p),teamSales=sum(all,x=>(month[x.id]||{}).s),teamCost=sum(all,x=>(month[x.id]||{}).c),teamRc=sum(all,x=>x.m.recharge),teamWd=sum(all,x=>x.m.withdraw),teamValid=all.filter(x=>isValidMember(x.m)).length;
 const directValid=direct.filter(x=>isValidMember(x.m)).length;
 const levelMemo=new Map();function levelOf(id){if(levelMemo.has(id))return levelMemo.get(id);const mm=members.get(id);if(!mm)return 0;levelMemo.set(id,0);const childIds=orderedKids(id),childLevels=childIds.map(levelOf),teamValidCount=isValidMember(mm)?1:0;let descendantsValid=teamValidCount;for(const child of childIds){const stack=[child],seen2=new Set();while(stack.length){const z=stack.pop();if(seen2.has(z))continue;seen2.add(z);const zm=members.get(z);if(zm&&isValidMember(zm))descendantsValid++;orderedKids(z).forEach(k=>stack.push(k))}}const dv=childIds.filter(k=>{const mk=members.get(k);return !!mk&&isValidMember(mk)}).length,dc=childLevels.filter(v=>v>=1).length;let lv=0;LEVELS.forEach((L,i)=>{if((i===0?dv:dc)>=L.direct&&descendantsValid>=L.team)lv=i+1});levelMemo.set(id,lv);return lv}
 const proxyLv=levelOf(q),proxyLevelName=proxyLv?LEVELS[proxyLv-1].name:'见习掌柜';
 const _tn=teamNameOf(norm(m.account),ngParentMap());
 const details=[['会员账号',m.account],['用户姓名',m.name],['店铺名称',m.store],['店铺等级',proxyLevelName],['手机号',m.phone],['直属上级',m.parentRaw],['注册时间',m.registered],['首次充值时间',m.firstCharge],['账号余额',bal?proxyMoney(bal):'暂无数据'],['累计充值',rc],['累计提现',wd],['个人净充值',rc-wd],['团队净现金',Math.round((teamRc-teamWd*0.9)*100)/100],['月规划盈利',(()=>{const e=effPlan(m,curMonth);return e?e.v:'暂无数据'})()],['流量管理',pushSummary(m)],['当月订单销售额',selfStats.s/100],['当月已实现盈利',selfStats.p/100],['当天盈利（'+dayDate()+'）',selfDay/100],['店群名称',_tn.name,_tn.name?(_tn.from===norm(m.account)?'手动设置的店群名称':'继承自 '+((members.get(_tn.from)||{}).account||'')):(isAdmin()?'暂无，双击编辑':''),isAdmin()?` data-account="${esc(m.account)}" data-on-dblclick="editTeamName(this.dataset.account)" style="cursor:pointer"`:'']];
 const info=(k,v)=>`<div class="proxy-info"><div class="k">${esc(k)}</div><div class="v">${typeof v==='number'?proxyMoney(v):proxyValue(v)}</div></div>`;
 const kv=(k,v,sign,title,attrs)=>{const num=typeof v==='number';const txt=num?proxyMoney(v):proxyValue(v);return `<div class="kv"${title?` title="${esc(title)}"`:''}${attrs||''}><span class="k">${esc(k)}</span><b class="v${num&&v<0?' neg':''}">${txt}</b></div>`};
 const growthRow=(()=>{if(!SYNC.vl)updateLedger();const L=SYNC.vl,bd=baseDate(),[ps,pe]=periodRange(bd),selfId=norm(m.account),subs=all.filter(x=>x.id!==selfId);
  if(ps<periodRange(L.start)[0]||bd<L.start)return ['本周期增长率','0.00%',`周期 ${ps} ～ ${pe}；有效会员台账从 ${L.start} 才开始记录，该周期无法追溯，按 0% 显示`];
  const d=x=>((L.m[x.id]||[])[0]||''),base=subs.filter(x=>d(x)&&d(x)<ps).length,cur=subs.filter(x=>d(x)&&d(x)<=bd).length,by={};subs.forEach(x=>{const k=d(x);if(k&&k>=ps&&k<=bd)by[k]=(by[k]||0)+1});
  const g=(cur-base)/Math.max(base,1)*100,days=Object.keys(by).sort().map(k=>`${k.slice(5)} +${by[k]}`).join('，');
  return ['本周期增长率',g.toFixed(2)+'%',`周期 ${ps} ～ ${pe}；期初（${ps} 0 点前）有效 ${base} 人，截至 ${bd} 有效 ${cur} 人（均不含代理本人）${base===0?'；期初为 0，分母按 1 计':''}${days?'；本周期每天新增：'+days:'；本周期暂无新增'}`]})();
 const teamRows=[['团队总人数',all.length+' 人'],['直属下级人数',direct.length+' 人'],['团队有效会员',teamValid+' 人'],['直属有效会员',directValid+' 人'],growthRow,['团队累计充值',teamRc],['团队累计提现',teamWd],['团队净充值',teamRc-teamWd],['团队当月已实现盈利',teamStats/100],['团队当月销售额',teamSales/100],['团队月规划盈利',sum(all,x=>{const e=effPlan(x.m,curMonth);return e?e.v:0})],['团队当日盈利',sum(all,x=>(today[x.id]||{}).p||0)/100],['含体验人数',all.filter(x=>isExpActive(x.m)).length+' 人','体验中（含待首单）的会员，不计入有效会员和增长率']];
 const teamRowsHtml=teamRows.map(x=>kv(x[0],x[1],0,x[2])).join('');
 const metric=(k,v,n)=>`<div class="proxy-metric"><div class="metric-label">${esc(k)}</div><div class="metric-value">${esc(v)}</div><div class="metric-note">${esc(n||'')}</div></div>`;
 const directSorted=direct.map((x,index)=>({...x,directCount:orderedKids(x.id).length,_originalIndex:index})).sort((a,b)=>b.directCount-a.directCount||a._originalIndex-b._originalIndex);
 const dirShown=directSorted.filter(x=>pfPass(x.m));
 const canEdit=isAdmin();
 const rows=dirShown.map((x,i)=>{const ok=isValidMember(x.m),man=typeof x.m.validOverride==='boolean';return `<tr${i>=5&&!proxyExpanded?' data-extra-direct="true" hidden':''}><td class="acct-cell"><a class="proxy-account-link" href="#proxy-detail" data-account="${esc(x.m.account)}" data-on-click="event.preventDefault();openProxyDetail(this.dataset.account)" title="查看 ${esc(x.m.account)} 的代理详情">${esc(x.m.account)}</a><span class="vdot ${isExpActive(x.m)?'e':ok?'v':'x'}${canEdit?'':' ro'}" data-on-click="setMemberValid('${esc(x.m.account)}','${ok?'invalid':'valid'}')" title="${isExpActive(x.m)?'体验中（'+esc(expLabel(x.m))+'）':ok?'有效':'无效'}${man?'（手动）':'（自动）'}${canEdit?'：点击切换为'+(ok?'无效':'有效'):''}"></span></td><td>${proxyValue(x.m.name)}</td><td>${proxyValue(x.m.store)}</td><td>${esc(x.m.registered||'暂无数据')}</td><td>${x.directCount}</td><td>${proxyMoney(x.m.recharge)}</td><td>${proxyMoney(x.m.withdraw)}</td><td>${proxyMoney((Number(x.m.recharge)||0)-(Number(x.m.withdraw)||0))}</td></tr>`}).join('');
 status.textContent=`已找到 · ${all.length} 人团队`;
 host.innerHTML=`${proxyHistory.length?`<button type="button" class="proxy-back" data-on-click="proxyGoBack()">← 返回上级代理</button>`:``}<div class="proxy-profile"><div class="proxy-avatar">${esc((m.name||m.account||'?').slice(0,1))}</div><div class="proxy-profile-main"><div class="proxy-name">${esc(m.name||'未实名')} <span style="font-size:13px;color:#64748b;font-weight:500">${esc(m.account)}</span></div><div class="proxy-subline">${esc(m.store||'未填写店铺名称')} · 直属上级：${esc(m.parentRaw||'暂无')}<br>注册：${esc(m.registered||'暂无数据')}　首充：${esc(m.firstCharge||'暂无数据')}</div></div>${(()=>{const auto=autoValid(m),expA=isExpActive(m),eff=isValidMember(m),manual=typeof m.validOverride==='boolean',dis=isAdmin()?'':' disabled',acc=esc(m.account),expBox=isAdmin()&&(expA||m.validOverride===true)?`<div class="exp-box"><button type="button" class="exp-chk${expA?' on':''}" data-on-click="expToggle('${acc}')">${expA?'☑':'☐'} 体验</button>${expA?`<label>共<input type="number" min="1" max="365" value="${m.exp.days}" data-on-change="expSet('${acc}','days',this.value)">天</label><label>容差<input type="number" min="0" max="60" value="${m.exp.grace||0}" data-on-change="expSet('${acc}','grace',this.value)" title="往前追溯几天的首单也算体验起点（用于补勾选）">天</label><span class="exp-st" title="${esc(expLabel(m))}">${esc((()=>{const s=expState(m);return s.st==='wait'?'待首单':`第 ${s.day}/${m.exp.days} 天 · 到期 ${s.end.slice(5)}`})())}</span>`:''}</div>`:(!isAdmin()&&expA?`<div class="exp-box"><span class="exp-st" title="${esc(expLabel(m))}">体验：${esc(expLabel(m))}</span></div>`:(m.exp&&m.exp.ended?`<div class="exp-box"><span class="exp-st">体验已结束（${esc(m.exp.ended)}）</span></div>`:''));return pushBox(m)+expBox+`<div class="valid-toggle" title="默认按累计充值 ≥ ${VALID_RECHARGE} 判断；可手动改成有效或无效，再点一次当前状态可恢复自动判断"><span class="vt-label">会员有效性${manual?'<i>手动</i>':'<i class="auto">自动</i>'}</span><span class="vt-btns"><button type="button" class="vt-btn${expA?' on-exp':eff?' on-valid':''}" data-on-click="setMemberValid('${esc(m.account)}','valid')"${dis}>${expA?'体验中':'有效'}</button><button type="button" class="vt-btn${!eff&&!expA?' on-invalid':''}" data-on-click="setMemberValid('${esc(m.account)}','invalid')"${dis}>无效</button></span></div>`})()}<div class="proxy-level">${esc(proxyLevelName)}</div></div>
 <div class="proxy-two">
  <section class="proxy-panel"><h3>个人信息<span>${esc(monthLabel(curMonth))} · 当天 ${esc(dayDate())}</span></h3>${details.filter(x=>!['会员账号','用户姓名','店铺名称','直属上级','注册时间','首次充值时间'].includes(x[0])).map(x=>kv(x[0],x[1],0,x[2],x[3])).join('')}</section>
  <section class="proxy-panel"><h3>团队信息<span>完整子树，含本人</span></h3>${teamRowsHtml}</section>
 </div>
 <section class="proxy-section"><div class="proxy-section-head"><h3>直属下级明细</h3><span>按各自直属下级数量从多到少排序；默认显示前 5 名；圆点：绿=有效，红=无效，橙=体验中</span></div>${direct.length?`<div class="proxy-table-wrap"><table class="proxy-table"><thead><tr><th class="th-acct" title="双击：复制该代理名下所有下级（含各代子孙）的账号，按右侧筛选；一行一个" data-on-dblclick="copySubtree('${esc(m.account)}',event)"><span class="th-acct-in"><span>会员账号</span><span class="th-chks" title="勾选要显示/复制的类别">${[['v','有效'],['e','体验'],['x','无效']].map(k=>`<label><input type="checkbox"${proxyDirectFilter[k[0]]?' checked':''} data-on-change="setProxyFilter('${k[0]}',this.checked)">${k[1]}</label>`).join('')}</span></span></th><th>姓名</th><th>店铺名称</th><th>注册时间</th><th>直属下级数</th><th>累计充值</th><th>累计提现</th><th>净充值</th></tr></thead><tbody>${rows||'<tr><td colspan="8" class="proxy-no-data">没有符合筛选条件的直属下级。</td></tr>'}</tbody></table></div>${dirShown.length>5?'<div class="proxy-direct-actions"><button type="button" class="proxy-direct-toggle" data-expanded="'+proxyExpanded+'" data-on-click="toggleProxyDirect(this)">'+(proxyExpanded?'收起多余下级':'展开全部下级（共 '+dirShown.length+' 人）')+'</button></div>':''}`:'<div class="proxy-no-data">该会员暂无直属下级。</div>'}</section>
 <div class="footer-note" style="margin-top:16px">说明：充值、提现、余额、注册时间、首充时间来自后台会员导出；订单销售额及盈利来自后台订单导出（已排除取消/退款/关闭）。团队统计包含本人和全部下级。后台没有提供的字段会显示“暂无数据”，不会用虚构数据补齐。</div>`;

}


/* ================= 新客记录：抓取首充、奖励、批量复制、导出 ================= */
const LS_NG='hongtu_newguest_v1';
let NG=null,NG_VIEW=null;
const ngCur=()=>NG_VIEW||NG;
function ngLoad(){const t=todayStr();let d=null;try{d=JSON.parse(localStorage.getItem(LS_NG)||'null')}catch(e){}if(!d||d.day!==t||typeof d.recs!=='object'){if(d&&d.day&&d.day!==t&&d.recs&&Object.keys(d.recs).length){try{ngArchive(d)}catch(e){}}d={day:t,start:t,root:'',recs:{},copied:{}}}if(!d.copied)d.copied={};NG=d;return d}
function ngSave(){try{localStorage.setItem(LS_NG,JSON.stringify(NG))}catch(e){}try{ngArchive(NG)}catch(e){}}
function ngTier(a){return a<500?0:a<1200?38:a<1600?58:a<2600?88:a<3600?128:188}
function teamNameOf(id,pm){let cur=id,n=0;while(cur&&n++<500){const m=members.get(cur);if(m&&m.teamName)return {name:m.teamName,from:cur};cur=pm.get(cur)}return {name:'',from:''}}
function editTeamName(account){if(!isAdmin())return;const id=norm(account),m=members.get(id);if(!m)return;const pm=ngParentMap(),cur=teamNameOf(id,pm);
 const v=prompt(`${m.account} 的店群名称（团队名）：他和他整棵子树默认继承；下级子树可单独改成新的。\n留空 = 清除本人设置，改为继承上级（${cur.from&&cur.from!==id?'当前继承：'+cur.name:'上级也没有则为空'}）`,m.teamName||'');
 if(v===null)return;m.teamName=clean(v);saveMembers();renderProxyDetail();try{renderNewGuests()}catch(e){}}
function ngNote(r,pm){const t=teamNameOf(norm(r.acct),pm).name,first=t?Array.from(t)[0]:'店',md=`${+r.date.slice(5,7)}.${+r.date.slice(8,10)}`;return `${first}-${md}-${r.name}-${r.acct}-${r.pnote!==undefined?r.pnote:(r.parent||'')}`}
function ngParentMap(){const pm=new Map();children.forEach((ks,p)=>ks.forEach(k=>{if(!pm.has(k))pm.set(k,p)}));return pm}
function ngRewards(r){const t=ngTier(r.amt);if(!t)return [];const out=[[r.acct,'送 '+t,'备注：新人奖励']];if(r.parent)out.push([r.parent,'送 '+t,'备注：推荐奖励']);return out}
async function captureNewGuests(token){
 ngLoad();const start=NG.start||todayStr(),rootKey=NG.root?norm(NG.root):'';
 if(rootKey&&!members.has(rootKey))throw new Error(`新客记录：未找到账号子树“${NG.root}”`);
 const ids=new Set();if(rootKey){(function w(id){if(ids.has(id))return;ids.add(id);orderedKids(id).forEach(w)})(rootKey)}else members.forEach((m,id)=>ids.add(id));
 ids.delete(norm('root'));
 const all=await rechargeCache(token,msg=>{const e=document.getElementById('ngStatus');if(e)e.textContent=msg});
 rcxBuild(all);
 const byId=new Map();
 all.forEach(x=>{const id=x[0];if(!ids.has(id))return;let o=byId.get(id);if(!o)byId.set(id,o={});o[x[1]]=(o[x[1]]||0)+x[2]});
 const pm=ngParentMap(),recs={};
 ids.forEach(id=>{
  const m=members.get(id);if(!m)return;
  const days=byId.get(id)||{},ds=Object.keys(days).sort();let cum=0,entry='',amt=0,last='';
  for(const d of ds){cum+=days[d];last=d;if(!entry&&cum>=500-1e-9){entry=d;amt=cum;break}}
  let date='';
  if(entry){if(entry<start)return;date=entry}            /* 累计首次 ≥500 的那一天；之后跨天再充不更新 */
  else if(ds.length){amt=cum;date=last;if(date<start)return}   /* 还没到 500：显示累计，奖励留空 */
  else{const rg=validMemberDateTime(m.registered);if(!rg||rg.slice(0,10)<start)return;date=rg.slice(0,10);amt=0}   /* 新注册、无充值 */
  amt=Math.round(amt*100)/100;
  const pk=pm.get(id),pmem=pk?members.get(pk):null,pRoot=!pk||pk==='ROOT'||pk==='111'||!pmem;
  const parent=pRoot?'':pmem.account,name=clean(m.name)||'未实名',md=`${+date.slice(5,7)}.${+date.slice(8,10)}`;
  recs[id]={acct:m.account,parent,amt,date,fc:date+' '+m.account,name,pnote:pmem?pmem.account:''}});
 NG.recs=recs;
 Object.keys(NG.copied).forEach(k=>{if(!recs[k]||NG.copied[k]!==recs[k].amt)delete NG.copied[k]});
 ngSave();
}
function ngSorted(){return Object.values(ngCur().recs).sort((a,b)=>(a.fc>b.fc?-1:a.fc<b.fc?1:a.acct>b.acct?-1:1))}
function renderNewGuests(){
 if(!document.getElementById('ngBody'))return;ngLoad();
 const pm=ngParentMap(),rs=ngSorted(),f=v=>v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const CUR=ngCur(),a=document.getElementById('ngRoot'),b=document.getElementById('ngStart');if(!NG_VIEW){if(a&&document.activeElement!==a)a.value=NG.root||'';if(b){b.value=NG.start;b.max=todayStr()}}
 document.getElementById('ngBody').innerHTML=rs.length?rs.map(r=>{const hasR=ngTier(r.amt)>0,c=hasR&&CUR.copied[norm(r.acct)]===r.amt;return `<tr class="${c?'ng-copied':''}"><td>${esc(r.acct)}</td><td>${esc(r.parent||'')}</td><td>${f(r.amt)}</td><td>${esc(ngNote(r,pm))}</td><td class="ng-reward">${ngRewards(r).map(x=>esc(x.join('   '))).join('\n')}${c?'\n（已复制）':''}</td></tr>`}).join(''):'<tr><td colspan="5" style="text-align:center;color:#94a3b8">暂无新客记录（同步后自动抓取）</td></tr>';
 const n=rs.filter(r=>ngTier(r.amt)>0&&CUR.copied[norm(r.acct)]!==r.amt).length;
 document.getElementById('ngStatus').textContent=(NG_VIEW?`📅 正在查看 ${CUR.day} 的历史记录（只读）　`:'')+`范围：${CUR.root?CUR.root+' 的子树':'全盘'}　起始日期：${CUR.start}　共 ${rs.length} 位新客，其中 ${n} 位的奖励尚未复制`;
 try{ngHistFill()}catch(e){}
}
async function fetchNewGuests(){
 if(!can('newGuestCard'))return;if(NG_VIEW)return showToast('正在查看历史记录（只读），请先选回“今天”');if(!loaded)return alert('请先同步数据');
 ngLoad();const r=clean(document.getElementById('ngRoot').value),s=document.getElementById('ngStart').value||todayStr();
 if(s>todayStr())return alert('起始日期不能晚于今天');
 if(r&&!members.has(norm(r)))return alert(`未找到会员账号“${r}”`);
 NG.root=r;NG.start=s;ngSave();
 const btn=document.getElementById('ngFetchBtn');btn.disabled=true;document.getElementById('ngStatus').textContent='正在读取充值记录…';
 try{const token=await getToken();if(!token)throw new AuthError('没有找到后台的登录状态');await captureNewGuests(token)}
 catch(e){alert(e instanceof AuthError?'后台登录已失效或未登录：请先打开后台页面登录后再抓取。':'抓取失败：'+e.message)}
 btn.disabled=false;renderNewGuests();
}
async function copyRewards(){
 if(!can('newGuestCard'))return;if(NG_VIEW)return showToast('正在查看历史记录（只读），请先选回“今天”');ngLoad();
 const rs=ngSorted().filter(r=>ngTier(r.amt)>0&&NG.copied[norm(r.acct)]!==r.amt);
 if(!rs.length)return showToast('没有新的可复制条目');
 const lines=rs.flatMap(r=>ngRewards(r).map(x=>x.join('\t')));const text=lines.join('\n');
 try{await navigator.clipboard.writeText(text)}catch(e){const ta=document.createElement('textarea');ta.value=text;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy')}catch(x){}ta.remove()}
 rs.forEach(r=>{NG.copied[norm(r.acct)]=r.amt});ngSave();renderNewGuests();
 showToast(`已复制 ${rs.length} 位新客的奖励（共 ${lines.length} 行）`);
}
function exportNewGuests(){
 if(!can('newGuestCard'))return;ngLoad();const rs=ngSorted(),pm=ngParentMap();
 if(!rs.length)return alert('当前没有新客记录可导出');
 const aoa=[['新客账号','推荐人账号','首充金额','备注','奖励'],...rs.map(r=>[r.acct,r.parent,r.amt,ngNote(r,pm),ngRewards(r).map(x=>x.join('   ')).join('\n')])];
 const ws=XLSX.utils.aoa_to_sheet(aoa);ws['!cols']=[{wch:12},{wch:12},{wch:10},{wch:34},{wch:34}];
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'新客名单');
 const n=new Date();XLSX.writeFile(wb,`新客名单_${NG_VIEW?NG_VIEW.day:n.getFullYear()+'-'+pad2(n.getMonth()+1)+'-'+pad2(n.getDate())}.xlsx`);
}

/* ===== 充值记录本地缓存：首次整份读取，之后只读新增 + 最近 2 天重读（按记录 ID 去重覆盖） ===== */
const RC_OVERLAP_MS=2*864e5;
let REREAD_TS=null;   /* 点“从该日起全量重读数据”时：充值/提现记录也从这个时刻起重读（覆盖缓存里同一条记录），更早的沿用缓存 */
function rcCompact(x){const amt=Number(x.rechargeAmountActual);if(!(amt>0))return null;const tt=Number(x.approvalTimeInt)>0?Number(x.approvalTimeInt):Number(x.rechargeTimeInt);if(!tt)return null;return [norm(String(x.memberId)),bjStr(tt).slice(0,10),amt,tt]}
async function rechargeCache(token,say){
 await dbReady;let c=await idbGet('rechCache');
 const save=async()=>{c.lastRead=Date.now();await dbSafe(idbKV('rechCache',c))};
 const full=async why=>{const all=await fetchAllRecords(RECHARGE_PATH,token,(n,t)=>say&&say(`${why}读取充值记录 ${n}/${t}…`));c={ok:true,v:2,lastRead:0,recs:{}};all.forEach(x=>{const r=rcCompact(x);if(r)c.recs[x.ID]=r});await save();return Object.values(c.recs)};
 if(!c||!c.ok||!c.recs||c.v!==2)return full('建立/升级缓存：');
 const size=200,cutoff=REREAD_TS!=null?REREAD_TS:Math.min(Date.now(),c.lastRead||0)-RC_OVERLAP_MS;let page=1,total=Infinity,got=0;
 for(;page<=200;page++){
  const j=await apiFetch(`${RECHARGE_PATH}?page=${page}&pageSize=${size}&isCount=false`,token,false);
  const d=j.data||{},list=d.list||[];total=Number(d.total)||0;
  if(page===1&&list.length>1){const a=Number(list[0].ID),b=Number(list[list.length-1].ID);if(!(a>=b))return full('后台记录不是从新到旧排序，改为整份读取：')}
  let allOld=true;
  list.forEach(x=>{const tt=Math.max(Number(x.rechargeTimeInt)||0,Number(x.approvalTimeInt)||0);if(!tt||tt>=cutoff)allOld=false;const r=rcCompact(x);if(r)c.recs[x.ID]=r;else delete c.recs[x.ID]});
  got+=list.length;if(say)say(`增量读取充值记录（第 ${page} 页）…`);
  if(!list.length||allOld||list.length<size||got>=total)break;
 }
 await save();return Object.values(c.recs)}
/* ===== 提现记录本地缓存（只存审核通过的）：首次整份读取，之后增量 + 最近 7 天重读（审核状态可能后变；按记录 ID 覆盖） ===== */
const WD_OVERLAP_MS=7*864e5;
function wdCompact(x){if(String(x.reviewStatus)!=='3')return null;const amt=Number(x.withdrawAmount);if(!(amt>0))return null;const tt=Number(x.approvalTimeInt)>0?Number(x.approvalTimeInt):Number(x.withdrawTimeInt);if(!tt)return null;return [norm(String(x.memberId)),bjStr(tt).slice(0,10),amt,tt]}
async function withdrawCache(token,say){
 await dbReady;let c=await idbGet('wdCache');
 const save=async()=>{c.lastRead=Date.now();await dbSafe(idbKV('wdCache',c))};
 const full=async why=>{const all=await fetchAllRecords(WITHDRAW_PATH,token,(n,t)=>say&&say(`${why}读取提现记录 ${n}/${t}…`));c={ok:true,v:1,lastRead:0,recs:{}};all.forEach(x=>{const r=wdCompact(x);if(r)c.recs[x.ID]=r});await save();return Object.values(c.recs)};
 if(!c||!c.ok||!c.recs||c.v!==1)return full('建立提现缓存：');
 const size=200,cutoff=REREAD_TS!=null?REREAD_TS:Math.min(Date.now(),c.lastRead||0)-WD_OVERLAP_MS;let page=1,total=Infinity,got=0;
 for(;page<=200;page++){
  const j=await apiFetch(`${WITHDRAW_PATH}?page=${page}&pageSize=${size}&isCount=false`,token,false);
  const d=j.data||{},list=d.list||[];total=Number(d.total)||0;
  if(page===1&&list.length>1){const a=Number(list[0].ID),b=Number(list[list.length-1].ID);if(!(a>=b))return full('后台提现记录不是从新到旧排序，改为整份读取：')}
  let allOld=true;
  list.forEach(x=>{const tt=Math.max(Number(x.withdrawTimeInt)||0,Number(x.approvalTimeInt)||0);if(!tt||tt>=cutoff)allOld=false;const r=wdCompact(x);if(r)c.recs[x.ID]=r;else delete c.recs[x.ID]});
  got+=list.length;if(say)say(`增量读取提现记录（第 ${page} 页）…`);
  if(!list.length||allOld||list.length<size||got>=total)break;
 }
 await save();return Object.values(c.recs)}
async function rebuildCache(){
 if(!isAdmin())return;
 if(!confirm('将清掉本机所有缓存数据（订单每日汇总、充值记录缓存、新客记录、同步进度），然后重新全量拉取。\n\n会保留：手动设置的月规划盈利、手动有效/无效标注、手动调整、提成周期，以及等级变化记录（这个无法从后台重建）。\n\n确定重建吗？'))return;
 await dbReady;
 DAYS=new Map();ORDER_IDS=new Map();rebuildShip();
 await dbSafe(idbRun(['days'],t=>t.objectStore('days').clear()));
 await dbSafe(idbKV('orderIds',{}));await dbSafe(idbKV('rechCache',null));await dbSafe(idbKV('wdCache',null));
 SYNC={tierHist:SYNC.tierHist||{},vl:SYNC.vl,snap:SYNC.snap,evs:SYNC.evs};await dbSafe(idbKV('sync',SYNC));
 try{localStorage.removeItem(LS_NG)}catch(e){};NG=null;
 renderDetail();renderNewGuests();
 await syncAll({});
 try{const tk=await getToken();if(tk){await rechargeCache(tk,m=>{const e=document.getElementById('ngStatus');if(e)e.textContent=m});await withdrawCache(tk);renderNewGuests()}}catch(e){}
}
function toggleNewGuest(){if(!can('newGuestCard'))return;const on=document.getElementById('newGuestCard').classList.contains('active-module');switchModule(on?'proxy':'newGuestCard',document.querySelector(on?'.rail-item[data-view="proxy"]':null))}

function openHelp(){const m=document.getElementById('helpModal');if(m){m.style.display='flex';const b=m.querySelector('.help-body');if(b)b.scrollTop=0}}
function closeHelp(){const m=document.getElementById('helpModal');if(m)m.style.display='none'}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeHelp()});document.getElementById('helpModal').addEventListener('click',e=>{if(e.target.id==='helpModal')closeHelp()});
try{localStorage.removeItem('hongtu_revisit_list_v1')}catch(e){}
dbReady=loadDB();
switchModule('proxy',document.querySelector('.rail-item[data-view="proxy"]'));


/* ===== MV3 不允许行内事件：统一用 data-on-click / data-on-dblclick / data-on-submit 代理 ===== */
function splitArgs(s){const out=[];let cur='',q=null;for(const ch of s){if(q){cur+=ch;if(ch===q)q=null}else if(ch==="'"||ch==='"'){q=ch;cur+=ch}else if(ch===','){out.push(cur.trim());cur=''}else cur+=ch}if(cur.trim()!=='')out.push(cur.trim());return out}
function runInline(expr,el,ev){
 expr.split(';').map(s=>s.trim()).filter(Boolean).forEach(st=>{
  let m;
  if(st==='event.preventDefault()'){ev.preventDefault();return}
  if(st==="this.value=''"){el.value='';return}
  if(m=st.match(/^document\.getElementById\('([\w-]+)'\)\.click\(\)$/)){document.getElementById(m[1]).click();return}
  if(m=st.match(/^document\.getElementById\('([\w-]+)'\)\.value=''$/)){document.getElementById(m[1]).value='';return}
  if(m=st.match(/^(\w+)\((.*)\)$/)){const fn=window[m[1]];if(typeof fn!=='function'){console.warn('未知函数',m[1]);return}
   const args=splitArgs(m[2]).map(a=>/^this(\.\w+|\[\d+\])+$/.test(a)?a.slice(4).match(/\.\w+|\[\d+\]/g).reduce((o,k)=>o==null?o:o[k[0]==='['?+k.slice(1,-1):k.slice(1)],el):a==='this'?el:a==='event'?ev:a==='true'?true:a==='false'?false:/^-?\d+(\.\d+)?$/.test(a)?Number(a):a.replace(/^(['"])(.*)\1$/,'$2'));
   fn(...args);return}
  console.warn('无法解析',st)})}
['click','dblclick','submit','change','input'].forEach(t=>document.addEventListener(t,ev=>{const el=ev.target.closest&&ev.target.closest('[data-on-'+t+']');if(el)runInline(el.getAttribute('data-on-'+t),el,ev)}));
initStyles();

/* ===== 导出数据样本：会员/店铺/订单各 15 条（会员均匀抽样），保留后台返回的全部列 ===== */
const SAMPLE_N=15;
function cut(v){v=v===undefined||v===null?'':(typeof v==='object'?JSON.stringify(v):String(v));return v.length>200?v.slice(0,200)+'…':v}
function sampleRows(u8,spread){
 const wb=XLSX.read(u8,{type:'array'});const aoa=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:''});
 const head=(aoa[0]||[]).map(String),body=aoa.slice(1);let pick=body;
 if(spread&&body.length>SAMPLE_N){pick=[];for(let k=0;k<SAMPLE_N;k++)pick.push(body[Math.floor(k*body.length/SAMPLE_N)])}else pick=body.slice(0,SAMPLE_N);
 return [head,...pick.map(r=>head.map((h,i)=>cut(r[i])))];
}
async function exportSample(){if(!isAdmin())return;
 if(syncing)return;await dbReady;const logs=[];
 setBusy(true,'导出样本…');
 try{
  const token=await getToken();if(!token)throw new AuthError('没有找到后台的登录状态');
  const wb=XLSX.utils.book_new();
  const rootId=clean(document.getElementById('rootId').value);
  try{XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(sampleRows(await apiFetch(memberPath(rootId),token,true),true)),'会员样本')}catch(e){if(e instanceof AuthError)throw e;logs.push({cls:'err',text:'会员样本失败：'+e.message})}
  try{const j=await apiFetch(`${SHOP_PATH}?page=1&pageSize=${SAMPLE_N}`,token,false);const list=((j.data||{}).list||[]).slice(0,SAMPLE_N);
   const keys=[...new Set(list.flatMap(o=>Object.keys(o)))];
   XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([keys,...list.map(o=>keys.map(k=>cut(o[k])))]),'店铺样本')}catch(e){if(e instanceof AuthError)throw e;logs.push({cls:'err',text:'店铺样本失败：'+e.message})}
  try{XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(sampleRows(await apiFetch(`${ORDER_PATH}?page=1&pageSize=${SAMPLE_N}`,token,true),false)),'订单样本')}catch(e){if(e instanceof AuthError)throw e;logs.push({cls:'err',text:'订单样本失败：'+e.message})}
  if(!wb.SheetNames.length)throw new Error('三个样本都没取到');
  downloadBlob(new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'数据样本.xlsx');
  logs.push({cls:'ok',text:`✓ 已下载“数据样本.xlsx”（会员、店铺、订单各最多 ${SAMPLE_N} 条；会员是在全部会员中均匀抽取的）。`});
 }catch(e){logs.push({cls:'err',text:e instanceof AuthError?'✗ 后台登录已失效：请先打开后台页面登录，再重试。':'✗ 导出样本失败：'+e.message})}
 setBusy(false);showLogs(logs);
}
document.getElementById('sampleBtn').addEventListener('click',exportSample);

document.getElementById('autoSync').addEventListener('change',e=>{try{localStorage.setItem('hongtu_autosync',e.target.checked?'1':'0')}catch(x){}});

/* ===== 会员现金表导出 ===== */
function exportCashSheet(){if(!can('cashCard'))return;
 if(!loaded)return alert('请先同步数据');
 const acct=clean(document.getElementById('cashAccount').value);
 const startId=acct?norm(acct):norm('root');
 let G=null;if(document.getElementById('cashMode').value==='team'){const v=cashTeamPick();if(v===null)return;G=cashGroupInfo(v,document.getElementById('cashExcl').checked)}
 if(!G&&!members.has(startId))return alert(`未找到会员账号“${acct}”，请检查输入`);
 const num=v=>{const n=Number(String(v??'').replace(/,/g,''));return Number.isFinite(n)?n:0};
 const diff=id=>{const m=members.get(id);return Math.round(((Number(m.recharge)||0)-(Number(m.withdraw)||0))*100)/100};
 const memo=new Map();
 const team=(id,seen)=>{if(memo.has(id))return memo.get(id);if(seen.has(id))return 0;seen.add(id);let t=(G&&!G.S.has(id))?0:diff(id);orderedKids(id).forEach(k=>t+=team(k,seen));t=Math.round(t*100)/100;memo.set(id,t);return t};
 const pmE=ngParentMap(),tnE=id=>teamNameOf(id,pmE).name;
 const n=new Date(),day=`${n.getFullYear()}/${pad2(n.getMonth()+1)}/${pad2(n.getDate())}`;
 const head=['日期','姓名','账号','账号可提金额','充值','提现','实际总提现','充提差','团队充提差','所属店群'];
 const out=[head],seen=new Set();
 const walk=id=>{if(seen.has(id))return;seen.add(id);const m=members.get(id);if(!m)return;
  if(id!==norm('root')&&(!G||G.S.has(id)))out.push([day,m.name||'',m.account,Math.max(0,Math.round((num(m.balance)-1000)*100)/100),Number(m.recharge)||0,Number(m.withdraw)||0,Number(m.actualWithdraw)||0,diff(id),team(id,new Set()),tnE(id)]);
  orderedKids(id).forEach(walk)};(G?G.heads:[startId]).forEach(walk);
 if(out.length===1)return alert('没有可导出的会员');
 const ws=XLSX.utils.aoa_to_sheet(out);
 for(let r=1;r<out.length;r++)for(let c=3;c<=8;c++){const cell=ws[XLSX.utils.encode_cell({r,c})];if(cell)cell.z='#,##0.00'}
 ws['!cols']=[{wch:12},{wch:12},{wch:12},{wch:14},{wch:12},{wch:12},{wch:14},{wch:12},{wch:14},{wch:14}];
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'会员现金表');
 const ds=`${n.getFullYear()}-${pad2(n.getMonth()+1)}-${pad2(n.getDate())}`;
 downloadBlob(new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),`会员现金表_${ds}${G?'_'+G.name.replace(/[\\/:*?"<>|]/g,'_'):acct?'_'+acct:''}.xlsx`);
}
document.getElementById('cashExportBtn').addEventListener('click',exportCashSheet);
/* ===== 会员现金表：在线查询（按直属子树有效会员数排序，账号可点击下钻） ===== */
let cashStack=[],cashExpanded=false,cashCur='',cashGrp='',cashExcl=false;
let CD=null,cashBusy=false;
function cashDefaultRange(){const t=todayStr();const a=document.getElementById('cashStart'),b=document.getElementById('cashEnd');if(a)a.value=t.slice(0,8)+'01T00:00:00';if(b)b.value=t+'T23:59:59'}
function cashClearRange(){document.getElementById('cashStart').value='';document.getElementById('cashEnd').value=''}
async function cashFetch(box){
 const sv=document.getElementById('cashStart').value,ev=document.getElementById('cashEnd').value;
 if(!sv&&!ev){CD=null;return true}
 const sumOn=!!(document.getElementById('cashSum')||{}).checked,s=(sumOn&&ev)?'0000-00-00 00:00:00':qFmtInput(sv,false),e=qFmtInput(ev,true);
 if(!s||!e){alert('时间段请把开始和结束都填完整（或都清空，显示全生命周期）');return false}
 if(s>e){alert('开始时间不能晚于结束时间');return false}
 const say=m=>{box.innerHTML=`<div class="notice info">${m}</div>`};say('正在读取充值/提现记录…');
 const token=await getToken();if(!token)throw new AuthError('没有找到后台的登录状态');
 const rcAll=await rechargeCache(token,say);
 const wdAll=await fetchAllRecords(WITHDRAW_PATH,token,(n,t)=>say(`读取提现记录 ${n}/${t}…`));
 const rc=new Map(),wd=new Map(),n2=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
 rcAll.forEach(x=>{const ts=bjStr(x[3]||0);if(!x[3]||ts<s||ts>e)return;rc.set(x[0],(rc.get(x[0])||0)+x[2])});
 wdAll.forEach(x=>{if(String(x.reviewStatus)!=='3')return;const amt=n2(x.withdrawAmount);if(!(amt>0))return;const t=n2(x.approvalTimeInt)>0?n2(x.approvalTimeInt):n2(x.withdrawTimeInt);if(!t)return;const ts=bjStr(t);if(ts<s||ts>e)return;const id=norm(String(x.memberId));wd.set(id,(wd.get(id)||0)+amt)});
 CD={rc,wd,s,e};return true;
}
/* 店群：以“手动设置了该名称的会员”为负责人，默认含其整棵子树；excl=剔除下级独立改过名称的分支（按继承后的有效名称归属） */
function cashTeamNames(){const set=new Set();members.forEach((m,id)=>{if(id!=='ROOT'&&m.teamName)set.add(m.teamName)});return Array.from(set).sort((a,b)=>a.localeCompare(b,'zh'))}
function cashTeamFill(){const dl=document.getElementById('cashTeamList');if(dl)dl.innerHTML=cashTeamNames().map(n=>`<option value="${esc(n)}"></option>`).join('')}
function setCashMode(mode){const sel=document.getElementById('cashMode');if(sel)sel.value=mode;const t=mode==='team';document.getElementById('cashAcctBox').style.display=t?'none':'';document.getElementById('cashTeamBox').style.display=t?'':'none';document.getElementById('cashExclBox').style.display=t?'':'none';if(t)cashTeamFill()}
function cashModeChange(){setCashMode(document.getElementById('cashMode').value)}
function cashTeamPick(){const v=clean(document.getElementById('cashTeam').value),names=cashTeamNames();
 if(!names.length){alert('系统里还没有设置过任何店群名称（在代理详情里双击“店群名称”设置）');return null}
 const hit=names.find(n=>n===v)||names.find(n=>n.toLowerCase()===v.toLowerCase());
 if(!hit){const k=v?names.filter(n=>n.toLowerCase().includes(v.toLowerCase())):[];alert(v?(k.length?`“${v}”匹配到 ${k.length} 个店群（${k.slice(0,6).join('、')}${k.length>6?'…':''}），请在下拉候选里选中其中一个再查询`:`没有店群名称包含“${v}”，请检查输入`):'请先在“店群名称”里选择一个店群（可输入关键字后在下拉里选）');return null}
 return hit}
function cashGroupInfo(name,excl){const pm=ngParentMap(),heads=[];members.forEach((m,id)=>{if(id!=='ROOT'&&m.teamName===name)heads.push(id)});
 const top=heads.filter(h=>{let c=pm.get(h),n=0;while(c&&n++<500){const x=members.get(c);if(x&&x.teamName===name)return false;c=pm.get(c)}return true});
 const idx=new Map();let ci=0;(function w(id){if(idx.has(id))return;idx.set(id,ci++);orderedKids(id).forEach(w)})(norm('root'));top.sort((a,b)=>(idx.has(a)?idx.get(a):1e9)-(idx.has(b)?idx.get(b):1e9));
 const S=new Set();top.forEach(h=>{(function w(id){if(S.has(id)||id==='ROOT')return;if(!members.get(id))return;S.add(id);orderedKids(id).forEach(w)})(h)});
 if(excl)Array.from(S).forEach(id=>{if(teamNameOf(id,pm).name!==name)S.delete(id)});
 return {name,heads:top,S}}
function cashEditTeam(account){if(!isAdmin())return;const id=norm(account),m=members.get(id);if(!m)return;const pm=ngParentMap(),cur=teamNameOf(id,pm),old=m.teamName||'';
 const v=prompt(`${m.account} 的店群名称：他和他的下级默认继承；下级里单独设置过名称的分支保持原样。\n留空 = 清除本人设置，改为继承上级（${cur.from&&cur.from!==id?'当前继承：'+cur.name:'上级也没有则为空'}）`,m.teamName||cur.name||'');
 if(v===null)return;const nv=clean(v);if(nv===old)return;m.teamName=nv;saveMembers();
 if(cashGrp&&old===cashGrp&&!cashGroupInfo(cashGrp,cashExcl).heads.length){if(nv){cashGrp=nv;document.getElementById('cashTeam').value=nv}else{cashGrp='';cashCur='';cashStack=[];setCashMode('acct');document.getElementById('cashResult').innerHTML='<div class="footer-note">该店群已没有负责人，请重新选择</div>';cashTeamFill();return}}
 cashTeamFill();renderCash(cashCur?norm(cashCur):norm('root'));
 try{const pd=document.getElementById('proxyDetail');if(pd&&!pd.hidden&&document.getElementById('proxyAccount')&&clean(document.getElementById('proxyAccount').value))renderProxyDetail()}catch(e){}try{renderNewGuests()}catch(e){}}
function cashGo(){const mode=document.getElementById('cashMode').value;if(mode==='team'){const v=cashTeamPick();if(v===null)return;cashQuery('',undefined,v,document.getElementById('cashExcl').checked)}else cashQuery(document.getElementById('cashAccount').value)}
function cashRefreshGroup(){if(!cashGrp)return;cashExcl=document.getElementById('cashExcl').checked;cashExpanded=false;renderCash(norm('root'))}
async function cashQuery(acct,fromDrill,grp,excl){
 if(!can('cashCard'))return;if(!loaded)return alert('请先同步数据');if(cashBusy)return;
 acct=clean(acct||'');grp=grp||'';const startId=acct?norm(acct):norm('root');
 if(grp){if(!cashGroupInfo(grp,!!excl).heads.length)return alert(`没有找到店群“${grp}”的负责人，请检查`)}
 else if(!members.has(startId))return alert(`未找到会员账号“${acct}”，请检查输入`);
 const box=document.getElementById('cashResult');
 if(fromDrill===undefined){cashBusy=true;const b=document.getElementById('cashQueryBtn');b.disabled=true;try{if(!(await cashFetch(box)))return}catch(err){box.innerHTML='';alert(err instanceof AuthError?'后台登录已失效或未登录：请先打开后台页面登录后再查询。':'读取失败：'+err.message);return}finally{cashBusy=false;b.disabled=false}}
 if(fromDrill===true&&cashCur!==undefined)cashStack.push({a:cashCur,g:cashGrp,x:cashExcl});else if(fromDrill!==false)cashStack=[];
 cashCur=acct;cashGrp=grp;cashExcl=!!excl;cashExpanded=false;
 if(grp){setCashMode('team');document.getElementById('cashTeam').value=grp;document.getElementById('cashExcl').checked=!!excl}else{setCashMode('acct');document.getElementById('cashAccount').value=acct}
 renderCash(startId);
}
function cashOpen(acct){cashQuery(acct,true)}
function cashBack(){if(!cashStack.length)return;const e=cashStack.pop();cashQuery(e.a,false,e.g,e.x)}
function cashRefresh(){const h=document.getElementById('cashResult');if(h&&h.innerHTML.trim()){cashExpanded=false;renderCash(cashCur?norm(cashCur):norm('root'))}}
function cashToggle(){cashExpanded=!cashExpanded;const a=cashCur?norm(cashCur):norm('root');renderCash(a)}
function renderCash(startId){
 const host=document.getElementById('cashResult');if(!host)return;
 const G=cashGrp?cashGroupInfo(cashGrp,cashExcl):null,inS=id=>!G||G.S.has(id),pmT=ngParentMap(),adm=isAdmin();
 const num=v=>{const n=Number(String(v??'').replace(/,/g,''));return Number.isFinite(n)?n:0},r2=v=>Math.round(v*100)/100;
 const rcOf=id=>CD?r2(CD.rc.get(id)||0):(Number(members.get(id).recharge)||0),wdOf=id=>CD?r2(CD.wd.get(id)||0):(Number(members.get(id).withdraw)||0);
 const diff=id=>r2(rcOf(id)-wdOf(id));
 const memo=new Map(),team=(id,seen)=>{if(memo.has(id))return memo.get(id);if(seen.has(id))return 0;seen.add(id);let t=inS(id)?diff(id):0;orderedKids(id).forEach(k=>t+=team(k,seen));t=r2(t);memo.set(id,t);return t};
 const only=!!(document.getElementById('cashOnlyValid')||{}).checked,recentFrom=addDay(todayStr(),-2);
 const keep=id=>{const m=members.get(id);if(!m)return false;if(!only)return true;if(isValidMember(m))return true;const rg=validMemberDateTime(m.registered);return !!rg&&rg.slice(0,10)>=recentFrom};
 const validCnt=(id,seen)=>{if(seen.has(id))return 0;seen.add(id);let c=keep(id)?1:0;orderedKids(id).forEach(k=>c+=validCnt(k,seen));return c};
 const rootId=norm('root'),n=new Date(),day=`${n.getFullYear()}/${pad2(n.getMonth()+1)}/${pad2(n.getDate())}`;
 const flat=id=>{const out=[],seen=new Set();(function w(x){if(seen.has(x))return;seen.add(x);const m=members.get(x);if(!m)return;if(x!==rootId)out.push(x);orderedKids(x).forEach(w)})(id);return out};
 const branches=orderedKids(startId).map((k,i)=>({k,i,v:validCnt(k,new Set())})).sort((a,b)=>b.v-a.v||a.i-b.i);
 const ids=[];
 if(G){G.heads.forEach(h=>{if(inS(h)&&keep(h)&&!ids.includes(h))ids.push(h);orderedKids(h).map((k,i)=>({k,i,v:validCnt(k,new Set())})).sort((a,b)=>b.v-a.v||a.i-b.i).forEach(b=>flat(b.k).forEach(x=>{if(inS(x)&&keep(x)&&!ids.includes(x))ids.push(x)}))})}
 else{if(startId!==rootId)ids.push(startId);
 branches.forEach(b=>flat(b.k).forEach(x=>{if(keep(x)&&!ids.includes(x))ids.push(x)}))}
 const f=v=>v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),cl=v=>v<0?' class="num neg"':' class="num"';
 const row=(id,i)=>{const m=members.get(id),d=diff(id),t=team(id,new Set());
  const tn=teamNameOf(id,pmT),own=tn.from===id;
  return `<tr${i>=8&&!cashExpanded?' hidden data-extra="1"':''}><td>${day}</td><td${adm?` data-account="${esc(m.account)}" data-on-dblclick="cashEditTeam(this.dataset.account)" style="cursor:pointer"`:''} title="${esc(tn.name?(own?'本人设置的店群名称':'继承自 '+((members.get(tn.from)||{}).account||'')):'暂无店群名称')}${adm?'；双击修改':''}">${tn.name?esc(tn.name):'<span style="color:#94a3b8">—</span>'}</td><td>${esc(m.name||'')}</td><td><a href="#cash" class="proxy-account-link" data-account="${esc(m.account)}" data-on-click="event.preventDefault();cashOpen(this.dataset.account)" title="以 ${esc(m.account)} 为根查询">${esc(m.account)}</a></td><td class="num">${f(Math.max(0,r2(num(m.balance)-1000)))}</td><td class="num">${f(rcOf(id))}</td><td class="num">${f(wdOf(id))}</td><td class="num">${CD?'—':f(Number(m.actualWithdraw)||0)}</td><td${cl(d)}>${f(d)}</td><td${cl(t)}>${f(t)}</td></tr>`};
 const who=G?`店群「${G.name}」${cashExcl?'（已剔除独立分支）':'（含整棵子树）'}`:startId===rootId?'全部会员':members.get(startId).account;
 const head=`<div class="footer-note" style="margin:8px 0;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>🔍 ${esc(who)} · 共 ${ids.length} 人 · ${CD?`时间段 ${CD.s.startsWith('0000')?'最初（加总）':CD.s} ～ ${CD.e}（充值按到账时间，提现仅审核通过；实际总提现无分时数据）`:'全生命周期'} · ${only?'仅有效（含近 3 天内注册的）':'全部会员'}：按各直属子树的人数从多到少排列</span>${cashStack.length?'<button type="button" class="btn-ghost" data-on-click="cashBack()">← 返回上一级（'+esc((e=>e.g?'店群 '+e.g:(e.a||'全部'))(cashStack[cashStack.length-1]))+'）</button>':''}</div>`;
 const totalRow=()=>{let b=0,rc=0,wd=0,aw=0,d=0;G.S.forEach(id=>{const m=members.get(id);b+=Math.max(0,r2(num(m.balance)-1000));rc+=rcOf(id);wd+=wdOf(id);aw+=Number(m.actualWithdraw)||0;d+=diff(id)});d=r2(d);
  return `<tr style="font-weight:700;background:#f1f5f9"><td>${day}</td><td>${esc(G.name)}</td><td>店群合计（${G.S.size} 人）</td><td>${esc(G.name)}（负责人 ${G.heads.length>1?`<span title="${esc(G.heads.map(h=>members.get(h).account).join('、'))}">${esc(members.get(G.heads[0]).account)}…</span>`:esc(members.get(G.heads[0]).account)}）</td><td class="num">${f(r2(b))}</td><td class="num">${f(r2(rc))}</td><td class="num">${f(r2(wd))}</td><td class="num">${CD?'—':f(r2(aw))}</td><td${cl(d)}>${f(d)}</td><td${cl(d)}>${f(d)}</td></tr>`};
 if(!ids.length){host.innerHTML=head+'<div class="footer-note">没有可显示的会员</div>';return}
 const more=ids.length>8?`<div style="text-align:center;margin-top:8px"><button type="button" class="btn-ghost" data-on-click="cashToggle()">${cashExpanded?'收起（只显示前 8 条）':`展开全部（还有 ${ids.length-8} 条）`}</button></div>`:'';
 host.innerHTML=head+`<div class="proxy-table-wrap"><table class="proxy-table"><thead><tr><th>日期</th><th>所属店群</th><th>姓名</th><th>账号</th><th>账号可提金额</th><th>充值</th><th>提现</th><th>实际总提现</th><th>充提差</th><th>团队充提差</th></tr></thead><tbody>${G?totalRow():''}${ids.map(row).join('')}</tbody></table></div>`+more;
}
cashDefaultRange();
document.getElementById('cashQueryBtn').addEventListener('click',cashGo);
document.getElementById('cashAccount').addEventListener('keydown',e=>{if(e.key==='Enter')cashGo()});
document.getElementById('cashTeam').addEventListener('keydown',e=>{if(e.key==='Enter')cashGo()});
document.getElementById('cashTeam').addEventListener('focus',cashTeamFill);

/* ===== 区间查询：某会员子树（含本人）在指定时间段内的充值 / 提现 / 注册人数 ===== */
let qBusy=false;
const bjStr=ms=>new Date(ms+8*3600e3).toISOString().slice(0,19).replace('T',' ');
function qFmtInput(v,isEnd){const s=clean(v);if(!s)return '';const m=s.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);return m?`${m[1]} ${m[2]}:${m[3]}:${m[4]||(isEnd?'59':'00')}`:''}
function initQuery(){
 const now=new Date(Date.now()+8*3600e3).toISOString().slice(0,10);
 document.getElementById('qStart').value=now+'T00:00:00';
 document.getElementById('qEnd').value=now+'T23:59:59';
}
async function runQuery(){if(!can('queryCard'))return;
 if(qBusy)return;if(!loaded)return alert('请先同步数据（需要会员树）');
 const acct=clean(document.getElementById('qAccount').value),startId=acct?norm(acct):norm('root');
 if(!members.has(startId))return alert(`未找到会员账号“${acct}”，请检查输入`);
 const s=qFmtInput(document.getElementById('qStart').value,false),e=qFmtInput(document.getElementById('qEnd').value,true);
 if(!s||!e)return alert('请填写完整的开始和结束时间');if(s>e)return alert('开始时间不能晚于结束时间');
 const box=document.getElementById('qResult'),btn=document.getElementById('qBtn');
 qBusy=true;btn.disabled=true;box.innerHTML='<div class="notice info">正在读取充值/提现记录…</div>';
 try{
  const token=await getToken();if(!token)throw new AuthError('没有找到后台的登录状态');
  const rcAll=await fetchAllRecords(RECHARGE_PATH,token,(n,t)=>{box.innerHTML=`<div class="notice info">读取充值记录 ${n}/${t}…</div>`});
  const wdAll=await fetchAllRecords(WITHDRAW_PATH,token,(n,t)=>{box.innerHTML=`<div class="notice info">读取提现记录 ${n}/${t}…</div>`});
  /* 子树（含本人）；留空则为全部会员（不含虚拟 root） */
  const ids=new Set();(function w(id){if(ids.has(id))return;ids.add(id);orderedKids(id).forEach(w)})(startId);
  ids.delete(norm('root'));
  const per=new Map();const row=id=>{let r=per.get(id);if(!r){r=members.get(id);per.set(id,r={account:r.account,name:r.name,rc:0,wd:0,reg:''});}return r};
  const n2=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
  let rc=0,wd=0,rcN=0,wdN=0,outside=0;
  rcAll.forEach(x=>{const amt=n2(x.rechargeAmountActual);if(!(amt>0))return;const t=n2(x.approvalTimeInt)>0?n2(x.approvalTimeInt):n2(x.rechargeTimeInt);if(!t)return;const ts=bjStr(t);if(ts<s||ts>e)return;
   const id=norm(String(x.memberId));if(!ids.has(id)){if(!members.has(id))outside++;return}row(id).rc+=amt;rc+=amt;rcN++});
  wdAll.forEach(x=>{if(String(x.reviewStatus)!=='3')return;const amt=n2(x.withdrawAmount);if(!(amt>0))return;const t=n2(x.approvalTimeInt)>0?n2(x.approvalTimeInt):n2(x.withdrawTimeInt);if(!t)return;const ts=bjStr(t);if(ts<s||ts>e)return;
   const id=norm(String(x.memberId));if(!ids.has(id)){if(!members.has(id))outside++;return}row(id).wd+=amt;wd+=amt;wdN++});
  let reg=0;ids.forEach(id=>{const m=members.get(id),rt=validMemberDateTime(m.registered);if(rt&&rt>=s&&rt<=e){reg++;row(id).reg=rt}});
  /* 明细：按树型先后顺序，只列有充值/提现/新注册的会员 */
  const list=[],seen=new Set();(function w(id){if(seen.has(id))return;seen.add(id);if(per.has(id))list.push(per.get(id));orderedKids(id).forEach(w)})(startId);
  const r2=v=>Math.round(v*100)/100,f=v=>r2(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const metric=(k,v,n)=>`<div class="proxy-metric"><div class="metric-label">${esc(k)}</div><div class="metric-value">${esc(v)}</div><div class="metric-note">${esc(n||'')}</div></div>`;
  const top=members.get(startId);
  box.innerHTML=`<div class="notice info">范围：${acct?esc(top.account)+'（'+esc(top.name||'未实名')+'）及其全部下级':'全部会员'}，共 ${ids.size} 人　时间：${esc(s)} ～ ${esc(e)}（北京时间）</div>
  <div class="proxy-metric-grid" style="margin-top:10px">${metric('累计充值',f(rc),`实际充值金额 · ${rcN} 笔`)}${metric('累计提现',f(wd),`审核通过 · ${wdN} 笔`)}${metric('充提差',f(rc-wd),'充值 − 提现')}${metric('注册人数',String(reg),'按会员表注册时间')}</div>
  <div class="footer-note" style="margin-top:8px">充值、提现按“到账/审核通过时间”归入时间段；会员注册时间来自${SYNC.time?'最近一次同步（'+esc(fmtTime(SYNC.time))+'）':'已同步的会员表'}，需要最新注册数据请先点“立即同步”。${outside?`另有 ${outside} 笔记录的会员不在会员树中，未计入。`:''}</div>
  <div class="proxy-table-wrap" style="margin-top:10px">${list.length?`<table class="proxy-table"><thead><tr><th>会员账号</th><th>姓名</th><th>充值</th><th>提现</th><th>充提差</th><th>注册时间</th></tr></thead><tbody>${list.map(x=>`<tr><td>${esc(x.account)}</td><td>${esc(x.name||'未实名')}</td><td>${f(x.rc)}</td><td>${f(x.wd)}</td><td>${f(x.rc-x.wd)}</td><td>${esc(x.reg||'—')}</td></tr>`).join('')}</tbody></table>`:'<div class="proxy-no-data">该时间段内没有充值、提现或新注册。</div>'}</div>`;
 }catch(err){box.innerHTML=`<div class="notice">⚠️ ${err instanceof AuthError?'后台登录已失效或未登录：请先打开后台页面登录后再查询。':'查询失败：'+esc(err.message)}</div>`}
 qBusy=false;btn.disabled=false;
}
initQuery();
document.getElementById('qBtn').addEventListener('click',runQuery);

/* ===== 登录锁：admin 可用全部功能；chensimin 只能同步数据、查询代理详情 =====
   说明：这是前端“门锁”，能挡住日常误用，不是真正的安全措施（扩展文件在你电脑上，懂技术的人可以绕过）。 */
const LOCK_USERS={admin:{h:'fb5df83d770ebd07abfd8ae29ce169656b3004e4e370a4812a9f139749dbf414',role:'admin'},chensimin:{h:'f8950a9db7449778b4b7c09248dd03e59740b7beb56bc715d1ad84611c90f002',role:'limited'}};
async function lockHash(u,p){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('hongtu-lock|'+u+'|'+p));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function unlock(u){
 ROLE=LOCK_USERS[u].role;document.body.classList.add('unlocked');document.body.classList.toggle('role-limited',ROLE!=='admin');
 const w=document.getElementById('whoami');if(w)w.textContent='👤 '+u+(ROLE==='admin'?'（管理员）':'（受限：同步/查询'+(PERM_MODS.filter(([k])=>PERM[k]===true).length?' + 已开放模块':'')+'）');

 applyPerms();
 {const pb=document.querySelector('.rail-item[data-view="proxy"]'),ob=document.querySelector('.rail-item[data-view="overviewCard"]');if(can('overviewCard'))switchModule('overviewCard',ob);else if(ROLE!=='admin')switchModule('proxy',pb)}
 try{refreshBkBar()}catch(e){}
}
(async function(){
 document.getElementById('logoutBtn').addEventListener('click',()=>{try{sessionStorage.removeItem('hongtu_auth')}catch(e){}location.reload()});
 try{const s=JSON.parse(sessionStorage.getItem('hongtu_auth')||'null');if(s&&LOCK_USERS[s.u]&&s.t===await lockHash('session',LOCK_USERS[s.u].h)){unlock(s.u);return}}catch(e){}
 const form=document.getElementById('lockForm'),err=document.getElementById('lockErr');
 form.addEventListener('submit',async e=>{e.preventDefault();err.textContent='';
  const u=clean(document.getElementById('lockUser').value),p=document.getElementById('lockPass').value;
  const rec=LOCK_USERS[u];
  if(!rec||await lockHash(u,p)!==rec.h){await new Promise(r=>setTimeout(r,700));err.textContent='账号或密码不正确';document.getElementById('lockPass').value='';return}
  try{sessionStorage.setItem('hongtu_auth',JSON.stringify({u,t:await lockHash('session',rec.h)}))}catch(x){}
  document.getElementById('lockPass').value='';unlock(u)});
 setTimeout(()=>document.getElementById('lockUser').focus(),0);
})();

/* 手动切换会员有效性：点“有效/无效”设为手动；点当前已选中的（手动状态下）恢复自动判断；设成与自动结果相同的值时也恢复自动 */
function setMemberValid(account,mode){
 if(!isAdmin())return;
 const m=members.get(norm(account));if(!m)return;
 if(isExpActive(m)){if(mode==='valid')return;expToggle(account);return}
 const want=mode==='valid',manual=typeof m.validOverride==='boolean',eff=isValidMember(m);
 if(manual&&eff===want)m.validOverride=undefined;
 else if(want===autoValid(m))m.validOverride=undefined;
 else m.validOverride=want;
 _lvCache=null;try{ledgerManual(norm(account))}catch(e){}saveMembers();renderDetail();
}

document.addEventListener('change',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.perm&&isAdmin()){PERM[t.dataset.perm]=t.checked;savePerm()}});

/* ===== 鸿途喜报生成器 ===== */
const CG_LEVELS={1:{name:'一星',store:'黄金店铺',money:38},2:{name:'二星',store:'铂金店铺',money:58},3:{name:'三星',store:'钻石店铺',money:88},4:{name:'四星',store:'皇冠店铺',money:128},5:{name:'五星',store:'尊享店铺',money:188}};
function cgMakeText(){const id=clean(document.getElementById('cgMemberId').value);const m=members.get(norm(id));if(!loaded||!m)return {error:!loaded?'请先同步会员数据。':'没有找到该会员ID，请检查账号或先同步最新会员数据。'};const invite=clean(m.newInviteCode);if(!invite)return {error:'该会员的“新邀请码”为空。请确认后台会员导出包含第16列“新邀请码”，然后重新同步。'};const parent=members.get(norm(m.parentRaw));if(!parent)return {error:'已找到新人，但没有找到其直属推荐人资料。请检查会员上下级数据是否完整。'};const parentInvite=clean(parent.newInviteCode);if(!parentInvite)return {error:'已找到推荐人 '+parent.account+'，但其“新邀请码”为空，请重新同步完整会员数据。'};const lv=CG_LEVELS[Number(document.getElementById('cgLevel').value)]||CG_LEVELS[1];return {id,a:invite.slice(0,2),b:parentInvite.slice(0,2),lv,text:`💰 💰 【财源广进 · 盛大开业】 💰 💰\n\n恭喜新晋掘金人【${invite.slice(0,2)}*】！\n在推荐人【${parentInvite.slice(0,2)}*】的鼎力协助下，\n【${lv.name}】${lv.store}正式开张大吉！ 👏👏\n\n💎 双喜临门，福利拉满：\n▪ 推荐人喜提伯乐金：$${lv.money}\n▪ 新伙伴喜提开门红：$${lv.money}\n\n🚀 跨境出海正当时，日进斗金不是梦！祝新店生意红红火火！\n\n✨ 鸿途跨境 · 共享财富红利，共创美好生活 ✨`};}
function cgRender(){const r=cgMakeText(),st=document.getElementById('cgStatus');if(r.error){st.textContent=r.error;return null;}const ps=document.querySelectorAll('#cgPreview>p');ps[0].innerHTML='恭喜新晋掘金人 <b>【'+r.a+'*】</b>！';ps[1].innerHTML='在推荐人 <b>【'+r.b+'*】</b> 的鼎力协助下，';ps[2].innerHTML='<strong class="cg-level">【'+r.lv.name+'】</strong> '+r.lv.store+'正式开张大吉！ 👏👏';document.getElementById('cgRefReward').textContent='$'+r.lv.money;document.getElementById('cgNewReward').textContent='$'+r.lv.money;st.textContent='已匹配新人 '+r.id+' 及其直属推荐人，可复制喜报。';return r;}
async function cgCopy(){const r=cgRender();if(!r)return;try{await navigator.clipboard.writeText(r.text);document.getElementById('cgStatus').textContent='喜报已生成并复制成功！';}catch(e){const ta=document.createElement('textarea');ta.value=r.text;document.body.appendChild(ta);ta.select();const ok=document.execCommand('copy');ta.remove();document.getElementById('cgStatus').textContent=ok?'喜报已复制成功！':'浏览器未允许自动复制，请手动复制。';}}
document.getElementById('cgGenerate').addEventListener('click',cgCopy);document.getElementById('cgCopy').addEventListener('click',cgCopy);document.getElementById('cgClear').addEventListener('click',()=>{document.getElementById('cgMemberId').value='';document.getElementById('cgStatus').textContent='已清空，请输入新的会员ID。'});
document.getElementById('cgMemberId').addEventListener('keydown',e=>{if(e.key==='Enter')cgCopy();});

document.getElementById('permModal').addEventListener('click',e=>{if(e.target.id==='permModal')closePerm()});
