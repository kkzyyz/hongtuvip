/* 跨零点自动刷新 + 数据自检（仅 admin） */
let HC_DAY=todayStr();
function hcMidnight(){const t=todayStr();if(t===HC_DAY)return;const old=HC_DAY;HC_DAY=t;
 try{const b=document.getElementById('baseDate');if(b&&b.value===old)b.value=t}catch(e){}
 try{EXPV++;_lvCache=null;if(typeof OV_CASH!=='undefined')OV_CASH=null}catch(e){}
 try{if(loaded){expApply();pushTick();updateLedger()}}catch(e){}
 try{if(loaded){renderTree&&0;renderDetail();if(document.getElementById('proxyAccount')&&document.getElementById('proxyAccount').value)renderProxyDetail();refreshActiveModule()}}catch(e){}
 showToast('已跨日（'+t+'），数据已按新日期刷新')}
document.addEventListener('DOMContentLoaded',()=>{setInterval(hcMidnight,20000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)hcMidnight()})});

function hcRun(){if(!isAdmin())return;const out=document.getElementById('hcOut');const R=[];const add=(lv,title,detail)=>R.push({lv,title,detail:detail||''});
 const kb=n=>n>1048576?(n/1048576).toFixed(2)+' MB':(n/1024).toFixed(1)+' KB',lim=(a,n=8)=>a.slice(0,n).join('、')+(a.length>n?` 等共 ${a.length} 个`:'');
 if(!loaded){out.innerHTML='<div class="hc-row w">⚠ 会员数据尚未载入，请先同步。</div>';return}
 const t=todayStr();
 /* 1 会员树 */
 {const rk=norm('root'),seen=new Set([rk]),st=[rk];while(st.length){const x=st.pop();(children.get(x)||[]).forEach(k=>{if(!seen.has(k)){seen.add(k);st.push(k)}})}
  const unreach=[...members.keys()].filter(k=>!seen.has(k));
  add(unreach.length?'bad':'ok',`会员树：共 ${members.size} 人，从 root 可到达 ${seen.size} 人`,unreach.length?'以下账号挂在环里或断链，从 root 走不到：'+lim(unreach):'');
  const ar=(typeof autoRooted!=='undefined'?autoRooted:[]);add(ar.length?'warn':'ok',ar.length?`有 ${ar.length} 个账号的上级为空/不存在/是自己，已自动挂到 root 下`:'没有上级缺失的账号',ar.length?lim(ar):'')}
 /* 2 团队合计 */
 {const ids=[...members.keys()].filter(k=>k!=='ROOT'),sample=ids.length>300?ids.filter((_,i)=>i%Math.ceil(ids.length/300)===0):ids,bad=[];
  const memo=new Map(),cnt=id=>{if(memo.has(id))return memo.get(id);memo.set(id,0);let n=isValidMember(members.get(id))?1:0;(children.get(id)||[]).forEach(k=>n+=cnt(k));memo.set(id,n);return n};
  sample.forEach(id=>{const a=cnt(id),b=[id,...subIds(id)].reduce((s,x)=>s+(isValidMember(members.get(x))?1:0),0);if(a!==b)bad.push(id)});
  add(bad.length?'bad':'ok',`团队有效人数两种算法互相核对（抽查 ${sample.length} 人）`,bad.length?'结果不一致：'+lim(bad):'一致')}
 /* 3 台账 */
 {if(!SYNC.vl)updateLedger();const L=(SYNC.vl&&SYNC.vl.m)||{},a=[],b=[];members.forEach((m,id)=>{if(id==='ROOT'||isExpActive(m))return;const e=L[id],v=isValidMember(m);if(v&&(!e||!e[0]))a.push(id);if(!v&&e&&e[0])b.push(id)});
  add(a.length||b.length?'warn':'ok','有效台账与当前判定',(a.length?`当前有效但台账没有生效日期：${lim(a)}。`:'')+(b.length?`台账有生效日期但当前判定无效：${lim(b)}（可能是手动改成无效后的历史，通常不影响）。`:'')||'一致')}
 /* 4 体验 */
 {const bad=[],longWait=[],unapplied=[];let run=0,wait=0;members.forEach((m,id)=>{const e=m.exp;if(!e)return;if(e.ended)return;if(m.validOverride!==true)bad.push(id);const s=expState(m);if(!s)return;if(s.st==='end')unapplied.push(id);else if(s.st==='wait'){wait++;if(e.markedAt&&Math.round((Date.parse(t)-Date.parse(e.markedAt))/864e5)>30)longWait.push(id)}else run++});
  add(bad.length||unapplied.length?'warn':'ok',`体验记录：进行中 ${run}、待首单 ${wait}`,(bad.length?`体验标记存在但没有手动有效：${lim(bad)}。`:'')+(unapplied.length?`已到期但尚未清理：${lim(unapplied)}（下次同步或打开代理详情会自动处理）。`:''));
  if(longWait.length)add('warn','体验“待首单”超过 30 天',lim(longWait)+'：可能订单数据里没有他的订单，或体验标记已经不需要')}
 /* 5 流量管理 */
 {const bad=[],pend=[];let run=0,wait=0,tot=0;members.forEach((m,id)=>(m.push||[]).forEach(r=>{tot++;if(r.end<r.start)bad.push(id);if(!r.cancelled&&t>=r.start&&r.add==null)pend.push(id);const s=pushStatus(r);if(s==='run')run++;if(s==='wait')wait++;if(!r.fixed&&(r.pct>1000||r.pct<-100))bad.push(id+'(幅度'+r.pct+'%)')}));
  add(bad.length?'bad':pend.length?'warn':'ok',`流量管理记录：共 ${tot} 条，进行中 ${run}、未开始 ${wait}`,(bad.length?'日期或幅度异常：'+lim(bad)+'。':'')+(pend.length?'已到开始日但加额未锁定：'+lim(pend)+'。':''))}
 /* 7 订单数据 */
 {const ks=Object.keys(ship.days).sort();if(!ks.length)add('warn','订单数据','还没有订单数据');else{
   const first=ks[0],last=ks[ks.length-1],gaps=[];for(let d=first;d<=last;d=addDay(d,1))if(!ship.days[d])gaps.push(d);
   add('ok',`订单数据：${ks.length} 天（${first} ~ ${last}）`);
   if(gaps.length)add('warn',`订单数据中有 ${gaps.length} 天没有记录`,lim(gaps,12)+'：如果这些天确实有订单，请用“从该日起全量重读”补拉');
   if(last>t)add('warn','订单数据里有未来日期',last);
   if(last<addDay(t,-2))add('warn','订单数据已经 '+Math.round((Date.parse(t)-Date.parse(last))/864e5)+' 天没有新增','请确认同步是否正常');
   const unk=new Set();for(const d of ks)for(const k in ship.days[d].accounts)if(!members.has(k))unk.add(k);
   add(unk.size?'warn':'ok',unk.size?`订单里有 ${unk.size} 个账号不在会员表中`:'订单账号都能在会员表里找到',unk.size?lim([...unk]):'')}
  const os=SYNC.ostat;if(os&&os.c){const rows=Object.entries(os.c).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k}：${v}`);add('info','最近一次同步读到的订单状态分布（“排除”的不计入统计）',rows.join('；')+'　（'+fmtTime(os.t)+'）')}
  else add('info','订单状态分布','需要先同步一次才会记录')}
 /* 8 同步 */
 {const age=SYNC.time?(Date.now()-SYNC.time)/36e5:null;add(age==null?'warn':age>36?'warn':'ok',age==null?'尚未同步':`上次同步：${fmtTime(SYNC.time)}（${age.toFixed(1)} 小时前）${SYNC.ok===false?'，有失败项':''}`)}
 /* 9 存储 */
 {const u=lsUsage();add(u.bytes>3.5*1048576?'warn':'ok',`浏览器本地存储：已用 ${kb(u.bytes)}（上限约 5 MB）`,u.items.slice(0,4).map(x=>x[0]+' '+kb(x[1])).join('；'));
  add(typeof dbOk!=='undefined'&&dbOk===false?'bad':'ok','数据库（IndexedDB）写入状态',typeof dbOk!=='undefined'&&dbOk===false?'曾经写入失败，请立即备份':'正常');
  if(window.LS_FAIL)add('bad','本次打开后 localStorage 写入失败 '+LS_FAIL+' 次','请清理浏览器存储空间并备份')}
 const n={ok:0,warn:0,bad:0,info:0};R.forEach(r=>n[r.lv]++);
 const ic={ok:'✅',warn:'⚠️',bad:'❌',info:'ℹ️'};
 out.innerHTML=`<div class="hc-sum">自检完成（${new Date().toLocaleTimeString('zh-CN',{hour12:false})}）：<b style="color:#16a34a">${n.ok} 项正常</b>　<b style="color:#d97706">${n.warn} 项提醒</b>　<b style="color:#dc2626">${n.bad} 项异常</b></div>`+R.map(r=>`<div class="hc-row ${r.lv}"><div>${ic[r.lv]} <b>${esc(r.title)}</b></div>${r.detail?`<div class="hc-d">${esc(r.detail)}</div>`:''}</div>`).join('')}
