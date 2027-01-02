/* 会员现金表：分表版 Excel 导出（总表 + 选定分支各一个 sheet）。分支 = 下级里“有效店群名称”与上级不同的负责人及其整棵子树 */
let CSP=null;
function cspBranchesOf(roots,pm){const mp=new Map();
 const visit=(id,pn)=>{orderedKids(id).forEach(k=>{const kn=teamNameOf(k,pm).name;if(kn!==pn){let b=mp.get(kn);if(!b)mp.set(kn,b={name:kn,heads:[],sel:false,kids:null});b.heads.push(k)}else visit(k,pn)})};
 roots.forEach(r=>visit(r,teamNameOf(r,pm).name));return [...mp.values()]}
function cspFull(ids){const S=new Set();ids.forEach(h=>{(function w(id){if(S.has(id)||id==='ROOT'||!members.get(id))return;S.add(id);orderedKids(id).forEach(w)})(h)});return S}
function cspNode(path){let list=CSP.cands,n=null;for(const i of String(path).split('.').map(Number)){n=list[i];list=n.kids||[]}return n}
function cspToggle(path,on){const n=cspNode(path);n.sel=on;if(on&&!n.kids)n.kids=cspBranchesOf(n.heads,CSP.pm);cspDraw()}
function cspDraw(){const body=document.getElementById('cspBody');
 const lv=(list,pre,depth)=>list.length?list.map((n,i)=>{const p=pre===''?String(i):pre+'.'+i,cnt=cspFull(n.heads).size;
  return `<div style="margin-left:${depth*22}px;padding:4px 0"><label style="cursor:pointer"><input type="checkbox" ${n.sel?'checked':''} data-on-change="cspToggle('${p}',this.checked)"> <b>${esc(n.name||'（无店群名称）')}</b> <span style="color:var(--muted);font-size:12px">· ${cnt} 人 · 负责人 ${n.heads.length===1?esc(members.get(n.heads[0]).account):n.heads.length+' 个独立账号'}</span></label></div>`+(n.sel?lv(n.kids||[],p,depth+1):'')}).join(''):(depth===0?'<div style="color:var(--muted)">没有发现独立分支，将导出一个总表。</div>':'');
 body.innerHTML=`<label class="basedate" style="margin-bottom:10px"><span>总表标题</span> <input type="text" id="cspTitle" size="22" value="${esc(CSP.title)}"></label><div style="font-size:12px;color:var(--muted);margin:6px 0">勾选的分支：在所属表里显示一行绿色汇总，并单独生成一个 sheet；没勾选的，其成员直接列在所属表的明细里。勾选后可继续选它的下一级分支。</div>`+lv(CSP.cands,'',0)}
function cspOpen(){if(!can('cashCard'))return;if(!loaded)return alert('请先同步数据');
 let roots,label,title;const pm=ngParentMap();
 if(document.getElementById('cashMode').value==='team'){const v=cashTeamPick();if(v===null)return;const G=cashGroupInfo(v,false);roots=G.heads.slice();label=v;title=v+'总现金'}
 else{const acct=clean(document.getElementById('cashAccount').value);if(!acct)return alert('请先在“指定会员”里填一个账号（分表版需要指定账号或店群）');const id=norm(acct);if(!members.has(id)||id==='ROOT')return alert(`未找到会员账号“${acct}”，请检查输入`);roots=[id];label=members.get(id).account;const tn=teamNameOf(id,pm).name||members.get(id).name||label;title=tn.replace(/^店群/,'')+'总现金'}
 CSP={roots,label,pm,title,cands:cspBranchesOf(roots,pm)};cspDraw();document.getElementById('cspModal').style.display='flex'}
function cspClose(){document.getElementById('cspModal').style.display='none'}
let _xs=null;
function cspStyleLib(){return new Promise((res,rej)=>{if(_xs)return res(_xs);const old=window.XLSX,s=document.createElement('script');s.src='lib/xlsx-style.min.js';s.onload=()=>{_xs=window.XLSX;window.XLSX=old;res(_xs)};s.onerror=()=>rej(new Error('样式库加载失败'));document.head.appendChild(s)})}
async function cspExport(){if(!CSP)return;const title=clean(document.getElementById('cspTitle').value)||CSP.title;const box=document.getElementById('cashResult');
 let X;try{X=await cspStyleLib()}catch(e){return alert(e.message)}
 try{if(!(await cashFetch(box)))return}catch(err){box.innerHTML='';return alert(err instanceof AuthError?'后台登录已失效或未登录：请先打开后台页面登录，再导出':'读取充值/提现记录失败：'+(err.message||err))}
 box.innerHTML='';
 const num=v=>{const n=Number(String(v??'').replace(/,/g,''));return Number.isFinite(n)?n:0},r2=v=>Math.round(v*100)/100;
 const rcOf=id=>CD?r2(CD.rc.get(id)||0):(Number(members.get(id).recharge)||0),wdOf=id=>CD?r2(CD.wd.get(id)||0):(Number(members.get(id).withdraw)||0);
 const avOf=id=>Math.max(0,r2(num(members.get(id).balance)-1000));
 const idx=new Map();let ci=0;(function w(id){if(idx.has(id))return;idx.set(id,ci++);orderedKids(id).forEach(w)})(norm('root'));
 const now=new Date(),day=`${now.getFullYear()}/${pad2(now.getMonth()+1)}/${pad2(now.getDate())}`;
 const sums=S=>{let a=0,rc=0,wd=0;S.forEach(id=>{a+=avOf(id);rc+=rcOf(id);wd+=wdOf(id)});return {a:r2(a),rc:r2(rc),wd:r2(wd)}};
 const thin={style:'thin',color:{rgb:'BFBFBF'}},bd={top:thin,bottom:thin,left:thin,right:thin};
 const sty=(o)=>Object.assign({font:{name:'宋体',sz:11},alignment:{vertical:'center'},border:bd},o);
 const used=new Set(),sheetName=n=>{let b=String(n||'分支').replace(/[\\/?*\[\]:]/g,'_').slice(0,28)||'分支',nm=b,i=2;while(used.has(nm.toLowerCase()))nm=b.slice(0,26)+'_'+i++;used.add(nm.toLowerCase());return nm};
 const wb=X.utils.book_new();
 const build=(kind,name,yellow,roots,cands,titleTxt)=>{
  const full=cspFull(roots),sel=cands.filter(n=>n.sel),selHeads=new Set();sel.forEach(n=>n.heads.forEach(h=>selHeads.add(h)));
  const T=sums(full),cells=[],ws={},put=(r,c,v,s,t)=>{const a=X.utils.encode_cell({r,c});ws[a]={v,t:t||(typeof v==='number'?'n':'s'),s};return a};
  const green='E2EFDA';
  /* 表头区 */
  if(kind==='main'){put(0,0,titleTxt,sty({font:{name:'宋体',sz:12,bold:true},fill:{fgColor:{rgb:'FFF2CC'}},alignment:{horizontal:'center',vertical:'center',wrapText:true}}));put(1,0,'',sty({fill:{fgColor:{rgb:'FFF2CC'}}}))}
  else{put(0,0,name,sty({font:{name:'宋体',sz:12,bold:true},fill:{fgColor:{rgb:'FFF2CC'}},alignment:{horizontal:'center',vertical:'center'}}));put(1,0,'团队',sty({font:{name:'宋体',sz:11},fill:{fgColor:{rgb:'FFF2CC'}},alignment:{horizontal:'center',vertical:'center'}}))}
  const yl=sty({font:{name:'宋体',sz:14,bold:true},fill:{fgColor:{rgb:'FFFF00'}},alignment:{horizontal:'center',vertical:'center'}});
  put(0,1,yellow,yl);for(let c=2;c<=4;c++)put(0,c,'',yl);
  put(0,5,'可提余额',sty({font:{name:'宋体',sz:11,bold:true},fill:{fgColor:{rgb:'A9D18E'}},alignment:{horizontal:'center',vertical:'center'}}));
  put(0,6,T.a,sty({font:{name:'宋体',sz:12,bold:true},alignment:{horizontal:'center',vertical:'center'},numFmt:'#,##0.00'}));ws[X.utils.encode_cell({r:0,c:6})].z='#,##0.00';
  const lab=sty({font:{name:'宋体',sz:11,bold:true,color:{rgb:'FF0000'}},alignment:{horizontal:'center',vertical:'center'}}),val=sty({font:{name:'宋体',sz:11,bold:true,color:{rgb:'00B0F0'}},alignment:{horizontal:'center',vertical:'center'}});
  put(1,1,'总充值',lab);put(1,2,T.rc,val);put(1,3,'总提现',lab);put(1,4,T.wd,val);put(1,5,'总存款差',lab);const D=r2(T.rc-T.wd);
  put(1,6,D,sty({font:{name:'宋体',sz:12,bold:true,color:{rgb:D<0?'FF0000':'000000'}},alignment:{horizontal:'center',vertical:'center'}}));ws[X.utils.encode_cell({r:1,c:6})].z='#,##0.00';
  const hd=['日期','姓名','账号','账号可提金额','充值','提现','充提差'];hd.forEach((h,c)=>put(2,c,h,sty({font:{name:'宋体',sz:11,bold:true},fill:{fgColor:{rgb:'DDEBF7'}},alignment:{horizontal:'center',vertical:'center'}})));
  /* 明细 */
  let r=3;const rows=[];
  sel.slice().sort((a,b)=>(idx.get(a.heads[0])||0)-(idx.get(b.heads[0])||0)).forEach(n=>{const S=cspFull(n.heads),t=sums(S);rows.push({sum:true,name:n.name,acct:n.heads.length===1?members.get(n.heads[0]).account:'',a:t.a,rc:t.rc,wd:t.wd})});
  const seen=new Set(),walk=id=>{if(seen.has(id))return;seen.add(id);const m=members.get(id);if(!m)return;rows.push({name:m.name||'',acct:m.account,a:avOf(id),rc:rcOf(id),wd:wdOf(id)});orderedKids(id).forEach(k=>{if(!selHeads.has(k))walk(k)})};
  roots.forEach(walk);
  rows.forEach((x,i)=>{const bg=x.sum?{fill:{fgColor:{rgb:green}}}:{},d=r2(x.rc-x.wd);
   put(r,0,i===0?day:'',sty(Object.assign({alignment:{horizontal:'center',vertical:'center'}},bg)));
   put(r,1,x.name,sty(Object.assign({alignment:{horizontal:x.sum?'center':'left',vertical:'center'},font:{name:'宋体',sz:11,bold:!!x.sum}},bg)));
   put(r,2,x.acct,sty(Object.assign({alignment:{horizontal:'left',vertical:'center'}},bg)));
   [x.a,x.rc,x.wd].forEach((v,j)=>{put(r,3+j,v,sty(Object.assign({alignment:{horizontal:'right',vertical:'center'}},bg)));ws[X.utils.encode_cell({r,c:3+j})].z='#,##0.00'});
   put(r,6,d,sty(Object.assign({alignment:{horizontal:'right',vertical:'center'},font:{name:'宋体',sz:11,bold:true,color:{rgb:d<0?'FF0000':'000000'}}},bg)));ws[X.utils.encode_cell({r,c:6})].z='#,##0.00';r++});
  ws['!ref']=`A1:G${Math.max(r,4)}`;ws['!cols']=[{wch:13},{wch:14},{wch:13},{wch:16},{wch:13},{wch:13},{wch:13}];
  ws['!merges']=[{s:{r:0,c:1},e:{r:0,c:4}}].concat(kind==='main'?[{s:{r:0,c:0},e:{r:1,c:0}}]:[]);ws['!rows']=[{hpt:24},{hpt:20},{hpt:20}];
  X.utils.book_append_sheet(wb,ws,sheetName(kind==='main'?'总表':name));
  sel.forEach(n=>build('branch',n.name||'分支',n.heads.length===1?members.get(n.heads[0]).account:(n.name||'分支'),n.heads,n.kids||[],''))};
 build('main','',CSP.roots.length===1?members.get(CSP.roots[0]).account:CSP.label,CSP.roots,CSP.cands,title);
 const ds=`${now.getFullYear()}-${pad2(now.getMonth()+1)}-${pad2(now.getDate())}`;
 downloadBlob(new Blob([X.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),`会员现金表_分表_${CSP.label.replace(/[\\/:*?"<>|]/g,'_')}_${ds}.xlsx`);
 cspClose();showToast('已导出：'+wb.SheetNames.length+' 个 sheet（'+wb.SheetNames.join('、')+'）')}
