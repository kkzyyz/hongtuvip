/* ===== 阶段一扩展：自动备份 / 总览 / 店群汇总 / 预警清单 =====
   与 app.js 共用同一全局作用域（members、ship、planCalc、effPlan、SYNC 等）。*/

/* ---------- 1. 自动备份 ---------- */
const BK_META='hongtu_bk_meta',BK_KEEP=7;
function bkMeta(){try{return JSON.parse(localStorage.getItem(BK_META)||'{}')}catch(e){return {}}}
function bkSetMeta(o){try{localStorage.setItem(BK_META,JSON.stringify(Object.assign(bkMeta(),o)))}catch(e){}}
function bkDB(){return new Promise((res,rej)=>{const r=indexedDB.open('hongtu_ext_fs',1);r.onupgradeneeded=()=>r.result.createObjectStore('h');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function bkGetHandle(){try{const d=await bkDB();return await new Promise(res=>{const q=d.transaction('h').objectStore('h').get('dir');q.onsuccess=()=>res(q.result||null);q.onerror=()=>res(null)})}catch(e){return null}}
async function bkPutHandle(h){const d=await bkDB();return new Promise((res,rej)=>{const t=d.transaction('h','readwrite');if(h)t.objectStore('h').put(h,'dir');else t.objectStore('h').delete('dir');t.oncomplete=res;t.onerror=()=>rej(t.error)})}
async function bkPerm(h,ask){try{let p=await h.queryPermission({mode:'readwrite'});if(p!=='granted'&&ask)p=await h.requestPermission({mode:'readwrite'});return p==='granted'}catch(e){return false}}
async function bkRun(manual){const h=await bkGetHandle();if(!h)return {ok:false,err:'还没有设置备份文件夹'};
 try{
  if(!(await bkPerm(h,manual))){bkSetMeta({auth:true});return {ok:false,err:'需要重新授权备份文件夹',auth:true}}
  const d=new Date(),name=`hongtu-backup_${todayStr()}_${pad2(d.getHours())}${pad2(d.getMinutes())}.json`;
  const fh=await h.getFileHandle(name,{create:true}),w=await fh.createWritable();await w.write(JSON.stringify(buildBackup()));await w.close();
  const names=[];for await(const [n,e] of h.entries())if(e.kind==='file'&&/^hongtu-backup_.*\.json$/.test(n))names.push(n);
  names.sort().reverse();for(const n of names.slice(BK_KEEP))try{await h.removeEntry(n)}catch(e){}
  bkSetMeta({t:Date.now(),name,err:'',auth:false});return {ok:true,name}
 }catch(e){bkSetMeta({err:String(e&&e.message||e)});return {ok:false,err:String(e&&e.message||e)}}}
async function bkPick(){if(!isAdmin())return;if(!window.showDirectoryPicker)return alert('当前浏览器不支持选择文件夹');
 let h;try{h=await window.showDirectoryPicker({id:'hongtu-bk',mode:'readwrite'})}catch(e){return}
 await bkPutHandle(h);const r=await bkRun(true);bkSetMeta({dismiss:0});await bkRender();refreshBkBar();showToast(r.ok?'已备份：'+r.name:'备份失败：'+r.err)}
async function bkNow(){if(!isAdmin())return;const r=await bkRun(true);if(!r.ok&&r.err==='还没有设置备份文件夹'){return bkPick()}await bkRender();refreshBkBar();showToast(r.ok?'已备份：'+r.name:'备份失败：'+r.err)}
async function bkOff(){if(!isAdmin())return;if(!confirm('关闭自动备份？（已生成的备份文件不会被删除）'))return;await bkPutHandle(null);bkSetMeta({t:0,name:'',err:'',auth:false});await bkRender();refreshBkBar()}
async function bkRender(){const h=await bkGetHandle(),m=bkMeta(),el=document.getElementById('bkInfo');if(!el)return;
 const ok=h?await bkPerm(h,false):false;
 el.innerHTML=h?`<div>备份文件夹：<b>${esc(h.name)}</b>　${ok?'<span style="color:#15803d">已授权</span>':'<span style="color:#b45309">需要重新授权（点“立即备份”即可）</span>'}</div>
 <div>最近一次自动/手动备份到文件夹：${m.t?esc(fmtTime(m.t))+'　'+esc(m.name||''):'尚无'}</div>${m.err?`<div style="color:#b91c1c">最近一次失败：${esc(m.err)}</div>`:''}
 <div style="color:#64748b">每天第一次同步成功后自动备份一次，只保留最近 ${BK_KEEP} 份，更早的自动删除。</div>`:'<div>还没有设置备份文件夹。点“选择备份文件夹”后，每天第一次同步成功会自动备份一份（只保留最近 '+BK_KEEP+' 份）。</div>'}
function openBk(){if(!isAdmin())return;document.getElementById('bkModal').style.display='flex';bkRender()}
function closeBk(){document.getElementById('bkModal').style.display='none'}
async function refreshBkBar(){const bar=document.getElementById('bkBar');if(!bar)return;
 if(!isAdmin()||!loaded||members.size<2){bar.style.display='none';return}
 const h=await bkGetHandle(),m=bkMeta(),last=Math.max(m.t||0,m.m||0),old=!last||Date.now()-last>7*864e5;
 let msg='',btn='';
 if(!h){if(old){msg='还没有设置自动备份：有效会员台账、规划修改记录等一旦丢失无法重建，建议现在设置。';btn='<button class="btn-blue" data-on-click="openBk()">设置自动备份</button>'}}
 else{const ok=await bkPerm(h,false);if(!ok){msg='自动备份需要重新授权（重新打开浏览器后需要点一次）。';btn='<button class="btn-blue" data-on-click="bkNow()">授权并立即备份</button>'}
  else if(!m.t||Date.now()-m.t>2*864e5){msg='已经超过 2 天没有备份了，同步成功后会自动备份。';btn='<button class="btn-ghost" data-on-click="bkNow()">立即备份</button>'}}
 if(!msg){bar.style.display='none';return}
 bar.style.display='';bar.innerHTML=`<span>⚠ ${esc(msg)}</span>${btn}`}

/* ---------- 同步后的扩展动作 ---------- */
const numOf=v=>{const n=Number(String(v??'').replace(/,/g,''));return Number.isFinite(n)?n:0};
/* 余额 / 累计提现 的同步间快照对比，记录“大额提现”“余额大降”事件（保留 45 天） */
function recordEvents(){const t=todayStr(),snap=SYNC.snap,ns={};let evs=SYNC.evs=SYNC.evs||[];
 members.forEach((m,id)=>{if(id==='ROOT')return;const b=numOf(m.balance),w=Number(m.withdraw)||0;ns[id]=[b,w];if(!snap||!snap[id])return;
  const [pb,pw]=snap[id],dw=Math.round((w-pw)*100)/100,db=Math.round((pb-b)*100)/100;
  const add=(k,v,pct)=>{const e=evs.find(x=>x.d===t&&x.id===id&&x.k===k);if(e){e.v=Math.round((e.v+v)*100)/100;if(pct!=null)e.pct=Math.max(e.pct||0,pct)}else evs.push({d:t,id,k,v,pct:pct==null?0:pct})};
  if(dw>=200)add('wd',dw);if(db>=200&&pb>0)add('bal',db,Math.round(db/pb*1000)/10)});
 const cut=addDay(t,-45);SYNC.evs=evs.filter(e=>e.d>=cut);SYNC.snap=ns}
function afterSyncExtras(ok,logs){OV_CASH=null;try{EXPV++;expApply();pushTick()}catch(e){}try{refreshActiveModule()}catch(e){}try{updateAlertBadge()}catch(e){}try{syncFollowUp(ok,logs||[])}catch(e){}if(ok!==false){try{snapAuto()}catch(e){}}
 (async()=>{try{const h=await bkGetHandle(),m=bkMeta();if(h&&SYNC.ok!==false&&(!m.t||fmtDate(m.t)!==todayStr()))await bkRun(false)}catch(e){}refreshBkBar()})()}
const fmtDate=t=>{const d=new Date(t);return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`};

/* ---------- 公共 ---------- */

let _rf=null;
function refreshActiveModule(){clearTimeout(_rf);_rf=setTimeout(()=>{const a=document.querySelector('.module-card.active-module');if(a)moduleOpened(a.id)},60)}
function moduleOpened(view){if(!loaded&&view!=='overviewCard')return;try{if(view==='overviewCard')renderOverview();else if(view==='teamCard')renderTeams();else if(view==='alertCard')renderAlerts();else if(view==='trendCard')renderTrends()}catch(e){console.error(e)}}
function goProxy(account){const b=document.querySelector('.rail-item[data-view="proxy"]');switchModule('proxy',b);try{openProxyDetail(account)}catch(e){}}
const f2=v=>(Number(v)||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const acctLink=(m,go)=>`<a href="#" class="proxy-account-link" data-account="${esc(m.account)}" data-on-click="event.preventDefault();goProxy(this.dataset.account)">${esc(m.account)}</a>`;
function dayAcc(d){return ((ship.days[d]||{}).accounts)||{}}
const hasOrder=a=>!!a&&((a.q||0)>0||(a.c||0)>0);

/* ---------- 2. 店群汇总 ---------- */
let teamSort={k:'p',d:-1},teamMonth='';
function teamData(mk){const pm=ngParentMap(),ms=monthStats(mk),td=dayAcc(todayStr()),L=SYNC.vl&&SYNC.vl.m?SYNC.vl:null,bd=baseDate(),ps=periodRange(bd)[0],T=new Map();
 const get=n=>{let o=T.get(n);if(!o)T.set(n,o={name:n,heads:[],n:0,valid:0,s:0,p:0,tp:0,plan:0,real:0,cash:0,nv:0,bal:0});return o};
 members.forEach((m,id)=>{if(id==='ROOT')return;const tn=teamNameOf(id,pm),o=get(tn.name||'');o.n++;if(isValidMember(m))o.valid++;
  const a=ms[id];if(a){o.s+=a.s;o.p+=a.p}const t=td[id];if(t)o.tp+=t.p;
  o.cash+=(Number(m.recharge)||0)-(Number(m.withdraw)||0);o.bal+=numOf(m.balance);
  const pc=planCalc(id,m,mk);if(pc&&pc.target>0){o.plan+=pc.target;o.real+=pc.pct*pc.target/100}
  if(L){const d=(L.m[id]||[])[0];if(d&&d!==LEGACY&&d>=ps&&d<=bd)o.nv++}
  if(tn.name&&tn.from===id)o.heads.push(m.account)});
 T.forEach(o=>{o.s/=100;o.p/=100;o.tp/=100;o.cr=o.plan>0?o.real/o.plan*100:null});
 return Array.from(T.values())}
function teamSortBy(k){teamSort=teamSort.k===k?{k,d:-teamSort.d}:{k,d:-1};renderTeams()}
function teamMonthChange(){teamMonth=document.getElementById('teamMonth').value;renderTeams()}
function teamGoCash(name){if(!name)return;const b=document.querySelector('.rail-item[data-view="cashCard"]');switchModule('cashCard',b);setCashMode('team');document.getElementById('cashTeam').value=name;document.getElementById('cashExcl').checked=false;cashGo()}
const TEAM_COLS=[['name','店群'],['heads','负责人'],['n','人数'],['valid','有效人数'],['s','本月销售额'],['p','本月盈利'],['tp','今日盈利'],['plan','月规划合计'],['cr','规划完成率'],['cash','累计充提差'],['nv','本期新增有效'],['bal','余额合计']];
function teamRows(){const ks=monthKeys(),cm=todayStr().slice(0,7);if(!teamMonth||!ks.includes(teamMonth))teamMonth=ks.includes(cm)?cm:ks[ks.length-1];
 const all=teamData(teamMonth),named=all.filter(o=>o.name),blank=all.find(o=>!o.name),{k,d}=teamSort;
 named.sort((a,b)=>{const x=k==='heads'?a.heads.join(','):a[k],y=k==='heads'?b.heads.join(','):b[k];if(typeof x==='string'||typeof y==='string')return d*String(x||'').localeCompare(String(y||''),'zh');return d*((x==null?-1:x)-(y==null?-1:y))});
 return {named,blank,all}}
function renderTeams(){if(!can('teamCard'))return;const host=document.getElementById('teamBody');if(!host)return;
 if(!loaded){host.innerHTML='<div class="footer-note">请先同步数据</div>';return}
 const {named,blank,all}=teamRows(),ks=monthKeys();
 document.getElementById('teamMonth').innerHTML=ks.map(k=>`<option value="${k}"${k===teamMonth?' selected':''}>${monthLabel(k)}</option>`).join('');
 const tot=all.reduce((t,o)=>{['n','valid','s','p','tp','plan','real','cash','nv','bal'].forEach(k=>t[k]+=o[k]);return t},{n:0,valid:0,s:0,p:0,tp:0,plan:0,real:0,cash:0,nv:0,bal:0});tot.cr=tot.plan>0?tot.real/tot.plan*100:null;
 const cell=(o,k)=>{const v=o[k];if(k==='name')return o.name?`<a href="#" class="proxy-account-link" data-name="${esc(o.name)}" data-on-click="event.preventDefault();teamGoCash(this.dataset.name)" title="在会员现金表里查看这个店群">${esc(o.name)}</a>`:'（未设置店群）';
  if(k==='heads')return o.heads.length>1?`<span title="${esc(o.heads.join('、'))}">${esc(o.heads[0])}…</span>`:esc(o.heads[0]||'');if(k==='n'||k==='valid'||k==='nv')return String(v);if(k==='cr')return v==null?'—':v.toFixed(1)+'%';return `<span${v<0?' class="neg"':''}>${f2(v)}</span>`};
 const th=TEAM_COLS.map(([k,n])=>`<th style="cursor:pointer" data-k="${k}" data-on-click="teamSortBy(this.dataset.k)">${n}${teamSort.k===k?(teamSort.d<0?' ▼':' ▲'):''}</th>`).join('');
 const row=(o,b)=>`<tr${b?' style="font-weight:700;background:#f1f5f9"':''}>${TEAM_COLS.map(([k])=>`<td${k==='name'||k==='heads'?'':' class="num"'}>${b?(k==='name'?'合计':['heads'].includes(k)?'':cell(o,k)):cell(o,k)}</td>`).join('')}</tr>`;
 host.innerHTML=`<div class="proxy-table-wrap"><table class="proxy-table"><thead><tr>${th}</tr></thead><tbody>${named.map(o=>row(o)).join('')}${blank?row(blank):''}${row(tot,true)}</tbody></table></div>
 <div class="footer-note" style="margin-top:8px">每个会员只归属于一个店群（继承后的有效名称），所以各店群之和等于合计。点击表头排序，点击店群名称到会员现金表查看明细。</div>`}
function exportTeams(){if(!can('teamCard')||!loaded)return;const {named,blank,all}=teamRows(),rows=[TEAM_COLS.map(x=>x[1])];
 const line=o=>TEAM_COLS.map(([k])=>k==='name'?(o.name||'（未设置店群）'):k==='heads'?o.heads.join('、'):k==='cr'?(o.cr==null?'':Math.round(o.cr*10)/10+'%'):(typeof o[k]==='number'?Math.round(o[k]*100)/100:o[k]));
 named.forEach(o=>rows.push(line(o)));if(blank)rows.push(line(blank));
 const ws=XLSX.utils.aoa_to_sheet(rows),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'店群汇总');
 downloadBlob(new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),`店群汇总_${teamMonth}_${todayStr()}.xlsx`)}

/* ---------- 4. 预警清单 ---------- */
const ALERT_KEY='hongtu_alert_cfg',ALERT_DEF={idle:3,behind:20,bigWd:1000,balPct:30,balMin:500,growN:3,growPct:10,evDays:7};
function alertCfg(){let c={};try{c=JSON.parse(localStorage.getItem(ALERT_KEY)||'{}')}catch(e){}return Object.assign({},ALERT_DEF,c)}
const ALERT_TYPES=[['idle','连续无订单'],['behind','规划进度落后'],['wd','大额提现'],['bal','余额大降'],['grow','团队增长停滞'],['flowend','流量即将到期']];
function getAlerts(){const cfg=alertCfg(),out=[],cm=todayStr().slice(0,7),today=todayStr(),yday=addDay(today,-1);
 const days=Object.keys(ship.days).sort(),first=days[0]||'';
 const dim=new Date(+cm.slice(0,4),+cm.slice(5,7),0).getDate(),dnum=+today.slice(8,10);
 members.forEach((m,id)=>{if(id==='ROOT'||!isValidMember(m))return;const ep=effPlan(m,cm);if(!ep||!(ep.v>0))return;
  /* 连续无订单（截至昨天；注册日之前不算） */
  if(first&&first<=yday){const rg=validMemberDateTime(m.registered),lo=rg&&rg.slice(0,10)>first?rg.slice(0,10):first;let k=0,d=yday;while(d>=lo&&k<60){if(hasOrder(dayAcc(d)[id]))break;k++;d=addDay(d,-1)}
   if(k>=cfg.idle&&k>=1)out.push({t:'idle',id,sev:k,txt:`已连续 ${k} 天没有订单（截至昨天）`})}
  /* 进度落后：本月已过 ≥5 天才判断；无订单的断档日按日均虚拟计入，所以这里反映的是“有订单但盈利低于规划” */
  {const pc=planCalc(id,m,cm);/* 晚加入/断档后重新开单的会员：只按“起算日”之后的天数折算进度，已过去 ≥5 天才判断 */if(pc&&pc.targetW>0&&pc.elapsedW>=5){const exp=pc.elapsedW/pc.winN*100,gap=exp-pc.pctW;if(gap>=cfg.behind)out.push({t:'behind',id,sev:gap,txt:`进度 ${pc.pctW.toFixed(1)}%，按时间应达 ${exp.toFixed(1)}%（落后 ${gap.toFixed(1)} 个百分点）${pc.S>1?`；按 ${pc.S} 号起算`:''}`})}}});
 /* 提现 / 余额事件 */
 const cut=addDay(today,-(cfg.evDays-1));
 (SYNC.evs||[]).forEach(e=>{if(e.d<cut||!members.has(e.id))return;
  if(e.k==='wd'&&e.v>=cfg.bigWd)out.push({t:'wd',id:e.id,sev:e.v,txt:`${e.d} 累计提现增加 ${f2(e.v)}`});
  if(e.k==='bal'&&e.v>=cfg.balMin&&e.pct>=cfg.balPct)out.push({t:'bal',id:e.id,sev:e.pct,txt:`${e.d} 余额下降 ${f2(e.v)}（${e.pct}%）`})});
 /* 团队增长：代理（有直属下级）近 N 个已结束周期的增长率都低于阈值；台账无法追溯的周期不判断 */
 const L=SYNC.vl&&SYNC.vl.m?SYNC.vl:null;
 if(L){const minPs=periodRange(L.start)[0],pers=[];let cur=periodRange(today)[0];for(let i=0;i<cfg.growN;i++){const pe=addDay(cur,-1),r=periodRange(pe);pers.push(r);cur=r[0]}
  if(pers.every(r=>r[0]>=minPs)){
   members.forEach((m,id)=>{if(id==='ROOT'||!orderedKids(id).length)return;const ds=subIds(id).map(x=>(L.m[x]||[])[0]||'').filter(Boolean);if(!ds.length&&!orderedKids(id).length)return;
    const gs=pers.map(([ps,pe])=>{const base=ds.filter(d=>d<ps).length,c=ds.filter(d=>d<=pe).length;return (c-base)/Math.max(base,1)*100});
    if(gs.every(g=>g<cfg.growPct))out.push({t:'grow',id,sev:cfg.growPct-Math.max(...gs),txt:`近 ${cfg.growN} 个周期增长率：${gs.slice().reverse().map(g=>g.toFixed(1)+'%').join('、')}（均低于 ${cfg.growPct}%）`})})}}
 /* 流量管理：今天/明天到期的记录（有批次的按批次合并成一行） */
 if(isAdmin()){const grp=new Map(),tm=addDay(today,1);members.forEach((m,id)=>(m.push||[]).forEach(r=>{if(r.cancelled||r.end<today||r.end>tm||r.start>r.end)return;const k=r.batch||('S'+id+r.id);let g=grp.get(k);if(!g)grp.set(k,g={id,n:0,end:r.end,note:r.note||'',r,batch:!!r.batch});g.n++}));
  grp.forEach(g=>{const when=g.end===today?'今天':'明天';out.push({t:'flowend',id:g.id,sev:g.end===today?2:1,txt:g.batch?`批次「${g.note||'无备注'}」${g.n} 人的流量调整（${recTxt(g.r)}）${when}（${g.end.slice(5)}）到期${g.n>1?'，此行为其中第一个账号':''}`:`流量调整 ${recTxt(g.r)} ${when}（${g.end.slice(5)}）到期`})})}
 return out}
function updateAlertBadge(){const b=document.getElementById('alertBadge');if(!b)return;if(!loaded||!can('alertCard')){b.style.display='none';return}const n=getAlerts().length;b.textContent=n>99?'99+':String(n);b.style.display=n?'':'none'}
let alertSel='';
function alertToggle(t){alertSel=(alertSel===t||!t)?'':t;renderAlerts()}
function alertSaveCfg(){const c={};Object.keys(ALERT_DEF).forEach(k=>{const e=document.getElementById('ac_'+k);if(e){const v=Number(e.value);if(Number.isFinite(v)&&v>=0)c[k]=v}});try{localStorage.setItem(ALERT_KEY,JSON.stringify(c))}catch(e){}renderAlerts();updateAlertBadge()}
function alertResetCfg(){try{localStorage.removeItem(ALERT_KEY)}catch(e){}renderAlerts();updateAlertBadge()}
function renderAlerts(){if(!can('alertCard'))return;const host=document.getElementById('alertBody');if(!host)return;
 if(!loaded){host.innerHTML='<div class="footer-note">请先同步数据</div>';return}
 const cfg=alertCfg(),all=getAlerts(),pm=ngParentMap(),cnt={};all.forEach(a=>cnt[a.t]=(cnt[a.t]||0)+1);
 const inp=(k,n,u)=>`<label class="basedate"><span>${n}</span> <input type="number" id="ac_${k}" value="${cfg[k]}" min="0" style="width:70px">${u||''}</label>`;
 const chipSt=on=>on?'background:#2563eb;color:#fff;font-weight:700;':'font-weight:600;',chips=`<button type="button" class="btn-ghost" style="${chipSt(!alertSel)}" data-t="" data-on-click="alertToggle(this.dataset.t)">全部（${all.length}）</button>`+ALERT_TYPES.map(([t,n])=>`<button type="button" class="btn-ghost" style="${chipSt(alertSel===t)}" data-t="${t}" data-on-click="alertToggle(this.dataset.t)">${n}（${cnt[t]||0}）</button>`).join('');
 const rows=all.filter(a=>!alertSel||a.t===alertSel).sort((a,b)=>ALERT_TYPES.findIndex(x=>x[0]===a.t)-ALERT_TYPES.findIndex(x=>x[0]===b.t)||b.sev-a.sev);
 host.innerHTML=`<div class="toolbar" style="gap:10px;flex-wrap:wrap;margin-bottom:8px">${inp('idle','连续无订单≥','天')}${inp('behind','进度落后≥','点')}${inp('bigWd','单次提现≥')}${inp('balPct','余额降幅≥','%')}${inp('balMin','且降额≥')}${inp('growN','增长停滞连续','周期')}${inp('growPct','增长率<','%')}${inp('evDays','事件回看','天')}<button class="btn-blue" data-on-click="alertSaveCfg()">应用</button><button class="btn-ghost" data-on-click="alertResetCfg()">恢复默认</button><button class="btn-green" data-on-click="exportAlerts()">📥 导出</button></div>
 <div class="toolbar" style="gap:8px;flex-wrap:wrap;margin-bottom:8px">${chips}<span class="footer-note">点击某一类只看该类，再点一次回到全部</span></div>
 ${rows.length?`<div class="proxy-table-wrap"><table class="proxy-table"><thead><tr><th>类型</th><th>账号</th><th>姓名</th><th>店群</th><th>详情</th></tr></thead><tbody>${rows.map(a=>{const m=members.get(a.id);return `<tr><td>${esc(ALERT_TYPES.find(x=>x[0]===a.t)[1])}</td><td>${acctLink(m)}</td><td>${esc(m.name||'')}</td><td>${esc(teamNameOf(a.id,pm).name||'—')}</td><td style="text-align:left">${esc(a.txt)}</td></tr>`}).join('')}</tbody></table></div>`:'<div class="footer-note">当前没有符合条件的预警 🎉</div>'}
 <div class="footer-note" style="margin-top:8px">说明：连续无订单、进度落后只看有月规划的有效会员；进度落后在每月 6 号起判断，无订单的断档日按日均虚拟计入，所以反映的是“有订单但盈利低于规划”。提现/余额事件来自每次同步的前后对比（升级后才开始记录）。团队增长停滞用有效会员台账，台账无法追溯的周期不判断。</div>`}
function exportAlerts(){if(!can('alertCard')||!loaded)return;const pm=ngParentMap(),rows=[['类型','账号','姓名','店群','详情']];getAlerts().sort((a,b)=>ALERT_TYPES.findIndex(x=>x[0]===a.t)-ALERT_TYPES.findIndex(x=>x[0]===b.t)||b.sev-a.sev).forEach(a=>{const m=members.get(a.id);rows.push([ALERT_TYPES.find(x=>x[0]===a.t)[1],m.account,m.name||'',teamNameOf(a.id,pm).name||'',a.txt])});
 const ws=XLSX.utils.aoa_to_sheet(rows),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'预警清单');downloadBlob(new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),`预警清单_${todayStr()}.xlsx`)}

/* ---------- 3. 总览 ---------- */
/* 本月总充值 / 总提现：读本地缓存（充值按到账时间，提现只算审核通过、按审核时间，自然月，只统计现在会员树里的账号） */
let OV_CASH=null,_ovLoading=false;
async function ovCashLoad(){if(_ovLoading)return;_ovLoading=true;try{await dbReady;const cm=todayStr().slice(0,7),rc=await idbGet('rechCache'),wd=await idbGet('wdCache');
 const sum=c=>{if(!c||!c.ok||!c.recs)return null;let t=0;Object.values(c.recs).forEach(r=>{if(bjStr(r[3]||0).slice(0,7)!==cm)return;const id=r[0];if(id==='ROOT'||!members.has(id))return;t+=r[2]});return Math.round(t*100)/100};
 OV_CASH={m:cm,t:Date.now(),rc:sum(rc),wd:sum(wd),err:{rc:rc?(rc.ok&&rc.recs?'':'充值缓存格式不对，请点“重建缓存”'):'还没有充值缓存，请点“立即同步”',wd:wd?(wd.ok&&wd.recs?'':'提现缓存格式不对，请点“重建缓存”'):'还没有提现缓存，请点“立即同步”（首次要读取全部提现记录）'}};}catch(e){OV_CASH={m:todayStr().slice(0,7),t:Date.now(),rc:null,wd:null,err:{rc:'读取缓存出错：'+(e&&e.message||e),wd:'读取缓存出错：'+(e&&e.message||e)}}}_ovLoading=false;if(document.querySelector('.module-card.active-module#overviewCard'))renderOverview()}
function renderOverview(){if(!can('overviewCard'))return;const host=document.getElementById('overviewBody');if(!host)return;
 if(loaded&&(!OV_CASH||OV_CASH.m!==todayStr().slice(0,7)||((OV_CASH.rc==null||OV_CASH.wd==null)&&Date.now()-(OV_CASH.t||0)>3000)))ovCashLoad();
 if(!loaded){host.innerHTML='<div class="footer-note">还没有数据：请先到“数据同步”点“立即同步”。</div>';return}
 const t=todayStr(),cm=t.slice(0,7),ms=monthStats(cm),td=dayAcc(t),L=SYNC.vl&&SYNC.vl.m?SYNC.vl:null,pm=ngParentMap();
 let n=0,valid=0,mp=0,ms_=0,tp=0,ord=0,should=0,reg=0,nvT=0,nvM=0,plan=0,real=0;const low=[],idle=[];
 members.forEach((m,id)=>{if(id==='ROOT')return;n++;const v=isValidMember(m);if(v)valid++;const a=ms[id];if(a){mp+=a.p;ms_+=a.s}const d=td[id];if(d)tp+=d.p;
  const rg=validMemberDateTime(m.registered);if(rg&&rg.slice(0,10)===t)reg++;
  if(L){const x=(L.m[id]||[])[0];if(x&&x!==LEGACY){if(x===t)nvT++;if(x.slice(0,7)===cm)nvM++}}
  const ep=v?effPlan(m,cm):null;if(ep&&ep.v>0){should++;const o=hasOrder(d);if(o)ord++;else idle.push({id,m,plan:ep.v});const pc=planCalc(id,m,cm);if(pc&&pc.target>0){plan+=pc.target;real+=pc.pct*pc.target/100;low.push({id,m,pct:pc.pctW})}}});
 const metric=(k,v,s)=>`<div class="proxy-metric"><div class="metric-label">${esc(k)}</div><div class="metric-value">${esc(v)}</div><div class="metric-note">${esc(s||'')}</div></div>`;
 const bk=bkMeta(),last=Math.max(bk.t||0,bk.m||0),cc=(OV_CASH&&OV_CASH.m===cm)?OV_CASH:{rc:null,wd:null};
 const gr=(()=>{const ms0=cm+'-01';if(!L||ms0<L.start)return {txt:'0.00%',sub:'月初有效人数无法从台账追溯'};let base=0;for(const id in L.m){if(id==='ROOT'||!members.has(id))continue;const d=(L.m[id]||[])[0];if(d&&d<ms0)base++}return {txt:((valid-base)/Math.max(base,1)*100).toFixed(2)+'%',sub:`月初有效 ${base} → 现在 ${valid}`}})();
 const teams=teamData(cm).filter(o=>o.name).sort((a,b)=>b.p-a.p).slice(0,5);
 const lowS=low.sort((a,b)=>a.pct-b.pct).slice(0,10);idle.sort((a,b)=>b.plan-a.plan);
 host.innerHTML=`<div class="status" style="margin-bottom:10px"><span class="badge ${SYNC.ok===false?'warn':'ok'}">${SYNC.time?'上次同步：'+esc(fmtTime(SYNC.time))+(SYNC.ok===false?'（有失败项）':''):'尚未同步'}</span><span class="badge ${last&&Date.now()-last<2*864e5?'ok':'warn'}">${last?'最近备份：'+esc(fmtTime(last)):'尚未备份'}</span></div>
 <div class="proxy-metric-grid">${metric('本月总充值',cc.rc==null?'—':f2(cc.rc),cc.rc==null?((cc.err&&cc.err.rc)||'读取中…'):monthLabel(cm)+' 到账充值')}${metric('本月总提现',cc.wd==null?'—':f2(cc.wd),cc.wd==null?((cc.err&&cc.err.wd)||'读取中…'):monthLabel(cm)+' 审核通过的提现')}${metric('本月总现金',cc.rc==null||cc.wd==null?'—':f2(cc.rc-cc.wd),'本月总充值 − 本月总提现')}${metric('今日出单',`${ord} / ${should}`,'有规划的有效会员中今天已出单 / 应出单')}
 ${metric('会员总数',String(n),'有效 '+valid+' 人')}${metric('今日新增注册',String(reg),'')}${metric('新增有效',`${nvT} / ${nvM}`,'今日 / 本月（有效会员台账）')}${metric('本月增长率',gr.txt,gr.sub)}</div>
 <div class="ov-cols"><div><h4>规划完成率最低 10 名</h4>${lowS.length?`<table class="proxy-table"><thead><tr><th>账号</th><th>姓名</th><th>店群</th><th>完成率</th></tr></thead><tbody>${lowS.map(x=>`<tr><td>${acctLink(x.m)}</td><td>${esc(x.m.name||'')}</td><td>${esc(teamNameOf(x.id,pm).name||'—')}</td><td class="num">${x.pct.toFixed(1)}%</td></tr>`).join('')}</tbody></table>`:'<div class="footer-note">暂无</div>'}</div>
 <div><h4>今天还没出单（${idle.length} 人，按规划从高到低前 10）</h4>${idle.length?`<table class="proxy-table"><thead><tr><th>账号</th><th>姓名</th><th>店群</th><th>月规划</th></tr></thead><tbody>${idle.slice(0,10).map(x=>`<tr><td>${acctLink(x.m)}</td><td>${esc(x.m.name||'')}</td><td>${esc(teamNameOf(x.id,pm).name||'—')}</td><td class="num">${x.plan}</td></tr>`).join('')}</tbody></table>`:'<div class="footer-note">都已出单 🎉</div>'}</div></div>
 <div class="ov-cols"><div><h4>本月盈利前 5 的店群 <a href="#" data-on-click="event.preventDefault();switchModule('teamCard',document.querySelector('.rail-item[data-view=teamCard]'))">查看全部 →</a></h4>${teams.length?`<table class="proxy-table"><thead><tr><th>店群</th><th>人数</th><th>本月盈利</th><th>完成率</th></tr></thead><tbody>${teams.map(o=>`<tr><td>${esc(o.name)}</td><td class="num">${o.n}</td><td class="num">${f2(o.p)}</td><td class="num">${o.cr==null?'—':o.cr.toFixed(1)+'%'}</td></tr>`).join('')}</tbody></table>`:'<div class="footer-note">还没有设置店群名称</div>'}</div>
 <div><h4>预警 <a href="#" data-on-click="event.preventDefault();switchModule('alertCard',document.querySelector('.rail-item[data-view=alertCard]'))">查看全部 →</a></h4>${(()=>{const al=getAlerts(),c={};al.forEach(a=>c[a.t]=(c[a.t]||0)+1);return al.length?ALERT_TYPES.filter(([k])=>c[k]).map(([k,nm])=>`<div>${nm}：<b>${c[k]}</b> 人</div>`).join(''):'<div class="footer-note">当前没有预警 🎉</div>'})()}</div></div>`}


/* ================= 阶段二 ================= */

/* ---------- 5. 新客记录：历史回看 ---------- */
const NG_HIST_KEY='hongtu_newguest_hist_v1';
function ngHistLoad(){try{return JSON.parse(localStorage.getItem(NG_HIST_KEY)||'{}')||{}}catch(e){return {}}}
function ngArchive(d){if(!d||!d.day||!d.recs||!Object.keys(d.recs).length)return;const h=ngHistLoad();h[d.day]={day:d.day,start:d.start,root:d.root,recs:d.recs,copied:d.copied||{}};
 const keep=Object.keys(h).sort().reverse().slice(0,45),o={};keep.forEach(k=>o[k]=h[k]);try{localStorage.setItem(NG_HIST_KEY,JSON.stringify(o))}catch(e){}}
function ngHistFill(){const sel=document.getElementById('ngHist');if(!sel)return;const h=ngHistLoad(),t=todayStr(),ks=Object.keys(h).filter(k=>k!==t).sort().reverse(),cur=NG_VIEW?NG_VIEW.day:'';
 sel.innerHTML='<option value="">今天（当前）</option>'+ks.map(k=>`<option value="${k}"${k===cur?' selected':''}>${k}（${Object.keys(h[k].recs).length} 位）</option>`).join('');sel.value=cur}
function ngHistChange(){const v=document.getElementById('ngHist').value;NG_VIEW=v?(ngHistLoad()[v]||null):null;renderNewGuests()}

/* ---------- 7. 数据明细：店群 / 进度状态筛选 + 列排序 ---------- */
let detSort={k:'',d:-1},_detTeamKey='';
const DET_SORT={'账号余额':'bal','月规划盈利':'plan','月盈利进度':'pct','当月已实现盈利':'p','累计充值':'rc','累计提现':'withdraw','团队累计充值':'teamRc','团队累计提现':'teamWd','当月总销售额':'s','团队本月已实现盈利':'team','工资':'salary','提成':'commission','手动调整':'adj'};
function detRowStatus(r){const g=r.isRoot?null:r.pc;if(!g)return '';if(curMonth===todayStr().slice(0,7)&&!r.tq)return 'red';if(g.adj)return 'adj';if(g.pctW>=100)return 'done';return 'ok'}
function detailView(list){const only=(document.getElementById('onlyProg')||{}).checked;let rows=only?list.filter(r=>r.pc):list.slice();
 const tv=(document.getElementById('detTeam')||{}).value||'',sv=(document.getElementById('detStatus')||{}).value||'';
 if(tv){const pm=ngParentMap();rows=rows.filter(r=>r.isRoot?false:(tv==='__none'?!teamNameOf(r.key,pm).name:teamNameOf(r.key,pm).name===tv))}
 if(sv)rows=rows.filter(r=>detRowStatus(r)===sv);
 if(detSort.k){const k=detSort.k,val=r=>k==='bal'?numOf(r.balance):k==='plan'?(r.plan==null?-1:r.plan):k==='pct'?(r.pc?r.pc.pctW:-1):(Number(r[k])||0);
  const root=rows.filter(r=>r.isRoot),rest=rows.filter(r=>!r.isRoot);rest.sort((a,b)=>detSort.d*(val(a)-val(b)));rows=root.concat(rest)}
 return rows}
function detFillTeams(){const sel=document.getElementById('detTeam');if(!sel)return;const names=cashTeamNames(),key=names.join('|');
 if(key!==_detTeamKey||!sel.options.length){const cur=sel.value;_detTeamKey=key;sel.innerHTML='<option value="">全部店群</option>'+names.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('')+'<option value="__none">（未设置店群）</option>';sel.value=[...sel.options].some(o=>o.value===cur)?cur:''}
 document.querySelectorAll('.data-table-wrap thead th').forEach(th=>{const k=DET_SORT[th.textContent.trim()];if(!k)return;th.dataset.sk=k;th.style.cursor='pointer';th.title='点击按此列排序（再点反向，第三次恢复树型顺序）';th.dataset.dir=detSort.k===k?(detSort.d<0?' ▼':' ▲'):''})}
document.addEventListener('click',e=>{const th=e.target.closest&&e.target.closest('.data-table-wrap thead th[data-sk]');if(!th||e.target.closest('button,select,input'))return;const k=th.dataset.sk;
 if(detSort.k!==k)detSort={k,d:-1};else if(detSort.d<0)detSort.d=1;else detSort={k:'',d:-1};renderDetail()});

/* ---------- 6. 批量导入（店群名称 / 月规划） ---------- */
let impRows=[],impType='team';
function openImp(){if(!isAdmin())return;if(!loaded)return alert('请先同步数据');impRows=[];document.getElementById('impFile').value='';document.getElementById('impPreview').innerHTML='';document.getElementById('impApply').disabled=true;impTypeChange();document.getElementById('impModal').style.display='flex'}
function closeImp(){document.getElementById('impModal').style.display='none'}
function impTypeChange(){const prev=impType;impType=document.querySelector('input[name=impType]:checked').value;if(prev!==impType)setTimeout(impReparse,0);const p=impType==='plan';document.getElementById('impReasonBox').style.display=p?'':'none';
 document.getElementById('impHelp').textContent=p?`表头需包含“账号”“月规划盈利”，可选“变更原因”。导入到当前所选月份（${curMonth}）；月规划盈利填“自动”=恢复按余额自动生成，留空=跳过；每行都必须有变更原因（没填就用下面的统一原因）。`:'表头需包含“账号”“店群名称”。店群名称留空=跳过，填“清除”=清除该会员本人的设置（改为继承上级）。'}
function impTemplate(){const t=document.querySelector('input[name=impType]:checked').value==='plan';const aoa=t?[['账号','月规划盈利','变更原因'],['700831',624,'示例：团队稳定，上调'],['700832','自动','示例：恢复自动']]:[['账号','店群名称'],['700831','店群2线'],['700832','清除']];
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(aoa),'模板');downloadBlob(new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),t?'批量导入月规划模板.xlsx':'批量导入店群名称模板.xlsx')}
function impParse(aoa,type,month,commonReason){const hd=(aoa[0]||[]).map(x=>String(x).trim()),col=re=>hd.findIndex(h=>re.test(h)),ca=col(/账号|会员/),cv=type==='plan'?col(/规划/):col(/店群/),cr=col(/原因|说明/);
 if(ca<0||cv<0)return {err:type==='plan'?'没有找到“账号”和“月规划盈利”两列':'没有找到“账号”和“店群名称”两列'};
 const rows=[],seen=new Set(),cm=todayStr().slice(0,7);
 for(let i=1;i<aoa.length;i++){const r=aoa[i],acct=clean(String(r[ca]??'')),val=clean(String(r[cv]??''));if(!acct&&!val)continue;const o={line:i+1,acct,val,reason:cr>=0?clean(String(r[cr]??'')):'',err:'',skip:false};
  const id=norm(acct),m=members.get(id);
  if(!acct)o.err='缺少账号';else if(!m||id==='ROOT')o.err='会员不存在';else if(seen.has(id))o.err='账号重复（以第一行为准）';else seen.add(id);
  if(!o.err){if(val==='')o.skip=true;else if(type==='plan'){if(month>cm)o.err='未来月份不能导入';else if(val==='自动'){const ep=effPlan(m,month);if(!(ep&&ep.manual))o.err='当前已是自动，无需恢复';else o.nw=null}else{const n=Number(val.replace(/,/g,''));if(!Number.isFinite(n)||n<0)o.err='金额无效';else{o.nw=n;const ep=effPlan(m,month),own=m.plans&&m.plans[month];if(ep&&ep.manual&&!ep.carried&&ep.v===n&&own!=null)o.err='金额没有变化'}}
   if(!o.err&&!o.skip&&!(o.reason||commonReason))o.err='缺少变更原因'}
   else o.nw=val==='清除'?'':val}
  rows.push(o)}
 return {rows}}
function impLoad(){const f=document.getElementById('impFile').files[0];if(!f)return;const rd=new FileReader();rd.onload=e=>{try{const wb=XLSX.read(new Uint8Array(e.target.result),{type:'array'}),ws=wb.Sheets[wb.SheetNames[0]],aoa=XLSX.utils.sheet_to_json(ws,{header:1,defval:''});impPreview(aoa)}catch(x){document.getElementById('impPreview').innerHTML=`<div class="notice">读取失败：${esc(x.message)}</div>`}};rd.readAsArrayBuffer(f)}
function impPreview(aoa){const reason=clean(document.getElementById('impReason').value),r=impParse(aoa,impType,curMonth,reason),box=document.getElementById('impPreview');
 if(r.err){impRows=[];box.innerHTML=`<div class="notice">${esc(r.err)}</div>`;document.getElementById('impApply').disabled=true;return}
 impRows=r.rows;const ok=impRows.filter(x=>!x.err&&!x.skip).length,bad=impRows.filter(x=>x.err).length,sk=impRows.filter(x=>x.skip).length;
 box.innerHTML=`<div class="footer-note" style="margin:6px 0">共 ${impRows.length} 行：可导入 <b>${ok}</b>，有问题 <b style="color:#b91c1c">${bad}</b>，跳过 ${sk}。有问题的行不会导入。</div><div class="proxy-table-wrap" style="max-height:260px;overflow:auto"><table class="proxy-table"><thead><tr><th>行</th><th>账号</th><th>${impType==='plan'?'月规划盈利':'店群名称'}</th><th>状态</th></tr></thead><tbody>${impRows.map(x=>`<tr><td>${x.line}</td><td>${esc(x.acct)}</td><td>${esc(x.val)}</td><td style="text-align:left;color:${x.err?'#b91c1c':x.skip?'#94a3b8':'#15803d'}">${x.err?esc(x.err):x.skip?'跳过（空白）':'可导入'}</td></tr>`).join('')}</tbody></table></div>`;
 document.getElementById('impApply').disabled=ok===0}
function impReparse(){const f=document.getElementById('impFile').files[0];if(f)impLoad()}
function impApply(){if(!isAdmin())return;const todo=impRows.filter(x=>!x.err&&!x.skip);if(!todo.length)return;const reason=clean(document.getElementById('impReason').value);
 if(!confirm(`将导入 ${todo.length} 条${impType==='plan'?'月规划（'+curMonth+'）':'店群名称'}，确定吗？`))return;
 todo.forEach(x=>{const m=members.get(norm(x.acct));if(impType==='team'){m.teamName=x.nw}else{if(!m.plans)m.plans={};if(!Array.isArray(m.planLog))m.planLog=[];const ep=effPlan(m,curMonth),d=new Date();
   m.planLog.push({t:`${todayStr()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`,month:curMonth,old:ep?ep.v:null,nw:x.nw==null?autoPlan(m.balance):x.nw,auto:x.nw==null,reason:x.reason||reason});
   if(x.nw==null)m.plans[curMonth]='auto';else m.plans[curMonth]=x.nw}});
 saveMembers();closeImp();renderDetail();try{renderNewGuests()}catch(e){}showToast(`已导入 ${todo.length} 条`)}

/* ---------- 8. 同步更稳：失败自动重试一次 / 同步历史 / 登录失效提示 / 页面开着时定时同步 ---------- */
const SYNCLOG_KEY='hongtu_synclog_v1',AUTOEVERY_KEY='hongtu_auto_every';
let _retry=0,_authFail=false;
function syncLogLoad(){try{return JSON.parse(localStorage.getItem(SYNCLOG_KEY)||'[]')||[]}catch(e){return []}}
function pushSyncLog(ok,logs){const h=syncLogLoad();h.unshift({t:Date.now(),ok,lines:logs.map(l=>l.text).slice(0,12)});try{localStorage.setItem(SYNCLOG_KEY,JSON.stringify(h.slice(0,20)))}catch(e){}renderSyncHist()}
function renderSyncHist(){const el=document.getElementById('syncHist');if(!el)return;const h=syncLogLoad();el.innerHTML=h.length?h.map(x=>`<div style="margin:6px 0"><b style="color:${x.ok?'#15803d':'#b45309'}">${x.ok?'✓':'⚠'} ${esc(fmtTime(x.t))}</b><div style="color:#64748b;font-size:12px;white-space:pre-wrap">${esc(x.lines.join('\n'))}</div></div>`).join(''):'<div class="footer-note">暂无记录</div>'}
function syncFollowUp(ok,logs){pushSyncLog(ok,logs);const auth=logs.some(l=>/登录已失效/.test(l.text));_authFail=auth;showAuthBar(auth);
 if(!ok&&!auth&&_retry<1){_retry++;showToast('同步有失败项，10 秒后自动重试一次');setTimeout(()=>{if(!syncing)syncAll({})},10000)}else if(ok||auth)_retry=0}
function showAuthBar(on){const b=document.getElementById('authBar');if(!b)return;b.style.display=on?'':'none';if(on)b.innerHTML='<span>🔒 后台登录已失效或未登录，自动同步已暂停。请先打开后台页面登录管理员账号，再点“立即同步”。</span><button class="btn-blue" data-on-click="openAdmin()">🌐 打开后台页面</button>'}
function autoEveryInit(){const sel=document.getElementById('autoEvery');if(!sel)return;let v='0';try{v=localStorage.getItem(AUTOEVERY_KEY)||'0'}catch(e){}sel.value=v;
 sel.addEventListener('change',()=>{try{localStorage.setItem(AUTOEVERY_KEY,sel.value)}catch(e){}});
 const sb=document.getElementById('syncBtn');if(sb)sb.addEventListener('click',()=>{_retry=0;_authFail=false});
 setInterval(()=>{const n=Number(sel.value);if(!n||syncing||_authFail||!loaded||!document.body.classList.contains('unlocked'))return;if(Date.now()-(SYNC.time||0)>=n*60000){_retry=0;syncAll()}},60000);renderSyncHist()}

/* ---------- 9. 趋势图（纯 SVG） ---------- */
const TR_COLORS=['#2563eb','#16a34a','#d97706','#dc2626','#7c3aed','#0891b2'];
function trendIds(){const mode=document.getElementById('trMode').value,pm=ngParentMap(),ids=[];
 if(mode==='team'){const n=document.getElementById('trTeam').value;members.forEach((m,id)=>{if(id!=='ROOT'&&teamNameOf(id,pm).name===n)ids.push(id)})}
 else if(mode==='acct'){const a=clean(document.getElementById('trAcct').value),id=norm(a);if(!members.has(id))return null;ids.push(id,...subIds(id))}
 else members.forEach((m,id)=>{if(id!=='ROOT')ids.push(id)});
 return ids.filter(x=>x!=='ROOT')}
function svgLine(series,o){const W=760,H=230,pl=56,pr=14,pt=14,pb=28,n=series[0].pts.length;if(!n)return '<div class="footer-note">没有数据</div>';
 let mx=0,mn=o.zero===false?Infinity:0;series.forEach(s=>s.pts.forEach(p=>{if(p[1]>mx)mx=p[1];if(p[1]<mn)mn=p[1]}));if(!(mx>mn))mx=mn+1;
 const X=i=>pl+(n===1?0:i*(W-pl-pr)/(n-1)),Y=v=>pt+(H-pt-pb)*(1-(v-mn)/(mx-mn)),fmt=v=>Math.abs(v)>=1000?(v/1000).toFixed(1)+'k':(Math.round(v*100)/100)+'';
 let g='';for(let i=0;i<=4;i++){const v=mn+(mx-mn)*i/4,y=Y(v);g+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" stroke="#e2e8f0"/><text x="${pl-6}" y="${y+4}" text-anchor="end" font-size="11" fill="#64748b">${fmt(v)}</text>`}
 const step=Math.max(1,Math.ceil(n/8));series[0].pts.forEach((p,i)=>{if(i%step===0||i===n-1)g+=`<text x="${X(i)}" y="${H-8}" text-anchor="middle" font-size="11" fill="#64748b">${p[0].slice(5)}</text>`});
 series.forEach((s,k)=>{const c=s.color||TR_COLORS[k%6],d=s.pts.map((p,i)=>`${i?'L':'M'}${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
  if(o.area&&series.length===1)g+=`<path d="${d}L${X(n-1)},${Y(mn)}L${X(0)},${Y(mn)}Z" fill="${c}" opacity=".12"/>`;
  g+=`<path d="${d}" fill="none" stroke="${c}" stroke-width="2"/>`+s.pts.map((p,i)=>`<circle cx="${X(i)}" cy="${Y(p[1])}" r="${n>45?2:3}" fill="${c}"><title>${esc(s.name)} ${p[0]}：${Math.round(p[1]*100)/100}</title></circle>`).join('')});
 const lg=series.length>1?`<div style="display:flex;gap:14px;flex-wrap:wrap;font-size:12px;margin:2px 0 4px 56px">${series.map((s,k)=>`<span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${s.color||TR_COLORS[k%6]};margin-right:4px"></i>${esc(s.name)}</span>`).join('')}</div>`:'';
 return lg+`<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:900px;height:auto">${g}</svg>`}
function trendModeChange(){const m=document.getElementById('trMode').value;document.getElementById('trTeamBox').style.display=m==='team'?'':'none';document.getElementById('trAcctBox').style.display=m==='acct'?'':'none';renderTrends()}
function renderTrends(){if(!can('trendCard'))return;const host=document.getElementById('trBody');if(!host)return;
 if(!loaded){host.innerHTML='<div class="footer-note">请先同步数据</div>';return}
 const ts=document.getElementById('trTeam');const names=cashTeamNames();if(ts.options.length!==names.length){const cur=ts.value;ts.innerHTML=names.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');if(names.includes(cur))ts.value=cur}
 const ids=trendIds();if(ids===null){host.innerHTML='<div class="footer-note">未找到该账号</div>';return}if(!ids.length){host.innerHTML='<div class="footer-note">该范围没有会员（先选择店群）</div>';return}
 const N=Number(document.getElementById('trDays').value),met=document.getElementById('trMetric').value,t=todayStr(),days=[];for(let i=N-1;i>=0;i--)days.push(addDay(t,-i));
 const set=new Set(ids),mv=a=>met==='p'?(a.p||0)/100:met==='s'?(a.s||0)/100:(a.q||0);
 const daily=days.map(d=>{const acc=dayAcc(d);let v=0;for(const id in acc)if(set.has(id))v+=mv(acc[id]);return [d,v]});
 const mname={p:'盈利',s:'销售额',q:'订单数'}[met],has=daily.some(x=>x[1]>0);
 let html=`<h4>每日${mname}（${ids.length} 人）</h4>${has?svgLine([{name:mname,pts:daily}],{area:true}):'<div class="footer-note">所选时间范围内没有订单数据</div>'}`;
 /* 有效会员累计 */
 const L=SYNC.vl&&SYNC.vl.m?SYNC.vl:null;
 if(L){const ds=ids.map(id=>(L.m[id]||[])[0]||'').filter(Boolean),from=L.start>days[0]?L.start:days[0],vd=[];for(let d=from;d<=t;d=addDay(d,1))vd.push([d,ds.filter(x=>x<=d).length]);
  html+=`<h4 style="margin-top:18px">有效会员累计数（台账 ${esc(L.start)} 起，之前的有效会员都计入起点）</h4>${vd.length>1?svgLine([{name:'有效会员',pts:vd,color:'#16a34a'}],{zero:false}):'<div class="footer-note">台账刚开始记录，至少要 2 天才能画出曲线</div>'}`}
 /* 店群对比：本月累计盈利 */
 const pm=ngParentMap(),cm=t.slice(0,7),tm=new Map();members.forEach((m,id)=>{if(id==='ROOT')return;const n=teamNameOf(id,pm).name;if(n){if(!tm.has(n))tm.set(n,new Set());tm.get(n).add(id)}});
 const md=[];for(let d=cm+'-01';d<=t;d=addDay(d,1))md.push(d);
 const ser=[];tm.forEach((s,n)=>{let cum=0;const pts=md.map(d=>{const acc=dayAcc(d);for(const id in acc)if(s.has(id))cum+=(acc[id].p||0)/100;return [d,cum]});ser.push({name:n,pts,total:cum})});
 ser.sort((a,b)=>b.total-a.total);const top=ser.slice(0,6);
 html+=`<h4 style="margin-top:18px">店群对比：${esc(monthLabel(cm))}累计盈利（前 ${top.length} 名，不受上面“范围”影响）</h4>${top.length&&md.length>1&&top.some(s=>s.total>0)?svgLine(top.map((s,k)=>({name:s.name,pts:s.pts,color:TR_COLORS[k%6]})),{area:false}):'<div class="footer-note">还没有可对比的数据（需要设置店群名称，且本月至少 2 天有订单）</div>'}`;
 host.innerHTML=html}
try{autoEveryInit()}catch(e){console.error(e)}
