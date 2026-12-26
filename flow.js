/* 流量管理板块：批量给会员增加/减少流量（记录在每个会员的 m.push 里，批次信息单独保存，可整批撤销） */
const FLOW_KEY='hongtu_flow_batches';let FLOW_PV=null;
function flowBatches(){try{return JSON.parse(localStorage.getItem(FLOW_KEY)||'[]')}catch(e){return []}}
function flowSaveBatches(l){try{localStorage.setItem(FLOW_KEY,JSON.stringify(l.slice(0,200)))}catch(e){}}
function flowOrder(set){const out=[],seen=new Set();(function w(id){if(seen.has(id))return;seen.add(id);if(set.has(id))out.push(id);orderedKids(id).forEach(w)})(norm('root'));return out}
function flowMode(){const v=document.getElementById('flowSel').value;['sub','team','valid','list'].forEach(k=>{const e=document.getElementById('flowBox_'+k);if(e)e.style.display=k===v?'':'none'});FLOW_PV=null;document.getElementById('flowPrev').innerHTML=''}
function flowTeamFill(){const dl=document.getElementById('flowTeamList');if(dl)dl.innerHTML=cashTeamNames().map(n=>`<option value="${esc(n)}"></option>`).join('')}
function flowTokens(s){return String(s||'').split(/[\s,，、;；]+/).map(x=>clean(x)).filter(Boolean)}
function flowSelect(){const mode=document.getElementById('flowSel').value;let ids=[],desc='';
 if(mode==='sub'){const a=clean(document.getElementById('flowAcct').value),id=norm(a),sc=document.getElementById('flowScope').value;if(!a||!members.has(id)||id==='ROOT')return {err:`未找到账号“${a}”`};
  const S=new Set(sc==='kids'?orderedKids(id):sc==='self'?[id,...subIds(id)]:subIds(id));ids=flowOrder(S);desc=`账号 ${members.get(id).account} 子树（${{self:'含本人',nos:'不含本人',kids:'仅直属下级'}[sc]}）`}
 else if(mode==='team'){const v=clean(document.getElementById('flowTeam').value),names=cashTeamNames(),hit=names.find(n=>n===v)||names.find(n=>n.toLowerCase()===v.toLowerCase());if(!hit)return {err:v?`没有找到店群“${v}”，请从下拉候选里选择`:'请先选择店群名称'};
  const excl=document.getElementById('flowExcl').checked,G=cashGroupInfo(hit,excl);ids=flowOrder(G.S);desc=`店群「${hit}」${excl?'（已剔除独立分支）':'（含整棵子树）'}`}
 else if(mode==='valid'){const f=document.getElementById('flowVF').value,t=document.getElementById('flowVT').value,leg=document.getElementById('flowLegacy').checked;if(!f||!t)return {err:'请选择“成为有效会员”的起止日期'};if(f>t)return {err:'开始日期不能晚于结束日期'};
  updateLedger();const L=(SYNC.vl&&SYNC.vl.m)||{},S=new Set();members.forEach((m,id)=>{if(id==='ROOT'||isExpActive(m)||!isValidMember(m))return;const e=L[id];if(!e||!e[0])return;if(e[0]===LEGACY){if(leg)S.add(id)}else if(e[0]>=f&&e[0]<=t)S.add(id)});ids=flowOrder(S);desc=`${f} ~ ${t} 成为有效的会员${leg?'（含最早台账）':''}`}
 else if(mode==='all'){const S=new Set();members.forEach((m,id)=>{if(id!=='ROOT')S.add(id)});ids=flowOrder(S);desc='全部会员'}
 else{const toks=flowTokens(document.getElementById('flowList').value),S=new Set();let miss=0;toks.forEach(a=>{const id=norm(a);if(members.has(id)&&id!=='ROOT')S.add(id);else miss++});if(!S.size)return {err:'账号列表里没有找到任何会员'};ids=flowOrder(S);desc=`手动账号列表（${S.size} 个${miss?`，${miss} 个未找到`:''}）`}
 {const f=flowFilter(ids);if(f.err)return f;ids=f.ids;if(f.desc)desc+='；'+f.desc}
 const ex=new Set(flowTokens(document.getElementById('flowExclude').value).map(norm));if(ex.size){const n0=ids.length;ids=ids.filter(i=>!ex.has(i));desc+=`，排除 ${n0-ids.length} 个`}
 if(!ids.length)return {err:'没有符合条件的会员'};return {ids,desc}}

/* ===== 更多筛选条件（在上面选出的人里再取交集） ===== */
const flowV=id=>document.getElementById(id).value, flowNum=id=>{const v=flowV(id).trim();return v===''?null:Number(v)};
function flowIdleDays(id,m){const days=Object.keys(ship.days).sort(),first=days[0]||'',yday=addDay(todayStr(),-1);if(!first||first>yday)return 0;const rg=validMemberDateTime(m.registered),lo=rg&&rg.slice(0,10)>first?rg.slice(0,10):first;let k=0,d=yday;while(d>=lo&&k<400){if(hasOrder(dayAcc(d)[id]))break;k++;d=addDay(d,-1)}return k}
function flowLevels(){const lm=new Map(),vm=new Map();const vc=id=>{if(vm.has(id))return vm.get(id);vm.set(id,0);const mm=members.get(id);let n=mm&&isValidMember(mm)?1:0;orderedKids(id).forEach(k=>{n+=vc(k)});vm.set(id,n);return n};
 const lv=id=>{if(lm.has(id))return lm.get(id);if(!members.get(id))return 0;lm.set(id,0);const ks=orderedKids(id),cl=ks.map(lv),dv=ks.filter(k=>{const x=members.get(k);return !!x&&isValidMember(x)}).length,dc=cl.filter(v=>v>=1).length,tv=vc(id);let r=0;LEVELS.forEach((L,i)=>{if((i===0?dv:dc)>=L.direct&&tv>=L.team)r=i+1});lm.set(id,r);return r};return lv}
function flowFilter(ids){const cm=todayStr().slice(0,7),D=[];
 const rng=(a,b,lab)=>{if(a!=null&&b!=null&&a>b)return null;return 1};
 const bl=flowNum('fBalMin'),bh=flowNum('fBalMax'),pl=flowNum('fPlanMin'),ph=flowNum('fPlanMax'),cl=flowNum('fPctMin'),ch=flowNum('fPctMax'),idle=flowNum('fIdle'),rf=flowV('fRegF'),rt=flowV('fRegT'),lv=flowV('fLevel'),has=flowV('fHas'),ex=flowV('fExp'),va=flowV('fValid');
 if((bl!=null&&bh!=null&&bl>bh)||(pl!=null&&ph!=null&&pl>ph)||(cl!=null&&ch!=null&&cl>ch))return {err:'筛选条件里“最小值”不能大于“最大值”'};
 if(rf&&rt&&rf>rt)return {err:'注册时间段的开始不能晚于结束'};
 if(bl!=null||bh!=null)D.push(`余额${bl!=null?bl:''}~${bh!=null?bh:''}`);if(pl!=null||ph!=null)D.push(`本月规划${pl!=null?pl:''}~${ph!=null?ph:''}`);if(cl!=null||ch!=null)D.push(`完成率${cl!=null?cl:''}~${ch!=null?ch:''}%`);if(idle!=null&&idle>0)D.push(`连续无订单≥${idle}天`);if(rf||rt)D.push(`注册 ${rf||'…'}~${rt||'…'}`);
 if(lv!=='')D.push('等级='+(lv==='0'?'见习掌柜':LEVELS[+lv-1].name));if(has==='yes')D.push('已有流量记录');if(has==='no')D.push('没有流量记录');if(ex==='only')D.push('仅体验');if(ex==='no')D.push('排除体验');if(va==='yes')D.push('仅有效');if(va==='no')D.push('仅无效');
 if(!D.length)return {ids,desc:''};
 const lvOf=lv!==''?flowLevels():null;
 const out=ids.filter(id=>{const m=members.get(id);if(!m)return false;
  if(bl!=null||bh!=null){const b=Number(m.balance);if(String(m.balance??'').trim()===''||isNaN(b))return false;if(bl!=null&&b<bl)return false;if(bh!=null&&b>bh)return false}
  if(pl!=null||ph!=null){const e=effPlan(m,cm),v=e?e.v:null;if(v==null)return false;if(pl!=null&&v<pl)return false;if(ph!=null&&v>ph)return false}
  if(cl!=null||ch!=null){const g=planCalc(id,m,cm);if(!g||!(g.target>0))return false;if(cl!=null&&g.pctW<cl)return false;if(ch!=null&&g.pctW>ch)return false}
  if(idle!=null&&idle>0&&flowIdleDays(id,m)<idle)return false;
  if(rf||rt){const rg=validMemberDateTime(m.registered);if(!rg)return false;const d=rg.slice(0,10);if(rf&&d<rf)return false;if(rt&&d>rt)return false}
  if(lvOf&&lvOf(id)!==+lv)return false;
  if(has!==''&&has!=='any'){const h=(m.push||[]).some(r=>['wait','run'].includes(pushStatus(r)));if((has==='yes')!==h)return false}
  if(ex==='only'&&!isExpActive(m))return false;if(ex==='no'&&isExpActive(m))return false;
  if(va==='yes'&&!isValidMember(m))return false;if(va==='no'&&isValidMember(m))return false;
  return true});
 return {ids:out,desc:'筛选：'+D.join('，')}}
/* ===== 幅度 / 固定金额 / 随机 ===== */
function flowKindUi(){const k=flowV('flowKind'),rd=document.getElementById('flowRand').checked;document.getElementById('flowPctLab').textContent=(k==='fixed'?'每天金额（元，可负）':'幅度 %（可负）')+(rd?' 最小':'');document.getElementById('flowPct2Lab').style.display=rd?'':'none';document.getElementById('flowPct2Lab').firstElementChild.textContent=(k==='fixed'?'最大金额（元）':'最大幅度 %');FLOW_PV=null}
function flowGen(p,ids){const v=new Map(),dp=p.kind==='fixed'?100:10;ids.forEach(id=>{let x=p.rand?p.a+Math.random()*(p.b-p.a):p.a;x=Math.round(x*dp)/dp;v.set(id,x)});return v}
function flowSig(p,ids){return JSON.stringify([p.kind,p.a,p.b,p.rand,p.s,p.e,ids.length,ids[0],ids[ids.length-1]])}
function flowTxt(p){const f=x=>p.kind==='fixed'?((x>0?'+':'')+x+'元/天'):pfp(x);return p.rand?`${f(p.a)} ~ ${f(p.b)}（每人随机）`:f(p.a)}
function flowAddOf(p,m,x){if(p.kind==='fixed')return x;const b=pushDayBase(m,p.s);return b==null?0:Math.round(b*x)/100}
function flowParams(){const kind=flowV('flowKind'),rand=document.getElementById('flowRand').checked,a=Number(flowV('flowPct')),b=rand?Number(flowV('flowPct2')):a,s=document.getElementById('flowS').value,e=document.getElementById('flowE').value,t=todayStr(),F=kind==='fixed';
 const ok=x=>F?(isFinite(x)&&Math.abs(x)<=100000):(x>=-100&&x<=1000);
 if(flowV('flowPct').trim()===''||(rand&&flowV('flowPct2').trim()===''))return {err:F?'请填写金额（元）':'请填写幅度（%）'};
 if(!ok(a)||!ok(b))return {err:F?'金额范围：-100000 ~ 100000 元/天':'幅度范围：-100 ~ 1000 %'};
 if(rand&&a>b)return {err:'随机范围的最小值不能大于最大值'};if(a===0&&b===0)return {err:F?'金额不能为 0':'幅度不能为 0'};
 if(!s||!e)return {err:'请选择开始和结束日期'};if(s<t)return {err:'开始日期不能早于今天'};if(e<s)return {err:'结束日期不能早于开始日期'};
 return {kind,rand,a,b,s,e,mode:flowV('flowMd'),note:clean(flowV('flowNote'))}}
const flowF=v=>(v>=0?'+':'')+v.toFixed(2);
function flowPreview(){if(!isAdmin())return;if(!loaded)return alert('请先同步数据');const box=document.getElementById('flowPrev'),sel=flowSelect();if(sel.err){box.innerHTML=`<div class="notice error">${esc(sel.err)}</div>`;FLOW_PV=null;return}
 const p=flowParams();FLOW_PV={ids:sel.ids,desc:sel.desc};let vals=null;if(!p.err){vals=flowGen(p,sel.ids);FLOW_PV.vals=vals;FLOW_PV.sig=flowSig(p,sel.ids)}
 let rows=[],noPlan=0,tot=0,has=0,skip=0;
 sel.ids.forEach(id=>{const m=members.get(id),b=pushDayBase(m,p.err?todayStr():p.s),x=vals?vals.get(id):0,add=p.err?0:(x===0?0:flowAddOf(p,m,x));if(!p.err&&x===0)skip++;if(b==null&&(p.err||p.kind!=='fixed'))noPlan++;tot+=add;const ex=pushRuns(m).length+(m.push||[]).filter(r=>pushStatus(r)==='wait').length;if(ex)has++;rows.push({id,m,b,x,add,ex})});
 const sum=`<div style="margin:8px 0;font-size:13px">范围：<b>${esc(sel.desc)}</b> · 共 <b>${sel.ids.length}</b> 人${p.err?`（${esc(p.err)}，下表只显示基础日规划）`:` · ${esc(flowTxt(p))}${p.rand?`（<a href="#" data-on-click="flowPreview();return false">🎲 重新随机</a>）`:''} · 规划为空 ${noPlan} 人${p.kind==='fixed'?'':'（加减额按 0）'} · 已有进行中/未开始流量记录 ${has} 人${skip?` · 随机后为 0 被跳过 ${skip} 人`:''} · 每天合计 <b>${flowF(tot)}</b> 元`}</div>`;
 box.innerHTML=sum+`<div class="toolbar" style="gap:8px;margin-bottom:6px"><button class="btn-ghost" data-on-click="flowExportPreview()">📥 导出此名单</button><button class="btn-ghost" data-on-click="flowExportTomorrow()">📥 导出“明天规划清单”</button></div><div class="proxy-table-wrap" style="max-height:340px;overflow:auto"><table class="proxy-table"><thead><tr><th>账号</th><th>姓名</th><th>日规划（基础）</th>${p.rand?'<th>本人幅度</th>':''}<th>每天调整</th><th>调整后</th><th>已有流量记录</th></tr></thead><tbody>${rows.slice(0,300).map(x=>`<tr><td>${esc(x.m.account)}</td><td>${esc(x.m.name)}</td><td>${x.b==null?'—':x.b.toFixed(2)}</td>${p.rand?`<td>${p.kind==='fixed'?x.x+'元':pfp(x.x)}</td>`:''}<td>${p.err?'—':flowF(x.add)}</td><td>${x.b==null?'—':Math.max(0,x.b+x.add).toFixed(2)}</td><td>${x.ex?x.ex+' 条':''}</td></tr>`).join('')}</tbody></table></div>${rows.length>300?`<div class="footer-note">只显示前 300 人，导出名单可看全部。</div>`:''}`}
function flowApply(){if(!isAdmin())return;if(!loaded)return alert('请先同步数据');const sel=flowSelect();if(sel.err)return alert(sel.err);const p=flowParams();if(p.err)return alert(p.err);if(!p.note)return alert('请填写批次备注（为什么这么调）');
 const n=sel.ids.length;if(!confirm(`确认对「${sel.desc}」共 ${n} 人执行流量调整？\n\n${p.kind==='fixed'?'金额':'幅度'} ${flowTxt(p)}，${p.s} ~ ${p.e}，${p.mode==='replace'?'替换同期已有记录':'叠加在已有记录上'}\n备注：${p.note}\n\n之后可以在下方“批次记录”里整批撤销。`))return;
 if(n>500&&!confirm(`人数较多（${n} 人），请再确认一次。`))return;
 const sg=flowSig(p,sel.ids),vals=(FLOW_PV&&FLOW_PV.sig===sg&&FLOW_PV.vals)?FLOW_PV.vals:flowGen(p,sel.ids);let skipN=0;
 const bid='B'+Date.now(),t=todayStr();let cancelledN=0;
 sel.ids.forEach((id,i)=>{const x=vals.get(id);if(!x){skipN++;return}const m=members.get(id);if(!m)return;if(!m.push)m.push=[];
  if(p.mode==='replace')m.push.forEach(r=>{if(!r.cancelled&&r.end>=t&&!(r.end<p.s||r.start>p.e)){if(r.add==null&&t>=r.start){const b=pushDayBase(m,r.start);r.add=b==null?0:Math.round(b*r.pct)/100}r.cancelled=t;cancelledN++}});
  const F=p.kind==='fixed',rec={id:bid+'_'+i,pct:F?0:x,fixed:F,start:p.s,end:p.e,add:F?x:null,created:t,cancelled:'',batch:bid,note:p.note};if(!F&&p.s===t){const b=pushDayBase(m,p.s);rec.add=b==null?0:Math.round(b*x)/100}m.push.push(rec)});
 saveMembers();const L=flowBatches();L.unshift({id:bid,t:new Date().toLocaleString('zh-CN',{hour12:false}),desc:sel.desc,n:n-skipN,txt:flowTxt(p),pct:p.a,s:p.s,e:p.e,mode:p.mode,note:p.note});flowSaveBatches(L);
 FLOW_PV=null;document.getElementById('flowPrev').innerHTML='';flowRenderBatches();try{renderDetail()}catch(e){}showToast(`已对 ${n-skipN} 人添加流量调整${cancelledN?`（替换了 ${cancelledN} 条同期记录）`:''}`)}
function flowStat(b){let act=0,end=0,can=0,w=0;members.forEach(m=>(m.push||[]).forEach(r=>{if(r.batch!==b.id)return;const s=pushStatus(r);if(s==='run'||s==='wait')act++;else if(s==='end')end++;else can++}));return {act,end,can}}
function flowRenderBatches(){const host=document.getElementById('flowBatches');if(!host)return;flowBanner();const L=flowBatches();
 host.innerHTML=L.length?`<table class="proxy-table"><thead><tr><th>时间</th><th>范围</th><th>人数</th><th>幅度</th><th>起止</th><th>方式</th><th>备注</th><th>状态</th><th></th></tr></thead><tbody>${L.map(b=>{const s=flowStat(b);return `<tr><td>${esc(b.t)}</td><td>${esc(b.desc)}</td><td>${b.n}</td><td>${esc(b.txt||pfp(b.pct))}</td><td>${b.s.slice(5)}~${b.e.slice(5)}</td><td>${b.mode==='replace'?'替换':'叠加'}</td><td>${esc(b.note)}</td><td>${s.act?`生效/待生效 ${s.act}`:''}${s.end?` 已结束 ${s.end}`:''}${s.can?` 已取消 ${s.can}`:''}</td><td>${s.act?`<button class="btn-ghost" data-on-click="flowUndo('${b.id}')">撤销整批</button>`:''}</td></tr>`}).join('')}</tbody></table>`:'<div class="footer-note">还没有批量操作记录。</div>'}
function flowUndo(bid){if(!isAdmin())return;const b=flowBatches().find(x=>x.id===bid);if(!b)return;if(!confirm(`撤销批次（${b.desc}，${b.txt||pfp(b.pct)}，${b.s}~${b.e}）？\n未结束的记录会被取消，已过去的天数保留为历史。`))return;
 const t=todayStr();let n=0;members.forEach(m=>(m.push||[]).forEach(r=>{if(r.batch===bid&&['wait','run'].includes(pushStatus(r))){if(r.add==null&&t>=r.start){const bb=pushDayBase(m,r.start);r.add=bb==null?0:Math.round(bb*r.pct)/100}r.cancelled=t;n++}}));
 saveMembers();flowRenderBatches();try{renderDetail()}catch(e){}showToast(`已撤销 ${n} 条记录`)}
function flowDl(aoa,name,widths){const ws=XLSX.utils.aoa_to_sheet(aoa);ws['!cols']=widths.map(w=>({wch:w}));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Sheet1');downloadBlob(new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),name)}
function flowExportPreview(){if(!FLOW_PV)return;const p=flowParams(),aoa=[['账号','姓名','日规划（基础）','每天调整','调整后']];FLOW_PV.ids.forEach(id=>{const m=members.get(id),b=pushDayBase(m,p.err?todayStr():p.s),x=(FLOW_PV.vals&&FLOW_PV.vals.get(id))||0,add=p.err||!x?0:Math.round(flowAddOf(p,m,x)*100)/100;aoa.push([m.account,m.name,b==null?'':Math.round(b*100)/100,p.err?'':add,b==null?'':Math.max(0,Math.round((b+add)*100)/100)]);});flowDl(aoa,`流量管理名单_${todayStr()}.xlsx`,[14,14,14,12,12])}
function flowExportTomorrow(){if(!FLOW_PV)return;const mk=todayStr().slice(0,7),t=addDay(todayStr(),1),aoa=[[`明天（${t}）规划清单`],['账号','姓名','基础日均','明日流量调整','合计']];
 FLOW_PV.ids.forEach(id=>{const m=members.get(id),g=planCalc(id,m,mk);if(!g||g.avg==null){aoa.push([m.account,m.name,'','','']);return}const pu=(m.push||[]).filter(r=>!r.cancelled&&r.start<=t&&t<=r.end).reduce((s,r)=>s+pushAmt(m,r).v,0);aoa.push([m.account,m.name,Math.round(g.avg*100)/100,Math.round(pu*100)/100,Math.max(0,Math.round((g.avg+pu)*100)/100)])});
 flowDl(aoa,`明天规划清单_${t}.xlsx`,[14,14,12,14,12])}

/* ===== 保存常用条件 ===== */
const FLOW_PKEY='hongtu_flow_presets',FLOW_PIDS=['flowSel','flowAcct','flowScope','flowTeam','flowExcl','flowVF','flowVT','flowLegacy','flowList','flowExclude','flowKind','flowPct','flowRand','flowPct2','flowMd','flowNote','fBalMin','fBalMax','fPlanMin','fPlanMax','fPctMin','fPctMax','fIdle','fRegF','fRegT','fLevel','fHas','fExp','fValid'];
function flowPresets(){try{return JSON.parse(localStorage.getItem(FLOW_PKEY)||'{}')}catch(e){return {}}}
function flowPresetFill(sel){const P=flowPresets(),h=document.getElementById('flowPreset');if(!h)return;h.innerHTML='<option value="">— 选择已保存的条件 —</option>'+Object.keys(P).map(n=>`<option value="${esc(n)}"${n===sel?' selected':''}>${esc(n)}</option>`).join('')}
function flowPresetSave(){const n=clean(document.getElementById('flowPresetName').value);if(!n)return alert('请先给这组条件起个名字');const P=flowPresets();if(P[n]&&!confirm(`“${n}”已存在，覆盖？`))return;const o={};FLOW_PIDS.forEach(id=>{const e=document.getElementById(id);o[id]=e.type==='checkbox'?e.checked:e.value});P[n]=o;try{localStorage.setItem(FLOW_PKEY,JSON.stringify(P))}catch(e){return alert('保存失败：浏览器存储不可用')}flowPresetFill(n);showToast(`已保存条件“${n}”`)}
function flowPresetLoad(){const n=document.getElementById('flowPreset').value;if(!n)return;const o=flowPresets()[n];if(!o)return;FLOW_PIDS.forEach(id=>{const e=document.getElementById(id);if(!e||!(id in o))return;if(e.type==='checkbox')e.checked=!!o[id];else e.value=o[id]});document.getElementById('flowPresetName').value=n;flowMode();flowKindUi();showToast(`已载入“${n}”（开始/结束日期不变，请自行确认）`)}
function flowPresetDel(){const n=document.getElementById('flowPreset').value;if(!n)return;if(!confirm(`删除已保存的条件“${n}”？`))return;const P=flowPresets();delete P[n];try{localStorage.setItem(FLOW_PKEY,JSON.stringify(P))}catch(e){}flowPresetFill('')}
/* ===== 到期提醒横幅 ===== */
function flowExpiry(){const t=todayStr(),tm=addDay(t,1),o={t:0,m:0,tb:new Set(),mb:new Set()};members.forEach(m=>(m.push||[]).forEach(r=>{if(r.cancelled||r.start>r.end)return;if(r.end===t){o.t++;o.tb.add(r.batch||r.id)}else if(r.end===tm){o.m++;o.mb.add(r.batch||r.id)}}));return o}
function flowBanner(){const h=document.getElementById('flowBanner');if(!h)return;const o=flowExpiry();h.innerHTML=(o.t||o.m)?`<div class="notice" style="margin-bottom:10px">⏰ 流量调整到期提醒：<b>今天到期 ${o.t} 条</b>（${o.tb.size} 个批次/单条），<b>明天到期 ${o.m} 条</b>（${o.mb.size} 个批次/单条）。需要续期的话，请重新做一个批次。</div>`:''}
document.addEventListener('DOMContentLoaded',()=>{const t=todayStr(),s=document.getElementById('flowS'),e=document.getElementById('flowE');if(s){s.min=t;s.value=t}if(e){e.min=t;e.value=t}const a=document.getElementById('flowVF'),b=document.getElementById('flowVT');if(a)a.value=t.slice(0,8)+'01';if(b)b.value=t;flowTeamFill();flowRenderBatches();flowPresetFill('');flowKindUi();flowBanner();
 setInterval(()=>{const c=document.getElementById('flowCard');if(c&&c.classList.contains('active-module')){flowTeamFill();flowBanner()}},5000);
 /* 一次性：取消手动规划后，把磁盘里旧的手动规划数据也清掉 */
 const iv=setInterval(()=>{if(!loaded)return;clearInterval(iv);try{if(!localStorage.getItem('hongtu_plans_wiped')){saveMembers();localStorage.setItem('hongtu_plans_wiped','1')}}catch(e){}},2000)});
