/* 云端快照的加密 / 解密（插件导出和只读网页版共用）：gzip 压缩 → PBKDF2(SHA-256) 派生密钥 → AES-GCM 加密。云端只存密文，密码不会离开你的电脑 */
const SNAP_ITER=250000;
function snapB64(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)}
function snapUnB64(s){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
async function snapKey(pw,salt,iter){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:iter,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function snapPipe(u8,T){const s=new Blob([u8]).stream().pipeThrough(new T('gzip'));return new Uint8Array(await new Response(s).arrayBuffer())}
async function snapEncrypt(obj,pw){const z=await snapPipe(new TextEncoder().encode(JSON.stringify(obj)),CompressionStream),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await snapKey(pw,salt,SNAP_ITER),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,z));
 return {app:'鸿途云端快照',v:1,iter:SNAP_ITER,salt:snapB64(salt),iv:snapB64(iv),exportedAt:obj.exportedAt||'',ct:snapB64(ct)}}
async function snapDecrypt(env,pw){if(!env||env.app!=='鸿途云端快照'||!env.ct)throw new Error('这不是云端快照文件');
 let z;try{const key=await snapKey(pw,snapUnB64(env.salt),env.iter||SNAP_ITER);z=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:snapUnB64(env.iv)},key,snapUnB64(env.ct)))}catch(e){throw new Error('密码不对，或文件已损坏')}
 return JSON.parse(new TextDecoder().decode(await snapPipe(z,DecompressionStream)))}
