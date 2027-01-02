/* 本地存储保护：写 localStorage 失败（容量满等）时明确提示；所有 hongtu_ 开头的键同时镜像到独立的 IndexedDB，本地被清空时可恢复 */
(function(){
 var MDB='hongtu_ext_mirror',pend={},timer=null,warned=false;
 window.LS_FAIL=0;
 function openM(){return new Promise(function(res,rej){try{var r=indexedDB.open(MDB,1);r.onupgradeneeded=function(){r.result.createObjectStore('kv')};r.onsuccess=function(){res(r.result)};r.onerror=function(){rej(r.error)}}catch(e){rej(e)}})}
 function flush(){timer=null;var p=pend;pend={};openM().then(function(d){var tx=d.transaction('kv','readwrite'),s=tx.objectStore('kv');for(var k in p){if(p[k]===null)s.delete(k);else s.put(p[k],k)}}).catch(function(){})}
 function mirror(k,v){if(String(k).indexOf('hongtu_')!==0)return;pend[k]=v;if(!timer)timer=setTimeout(flush,600)}
 function warn(k,e){window.LS_FAIL++;if(warned)return;warned=true;var f=function(){var b=document.createElement('div');b.style.cssText='position:fixed;left:50%;top:60px;transform:translateX(-50%);background:#b91c1c;color:#fff;padding:10px 18px;border-radius:10px;font-size:13px;z-index:2147483600;box-shadow:0 8px 24px rgba(0,0,0,.3);max-width:80vw';b.textContent='⚠ 浏览器本地存储写入失败（'+k+'：'+(e&&e.name||e)+'）。最新设置已写入备份区，但建议立即“备份全部数据”，并清理浏览器存储空间。';b.onclick=function(){b.remove()};document.body.appendChild(b);setTimeout(function(){b.remove()},15000)};if(document.body)f();else document.addEventListener('DOMContentLoaded',f)}
 var P=Storage.prototype,oset=P.setItem,orem=P.removeItem;
 P.setItem=function(k,v){mirror(k,String(v));try{return oset.call(this,k,v)}catch(e){warn(k,e)}};
 P.removeItem=function(k){mirror(k,null);return orem.call(this,k)};
 window.lsUsage=function(){var n=0,items=[];try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i),l=(k.length+String(localStorage.getItem(k)).length)*2;n+=l;if(k.indexOf('hongtu_')===0)items.push([k,l])}}catch(e){}items.sort(function(a,b){return b[1]-a[1]});return {bytes:n,items:items}};
 /* 启动恢复：localStorage 里缺的 hongtu_ 键，从镜像取回；恢复后刷新一次 */
 document.addEventListener('DOMContentLoaded',function(){openM().then(function(d){return new Promise(function(res){var o={},tx=d.transaction('kv'),s=tx.objectStore('kv'),rq=s.openCursor();rq.onsuccess=function(){var c=rq.result;if(c){o[c.key]=c.value;c.continue()}else res(o)};rq.onerror=function(){res({})}})}).then(function(o){var n=0;for(var k in o){var cur=null;try{cur=localStorage.getItem(k)}catch(e){}if(cur===null&&o[k]!=null){try{oset.call(localStorage,k,o[k]);n++}catch(e){}}}
  if(n){var g='hongtu_restored_once';try{if(!sessionStorage.getItem(g)){sessionStorage.setItem(g,'1');location.reload()}}catch(e){}}}).catch(function(){})});
})();
