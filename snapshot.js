/* 导出“云端只读快照”：把当前全部数据（会员、每日订单汇总、同步状态、充提缓存）加密成一个 snapshot.json，
   你自己把它上传到云空间（如 GitHub Pages），别人用只读网页版 + 密码查看。仅 admin 可用。 */
function snapOpen(){if(!isAdmin())return;document.getElementById('snapMsg').textContent='';document.getElementById('snapPw').value='';document.getElementById('snapPw2').value='';document.getElementById('snapModal').style.display='flex';try{snapFillForm()}catch(e){}}
function snapClose(){document.getElementById('snapModal').style.display='none'}
/* ---------- 自动上传到 GitHub（可选）----------
   原理：每次同步成功后，在插件里用你设的密码加密 → 通过 GitHub 接口把 snapshot.json 提交到你的仓库。
   为了不让仓库越传越大，每次都是“只保留最新一次提交”（旧版本不再保留）。
   令牌（token）只保存在这台电脑的浏览器里，且只应该给这一个仓库的“内容读写”权限。 */
const SNAP_CFG='hongtu_snap_cfg',SNAP_LAST='hongtu_snap_last2';let snapBusy=false;
function snapCfg(){try{return JSON.parse(localStorage.getItem(SNAP_CFG)||'{}')||{}}catch(e){return {}}}
function snapLast(){try{return JSON.parse(localStorage.getItem(SNAP_LAST)||'null')}catch(e){return null}}
function snapSetLast(o){try{localStorage.setItem(SNAP_LAST,JSON.stringify(o))}catch(e){}}
async function snapBuildEnv(pw){await dbReady;const b=buildBackup();delete b.perm;b.kv={rechCache:(await idbGet('rechCache').catch(()=>null))||null,wdCache:(await idbGet('wdCache').catch(()=>null))||null};return {env:await snapEncrypt(b,pw),n:b.members.list.length,d:b.days.length}}
async function ghApi(c,method,url,body){const r=await fetch('https://api.github.com/repos/'+c.owner+'/'+c.repo+url,{method,headers:{'Authorization':'Bearer '+c.token,'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 let j=null;try{j=await r.json()}catch(e){}
 if(!r.ok){const hint=r.status===401?'（令牌无效或已过期）':r.status===403?'（令牌没有这个仓库的 Contents 读写权限，或被限流）':r.status===404?'（仓库名/分支不对，或令牌没有访问这个仓库的权限）':r.status===422?'（分支名可能不对）':'';throw new Error(`GitHub ${r.status}${hint}：${(j&&j.message)||''}（出错步骤：${method} ${url.split('?')[0]}）`)}return j}
async function snapUpload(env,c){const bytes=new TextEncoder().encode(JSON.stringify(env));
 const ref=await ghApi(c,'GET','/git/ref/heads/'+encodeURIComponent(c.branch)),commit=await ghApi(c,'GET','/git/commits/'+ref.object.sha);
 const blob=await ghApi(c,'POST','/git/blobs',{content:snapB64(bytes),encoding:'base64'});
 const tree=await ghApi(c,'POST','/git/trees',{base_tree:commit.tree.sha,tree:[{path:c.path,mode:'100644',type:'blob',sha:blob.sha}]});
 const nc=await ghApi(c,'POST','/git/commits',{message:'snapshot '+new Date().toISOString(),tree:tree.sha,parents:[]});
 await ghApi(c,'PATCH','/git/refs/heads/'+encodeURIComponent(c.branch),{sha:nc.sha,force:true});return bytes.length}
function snapCfgValid(c){return c&&c.owner&&c.repo&&c.token&&c.pw&&c.path&&c.branch}
async function snapRun(c,why){if(snapBusy)return {ok:false,msg:'上一次上传还没结束'};snapBusy=true;
 try{const {env,n,d}=await snapBuildEnv(c.pw);const sz=await snapUpload(env,c);const r={t:Date.now(),ok:true,msg:`${why}：已上传（${(sz/1048576).toFixed(2)} MB，会员 ${n}，订单汇总 ${d} 天）`};snapSetLast(r);return r}
 catch(e){const r={t:Date.now(),ok:false,msg:`${why}失败：${e.message||e}`};snapSetLast(r);return r}
 finally{snapBusy=false;try{snapRenderLast()}catch(e){}}}
/* 同步成功后自动调用（extras.js 的 afterSyncExtras 里）：开了自动上传、距离上次上传超过设定分钟数才传 */
async function snapAuto(){if(!isAdmin())return;const c=snapCfg();if(!c.auto||!snapCfgValid(c))return;const l=snapLast(),gap=Math.max(5,+c.minMin||30)*60000;if(l&&l.ok&&Date.now()-l.t<gap)return;
 const r=await snapRun(c,'自动上传');if(!r.ok)try{showToast('⚠ '+r.msg)}catch(e){}}
function snapRenderLast(){const e=document.getElementById('snapLast');if(!e)return;const l=snapLast();e.innerHTML=l?`<span style="color:${l.ok?'#16a34a':'#dc2626'}">${l.ok?'✓':'✗'} ${new Date(l.t).toLocaleString('zh-CN',{hour12:false})}　${esc(l.msg)}</span>`:'<span style="color:#64748b">还没有上传记录</span>'}
function snapReadForm(){const g=id=>document.getElementById(id);return {owner:clean(g('snapOwner').value),repo:clean(g('snapRepo').value),branch:clean(g('snapBranch').value)||'main',path:clean(g('snapPath').value)||'snapshot.json',token:g('snapToken').value.trim(),pw:g('snapPw').value,auto:g('snapAuto').checked,minMin:Math.max(5,+g('snapMin').value||30)}}
function snapFillForm(){const c=snapCfg(),g=id=>document.getElementById(id);g('snapOwner').value=c.owner||'';g('snapRepo').value=c.repo||'';g('snapBranch').value=c.branch||'main';g('snapPath').value=c.path||'snapshot.json';g('snapToken').value=c.token||'';g('snapAuto').checked=!!c.auto;g('snapMin').value=c.minMin||30;if(c.pw){g('snapPw').value=c.pw;g('snapPw2').value=c.pw}snapRenderLast()}
function snapCheckPw(){const p1=document.getElementById('snapPw').value,p2=document.getElementById('snapPw2').value;if(p1.length<8)return '密码至少 8 位。';if(p1!==p2)return '两次输入的密码不一致。';return ''}
function snapSaveCfg(){if(!isAdmin())return;const m=document.getElementById('snapMsg'),c=snapReadForm(),e=snapCheckPw();
 if(c.auto||c.token){if(e){m.textContent=e;return}if(!c.owner||!c.repo||!c.token){m.textContent='自动上传需要填写 GitHub 用户名、仓库名和令牌。';return}}
 try{localStorage.setItem(SNAP_CFG,JSON.stringify(c));m.textContent='已保存设置。'+(c.auto?`同步成功后会自动上传（最短间隔 ${c.minMin} 分钟）。`:'未开启自动上传。')}catch(x){m.textContent='保存失败：浏览器存储不可用'}}
async function snapTestUpload(){if(!isAdmin())return;const m=document.getElementById('snapMsg'),c=snapReadForm(),e=snapCheckPw();if(e){m.textContent=e;return}
 if(!c.owner||!c.repo||!c.token){m.textContent='请填写 GitHub 用户名、仓库名和令牌。';return}if(!loaded){m.textContent='请先同步或恢复数据。';return}
 try{localStorage.setItem(SNAP_CFG,JSON.stringify(c))}catch(x){}m.textContent='正在加密并上传，请稍候…';const r=await snapRun(c,'手动上传');m.textContent=r.msg+(r.ok?'。1～2 分钟后网页版生效。':'')}
async function snapExport(){if(!isAdmin())return;const msg=document.getElementById('snapMsg'),p1=document.getElementById('snapPw').value,p2=document.getElementById('snapPw2').value;
 if(!loaded){msg.textContent='请先同步或恢复数据。';return}
 if(p1.length<8){msg.textContent='密码至少 8 位（建议字母+数字，别人用它才能打开快照）。';return}if(p1!==p2){msg.textContent='两次输入的密码不一致。';return}
 msg.textContent='正在加密，请稍候…';
 try{await dbReady;const b=buildBackup();delete b.perm;b.kv={rechCache:(await idbGet('rechCache').catch(()=>null))||null,wdCache:(await idbGet('wdCache').catch(()=>null))||null};
  const env=await snapEncrypt(b,p1),txt=JSON.stringify(env),n=new Date();
  downloadBlob(new Blob([txt],{type:'application/json'}),'snapshot.json');
  msg.textContent=`已导出 snapshot.json（${(txt.length/1048576).toFixed(2)} MB，会员 ${b.members.list.length} 个，订单汇总 ${b.days.length} 天）。请把它上传到云空间，覆盖旧的 snapshot.json。`;
  try{localStorage.setItem('hongtu_snap_last',String(Date.now()))}catch(e){}
 }catch(e){msg.textContent='导出失败：'+(e.message||e)}}
