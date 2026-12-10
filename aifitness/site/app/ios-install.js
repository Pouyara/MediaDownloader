/* MyAIFit: "Add to Home Screen" guide for iPhone/iPad.
   Shows once on iOS when the site is not already opened from the Home Screen.
   Any link with href="#install" or data-install opens it again. */
(function(){
  var ua=navigator.userAgent||'';
  var isIOS=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  var standalone=window.navigator.standalone===true||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
  var inApp=/FBAN|FBAV|Instagram|Line\/|TikTok|Snapchat|LinkedInApp|Twitter/i.test(ua);
  var KEY='myaifit.installTip';
  var share='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  var plus='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-3px"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  var css='.ai-ins-bg{position:fixed;inset:0;z-index:9999;background:rgba(10,10,14,.45);display:flex;align-items:flex-end;justify-content:center;font-family:Poppins,-apple-system,Segoe UI,Arial,sans-serif}'+
    '.ai-ins{width:min(480px,100%);box-sizing:border-box;background:#fff;color:#141414;border-radius:22px 22px 0 0;padding:22px 20px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -10px 30px rgba(0,0,0,.18);animation:aiInsUp .25s ease-out}'+
    '@keyframes aiInsUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}'+
    '.ai-ins h2{margin:0 0 4px;font-size:19px;font-weight:800}.ai-ins p{margin:0 0 14px;font-size:14px;color:#55555c;line-height:1.45}'+
    '.ai-ins ol{margin:0 0 16px;padding:0;list-style:none;counter-reset:s}.ai-ins li{counter-increment:s;display:flex;gap:12px;align-items:flex-start;padding:9px 0;font-size:15px;line-height:1.4;border-top:1px solid #eee}'+
    '.ai-ins li:before{content:counter(s);flex:none;width:26px;height:26px;border-radius:50%;background:linear-gradient(90deg,#ff3d2e,#ff9a3d);color:#fff;font-weight:700;font-size:13px;display:grid;place-items:center}'+
    '.ai-ins b{font-weight:700}.ai-ins .k{display:inline-flex;align-items:center;gap:4px;background:#f1f1f4;border-radius:8px;padding:1px 7px;font-weight:600;white-space:nowrap}'+
    '.ai-ins button{width:100%;min-height:48px;border:0;border-radius:24px;background:#141414;color:#fff;font:700 15px inherit;font-family:inherit;cursor:pointer}'+
    '.ai-ins .x{background:none;color:#55555c;min-height:40px;margin-top:4px;font-weight:600}';
  function steps(){
    if(!isIOS) return '<p>On iPhone, open <b>myaifit.ca/app</b> in Safari, then follow these steps:</p>'+list();
    if(inApp) return '<p>You are inside another app’s browser. First tap <span class="k">•••</span> and choose <b>Open in Safari</b>. Then:</p>'+list();
    return '<p>Open MyAIFit like a real app, full screen, straight from your Home Screen. It takes 10 seconds.</p>'+list();
  }
  function list(){
    return '<ol><li><span>Tap the <span class="k">'+share+' Share</span> button. On newer iPhones, tap <span class="k">•••</span> next to the address bar first, then <b>Share</b>.</span></li>'+
      '<li><span>Scroll down and tap <span class="k">'+plus+' Add to Home Screen</span>. If you don’t see it, tap <b>View More</b>.</span></li>'+
      '<li><span>Keep <b>Open as Web App</b> switched on, then tap <b>Add</b>.</span></li>'+
      '<li><span>Open <b>MyAIFit</b> from your Home Screen and sign in once.</span></li></ol>';
  }
  function open(){
    if(document.querySelector('.ai-ins-bg')) return;
    if(!document.getElementById('ai-ins-css')){var s=document.createElement('style');s.id='ai-ins-css';s.textContent=css;document.head.appendChild(s);}
    var bg=document.createElement('div');bg.className='ai-ins-bg';bg.setAttribute('role','dialog');bg.setAttribute('aria-modal','true');bg.setAttribute('aria-label','Add MyAIFit to your Home Screen');
    bg.innerHTML='<div class="ai-ins"><h2>Add MyAIFit to your Home Screen</h2>'+steps()+'<button type="button" data-ok>Got it</button><button type="button" class="x" data-later>Remind me later</button></div>';
    function close(perm){try{localStorage.setItem(KEY,JSON.stringify({at:Date.now(),done:!!perm}))}catch(e){}bg.remove();if(location.hash==='#install')history.replaceState(null,'',location.pathname+location.search);}
    bg.addEventListener('click',function(e){if(e.target===bg||e.target.closest('[data-later]'))close(false);else if(e.target.closest('[data-ok]'))close(true);});
    document.body.appendChild(bg);
  }
  window.showInstallGuide=open;
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href$="#install"],[data-install]');if(a){e.preventDefault();open();}},true);
  function auto(){
    if(location.hash==='#install'){open();return;}
    if(!isIOS||standalone) return;
    var st=null;try{st=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
    if(st&&(st.done||Date.now()-st.at<3*864e5)) return; // "Got it" = never again, "later" = 3 days
    setTimeout(open,4000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',auto);else auto();
})();
