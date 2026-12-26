/* 逐单确认收货：输入一个账号 → 读取其整棵子树 → 在后台“待确认收货”订单里找出这些会员店铺的订单，
   随机排序后依次确认，每隔一段（用户设定的区间内随机）确认 1 单。
   只用浏览器里已登录的令牌；掉线 / 断网 / 同步中自动挂起，恢复后继续；任务状态保存在本机。仅 admin 可用。 */
const CR_KEY='hongtu_crtask_v2',CR_LIST='/api/mall/orders/list',CR_SET='/api/mall/orders/status';
let CR=null,crBusy=false,crWhy='',crQ=null,CRQC=null;const CR_RESCAN=600000;/* 队列缓存：读一次后连续确认，最多隔 10 分钟重新读一次 */
function crLoad(){try{CR=JSON.parse(localStorage.getItem(CR_KEY)||'null')}catch(e){CR=null}}
function crSave(){try{if(CR)localStorage.setItem(CR_KEY,JSON.stringify(CR));else localStorage.removeItem(CR_KEY)}catch(e){}}
function crLog(t){if(!CR)return;CR.log=CR.log||[];CR.log.unshift(new Date().toLocaleTimeString('zh-CN',{hour12:false})+'  '+t);CR.log.length=Math.min(CR.log.length,100);crSave()}
function crGap(){return (CR.ivMin+Math.random()*(CR.ivMax-CR.ivMin))*1000}
function crFmt(s){s=Math.round(s);return s<90?s+' 秒':s<5400?Math.round(s/60)+' 分钟':(s/3600).toFixed(1)+' 小时'}
function crTime(ms){if(!ms)return '—';const d=new Date(ms),p=n=>String(n).padStart(2,'0');return `${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`}
function crIds(root){root=norm(String(root||'').trim());if(!root||!members.has(root)||root==='ROOT')return null;return new Set([root,...subIds(root)].map(String))}
function crInWindow(){if(CR.hf==null||CR.ht==null||CR.hf===CR.ht)return true;const h=new Date().getHours();return CR.hf<CR.ht?(h>=CR.hf&&h<CR.ht):(h>=CR.hf||h<CR.ht)}
const crTO=(p,ms,msg)=>Promise.race([p,new Promise((_,rj)=>setTimeout(()=>{const e=new Error(msg);e.transient=true;rj(e)},ms))]);
async function crHeaders(json){const token=await crTO(getToken(),10000,'读取登录状态超时');if(!token)throw new AuthError('没有找到已登录的后台令牌');
 let uid='';try{uid=String(JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).ID||'')}catch(e){}
 const rnd=Array.from({length:19},()=>'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[Math.floor(Math.random()*62)]).join('');
 const h={'accept':'application/json, text/plain, */*','language':'zh-CN','x-token':token,'a_time':String(Math.floor(Date.now()/1000)),'a_random':rnd};if(json)h['content-type']='application/json';if(uid)h['x-user-id']=uid;return h}
async function crCall(url,opt){const r=await fetch(BASE+url,opt);if(r.status===401)throw new AuthError();
 let j=null,txt='';try{txt=await r.text();j=JSON.parse(txt)}catch(e){}
 if(j&&isAuthJson(j))throw new AuthError(j.msg);if(!r.ok){const e=new Error('HTTP '+r.status+(txt?'：'+txt.slice(0,120):''));e.transient=r.status===429||r.status>=500||r.status===408;throw e}if(!j){const ct=(r.headers&&r.headers.get&&r.headers.get('content-type'))||'';const e=new Error(`返回内容无法识别（HTTP ${r.status}，${ct||'无类型'}，${txt?'开头：'+txt.slice(0,80).replace(/\s+/g,' '):'内容为空'}）。可能是后台登录已过期、被后台拦截或暂时不可用：请先在浏览器里打开后台，确认还能正常刷新订单列表，再点“测速诊断”`);e.transient=true;e.empty=!txt;throw e}
 if(j.code!==0&&j.code!==undefined)throw new Error(j.msg||('接口返回 code='+j.code));return j}
/* 读出全部“待确认收货”订单（status=5）：先读第 1 页确定每页实际条数和总数，其余页并发读取；每次请求有超时，过程有进度提示 */
let CRPROG='';
async function crTimed(url,ms){const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),ms||20000);try{const h=await crHeaders(false);return await crCall(url,{method:'GET',headers:h,credentials:'include',signal:ac.signal})}catch(e){if(e&&e.name==='AbortError'){const x=new Error('读取订单列表超时（'+Math.round((ms||20000)/1000)+' 秒无响应）');x.transient=true;throw x}throw e}finally{clearTimeout(tm)}}
let CRSIZE=100;/* 每页条数：默认 100，后台读不出来就依次退到 50/20/10，并记住能用的那个 */
/* 同一时刻只允许一份“读取订单”在进行（预览、定时任务共用同一份结果和进度）；页面按顺序一页一页读，
   后台对并发请求会回空内容，所以不并发；单页失败会退避重试几次，整份读取失败时立刻停手，不留后台残余请求 */
let CRSCAN=null;
const crSleep=ms=>new Promise(r=>setTimeout(r,ms));
function crFetchAll(onProg){if(CRSCAN){if(onProg)CRSCAN.cbs.push(onProg);return CRSCAN.p}
 const sc=CRSCAN={cbs:onProg?[onProg]:[]};
 sc.p=(async()=>{try{return await crFetchAll_(m=>{CRPROG=m;sc.cbs.forEach(f=>{try{f(m)}catch(e){}})})}finally{CRSCAN=null;CRPROG=''}})();return sc.p}
async function crPage(url){let last=null;for(let k=0;k<4;k++){try{return await crTimed(url)}catch(e){last=e;if(e instanceof AuthError||!(e.transient||e instanceof TypeError))throw e;await crSleep([1000,2500,5000][k]||0)}}throw last}
async function crFetchAll_(prog0){let size=CRSIZE,base=`${CR_LIST}?pageSize=${size}&status=5&page=`;const seen=new Map();
 const take=j=>{const d=(j&&j.data)||{},L=Array.isArray(d.list)?d.list:[];L.forEach(o=>{if(o&&o.orderNo&&!seen.has(o.orderNo))seen.set(o.orderNo,o)});return {L,total:Number(d.total)||0}};
 const t0=Date.now();let first,lastErr=null;const sizes=[size,...[100,50,20,10].filter(x=>x!==size)];
 for(const sz of sizes){size=sz;base=`${CR_LIST}?pageSize=${size}&status=5&page=`;try{first=take(await crPage(base+1))}catch(e){lastErr=e;if(e instanceof AuthError)throw e;continue}CRSIZE=sz;break}
 if(!first)throw lastErr||new Error('读取订单列表失败');
 const eff=first.L.length||size,total=first.total,pages=Math.min(400,Math.max(1,Math.ceil(total/eff)));
 const prog=p=>prog0(`已读取 ${Math.min(p,pages)}/${pages} 页（共约 ${total} 单，每页 ${eff} 条，用时 ${((Date.now()-t0)/1000).toFixed(1)} 秒）`);prog(1);
 for(let p=2;p<=pages;p++){await crSleep(150);const r=take(await crPage(base+p));if(!r.L.length)break;prog(p)}
 return [...seen.values()]}
const crKey=o=>Number(o.incomeAt)||Number(o.shippedAt)||Number(o.createdAt)||0;
/* 排队顺序：筛出的订单随机排序，再从上往下依次确认。每个订单第一次出现时抽一个随机数并记住（rk），
   这样每次重新扫描后顺序保持稳定，新出现的订单随机插入队伍；已不在待确认列表里的订单会从 rk 里清掉 */
async function crQueue(ids,bad,rk,onProg){const all=await crFetchAll(onProg);bad=bad||{};rk=rk||{};
 const q=all.filter(o=>o&&o.status===5&&!o.deletedAt&&ids.has(String(o.shopUserId))&&!bad[o.orderNo]);
 const seen=new Set(q.map(o=>o.orderNo));Object.keys(rk).forEach(k=>{if(!seen.has(k))delete rk[k]});q.forEach(o=>{if(rk[o.orderNo]==null)rk[o.orderNo]=Math.random()});
 q.sort((a,b)=>rk[a.orderNo]-rk[b.orderNo]);return {q,scanned:all.length}}
async function crConfirmOne(o){const h=await crHeaders(true),ac=new AbortController(),tm=setTimeout(()=>ac.abort(),20000);try{return await crCall(CR_SET,{method:'PUT',headers:h,credentials:'include',signal:ac.signal,body:JSON.stringify({orderNo:o.orderNo,status:3})})}catch(e){if(e&&e.name==='AbortError'){const x=new Error('确认收货请求超时（20 秒无响应）');x.transient=true;x.unknown=true;throw x}throw e}finally{clearTimeout(tm)}}
function crReadParams(){const root=document.getElementById('crRoot').value.trim(),ids=crIds(root);if(!ids)return {err:'请输入会员表里存在的账号（请先同步会员数据）'};
 const u=document.getElementById('crIvUnit').value==='m'?60:1;let a=+document.getElementById('crIvMin').value,b=+document.getElementById('crIvMax').value;if(!(a>0)||!(b>0))return {err:'请填写有效的时间间隔'};if(a>b)[a,b]=[b,a];
 const ivMin=Math.max(5,a*u),ivMax=Math.max(ivMin,b*u),hfv=document.getElementById('crHF').value,htv=document.getElementById('crHT').value;
 const rs=Math.max(1,Math.min(120,+document.getElementById('crRescan').value||5));
 return {root:norm(root),ids,ivMin,ivMax,rescan:rs*60000,hf:hfv===''?null:+hfv,ht:htv===''?null:+htv}}
function crTable(q,n){return `<div class="proxy-table-wrap" style="max-height:260px;overflow:auto"><table class="proxy-table"><thead><tr><th>订单号</th><th>店主账号</th><th>商品</th><th>金额</th><th>发货时间</th><th>待确认时间</th></tr></thead><tbody>${q.slice(0,n).map(o=>`<tr><td>${esc(o.orderNo)}</td><td>${esc(o.shopUserId)}</td><td>${esc(String(o.productName||'').slice(0,18))}</td><td>${esc(o.totalPrice)}</td><td>${crTime(o.shippedAt)}</td><td>${crTime(o.incomeAt)}</td></tr>`).join('')}</tbody></table></div>`}
async function crPreview(){if(!isAdmin())return;const box=document.getElementById('crPrev'),p=crReadParams();if(p.err){box.innerHTML=`<span style="color:#dc2626">${esc(p.err)}</span>`;return}
 box.textContent='正在读取后台待确认收货订单…';
 try{const r=await crQueue(p.ids,null,{},m=>{box.textContent='正在读取后台待确认收货订单… '+m});crQ=r.q;box.innerHTML=`账号 <b>${esc(p.root)}</b> 及子树共 <b>${p.ids.size}</b> 个账号；后台待确认收货订单共 ${r.scanned} 单，其中属于这些账号的 <b>${r.q.length}</b> 单（随机排序后的示意顺序，只列前 50 单；正式开始后会重新随机）。`+(r.q.length?crTable(r.q,50):'')}
 catch(e){box.innerHTML=`<span style="color:#dc2626">读取失败：${esc(e.message||e)}</span>`}}
function crStart(){if(!isAdmin())return;if(CR&&CR.status!=='stopped'){showToast('已有任务，请先终止');return}
 const p=crReadParams();if(p.err){showToast(p.err);return}
 const ivTxt=p.ivMin===p.ivMax?crFmt(p.ivMin):crFmt(p.ivMin)+'~'+crFmt(p.ivMax),win=p.hf!=null&&p.ht!=null&&p.hf!==p.ht?`，仅在 ${p.hf}:00～${p.ht}:00 之间执行`:'';
 if(!confirm(`确认对 ${p.root} 及其子树（${p.ids.size} 个账号）开始“逐单确认收货”？\n\n每次确认 1 单（最早待确认的优先），间隔 ${ivTxt} 内随机${win}。\n每 ${Math.round(p.rescan/60000)} 分钟重新读取一次待确认订单。\n没有待确认订单时会待命，有新订单自动继续。\n确认收货后无法撤回。`))return;
 CR={root:p.root,ivMin:p.ivMin,ivMax:p.ivMax,rescan:p.rescan,hf:p.hf,ht:p.ht,status:'running',done:0,failed:[],bad:{},queue:null,scanned:0,nextAt:Date.now()+1500,startedAt:Date.now(),last:'',log:[]};
 crLog(`任务开始：${p.root} 及子树 ${p.ids.size} 个账号，间隔 ${ivTxt}${win}`);crSave();crRender()}
function crPause(){if(CR&&CR.status==='running'){CR.status='paused-user';crLog('手动暂停');crSave();crRender()}}
function crResume(){if(CR&&CR.status==='paused-user'){CR.status='running';CR.nextAt=Date.now()+1000;crLog('继续');crSave();crRender()}}
function crStop(){if(!CR)return;if(CR.status!=='stopped'){if(!confirm('确定终止任务？'))return;CR.status='stopped';crLog('手动终止');crSave();crRender()}else{CR=null;crSave();crRender()}}
function crRetryFailed(){if(!CR||CR.status==='running')return;CR.bad={};CR.failed=[];CR.status='running';CR.nextAt=Date.now()+1000;crLog('已清除失败标记，重新尝试');crSave();crRender()}
let crGen=0,crBusySince=0;
/* 多个插件窗口同时开着时，只让其中一个窗口执行任务（浏览器级互斥锁，窗口关闭自动释放），其余窗口只看进度，避免重复读取、重复确认 */
let CRLEAD=!(typeof navigator!=='undefined'&&navigator.locks);
async function crTick(){
 if(!CRLEAD)return;
 if(!isAdmin()||!document.body.classList.contains('unlocked'))return;if(!crBusy)crLoad();if(!CR)return;
 /* 看门狗：上一次操作超过 2 分钟还没结束（请求挂死等），强制放弃它，继续下一轮 */
 if(crBusy){if(Date.now()-crBusySince>120000){crGen++;crBusy=false;if(CR){crLog('⚠ 上一次操作卡住超过 2 分钟，已自动重置，继续');CRQC=null;CR.nextAt=Date.now()+3000;crSave()}}else return}
 if(CR.status!=='running'&&CR.status!=='paused-auto')return;CR.hb=Date.now();
 const block=!navigator.onLine?'网络已断开':syncing?'插件正在同步数据':!loaded?'数据尚未加载':'';
 if(block){if(CR.status==='running'){CR.status='paused-auto';crLog('已挂起：'+block);crSave()}crWhy=block;return}
 if(CR.status==='paused-auto'){if(Date.now()<(CR.retryAt||0))return;CR.status='running';CR.nextAt=Math.min(CR.nextAt,Date.now()+1000);crLog('条件恢复，继续执行');crSave()}
 if(Date.now()<CR.nextAt)return;if(!crInWindow()){crWhy='不在执行时段内';return}crWhy='';
 const ids=crIds(CR.root);if(!ids){CR.status='paused-auto';CR.retryAt=Date.now()+30000;crWhy='会员表里找不到起始账号';return}
 const gen=++crGen;crBusy=true;crBusySince=Date.now();let o=null,L=null;
 try{CR.rk=CR.rk||{};CR.bad=CR.bad||{};CR.tries=CR.tries||{};
  if(!CRQC||CRQC.root!==CR.root||!CRQC.list.length||Date.now()-CRQC.at>(CR.rescan||CR_RESCAN)){const r=await crQueue(ids,CR.bad,CR.rk);if(gen!==crGen)return;CR.scanned=r.scanned;CRQC={root:CR.root,at:Date.now(),list:r.q}}
  L=CRQC.list;CR.queue=L.length;CR.head=L[0]?{no:L[0].orderNo,t:crKey(L[0])}:null;
  if(!L.length){CR.nextAt=Date.now()+Math.min(600,Math.max(60,CR.ivMin))*1000;CR.idle=true;CR.fails=0}
  else{CR.idle=false;o=L[0];CR._cur=o.orderNo;await crConfirmOne(o);if(gen!==crGen)return;L.shift();CR._cur='';CR.done++;CR.fails=0;CR.queue=L.length;CR.head=L[0]?{no:L[0].orderNo,t:crKey(L[0])}:null;CR.last=`${o.orderNo}（店主 ${o.shopUserId}，待确认 ${crTime(crKey(o))}）`;delete CR.rk[o.orderNo];delete CR.tries[o.orderNo];CR.nextAt=Date.now()+crGap();crWhy='';crLog(`✓ 已确认 ${o.orderNo}（店主 ${o.shopUserId}，${String(o.productName||'').slice(0,12)}），队列剩 ${CR.queue} 单，下一单约 ${crFmt((CR.nextAt-Date.now())/1000)} 后`)}}
 catch(e){
  if(gen!==crGen)return;
  if(e instanceof AuthError){CRQC=null;CR.status='paused-auto';CR.retryAt=Date.now()+20000;crWhy='后台登录失效，等待重新登录';crLog('已挂起：'+crWhy+'，恢复后自动继续')}
  else if(e instanceof TypeError||e.transient){
   /* 临时性故障（断网、超时、429、5xx）：订单留在队列里，指数退避后重试，不算失败 */
   CR.fails=(CR.fails||0)+1;CR._cur='';const wait=Math.min(600,15*Math.pow(2,CR.fails-1));
   if(e.unknown&&o){/* 请求超时但可能已经成功：下次重读列表时，已确认的会自动消失 */CRQC=null}
   if(CR.fails>=5){CR.status='paused-auto';CR.retryAt=Date.now()+180000;CR.fails=0;CRQC=null;crWhy='连续出错，3 分钟后自动重试';crLog(`已挂起：连续出错（${e.message}），3 分钟后自动重试`)}
   else{CR.nextAt=Date.now()+wait*1000;crLog(`⚠ 临时出错：${e.message}；${wait} 秒后重试（订单保留在队列里）`)}}
  else{/* 后台明确拒绝这个订单：试 2 次，仍不行就跳过，不再卡住后面的订单 */
   const no=CR._cur;CR._cur='';CR.fails=0;if(no){CR.tries[no]=(CR.tries[no]||0)+1;if(CR.tries[no]>=2){CR.bad[no]=1;CR.failed.push({no,msg:String(e.message||e)});if(L)L.splice(L.findIndex(x=>x.orderNo===no),1);CR.queue=L?L.length:CR.queue}}
   else CR.failed.push({no:'',msg:String(e.message||e)});
   CR.nextAt=Date.now()+Math.min(30,crGap()/1000)*1000;crLog(`✗ ${no?no+' ':''}被拒绝：${e.message}${no&&CR.tries[no]<2?'（稍后再试 1 次）':'（已跳过）'}`)}}
 finally{if(gen===crGen){crBusy=false;crSave();crRender()}}}
function crRender(){const el=document.getElementById('crStatus');if(!el)return;if(!crBusy)crLoad();
 if(!CR){el.innerHTML='<span style="color:var(--muted)">当前没有任务。</span>';return}
 const st={running:CR.idle?'待命（暂无待确认订单，定时重新扫描）':'运行中','paused-auto':'已挂起（自动，条件恢复后继续）','paused-user':'已手动暂停',stopped:'已终止'}[CR.status]||CR.status;
 const left=CR.status==='running'?Math.max(0,Math.ceil((CR.nextAt-Date.now())/1000)):0;
 el.innerHTML=`<div style="margin-bottom:8px"><b>${esc(CR.root)}</b> 及子树 · 状态：<b>${st}</b>${!CRLEAD&&CR.status!=='stopped'?' · <span style="color:#d97706">⚠ 任务正在另一个插件窗口里运行，本窗口只显示进度（关掉那个窗口后，本窗口会自动接手）</span>':''}${crBusy&&CRPROG?' · 正在读取订单：'+esc(CRPROG):''}${crWhy&&CR.status!=='stopped'?'（'+esc(crWhy)+'）':''}</div>
 <div style="margin:8px 0;font-size:13px">已确认 <b style="color:#16a34a">${CR.done}</b> 单 · 失败 <b style="color:#dc2626">${CR.failed.length}</b> · 队列剩余 ${CR.queue==null?'—':CR.queue} 单${CR.head?`（下一单：${esc(CR.head.no)}）`:''}${CR.status==='running'?` · 下一次 ${crFmt(left)} 后`:''}${CR.last?`<br>上一单：${esc(CR.last)}`:''}${CR.hb&&CR.status==='running'?`<br><span style="color:var(--muted)">最近一次运行检查：${Math.max(0,Math.round((Date.now()-CR.hb)/1000))} 秒前</span>`:''}</div>
 <div class="toolbar" style="gap:8px">${CR.status==='running'?'<button class="btn-ghost" data-on-click="crPause()">⏸ 暂停</button>':''}${CR.status==='paused-user'?'<button class="btn-blue" data-on-click="crResume()">▶ 继续</button>':''}${CR.failed.length&&CR.status!=='running'?'<button class="btn-ghost" data-on-click="crRetryFailed()">🔁 重试失败项</button>':''}<button class="btn-ghost" data-on-click="crStop()">${CR.status==='stopped'?'清除任务记录':'⏹ 终止'}</button></div>
 ${CR.failed.length?'<div style="margin-top:8px;font-size:12px;color:#dc2626">最近失败：'+esc(CR.failed.slice(-3).map(f=>(f.no?f.no+'：':'')+f.msg).join('；'))+'</div>':''}
 <div class="cr-log">${(CR.log||[]).map(esc).join('<br>')}</div>`}
async function crTest(){if(!isAdmin())return;const out=document.getElementById('crTestOut'),p=crReadParams();if(p.err){out.textContent=p.err;return}
 out.textContent='读取订单中…';let r;try{r=await crQueue(p.ids,null,{})}catch(e){out.textContent='读取失败：'+(e.message||e);return}
 if(!r.q.length){out.textContent='这个账号子树下目前没有待确认收货的订单。';return}const o=r.q[0];
 if(!confirm(`将真实确认收货 1 单：\n订单 ${o.orderNo}\n店主 ${o.shopUserId}\n待确认时间 ${crTime(crKey(o))}\n\n确认收货后无法撤回，继续？`)){out.textContent='已取消';return}
 out.textContent='提交中…';try{const j=await crConfirmOne(o);out.textContent='成功：'+JSON.stringify(j).slice(0,300)}catch(e){out.textContent='失败：'+(e.message||e)}}
crLoad();
/* 节拍：优先用独立线程里的计时器（不被浏览器后台降速）；失败就退回普通定时器。页面重新可见时立刻补一拍 */
function crBeat(){crTick().catch(e=>{crBusy=false});const c=document.getElementById('crCard');if(c&&c.classList.contains('active-module')&&!document.hidden)crRender()}
document.addEventListener('DOMContentLoaded',()=>{if(navigator.locks)navigator.locks.request('hongtu_cr_leader',{mode:'exclusive'},()=>{CRLEAD=true;crBeat();return new Promise(()=>{})}).catch(()=>{CRLEAD=true});let ok=false;try{const w=new Worker('crtimer.js');w.onmessage=crBeat;w.onerror=()=>{};ok=true}catch(e){}
 setInterval(()=>{if(!ok||document.hidden===false&&Date.now()-(CR&&CR.hb||0)>5000)crBeat()},ok?5000:1000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)crBeat()})});

/* 测速诊断（只读）：看后台列表接口的响应速度、每页能读多少条、是否支持按店主筛选 */
async function crDiag(){const out=document.getElementById('crTestOut');out.textContent='诊断中…';const L=[],root=norm((document.getElementById('crRoot').value||'').trim());
 const show=()=>{out.innerHTML=L.map(esc).join('<br>')};
 const one=async(label,q)=>{const t=Date.now();try{const j=await crTimed(`${CR_LIST}?${q}`,25000),d=j.data||{};L.push(`${label}：${((Date.now()-t)/1000).toFixed(1)} 秒，返回 ${Array.isArray(d.list)?d.list.length:'?'} 条，total=${d.total}`)}catch(e){L.push(`${label}：失败，${((Date.now()-t)/1000).toFixed(1)} 秒（${e.message||e}）`)}show()};
 for(const s of [10,50,100,200])await one(`pageSize=${s}`,`page=1&pageSize=${s}&status=5`);
 if(/^\d+$/.test(root)){await one(`加 shopUserId=${root}`,`page=1&pageSize=10&status=5&shopUserId=${root}`);await one(`加 userId=${root}`,`page=1&pageSize=10&status=5&userId=${root}`)}
 L.push('诊断结束。');show()}
