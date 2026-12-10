/* MyAIFit cloud layer: accounts, memberships (Stripe), manager dashboard and workout sync (Supabase).
   The workout app stays offline-first: everything is written locally first, then synced. */
(function(){
  const cfg = window.SETWISE_CONFIG || {};
  if(!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase){ console.warn('MyAIFit: cloud not configured, running local-only'); return; }
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:true, experimental:{passkey:true}}});
  // Error reporting: our own table (client_errors), no third-party tracker. Max 10 reports per page load, no personal data beyond the account id.
  (function(){ let sent=0; const seen=new Set(); const cut=(v,n)=>String(v||'').slice(0,n);
    const send=e=>{ if(sent>=10) return; const k=e.msg+'|'+e.line; if(seen.has(k)) return; seen.add(k); sent++;
      sb.from('client_errors').insert({msg:cut(e.msg,500),src:cut(e.src,300),line:e.line|0,stack:cut(e.stack,2000),page:cut(location.pathname+location.hash,200),ua:cut(navigator.userAgent,300),ver:cut((document.querySelector('script[src*="cloud.js"]')?.src.split('v=')[1]),40)}).then(()=>{},()=>{}); };
    const q=window.__errq||[]; window.__errq={push:send}; q.forEach(send); })();
  // Two memberships. "Smart" uses the built-in planning engine; "AI Pro" adds the OpenAI-powered coach and analysis.
  const TIERS = Object.assign({
    standard:{name:'Smart', monthly:9.99, yearly:79},
    pro:{name:'AI Pro', monthly:19.99, yearly:159},
  }, cfg.tiers||{});
  const LINKS = cfg.paymentLinks||{};
  const PRICE = TIERS.pro;
  const CUR = cfg.currency || 'CAD';
  let api=null, user=null, acc=null, state='loading', mode='onboard', msg='', busy=false, members=null, config=null, recovery=false, confirmDel=false, trialBusy=false;
  let view='app';            // the manager starts on 'dashboard'
  let dashFilter='all';
  const MKEY='setwise.me';
  const lsGet=k=>{ try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } };
  const lsSet=(k,v)=>{ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };
  const E=s=>api.esc(s??'');
  const money=n=>new Intl.NumberFormat('en-CA',{style:'currency',currency:CUR}).format(n);
  const day=t=>t?new Date(t).toLocaleDateString('en-CA',{month:'short',day:'numeric',year:'numeric'}):'';

  // Links from the front page: /app/#signup or /app/#plan-monthly / #plan-yearly
  const h=location.hash.replace('#','');
  let wantedPlan = h.startsWith('plan-') ? h.slice(5) : null;
  if(h==='signin') mode='signin';
  if(!wantedPlan) wantedPlan='yearly';
  let wantedTier='pro';
  const justPaid = new URLSearchParams(location.search).has('paid');
  const refIn = new URLSearchParams(location.search).get('ref'); if(refIn) try{ localStorage.setItem('myaifit.ref', refIn.slice(0,16)); }catch(e){}
  let couponMsg='';
  // Passkeys (Face ID, fingerprint or phone PIN), via Supabase Auth passkeys
  const PK = !!(window.PublicKeyCredential && navigator.credentials) && cfg.passkeys!==false && !!sb.auth.signInWithPasskey;
  let pkList=null, pkBusy=false, pkMsg='';
  const pkAsked=()=>{ try{ return localStorage.getItem('myaifit.pkAsked')==='1'; }catch(e){ return true; } };
  async function pkLoad(){ if(!PK) return; try{ const r=await sb.auth.passkey.list(); pkList=(r&&r.data)||(Array.isArray(r)?r:[]); }catch(e){ pkList=[]; } rerender(); }
  const pkErr=e=>{ const m=(e&&(e.code||e.message||e.name))||''; if(/NotAllowed|abort|cancel/i.test(m)) return 'Cancelled.'; if(/credential_exists/.test(m)) return 'This device already has a passkey for your account.'; if(/passkey_disabled/.test(m)) return 'Passkeys are not switched on yet.'; return (e&&e.message)||'That did not work. Try again.'; };

  function rerender(){ api.render(); }
  function setState(s){ state=s; rerender(); }

  async function loadAccess(){
    const {data, error} = await sb.rpc('my_access');
    if(error) throw error;
    acc = data; if(acc?.plans) applyPlans(acc.plans); lsSet(MKEY, {id:user.id, email:user.email, acc});
  }

  async function enter(tries=0){
    try{ await loadAccess(); }
    catch(e){ // offline: trust the last known access for this person on this device
      const me=lsGet(MKEY); if(me && me.id===user.id){ acc=me.acc; } else { msg='Can\'t reach the server. Check your connection and try again.'; return setState('signedOut'); } }
    if(!acc){ if(tries<3) return setTimeout(()=>enter(tries+1),1500); msg='Your account is still being set up. Try again in a moment.'; return setState('signedOut'); }
    if(acc.status==='rejected') return setState('blocked');
    if(!acc.has_access){
      // Stripe can take a few seconds to confirm a payment
      if(justPaid && tries<10){ state='confirming'; rerender(); return setTimeout(()=>enter(tries+1),2000); }
      return setState('paywall');
    }
    api.useKey('setwise.v1:'+user.id);

    if(justPaid) history.replaceState(null,'',location.pathname);
    if(acc.free_core && acc.tier==='free' && !acc.trial_ends_at && !acc.sub_status && !acc.is_admin && !acc.free_access){ let ch=null; try{ ch=localStorage.getItem('myaifit.choice.'+user.id); }catch(e){} if(!ch){ state='choose'; rerender(); sync(); return; } }
    state='ready'; rerender();
    sync(); pkLoad();
  }

  /* ---------- sync ---------- */
  let syncing=false;
  async function sync(){
    if(syncing || state!=='ready' || !navigator.onLine) return; syncing=true;
    try{
      const S=api.getS();
      const [{data:set}, {data:rows, error}] = await Promise.all([
        sb.from('settings').select('data,updated_at').eq('user_id',user.id).maybeSingle(),
        sb.from('workouts').select('id,data').eq('user_id',user.id).order('date',{ascending:true})
      ]);
      if(error) throw error;
      if(set && set.data && !S.profile){ S.profile=set.data; S.plan=null; }
      else if(S.profile && (S.dirtySettings || !set)) { await pushSettings(true); }
      const have=new Set(S.history.map(w=>w.id)); const remote=new Set((rows||[]).map(r=>r.id));
      for(const r of rows||[]) if(!have.has(r.id)) S.history.push(r.data);
      S.history.sort((a,b)=>a.date-b.date);
      const missing=S.history.filter(w=>!remote.has(w.id) && !w.sample);
      if(missing.length){
        const {error:e2}=await sb.from('workouts').upsert(missing.map(w=>({id:w.id,user_id:user.id,date:new Date(w.date).toISOString(),data:w})));
        if(e2) throw e2;
      }
      S.lastSync=Date.now(); api.save(); rerender();
    }catch(e){ console.warn('sync failed', e); }
    finally{ syncing=false; }
  }
  async function pushSettings(inline){
    const S=api.getS(); if(!S.profile) return;
    S.dirtySettings=true; api.save();
    if(!navigator.onLine) return;
    const {error}=await sb.from('settings').upsert({user_id:user.id, data:S.profile, updated_at:new Date().toISOString()});
    if(!error){ S.dirtySettings=false; api.save(); }
    if(!inline) rerender();
  }
  window.addEventListener('online', ()=>sync());
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden){ sync(); if(view==='dashboard' && acc?.is_admin) loadMembers(); } });

  /* ---------- manager dashboard ---------- */
  let dashTab='overview', openMember=null, invites=null, tickets=null, openTicket=null, ticketMsgs=null, ticketFilter='open', myTickets=null;
  const DTABS=[['overview','Overview'],['members','Members'],['invite','Invite'],['plans','Plans'],['payments','Payments'],['support','Support']];
  const tierName=k=>TIERS[k==='standard'?'standard':'pro'].name;
  const daysLeft=t=>Math.max(0,Math.ceil((new Date(t)-Date.now())/864e5));
  const BRAND=`<svg width="30" height="26" viewBox="22 4 76 82" aria-hidden="true"><g transform="skewX(-12)"><rect x="30" y="28" width="16" height="56" rx="3" fill="currentColor"/><rect x="52" y="18" width="16" height="66" rx="3" fill="currentColor"/><rect x="74" y="8" width="16" height="76" rx="3" fill="#ff4b1f"/></g></svg>MYAIFIT`;
  const stripeOn=()=>Object.values(LINKS).some(Boolean)||!!cfg.paymentLinkMonthly;

  async function loadMembers(){
    const [{data,error},{data:c},{data:inv},{data:tk}] = await Promise.all([
      sb.from('profiles').select('id,email,display_name,source,status,is_admin,free_access,access_tier,sub_status,sub_plan,sub_tier,sub_period_end,sub_cancel_at_period_end,trial_ends_at,trial_tier,created_at').order('created_at',{ascending:false}),
      sb.from('app_config').select('require_approval_for_paid,trial_days,plans').maybeSingle(),
      sb.from('invites').select('*').order('created_at',{ascending:false}),
      sb.from('tickets').select('*').order('updated_at',{ascending:false})]);
    members = error? [] : data; config=c||config; invites=inv||[]; tickets=tk||[];
    if(config?.plans) applyPlans(config.plans);
    rerender();
  }
  function applyPlans(p){ for(const k of ['standard','pro']) if(p&&p[k]) Object.assign(TIERS[k], p[k]); }
  async function rpc(name,args,ok){
    const {error}=await sb.rpc(name,args);
    if(error){ api.toast(error.message); return false; }
    if(ok) api.toast(ok); await loadMembers(); return true;
  }
  const paying = m => ['active','trialing'].includes(m.sub_status) && (!m.sub_period_end || new Date(m.sub_period_end) > Date.now()-3*864e5);
  function memberState(m){
    if(m.is_admin) return {k:'admin',label:'Manager',cls:'acc'};
    if(m.status==='rejected') return {k:'blocked',label:'Blocked',cls:'bad'};
    if(paying(m)){
      if(config?.require_approval_for_paid && m.status!=='approved') return {k:'waiting',label:'Paid, needs approval',cls:'warn'};
      return {k:'paying',label:tierName(m.sub_tier)+' · '+(m.sub_plan==='yearly'?'Yearly':'Monthly')+(m.sub_cancel_at_period_end?' (ending)':''),cls:'good'};
    }
    if(m.free_access) return {k:'free',label:'Free '+tierName(m.access_tier||'pro'),cls:'acc'};
    if(m.trial_ends_at && new Date(m.trial_ends_at)>Date.now()){ const dl=daysLeft(m.trial_ends_at); return {k:'trial',label:`Trial ${tierName(m.trial_tier)} · ${dl} day${dl===1?'':'s'} left`,cls:'acc'}; }
    if(m.sub_status==='past_due') return {k:'pastdue',label:'Payment failed',cls:'bad'};
    if(m.sub_status) return {k:'lapsed',label:'Cancelled',cls:''};
    if(m.trial_ends_at) return {k:'trialover',label:'Trial ended, not paid',cls:'warn'};
    return {k:'signup',label:'Signed up, no trial yet',cls:''};
  }
  const sel=(name,opts,val)=>`<select name="${name}" style="min-height:44px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--fg);padding:0 10px;font:inherit">${opts.map(([v,l])=>`<option value="${v}" ${String(v)===String(val)?'selected':''}>${E(l)}</option>`).join('')}</select>`;
  const inp=(name,type,val,extra='')=>`<input name="${name}" type="${type}" value="${E(val)}" ${extra} style="min-height:44px">`;
  const field=(label,ctrl)=>`<label class="stack" style="gap:6px;min-width:0;flex:1 1 140px"><span class="eyebrow">${label}</span>${ctrl}</label>`;
  const btn=(act,id,v,label,cls='ghost')=>`<button class="btn sm ${cls}" data-act="${act}" data-id="${id||''}" data-v="${v??''}">${label}</button>`;

  function memberPanel(m,s){
    if(s.k==='admin' && m.id===user.id) return `<p class="small muted" style="margin:0">This is you.</p>`;
    const mode=m.free_access?'free':(m.trial_ends_at&&new Date(m.trial_ends_at)>Date.now())?'trial':'none';
    const tier=m.free_access?(m.access_tier||'pro'):(m.trial_tier||'pro');
    return `<div class="card stack" style="background:var(--surface-2);gap:12px;margin-top:10px">
      <form class="stack" data-form="access" data-id="${m.id}" style="gap:10px"><b>What they can use</b>
        <div class="row" style="gap:10px;align-items:flex-end">
          ${field('Access',sel('mode',[['none','No free access'],['trial','Free trial'],['free','Free, no end date']],mode))}
          ${field('Level',sel('tier',[['standard',TIERS.standard.name+' (no AI coach)'],['pro',TIERS.pro.name+' (with AI coach)']],tier))}
          ${field('Trial days',inp('days','number',mode==='trial'?daysLeft(m.trial_ends_at):(config?.trial_days??10),'min="1" max="365" inputmode="numeric"'))}
          <button class="btn primary sm" style="min-height:44px">Save access</button></div>
        <p class="small muted" style="margin:0">${s.k==='paying'?'They also pay through Stripe. Free access here is on top of that.':'Paying members get their level from their Stripe plan.'}</p></form>
      <div class="row" style="gap:8px">
        ${m.is_admin?btn('cloudManager',m.id,'0','Remove manager role'):btn('cloudManager',m.id,'1','Make manager')}
        ${s.k==='blocked'?btn('cloudSet',m.id,'pending','Unblock'):btn('cloudSet',m.id,'rejected','Block')}
        ${s.k==='waiting'?btn('cloudSet',m.id,'approved','Approve payment','good'):''}
      </div></div>`;
  }

  function dashOverview(st){
    const pay=st.filter(x=>x.s.k==='paying'), tr=st.filter(x=>x.s.k==='trial'), over=st.filter(x=>x.s.k==='trialover');
    const tp=m=>TIERS[m.sub_tier==='pro'?'pro':'standard'];
    const mrr=pay.reduce((t,x)=>t+(x.m.sub_plan==='yearly'?tp(x.m).yearly/12:tp(x.m).monthly),0);
    const recent=st.filter(x=>Date.now()-new Date(x.m.created_at)<7*864e5).length;
    const openT=(tickets||[]).filter(t=>t.status==='open').length;
    const waiting=st.filter(x=>x.s.k==='waiting');
    const L={friend:'Friend or gym',instagram:'Instagram',tiktok:'TikTok',youtube:'YouTube',google:'Google',ai:'AI assistant',other:'Other','':'Not answered'};
    const c={}; st.filter(x=>!x.m.is_admin).forEach(({m})=>{const k=m.source||''; c[k]=(c[k]||0)+1;}); const rows=Object.entries(c).sort((a,b)=>b[1]-a[1]); const max=Math.max(1,...rows.map(r=>r[1]));
    const stat=(n,l,go)=>`<button class="stat" style="text-align:left" ${go?`data-act="cloudDash" data-v="${go}"`:''}><div class="num">${n}</div><div class="eyebrow">${l}</div></button>`;
    return `<div class="dash-stats">
        ${stat(money(mrr),'Monthly revenue','payments')}${stat(pay.length,'Paying members','payments')}${stat(tr.length,'On free trial','members')}
        ${stat(over.length,'Trial ended, not paid','members')}${stat(recent,'New sign-ups, 7 days','members')}${stat(openT,'Open support tickets','support')}</div>
      ${!stripeOn()?`<div class="card" style="border-color:var(--warn);background:var(--warn-soft)"><b>Payments are in test mode.</b> <span class="small">Stripe isn't connected yet, so new members get a free ${config?.trial_days??10}-day trial with no card. Revenue shows here once Stripe is on.</span></div>`:''}
      ${waiting.length?`<div class="card stack" style="border-color:var(--warn)"><h2>Needs your approval (${waiting.length})</h2>${waiting.map(({m})=>`<div class="list-item"><div style="min-width:0"><b>${E(m.display_name||m.email)}</b><div class="small muted">${E(m.email)}</div></div>${btn('cloudSet',m.id,'approved','Approve','good')}</div>`).join('')}</div>`:''}
      ${openT?`<div class="card stack"><div class="spread"><h2>Waiting for your reply</h2>${btn('cloudDash','','support','Open support')}</div>${tickets.filter(t=>t.status==='open').slice(0,4).map(t=>`<button class="list-item" style="width:100%;text-align:left" data-act="cloudTicket" data-id="${t.id}"><div style="min-width:0"><b>${E(t.subject)}</b><div class="small muted">${E(t.email)} · ${day(t.updated_at)}</div></div><span class="pill warn">Open</span></button>`).join('')}</div>`:''}
      ${rows.length?`<div class="card stack"><h2>Where sign-ups heard about you</h2>${rows.map(([k,n])=>`<div class="musc" style="grid-template-columns:110px 1fr 34px"><span>${L[k]||E(k)}</span><div class="track"><span style="width:${100*n/max}%;background:var(--accent)"></span></div><span class="num" style="font-size:17px;text-align:right">${n}</span></div>`).join('')}</div>`:''}`;
  }

  function dashMembers(st){
    const filters=[['all','Everyone'],['trial','On trial'],['trialover','Trial ended'],['paying','Paying'],['free','Free access'],['signup','No trial yet'],['lapsed','Cancelled'],['admin','Managers'],['blocked','Blocked']];
    const list=st.filter(x=>dashFilter==='all'||x.s.k===dashFilter||(dashFilter==='lapsed'&&x.s.k==='pastdue'));
    return `<div class="card stack">
      <input type="search" id="dashSearch" placeholder="Search by name or email" aria-label="Search members" style="min-height:48px">
      <div class="chips">${filters.map(([k,l])=>{const n=k==='all'?st.length:st.filter(x=>x.s.k===k||(k==='lapsed'&&x.s.k==='pastdue')).length; return `<button class="chip" data-act="cloudFilter" data-v="${k}" aria-pressed="${dashFilter===k}">${l} ${n}</button>`;}).join('')}</div>
      <div>${list.map(({m,s})=>`<div class="list-item" data-s="${E((m.display_name||'')+' '+m.email).toLowerCase()}" style="display:block">
          <div class="spread" style="gap:10px;align-items:flex-start"><div style="min-width:0"><b>${E(m.display_name||m.email)}</b> <span class="pill ${s.cls}">${E(s.label)}</span>
            <div class="small muted" style="overflow-wrap:anywhere">${E(m.email)} · joined ${day(m.created_at)}${s.k==='paying'&&m.sub_period_end?` · ${m.sub_cancel_at_period_end?'ends':'renews'} ${day(m.sub_period_end)}`:''}</div></div>
            <button class="btn sm ${openMember===m.id?'primary':'ghost'}" data-act="cloudOpenMember" data-id="${m.id}" aria-expanded="${openMember===m.id}">${openMember===m.id?'Close':'Manage'}</button></div>
          ${openMember===m.id?memberPanel(m,s):''}</div>`).join('')||'<p class="small muted" style="margin:12px 0 0">No one here yet.</p>'}</div></div>`;
  }

  function inviteText(i){ const what=i.kind==='free'?`free ${tierName(i.tier)} access`:`a free ${i.days}-day trial of ${tierName(i.tier)}`;
    return `Hi! I've set you up with ${what} on MyAIFit, the training and nutrition app. Sign up with this email address (${i.email}) here: https://myaifit.ca/app/#signup`; }
  function dashInvite(){
    const open=(invites||[]).filter(i=>!i.used_at), used=(invites||[]).filter(i=>i.used_at).slice(0,20);
    return `<div class="card stack"><h2>Invite someone</h2>
      <p class="small muted" style="margin:0">They get this access as soon as they sign up with this email. If they already have an account, it applies right away.</p>
      <form class="stack" data-form="invite" style="gap:10px">
        <div class="row" style="gap:10px;align-items:flex-end">
          ${field('Email',inp('email','email','','required autocomplete="off" placeholder="friend@example.com"'))}
          ${field('Access',sel('kind',[['trial','Free trial'],['free','Free, no end date']],'trial'))}
          ${field('Level',sel('tier',[['pro',TIERS.pro.name+' (with AI coach)'],['standard',TIERS.standard.name]],'pro'))}
          ${field('Trial days',inp('days','number',config?.trial_days??10,'min="1" max="365" inputmode="numeric"'))}</div>
        <div class="row">${field('Private note (optional)',inp('note','text','','maxlength="200" placeholder="e.g. gym friend"'))}</div>
        <button class="btn primary block">Create invite</button></form></div>
      <div class="card stack"><h2>Waiting to sign up (${open.length})</h2>
        ${open.map(i=>`<div class="list-item" style="flex-wrap:wrap"><div style="min-width:0;flex:1 1 220px"><b style="overflow-wrap:anywhere">${E(i.email)}</b><div class="small muted">${i.kind==='free'?'Free':i.days+'-day trial'} · ${E(tierName(i.tier))}${i.note?' · '+E(i.note):''} · ${day(i.created_at)}</div></div>
          <div class="row" style="gap:6px"><button class="btn sm ghost" data-act="cloudInvCopy" data-id="${i.id}">Copy message</button><a class="btn sm ghost" href="mailto:${encodeURIComponent(i.email)}?subject=${encodeURIComponent('Your MyAIFit invite')}&body=${encodeURIComponent(inviteText(i))}">Email</a>${btn('cloudInvCancel',i.id,'','Cancel')}</div></div>`).join('')||'<p class="small muted" style="margin:0">No open invites.</p>'}</div>
      ${used.length?`<div class="card stack"><h2>Joined from an invite</h2>${used.map(i=>`<div class="list-item"><div style="min-width:0"><b style="overflow-wrap:anywhere">${E(i.email)}</b><div class="small muted">${i.kind==='free'?'Free':i.days+'-day trial'} · ${E(tierName(i.tier))} · joined ${day(i.used_at)}</div></div><span class="pill good">Joined</span></div>`).join('')}</div>`:''}`;
  }

  function dashPlans(){
    const pl=k=>`<div class="card stack" style="background:var(--surface-2);flex:1 1 260px"><div class="spread"><b>${k==='pro'?'With AI coach':'Without AI coach'}</b>${k==='pro'?'<span class="pill acc">AI</span>':''}</div>
      <div class="row" style="gap:10px">${field('Name',inp(k+'_name','text',TIERS[k].name,'maxlength="24" required'))}</div>
      <div class="row" style="gap:10px">${field('Monthly (CAD)',inp(k+'_monthly','number',TIERS[k].monthly,'step="0.01" min="0" required'))}${field('Yearly (CAD)',inp(k+'_yearly','number',TIERS[k].yearly,'step="0.01" min="0" required'))}</div></div>`;
    return `<form class="card stack" data-form="plans"><h2>Plans and prices</h2>
        <p class="small muted" style="margin:0">These names and prices show in the app. When Stripe is on, the real charge comes from Stripe, so keep the same prices there.</p>
        <div class="row" style="gap:12px;align-items:stretch">${pl('standard')}${pl('pro')}</div>
        <button class="btn primary block">Save plans</button></form>
      <div class="card stack"><h2>Free trial</h2>
        <div class="row" style="gap:10px;align-items:flex-end">${field('Length for new members (days, 0 = off)',`<input type="number" id="trialDaysIn" min="0" max="365" inputmode="numeric" value="${config?.trial_days??10}" style="min-height:44px">`)}<button class="btn sm primary" style="min-height:44px" data-act="cloudTrialDays">Save</button></div>
        <p class="small muted" style="margin:0">Members already on a trial keep their end date. You can change one person's trial in Members.</p></div>
      <div class="card stack"><h2>Rules</h2>
        <div class="spread"><div style="min-width:0"><b>Paying customers need my approval</b><div class="small muted">Off: anyone who pays gets in right away.</div></div>
          <button class="btn sm ${config?.require_approval_for_paid?'primary':'ghost'}" data-act="cloudCfg" data-v="${config?.require_approval_for_paid?'0':'1'}" aria-pressed="${!!config?.require_approval_for_paid}">${config?.require_approval_for_paid?'On':'Off'}</button></div></div>`;
  }

  function dashPayments(st){
    const subs=st.filter(x=>x.m.sub_status);
    const pay=st.filter(x=>x.s.k==='paying'); const tp=m=>TIERS[m.sub_tier==='pro'?'pro':'standard'];
    const mrr=pay.reduce((t,x)=>t+(x.m.sub_plan==='yearly'?tp(x.m).yearly/12:tp(x.m).monthly),0);
    const ended=st.filter(x=>x.m.trial_ends_at&&new Date(x.m.trial_ends_at)<Date.now()).length, conv=st.filter(x=>x.m.trial_ends_at&&x.m.sub_status).length;
    return `${stripeOn()?'':`<div class="card stack" style="border-color:var(--warn);background:var(--warn-soft)"><b>Test mode: Stripe isn't connected yet</b><p class="small" style="margin:0">No one can be charged yet. Members use the free trial. When your Stripe account is active, the payment links go in and this page fills with real subscriptions.</p></div>`}
      <div class="dash-stats">
        <div class="stat"><div class="num">${money(mrr)}</div><div class="eyebrow">Monthly revenue (est.)</div></div>
        <div class="stat"><div class="num">${money(mrr*12)}</div><div class="eyebrow">Yearly run rate</div></div>
        <div class="stat"><div class="num">${pay.length}</div><div class="eyebrow">Paying members</div></div>
        <div class="stat"><div class="num">${st.filter(x=>x.s.k==='pastdue').length}</div><div class="eyebrow">Payment failed</div></div>
        <div class="stat"><div class="num">${ended?Math.round(100*conv/ended)+'%':'–'}</div><div class="eyebrow">Trials that paid</div></div>
        <div class="stat"><div class="num">${st.filter(x=>x.s.k==='lapsed').length}</div><div class="eyebrow">Cancelled</div></div></div>
      <div class="card stack"><h2>Subscriptions</h2>
        ${subs.map(({m,s})=>`<div class="list-item"><div style="min-width:0"><b>${E(m.display_name||m.email)}</b><div class="small muted" style="overflow-wrap:anywhere">${E(m.email)} · ${E(tierName(m.sub_tier))} ${m.sub_plan||''}${m.sub_period_end?` · ${m.sub_cancel_at_period_end?'ends':'renews'} ${day(m.sub_period_end)}`:''}</div></div><span class="pill ${s.cls}">${E(s.label.split(' · ')[0])}</span></div>`).join('')||'<p class="small muted" style="margin:0">No subscriptions yet.</p>'}
        ${cfg.stripeDashboardUrl?`<a class="btn ghost" href="${E(cfg.stripeDashboardUrl)}" target="_blank" rel="noopener">Open Stripe: payments, refunds, invoices</a>`:''}
        <p class="small muted" style="margin:0">Revenue is estimated from your list prices before tax and fees. Stripe has the exact figures.</p></div>`;
  }

  function ticketThread(t,staff){
    return `<div class="card stack"><div class="spread" style="align-items:flex-start;gap:10px"><div style="min-width:0"><button class="btn sm ghost" data-act="cloudTicket" data-id="">← All tickets</button><h2 style="margin-top:10px;overflow-wrap:anywhere">${E(t.subject)}</h2><div class="small muted">${staff?E(t.email)+' · ':''}opened ${day(t.created_at)}</div></div>
        <span class="pill ${t.status==='open'?'warn':t.status==='answered'?'good':''}">${t.status==='open'?(staff?'Needs reply':'Waiting for us'):t.status==='answered'?(staff?'Answered':'New reply'):'Closed'}</span></div>
      <div class="stack" style="gap:10px">${ticketMsgs===null?'<p class="muted">Loading…</p>':ticketMsgs.map(x=>{const mine=x.from_staff===staff; return `<div style="align-self:${mine?'flex-end':'flex-start'};max-width:85%;background:${mine?'var(--accent)':'var(--surface-2)'};color:${mine?'var(--accent-ink)':'var(--fg)'};border-radius:16px;padding:10px 14px;white-space:pre-wrap;overflow-wrap:anywhere">${E(x.body)}<div style="font-size:11px;opacity:.75;margin-top:4px">${x.from_staff?'MyAIFit support':'Member'} · ${new Date(x.created_at).toLocaleString('en-CA',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</div></div>`}).join('')}</div>
      ${t.status!=='closed'?`<form class="stack" data-form="ticketReply" data-id="${t.id}" style="gap:8px"><textarea name="body" required maxlength="4000" placeholder="Write a reply" style="width:100%;height:100px;border-radius:12px;border:1px solid var(--line);background:var(--surface-2);color:var(--fg);padding:10px;font:inherit"></textarea>
        <div class="row" style="gap:8px"><button class="btn primary" style="flex:1">Send reply</button>${btn('cloudTicketStatus',t.id,'closed','Close ticket')}</div></form>`:btn('cloudTicketStatus',t.id,'open','Reopen ticket')}</div>`;
  }
  function dashSupport(){
    const list=(tickets||[]).filter(t=>ticketFilter==='all'||t.status===ticketFilter);
    const t=openTicket&&(tickets||[]).find(x=>x.id===openTicket); if(t) return ticketThread(t,true);
    const cnt=k=>(tickets||[]).filter(x=>k==='all'||x.status===k).length;
    return `<div class="card stack"><h2>Support tickets</h2>
      <div class="chips">${[['open','Needs reply'],['answered','Answered'],['closed','Closed'],['all','All']].map(([k,l])=>`<button class="chip" data-act="cloudTicketFilter" data-v="${k}" aria-pressed="${ticketFilter===k}">${l} ${cnt(k)}</button>`).join('')}</div>
      ${list.map(t=>`<button class="list-item" style="width:100%;text-align:left" data-act="cloudTicket" data-id="${t.id}"><div style="min-width:0"><b style="overflow-wrap:anywhere">${E(t.subject)}</b><div class="small muted" style="overflow-wrap:anywhere">${E(t.email)} · ${day(t.updated_at)}</div></div><span class="pill ${t.status==='open'?'warn':t.status==='answered'?'good':''}">${t.status==='open'?'Needs reply':t.status==='answered'?'Answered':'Closed'}</span></button>`).join('')||'<p class="small muted" style="margin:0">Nothing here.</p>'}
      <p class="small muted" style="margin:0">Members open tickets from Me › Help & support in the app.</p></div>`;
  }

  function dashboardView(){
    const st=(members||[]).map(m=>({m,s:memberState(m)}));
    const openT=(tickets||[]).filter(t=>t.status==='open').length;
    const body=members===null?'<p class="muted">Loading…</p>':dashTab==='members'?dashMembers(st):dashTab==='invite'?dashInvite():dashTab==='plans'?dashPlans():dashTab==='payments'?dashPayments(st):dashTab==='support'?dashSupport():dashOverview(st);
    return `<div class="wrap dash"><header class="top"><div class="brand">${BRAND}</div><div class="row" style="gap:8px;flex-wrap:nowrap"><span class="pill acc">Manager</span><button class="btn sm ghost" data-act="cloudMembers" aria-label="Refresh">↻</button></div></header>
      <div class="dash-grid"><nav class="dash-nav" aria-label="Dashboard sections">${DTABS.map(([k,l])=>`<button data-act="cloudDash" data-v="${k}" aria-pressed="${dashTab===k}">${l}${k==='support'&&openT?` <span class="pill warn" style="padding:0 7px">${openT}</span>`:''}</button>`).join('')}
        <span style="flex:1"></span><button data-act="cloudView" data-v="app">My workout app</button><button data-act="cloudSignOut">Sign out</button></nav>
      <div class="stack" style="min-width:0"><div><div class="eyebrow">${day(Date.now())}</div><h1>${DTABS.find(x=>x[0]===dashTab)[1]}</h1></div>${body}
        <p class="small muted" style="margin:0">You manage access here. You can't see members' workouts.</p></div></div></div>`;
  }
  const DASH_CSS=`.wrap.dash{max-width:1180px}
.dash-grid{display:grid;grid-template-columns:200px minmax(0,1fr);gap:28px;align-items:start}
.dash-nav{display:flex;flex-direction:column;gap:4px;position:sticky;top:12px}
.dash-nav button{text-align:left;min-height:44px;padding:0 14px;border-radius:12px;font-weight:600;color:var(--muted);display:flex;align-items:center;justify-content:space-between;gap:6px}
.dash-nav button:hover{color:var(--fg)}
.dash-nav button[aria-pressed=true],.dash-nav button[aria-pressed=true]:hover{background:var(--fg);color:var(--bg)}
.dash input[type=text]{width:100%;min-height:46px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--fg);padding:0 14px;font:inherit}
.dash-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.dash-stats .stat{border-radius:16px;padding:16px}
.dash .num{font-size:28px}
@media (max-width:820px){.dash-grid{grid-template-columns:1fr;gap:14px}.dash-nav{flex-direction:row;overflow-x:auto;position:static;scrollbar-width:none}.dash-nav button{flex:none}.dash-nav span{display:none}.dash-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}`;
  (function(){ const s=document.createElement('style'); s.textContent=DASH_CSS; document.head.appendChild(s); })();
  document.addEventListener('input', ev=>{ if(ev.target.id!=='dashSearch') return; const q=ev.target.value.trim().toLowerCase();
    document.querySelectorAll('[data-s]').forEach(el=>{ el.style.display=!q||el.dataset.s.includes(q)?'block':'none'; }); });

  /* ---------- member support ---------- */
  async function loadMyTickets(){ const {data}=await sb.from('tickets').select('*').eq('user_id',user.id).order('updated_at',{ascending:false}); myTickets=data||[]; rerender(); }
  async function loadThread(id){ ticketMsgs=null; rerender(); const {data}=await sb.from('ticket_messages').select('*').eq('ticket_id',id).order('created_at'); ticketMsgs=data||[]; rerender(); }
  function supportView(){
    const t=openTicket&&(myTickets||[]).find(x=>x.id===openTicket);
    const back=`<button class="btn ghost block" data-act="cloudView" data-v="app">Back to the app</button>`;
    if(t) return shell(`${ticketThread(t,false)}${back}`,'Support');
    return shell(`<div><h1>Help & support</h1><p class="muted" style="margin:4px 0 0">Ask us anything about your account, membership or the app. We usually reply within a day.</p></div>
      <form class="card stack" data-form="ticketNew" style="gap:10px">
        <label class="stack" style="gap:6px"><span class="eyebrow">Subject</span><input name="subject" required maxlength="120" placeholder="e.g. Can't log a workout" style="min-height:48px"></label>
        <label class="stack" style="gap:6px"><span class="eyebrow">Message</span><textarea name="body" required maxlength="4000" style="width:100%;height:120px;border-radius:12px;border:1px solid var(--line);background:var(--surface-2);color:var(--fg);padding:10px;font:inherit"></textarea></label>
        <button class="btn primary block">Send to support</button></form>
      <div class="card stack"><h2>My tickets</h2>${myTickets===null?'<p class="muted">Loading…</p>':myTickets.map(t=>`<button class="list-item" style="width:100%;text-align:left" data-act="cloudTicket" data-id="${t.id}"><div style="min-width:0"><b style="overflow-wrap:anywhere">${E(t.subject)}</b><div class="small muted">${day(t.updated_at)}</div></div><span class="pill ${t.status==='answered'?'good':''}">${t.status==='open'?'Waiting for us':t.status==='answered'?'New reply':'Closed'}</span></button>`).join('')||'<p class="small muted" style="margin:0">No tickets yet.</p>'}</div>${back}`,'Support');
  }

  /* ---------- gate views ---------- */
  const shell=(inner,pill='Members')=>`<div class="ob"><div class="ob-top"><a class="ob-back" href="../" aria-label="Back to the website"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></a><div class="t">${pill==='Members'?'MyAIFit':pill}</div><span></span></div><div class="ob-sheet" style="padding-bottom:48px"><div class="stack" style="gap:18px">${inner}</div></div></div>`;
  const trialDays = ()=> acc?.trial_days ?? cfg.trialDays ?? 10;
  const trialLabel = d => d%30===0 && d>=60 ? (d/30)+' months' : d===30 ? '1 month' : d===1 ? '1 day' : d+' days';
  const FEATS=[
    ['Smart Training','Workouts planned set by set, adjusting every session','both'],
    ['Smart Nutrition','Daily calories, protein, meal log and recipes','both'],
    ['Body Analyzer','BMI, body-fat estimate, targets and PDF report','both'],
    ['Tracker & Analytics','Logging, streaks, records, trends and recovery','both'],
    ['AI Coach','Ask anything about your plan, food or soreness','pro'],
    ['AI analysis','The coach reviews your body numbers and recent workouts','pro'],
  ];
  function paywall(lapsed){
    if(acc?.free_core) wantedTier='pro';
    const yr=wantedPlan!=='monthly', T=TIERS[wantedTier], pro=wantedTier==='pro';
    const save=Math.round(100*(1-T.yearly/(T.monthly*12)));
    const key=(pro?'pro':'standard')+(yr?'Yearly':'Monthly');
    const link=LINKS[key] || (pro? (yr?cfg.paymentLinkYearly:cfg.paymentLinkMonthly) : '');
    const href=link?`${link}?client_reference_id=${encodeURIComponent(user.id)}&prefilled_email=${encodeURIComponent(user.email||'')}`:'';
    const TRIAL = trialDays(), trialOver = !!acc?.trial_ends_at;
    const trial = TRIAL>0 && !lapsed && !trialOver && !acc?.sub_status;
    const tierBtn=(k)=>{ const t=TIERS[k], on=wantedTier===k; return `<button class="card" data-act="cloudTier" data-v="${k}" aria-pressed="${on}" style="text-align:left;flex:1;min-width:0;padding:14px;${on?'border:2px solid var(--accent);background:var(--accent-soft)':''}">
        <div class="spread"><b style="font-size:17px">${E(t.name)}</b>${k==='pro'?'<span class="pill acc" style="font-size:10px">AI</span>':''}</div>
        <div class="num" style="font-size:22px;margin-top:4px">${money(yr?t.yearly:t.monthly)}</div><div class="small muted">per ${yr?'year':'month'}</div></button>`; };
    return `<div style="text-align:center"><h1>${trial?`Your first ${trialLabel(TRIAL)} are free`:trialOver&&!lapsed?'Your free trial has ended':lapsed?'Welcome back':acc?.free_core?'Get '+E(TIERS.pro.name):'Choose your membership'}</h1>
      <p class="muted" style="margin:6px 0 0">${trial?'Pick a membership to try. No card needed.':trialOver&&!lapsed?'Pick a membership to keep going. Your workouts and progress are saved.':acc?.free_core?'Everything else stays free. Cancel any time.':'Pick a membership.'}</p></div>
      <div class="seg" style="max-width:280px;margin:0 auto;width:100%" role="group" aria-label="Billing period">
        <button data-act="cloudPlan" data-v="yearly" aria-pressed="${yr}">Yearly${save>0?` <span class="pill good" style="padding:1px 6px;font-size:10px">−${save}%</span>`:''}</button>
        <button data-act="cloudPlan" data-v="monthly" aria-pressed="${!yr}">Monthly</button></div>
      ${acc?.free_core?`<div class="row" style="flex-wrap:nowrap;gap:10px;align-items:stretch">${tierBtn('pro')}</div><p class="small muted" style="margin:0;text-align:center">Everything without AI stays free. ${E(T.name)} adds the AI.</p>`:`<div class="row" style="flex-wrap:nowrap;gap:10px;align-items:stretch">${tierBtn('standard')}${tierBtn('pro')}</div>`}
      <div class="card stack" style="gap:12px">${FEATS.map(([t,d,w])=>{ const has=w==='both'||pro; return `<div class="row" style="flex-wrap:nowrap;align-items:flex-start;gap:12px;${has?'':'opacity:.45'}"><span aria-hidden="true" style="flex:none;width:22px;height:22px;border-radius:7px;background:${has?'var(--good)':'var(--line)'};color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px">${has?'✓':'–'}</span><div><b style="font-weight:600">${t}</b><div class="small muted">${d}</div></div></div>`}).join('')}</div>
      ${trial?`<button class="btn primary block" data-act="cloudTrial" style="min-height:56px;font-size:17px" ${trialBusy?'disabled':''}>${trialBusy?'Starting…':`Start my free ${trialLabel(TRIAL)} of ${E(T.name)}`}</button>
      <p class="small muted" style="margin:0;text-align:center">No card and no charge. When the trial ends you choose whether to continue.</p>`
      :href?`<a class="btn primary block" href="${E(href)}" style="min-height:56px;font-size:17px">Continue with ${E(T.name)}</a>`:'<p class="small" style="color:var(--bad);margin:0;text-align:center">Paid memberships open very soon. Check back shortly.</p>'}
      <form class="row" data-form="coupon" style="gap:8px;flex-wrap:nowrap"><input name="code" placeholder="Coupon code" autocomplete="off" style="flex:1;text-transform:uppercase"><button class="btn ghost">Apply</button></form>
      ${couponMsg?`<p class="small" style="margin:0;text-align:center;color:${couponMsg.startsWith('✓')?'var(--good)':'var(--bad)'}">${E(couponMsg.replace(/^✓ /,''))}</p>`:''}
      <p class="small muted" style="margin:0;text-align:center">Payments by Stripe. Prices in CAD, plus applicable tax. <a href="../terms.html" target="_blank">Terms</a> · <a href="../privacy.html" target="_blank">Privacy</a></p>`;
  }
  function chooseView(){ const T=TIERS.pro; const D=trialLabel(trialDays());
    return `<div style="text-align:center"><h1>How do you want to start?</h1><p class="muted" style="margin:6px 0 0">Everything except the AI is free, for good.</p></div>
      <button class="card stack ch-opt" data-act="cloudChoose" data-v="free" style="text-align:left;gap:6px"><b style="font-size:18px">Continue free</b><span class="small muted">Workouts planned set by set, meal tracker with recipes and food search, body tracker, timers, cardio and your own plans.</span><span class="pill" style="align-self:flex-start">Free forever</span></button>
      <button class="card stack ch-opt" data-act="cloudChoose" data-v="pro" style="text-align:left;gap:6px;border:2px solid var(--accent)"><b style="font-size:18px">${trialDays()>0?`Try ${E(T.name)} free for ${D}`:`Get ${E(T.name)}`}</b><span class="small muted">Everything free, plus the AI coach chat, a plan built by AI from your data, AI body analysis and weekly plans that adapt.</span><span class="pill acc" style="align-self:flex-start">${trialDays()>0?'No card needed':`From ${money(TIERS.pro.monthly)} a month · cancel anytime`}</span></button>
      <p class="small muted" style="margin:0;text-align:center">You can start ${E(T.name)} any time later from the app.</p>`; }
  function gateView(){
    if(state==='ready' && view==='dashboard') return dashboardView();
    if(user && view==='support' && state!=='loading') return supportView();
    if(state==='loading') return shell(`<p class="muted">Loading…</p>`);
    if(state==='choose') return shell(chooseView(), 'Welcome');
    if(state==='ready' && view==='plans') return shell(`${paywall(false)}<button class="btn ghost block" data-act="cloudView" data-v="app">${acc?.free_core?'Not now, keep using it free':'Back'}</button>`, 'AI Pro');
    if(state==='confirming') return shell(`<h1>Confirming your payment…</h1><p class="muted">This usually takes a few seconds.</p>`);
    if(state==='paywall'){
      const paidWaiting = ['active','trialing'].includes(acc?.sub_status) && acc?.require_approval_for_paid;
      if(paidWaiting) return shell(`<h1>Almost there</h1><p class="muted">Your payment went through. Your account is waiting for a quick review, and you'll get access as soon as it's approved.</p>
        <button class="btn primary block" data-act="cloudRecheck">Check again</button>${accountButtons()}`);
      const lapsed = acc?.sub_status && !['active','trialing'].includes(acc.sub_status);
      return shell(`${lapsed?'<p class="muted" style="margin:0;text-align:center">Your membership has ended. Your workout history is saved.</p>':''}${paywall(lapsed)}
        <button class="btn ghost block" data-act="cloudRecheck">Already paid or invited? Check again</button>${accountButtons()}`, 'Membership');
    }
    if(state==='blocked') return shell(`<h1>No access</h1><p class="muted">This account (${E(user?.email)}) can't use MyAIFit. Contact us if you think that's a mistake.</p>${accountButtons()}`);
    if(recovery) return shell(`<h1>Set a new password</h1><form class="stack" data-form="newpw">
      <label class="stack" style="gap:6px"><span class="eyebrow">New password</span><input type="password" id="cl-pw" name="pw" autocomplete="new-password" minlength="8" required></label>
      ${msg?`<p class="small" style="margin:0;color:var(--bad)">${E(msg)}</p>`:''}
      <button class="btn primary block" ${busy?'disabled':''}>Save password</button></form>`);
    const up=mode==='signup', reset=mode==='reset';
    return shell(`<div><h1>${up?'Create your account':reset?'Reset password':'Sign in'}</h1>
      <p class="muted" style="margin:4px 0 0">${up?'Then choose monthly or yearly.':reset?'We\'ll email you a link to set a new password.':'Welcome back.'}</p></div>
      <form class="stack" data-form="${mode}">
        ${up?`<label class="stack" style="gap:6px"><span class="eyebrow">Your name</span><input id="cl-name" name="name" autocomplete="name" required maxlength="60"></label>`:''}
        <label class="stack" style="gap:6px"><span class="eyebrow">Email</span><input type="email" id="cl-email" name="email" autocomplete="email" required></label>
        ${reset?'':`<label class="stack" style="gap:6px"><span class="eyebrow">Password</span><input type="password" id="cl-pw" name="pw" autocomplete="${up?'new-password':'current-password'}" minlength="8" required></label>`}
        ${up?`<label class="row small" style="flex-wrap:nowrap;align-items:flex-start;gap:8px"><input type="checkbox" id="cl-terms" name="terms" required style="width:20px;height:20px;min-height:0;flex:none;margin-top:1px"><span>I agree to the <a href="../terms.html" target="_blank">Terms</a> and <a href="../privacy.html" target="_blank">Privacy Policy</a>.</span></label>`:''}
        ${msg?`<p class="small" style="margin:0;color:${msg.startsWith('✓')?'var(--good)':'var(--bad)'}">${E(msg.replace(/^✓ /,''))}</p>`:''}
        <button class="btn primary block" ${busy?'disabled':''}>${busy?'Please wait…':up?'Create account':reset?'Send reset link':'Sign in'}</button>
      </form>
      ${mode==='signin'&&PK?`<button class="btn ghost block" data-act="cloudPasskeyIn" style="gap:10px" ${busy?'disabled':''}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M3 21v-1a6 6 0 0 1 9-5.2M17 11a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM19 17l2 2-1.5 1.5M20 19l-1 1"/></svg>Sign in with passkey</button>`:''}
      ${!reset&&(cfg.googleSignIn||cfg.appleSignIn)?`<div class="stack" style="gap:8px"><div class="row small muted" style="flex-wrap:nowrap;gap:10px"><span style="flex:1;height:1px;background:var(--line)"></span>or<span style="flex:1;height:1px;background:var(--line)"></span></div>
        ${cfg.googleSignIn?`<button class="btn ghost block" data-act="cloudOAuth" data-v="google" style="gap:10px"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continue with Google</button>`:''}
        ${cfg.appleSignIn?`<button class="btn block" data-act="cloudOAuth" data-v="apple" style="background:#000;color:#fff">Continue with Apple</button>`:''}</div>`:''}
      <div class="stack" style="gap:6px">
        ${mode!=='signin'?'<button class="btn ghost block" data-act="cloudMode" data-v="signin">I already have an account</button>':''}
        ${mode!=='signup'?`<button class="btn ghost block" data-act="cloudMode" data-v="${api.getS().obDone?'signup':'onboard'}">New here? Get started</button>`:''}
        ${mode==='signup'?'<button class="btn ghost block" data-act="cloudMode" data-v="onboard">Back to my answers</button>':''}
        ${mode==='signin'?'<button class="btn ghost block" data-act="cloudMode" data-v="reset">Forgot password</button>':''}
      </div>
      <p class="small muted" style="margin:0">Your workout data is private to your account.</p>`, up?'Join':'Sign in');
  }
  function accountButtons(){ return `<button class="btn ghost block" data-act="cloudView" data-v="support">Help & support</button><button class="btn ghost block" data-install>Add to iPhone Home Screen</button><button class="btn ghost block" data-act="cloudSignOut">Sign out</button>
      <button class="btn ghost block" data-act="cloudDeleteAsk" style="color:var(--bad)">Delete my account</button>${confirmBox()}`; }
  function confirmBox(){ return confirmDel?`<div class="card stack" style="border-color:var(--bad)"><h3>Delete your account?</h3><p class="small muted" style="margin:0">Your account and every workout stored with us are deleted for good. ${acc?.sub_status==='active'?'<b>Cancel your membership in Manage billing first</b>, or it will keep renewing. ':''}This can't be undone.</p><div class="row" style="flex-wrap:nowrap"><button class="btn ghost" style="flex:1" data-act="cloudDeleteCancel">Cancel</button><button class="btn" style="flex:1;background:var(--bad);color:#fff" data-act="cloudDelete">Delete</button></div></div>`:''; }

  function adminCard(){ return ''; }   // the manager uses the dashboard instead
  function profileCards(){
    const S=api.getS();
    const tLeft = acc?.trial_ends_at && !acc?.sub_plan && new Date(acc.trial_ends_at)>Date.now() ? Math.ceil((new Date(acc.trial_ends_at)-Date.now())/864e5) : 0;
    const plan = acc?.is_admin?'Manager account':acc?.free_access?'Free access (invited)':tLeft?`Free trial of ${acc.tier==='pro'?TIERS.pro.name:TIERS.standard.name}, ${tLeft} day${tLeft===1?'':'s'} left (ends ${day(acc.trial_ends_at)})`:acc?.sub_plan?`${acc.tier==='pro'?TIERS.pro.name:TIERS.standard.name}, ${acc.sub_plan==='yearly'?'yearly':'monthly'}${acc.sub_period_end?`, ${acc.sub_cancel_at_period_end?'ends':'renews'} ${day(acc.sub_period_end)}`:''}`:acc?.tier==='free'?'Free plan. AI Pro is off':'';
    return `<div class="card stack"><h2>Account</h2>${acc?.tier==='free'?`<button class="btn primary" data-act="hbUpsell">✨ See what AI Pro adds</button>`:''}
      <p class="small muted" style="margin:0">Signed in as ${E(user.email)}.${plan?` ${E(plan)}.`:''} ${S.history.length} workouts. ${navigator.onLine?(S.lastSync?'Last synced '+new Date(S.lastSync).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})+'.':'Syncing…'):'Offline: changes will sync when you reconnect.'}</p>
      ${acc?.is_admin?'<a class="btn primary" href="../admin/">Open manager dashboard</a>':''}
      ${acc?.sub_plan && cfg.billingPortalUrl?`<a class="btn ghost" href="${E(cfg.billingPortalUrl)}?prefilled_email=${encodeURIComponent(user.email||'')}" target="_blank" rel="noopener">Manage billing or cancel</a>`:''}
      ${acc?.is_admin?'':`<form class="row" data-form="coupon" style="gap:8px;flex-wrap:nowrap"><input name="code" placeholder="Have a coupon code?" autocomplete="off" style="flex:1;text-transform:uppercase" maxlength="32" required><button class="btn">Apply</button></form>
      ${couponMsg?`<p class="small" style="margin:0;color:${couponMsg.startsWith('✓')?'var(--good)':'var(--bad)'}">${E(couponMsg.replace(/^✓ /,''))}</p>`:''}`}
      <button class="btn ghost" data-act="hbInvite">Invite friends, earn free days</button>
      ${PK?`<div class="stack" style="gap:8px"><b>Passkeys</b><p class="small muted" style="margin:0">Sign in with Face ID, your fingerprint or your phone PIN instead of a password.</p>
        ${(pkList||[]).map(k=>`<div class="list-item"><div style="min-width:0"><b>${E(k.friendly_name||'Passkey')}</b><div class="small muted">Added ${day(k.created_at)}${k.last_used_at?' · last used '+day(k.last_used_at):''}</div></div><button class="btn sm ghost" data-act="cloudPasskeyDel" data-id="${E(k.id)}">Remove</button></div>`).join('')}
        ${pkMsg?`<p class="small" style="margin:0;color:${pkMsg.startsWith('✓')?'var(--good)':'var(--bad)'}">${E(pkMsg.replace(/^✓ /,''))}</p>`:''}
        <button class="btn ghost" data-act="cloudPasskeyAdd" ${pkBusy?'disabled':''}>${pkBusy?'Waiting for your device…':(pkList&&pkList.length?'Add another passkey':'Add a passkey')}</button></div>`:''}
      <button class="btn ghost" data-act="cloudSync">Sync now</button>
      <button class="btn ghost" data-act="export">Copy my data as text</button>
      ${accountButtons()}</div>`;
  }

  /* ---------- actions ---------- */
  function wire(){
    const A=api.A;
    A.cloudMode=d=>{ mode=d.v; msg=''; };
    A.cloudRecheck=()=>{ enter(); };
    A.cloudOAuth=async d=>{ const {error}=await sb.auth.signInWithOAuth({provider:d.v,options:{redirectTo:location.origin+location.pathname}}); if(error){ msg=error.message; rerender(); } };
    A.cloudSync=()=>{ sync().then(()=>api.toast('Synced')); };
    A.cloudMembers=()=>{ loadMembers(); };
    A.cloudFilter=d=>{ dashFilter=d.v; };
    A.cloudPlan=d=>{ wantedPlan=d.v; };
    A.cloudTier=d=>{ wantedTier=d.v; };
    A.cloudView=d=>{ api.A.closeSheet&&api.A.closeSheet(); view=d.v; openTicket=null; ticketMsgs=null; window.scrollTo(0,0); if(d.v==='dashboard') loadMembers(); if(d.v==='support') loadMyTickets(); };
    A.cloudDash=d=>{ dashTab=d.v; openTicket=null; openMember=null; window.scrollTo(0,0); };
    A.cloudOpenMember=d=>{ openMember=openMember===d.id?null:d.id; };
    A.cloudManager=d=>{ rpc('admin_set_manager',{target:d.id,allow:d.v==='1'}, d.v==='1'?'Now a manager':'Manager role removed'); };
    A.cloudInvCancel=d=>{ rpc('admin_cancel_invite',{invite:d.id},'Invite cancelled'); };
    A.cloudInvCopy=d=>{ const i=(invites||[]).find(x=>x.id===d.id); if(!i) return; const tx=inviteText(i);
      (navigator.clipboard?navigator.clipboard.writeText(tx):Promise.reject()).then(()=>api.toast('Invite message copied')).catch(()=>{ window.prompt('Copy this message:',tx); }); };
    A.cloudTicket=d=>{ openTicket=d.id||null; if(openTicket) loadThread(openTicket); else ticketMsgs=null; window.scrollTo(0,0); };
    A.cloudTicketFilter=d=>{ ticketFilter=d.v; };
    A.cloudTicketStatus=async d=>{ const {error}=await sb.rpc('ticket_set_status',{ticket:d.id,new_status:d.v}); if(error){ api.toast(error.message); return; }
      api.toast(d.v==='closed'?'Ticket closed':'Ticket reopened'); if(view==='dashboard') await loadMembers(); else await loadMyTickets(); };
    A.cloudSet=d=>{ rpc('admin_set_status',{target:d.id,new_status:d.v}, d.v==='approved'?'Approved':d.v==='rejected'?'Blocked':'Unblocked'); };
    A.cloudFree=d=>{ rpc('admin_set_free_access',{target:d.id,allow:d.v==='1'}, d.v==='1'?'Free access given':'Free access removed'); };
    A.cloudCfg=d=>{ rpc('admin_set_config',{require_approval:d.v==='1'}, 'Saved'); };
    A.cloudTrialDays=()=>{ const n=parseInt(document.getElementById('trialDaysIn')?.value,10); if(!(n>=0&&n<=365)){ api.toast('Pick between 0 and 365 days'); return; } rpc('admin_set_trial_days',{days:n}, n?`Free trial set to ${n} days`:'Free trials switched off'); };
    A.cloudChoose=async d=>{ try{ localStorage.setItem('myaifit.choice.'+user.id,d.v); }catch(e){} if(d.v==='pro'&&trialDays()>0){ wantedTier='pro'; await A.cloudTrial(); } else { if(d.v==='pro'){ wantedTier='pro'; view='plans'; } state='ready'; rerender(); } };
    A.cloudTrialPro=async()=>{ wantedTier='pro'; api.A.closeSheet&&api.A.closeSheet(); await A.cloudTrial(); view='app'; rerender(); };
    A.cloudTrial=async()=>{ if(trialBusy) return; trialBusy=true; rerender();
      const {error}=await sb.rpc('start_free_trial',{p_tier:wantedTier}); trialBusy=false;
      if(error){ api.toast(error.message); rerender(); return; }
      api.toast('Your free trial has started'); await enter(); };
    A.cloudPasskeyIn=async()=>{ busy=true; msg=''; rerender(); try{ const {error}=await sb.auth.signInWithPasskey(); if(error) msg=pkErr(error); }catch(e){ msg=pkErr(e); } busy=false; rerender(); };
    A.cloudPasskeyAdd=async()=>{ pkBusy=true; pkMsg=''; rerender(); try{ const {error}=await sb.auth.registerPasskey(); pkMsg=error?pkErr(error):'✓ Passkey added. Next time, tap "Sign in with passkey".'; }catch(e){ pkMsg=pkErr(e); } pkBusy=false; try{ localStorage.setItem('myaifit.pkAsked','1'); }catch(e){} await pkLoad(); api.toast(pkMsg.replace(/^✓ /,'')); };
    A.cloudPasskeyDel=async d=>{ try{ const {error}=await sb.auth.passkey.delete({passkeyId:d.id}); pkMsg=error?pkErr(error):'✓ Passkey removed.'; }catch(e){ pkMsg=pkErr(e); } await pkLoad(); };
    A.cloudPasskeyLater=()=>{ try{ localStorage.setItem('myaifit.pkAsked','1'); }catch(e){} };
    A.cloudDeleteAsk=()=>{ confirmDel=true; };
    A.cloudDeleteCancel=()=>{ confirmDel=false; };
    A.cloudDelete=async()=>{ const {error}=await sb.rpc('delete_my_account'); if(error){ api.toast(error.message); return; }
      try{ localStorage.removeItem('setwise.v1:'+user.id); localStorage.removeItem(MKEY); }catch(e){}
      confirmDel=false; await sb.auth.signOut(); user=null; acc=null; msg='✓ Your account and data were deleted.'; mode='signin'; setState('signedOut'); };
    A.cloudSignOut=async()=>{ await sb.auth.signOut(); user=null; acc=null; members=null; confirmDel=false; msg=''; view='app'; mode='signin'; setState('signedOut'); };
  }
  const SETTINGS_ACTS=new Set(['finishOnboard','unit','mktConsent','hbMpM','hbMpAdd','hbMpDel','hbMpMove','hbMpAddDay','hbMpDelDay','hbMpDow','hbMpPickDone','hbMpWeeks','hbMpDiscard','hbMpBack','hbFollowStart','hbCheckin','hbCardioSave','hbCardioDel','aiqBuild','prof','exclude','unexclude','excludeCur','calSkip','calSave','calNextTest','bodySet','bodyAnalyze','bodyApply','wLog','foodQuick','foodAdd','foodDel','planSplit','focus','closeSheet','hbProgStart','hbProgEnd','hbLogRecipe','hbLogRecipeQ','hbFAdd','hbQuickAdd','hbSaveW','hbDelW','hbSaveM','hbFav','hbCheckin','hbPlanAgain','hbPlanApply','hbSavePlan','hbPlanUse','hbPlanDel','coachClear']);
  function afterAction(act){
    if(state!=='ready') return;
    if(SETTINGS_ACTS.has(act)) pushSettings();
    if(act==='finish') sync();
  }

  document.addEventListener('submit', async ev=>{
    const f=ev.target.closest('form[data-form]'); if(!f) return; ev.preventDefault();
    const v=n=>(f.elements[n]?.value||'').trim();
    const kind0=f.dataset.form;
    if(kind0==='coupon'){ const {data,error}=await sb.rpc('redeem_coupon',{p_code:v('code')});
      couponMsg = error? error.message : data.kind==='trial_days'?'✓ '+data.value+' free days added.':data.kind==='percent'?'✓ '+data.value+'% off is saved to your account. It applies at checkout.':'✓ CA$'+data.value+' off is saved to your account. It applies at checkout.';
      if(!error && data.kind==='trial_days'){ await enter(); } rerender(); return; }
    if(['access','invite','plans','ticketNew','ticketReply'].includes(kind0)){
      const b=f.querySelector('button:not([type=button])'); if(b){ if(b.disabled) return; b.disabled=true; }
      try{
        if(kind0==='access'){ await rpc('admin_set_access',{target:f.dataset.id,mode:v('mode'),tier:v('tier'),days:parseInt(v('days'),10)||0},'Access saved'); }
        else if(kind0==='invite'){ if(await rpc('admin_invite',{mail:v('email'),kind:v('kind'),tier:v('tier'),days:parseInt(v('days'),10)||0,note:v('note')||null},'Invite created')) f.reset(); }
        else if(kind0==='plans'){ const P={}; for(const k of ['standard','pro']) P[k]={name:v(k+'_name'),monthly:+v(k+'_monthly'),yearly:+v(k+'_yearly')};
          if(await rpc('admin_set_plans',{new_plans:P},'Plans saved')) applyPlans(P); }
        else if(kind0==='ticketNew'){ const {data,error}=await sb.rpc('ticket_create',{subject:v('subject'),body:v('body')}); if(error) api.toast(error.message); else { api.toast('Sent. We\'ll reply here.'); openTicket=data; await loadMyTickets(); loadThread(data); } }
        else if(kind0==='ticketReply'){ const {error}=await sb.rpc('ticket_reply',{ticket:f.dataset.id,body:v('body')}); if(error) api.toast(error.message); else { if(view==='dashboard') await loadMembers(); else await loadMyTickets(); loadThread(f.dataset.id); } }
      } finally { if(b) b.disabled=false; rerender(); }
      return;
    }
    busy=true; msg=''; rerender();
    try{
      const kind=f.dataset.form;
      const email=v('email'), pw=f.elements.pw?.value||'';
      const back=location.origin+location.pathname;
      if(kind==='signin'){ const {error}=await sb.auth.signInWithPassword({email,password:pw}); if(error) msg=error.message==='Invalid login credentials'?'Email or password is wrong.':error.message; }
      else if(kind==='signup'){ const {data,error}=await sb.auth.signUp({email,password:pw,options:{data:{display_name:v('name'),source:(api.getS().draft||{}).source||'',ref:(()=>{try{return localStorage.getItem('myaifit.ref')||''}catch(e){return ''}})()},emailRedirectTo:back+(wantedPlan?'#plan-'+wantedPlan:'')}});
        if(error) msg=error.message; else if(!data.session){ msg='✓ Check your email and tap the link to confirm your address. Then you can choose your plan.'; mode='signin'; } }
      else if(kind==='reset'){ const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:back}); msg= error? error.message : '✓ If that email has an account, a reset link is on its way.'; }
      else if(kind==='newpw'){ const {error}=await sb.auth.updateUser({password:pw}); if(error) msg=error.message; else { recovery=false; msg=''; api.toast('Password updated'); enter(); } }
    }catch(e){ msg='Can\'t reach the server. Check your connection.'; }
    busy=false; rerender();
  });

  function listen(){ sb.auth.onAuthStateChange((event, session)=>{
    if(event==='PASSWORD_RECOVERY'){ user=session?.user||null; recovery=true; state='signedOut'; rerender(); return; }
    const u=session?.user||null;
    if(u && (!user || u.id!==user.id)){ user=u; if(!recovery) setTimeout(enter,0); }
    if(!u && user){ user=null; acc=null; state='signedOut'; rerender(); }
  }); }

  window.CLOUD = {
    tier: ()=> acc?.tier || (acc?.is_admin||acc?.free_access?'pro':'standard'),
    isPro: ()=> (acc?.tier||'')==='pro' || !!acc?.is_admin || !!acc?.free_access,
    tierName: k=>TIERS[k||'pro'].name,
    coachOn: ()=> acc?.coach_enabled!==false,
    announcement(){ const a=acc?.announcement; if(!a||!a.on||!(a.text||a.title)) return null; try{ if(localStorage.getItem('myaifit.ann')===(a.id||'x')) return null; }catch(e){} return a; },
    pkOffer: ()=> PK && state==='ready' && Array.isArray(pkList) && !pkList.length && !pkAsked() && !acc?.is_admin,
    async referrals(){ const {data}=await sb.rpc('my_referrals'); return data; },
    isReady: ()=>state==='ready' && !recovery && view!=='dashboard' && view!=='support' && view!=='plans',
    trialAvail: ()=> !acc?.trial_ends_at && !acc?.sub_status && trialDays()>0,
    isFree: ()=> (acc?.tier||'')==='free',
    showOnboarding: ()=>state==='signedOut' && mode==='onboard' && !recovery,
    async token(){ try{ const {data}=await sb.auth.getSession(); return data.session?.access_token||null; }catch(e){ return null; } },
    startSignup(){ mode='signup'; msg=''; window.scrollTo(0,0); rerender(); },
    gateView, profileCards, adminCard, afterAction,
    headerPill(){ if(acc?.is_admin) return `<a class="pill acc" href="../admin/" style="text-decoration:none">Dashboard</a>`; return `<span class="pill">${navigator.onLine?'Synced':'Offline'}</span>`; },
    init(a){ api=a; wire(); listen();
      try{ const c=lsGet('myaifit.content'); if(c&&window.HUB&&HUB.applyContent) HUB.applyContent(c); }catch(e){}
      sb.from('content').select('kind,id,data,hidden').then(({data})=>{ if(!data) return; const prev=JSON.stringify(lsGet('myaifit.content')||[]); lsSet('myaifit.content',data); if(JSON.stringify(data)!==prev && window.HUB){ HUB.applyContent(data); rerender(); } });
      rerender();
      sb.auth.getSession().then(({data})=>{ if(!data.session){ state='signedOut'; rerender(); } else if(!user){ user=data.session.user; enter(); } })
        .catch(()=>{ const me=lsGet(MKEY); if(me && me.acc?.has_access){ user={id:me.id,email:me.email}; acc=me.acc; api.useKey('setwise.v1:'+me.id); state='ready'; } else state='signedOut'; rerender(); });
    }
  };
})();
