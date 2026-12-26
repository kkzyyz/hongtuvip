/* 皮肤：light 白色调（默认）/ dark 黑色调 / blue 浅蓝护眼；只保存在本机浏览器（每台电脑各自设置） */
(function(){
 var KEY='hongtu_skin_v1';
 function get(){try{var v=localStorage.getItem(KEY);return v==='dark'||v==='blue'?v:'light'}catch(e){return 'light'}}
 function apply(v){var c=document.documentElement.classList;c.remove('skin-dark','skin-blue');if(v==='dark')c.add('skin-dark');else if(v==='blue')c.add('skin-blue');
  var bs=document.querySelectorAll('[data-skin]');for(var i=0;i<bs.length;i++)bs[i].classList.toggle('on',bs[i].getAttribute('data-skin')===v)}
 window.setSkin=function(v){try{localStorage.setItem(KEY,v)}catch(e){}apply(v)};
 apply(get());
 document.addEventListener('DOMContentLoaded',function(){apply(get());
  document.addEventListener('click',function(e){var m=e.target.closest&&e.target.closest('.settings-menu');
   if(!m){var o=document.querySelector('.settings-menu.open');if(o)o.classList.remove('open');return}
   if(e.target.closest('.settings-btn')){m.classList.toggle('open');return}
   if(e.target.closest('[data-skin]'))return;   /* 换皮肤时菜单保持打开 */
   if(e.target.closest('.settings-pop .btn-ghost')){m.classList.remove('open');var a=document.activeElement;if(a&&a.blur)a.blur()}})});
})();
