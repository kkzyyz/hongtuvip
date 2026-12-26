/* 只读网页版：从云端的加密快照 snapshot.json 读取数据（需要密码），界面和计算与插件一致；没有任何同步、修改、写回云端的功能。 */
(function(){
 window.VIEWER=true;let KV={},PW='',LASTT='',busy=false;
 const $=id=>document.getElementById(id);
 /* 禁掉所有联网/写入：不碰后台、不写本地数据库 */
 window.getToken=async()=>'viewer';window.syncAll=async()=>{};window.openAdmin=()=>{};
 window.idbGet=async k=>KV[k];
 window.rechargeCache=async()=>{const c=KV.rechCache;return c&&c.recs?Object.values(c.recs):[]};
 window.fetchAllRecords=async(path)=>{if(path===RECHARGE_PATH){const c=KV.rechCache;return c&&c.recs?Object.values(c.recs).map(r=>({memberId:r[0],rechargeAmountActual:r[2],approvalTimeInt:r[3],rechargeTimeInt:r[3]})):[]}if(path===WITHDRAW_PATH){const c=KV.wdCache;return c&&c.recs?Object.values(c.recs).map(r=>({memberId:r[0],reviewStatus:'3',withdrawAmount:r[2],approvalTimeInt:r[3],withdrawTimeInt:r[3]})):[]}return []};
 const css=document.createElement('style');css.textContent='#lockScreen,#syncBtn,[data-on-click="openBk()"],[data-on-click="openAdmin()"],#autoSync,label[for=autoSync],[data-on-click="backupAll()"],[data-on-click="snapOpen()"],#restoreInput,[data-on-click*="restoreInput"]{display:none!important}#overviewCard .status .badge:nth-child(2){display:none!important}#snapGate{position:fixed;inset:0;z-index:2147483000;background:linear-gradient(160deg,#0f172a,#1e3a5f);display:flex;align-items:center;justify-content:center}#snapGate form{background:#fff;border-radius:16px;padding:28px 30px;width:min(380px,92vw);box-shadow:0 20px 60px rgba(0,0,0,.4)}#snapGate h2{margin:0 0 6px;font-size:20px;color:#0f172a}#snapGate p{margin:0 0 14px;font-size:13px;color:#64748b}#snapGate input[type=password]{width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:15px;box-sizing:border-box}#snapGate button{margin-top:12px;width:100%;padding:11px;border:0;border-radius:10px;background:#2563eb;color:#fff;font-size:15px;cursor:pointer}#snapGate .err{color:#dc2626;font-size:13px;min-height:18px;margin-top:8px}#snapGate .file{margin-top:10px;font-size:12px;color:#64748b;text-align:center}';document.head.appendChild(css);
 const g=document.createElement('div');g.id='snapGate';g.innerHTML='<div id="snapAuto" style="display:none;color:#fff;font-size:15px">正在打开…</div><form id="snapForm" autocomplete="off"><h2>🌳 鸿途电商管理系统</h2><p>数据已加密存放在云端，请输入查看密码。</p><input type="password" id="snapPass" placeholder="查看密码" autocomplete="current-password"><label style="display:flex;align-items:center;gap:6px;margin-top:10px;font-size:13px;color:#475569"><input type="checkbox" id="snapRemember" checked> 记住密码（下次自动打开）</label><button type="submit">打 开</button><div class="err" id="snapErr"></div><div class="file">或 <a href="#" id="snapPick">选择本地的 snapshot.json 文件</a><input type="file" id="snapFile" accept=".json" style="display:none"></div></form>';document.body.appendChild(g);
 const PWK='hongtu_view_pw',err=m=>{$('snapErr').textContent=m};
 const gateShow=form=>{$('snapForm').style.display=form?'':'none';$('snapAuto').style.display=form?'none':''};
 async function load(env,pw){const d=await snapDecrypt(env,pw);await dbReady;dbOk=false;
  DAYS=new Map((d.days||[]).map(o=>[o.d,o]));SYNC=d.sync||{};ORDER_IDS=new Map();KV=d.kv||{};rebuildShip();curMonth='';
  try{if(d.style&&Object.keys(d.style).length){localStorage.setItem(LS,JSON.stringify(d.style));loadStyles()}}catch(e){}
  applyMembers(d.members.list,d.members.sheetName||'会员表',false,'（云端快照）');LASTT=env.exportedAt||'';
  try{renderSyncStatus()}catch(e){}
  const w=$('whoami');if(w)w.textContent='数据更新于 '+(typeof fmtTime==='function'?fmtTime(LASTT):LASTT)}
 function enter(){ROLE='limited';PERM={overviewCard:true,treeCard:true,detailCard:true,cashCard:true,teamCard:true,alertCard:true,trendCard:true,queryCard:true,newGuestCard:true,configCard:true,congratsCard:true};
  document.body.classList.add('unlocked','role-limited','viewer-mode');applyPerms();$('snapGate').style.display='none';
  const ob=document.querySelector('.rail-item[data-view="overviewCard"]');try{switchModule('overviewCard',ob)}catch(e){}}
 let entered=false;
 async function go(env){if(busy)return;busy=true;err('');const pw=$('snapPass').value||PW;
  try{if(!pw)throw new Error('请输入密码');await load(env,pw);PW=pw;if(!entered){entered=true;enter()}$('snapPass').value='';try{if($('snapRemember').checked)localStorage.setItem(PWK,pw);else localStorage.removeItem(PWK)}catch(x){}}catch(e){err(e.message||String(e));gateShow(true)}busy=false}
 async function fetchEnv(){const r=await fetch('snapshot.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error('读取云端快照失败（HTTP '+r.status+'）');return r.json()}
 $('snapForm').addEventListener('submit',async e=>{e.preventDefault();err('');if(!$('snapPass').value){err('请输入密码');return}
  let env;try{env=await fetchEnv()}catch(x){err(x.message||String(x));return}go(env)});
 $('snapPick').addEventListener('click',e=>{e.preventDefault();$('snapFile').click()});
 $('snapFile').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;let env;try{env=JSON.parse(await f.text())}catch(x){err('文件不是有效的 JSON');return}go(env)});
 /* 每 5 分钟自动检查一次云端有没有新快照 */
 setInterval(async()=>{if(!entered||busy||document.hidden)return;try{const env=await fetchEnv();if((env.exportedAt||'')!==LASTT){busy=true;try{await load(env,PW);try{renderDetail()}catch(e){}}catch(x){if(/密码/.test(x.message||'')){try{localStorage.removeItem(PWK)}catch(e){}entered=false;document.body.classList.remove('unlocked');$('snapGate').style.display='flex';gateShow(true);err('密码已更换，请输入新密码')}}busy=false}}catch(e){}},300000);
 /* 自动登录：用上次记住的密码；密码换了（解不开）就回到输入界面 */
 let saved='';try{saved=localStorage.getItem(PWK)||''}catch(e){}
 if(saved){gateShow(false);(async()=>{try{const env=await fetchEnv();PW=saved;await go(env);if(!entered){try{localStorage.removeItem(PWK)}catch(e){}err('已保存的密码不再有效（可能已更换），请重新输入新密码')}}catch(e){err(e.message||String(e));gateShow(true)}})()}
 else setTimeout(()=>{try{$('snapPass').focus()}catch(e){}},0);
 window.viewerLogout=()=>{try{localStorage.removeItem(PWK)}catch(e){}location.reload()};
 {const w=$('whoami');if(w&&w.parentNode){const b=document.createElement('button');b.type='button';b.className='btn-ghost';b.textContent='退出';b.title='退出并清除已记住的密码';b.addEventListener('click',()=>{if(confirm('退出并清除已记住的密码？'))viewerLogout()});w.parentNode.insertBefore(b,w.nextSibling)}}
})();
