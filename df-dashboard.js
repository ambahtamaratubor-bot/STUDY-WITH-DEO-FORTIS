/* Deo Fortis admin dashboard add-on. Load AFTER app.js:  <script src="/df-dashboard.js"></script>
   Replaces the plain dashboard, hides the sidebar while the dashboard option is on,
   and turns the admin "Notifications" button into a settings gear. */
(function(){
'use strict';
var P={
 gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.88 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.88.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.88V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/>',
 users:'<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M18 14.5a7 7 0 0 1 4 6.5"/>',
 recalls:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 8v5l3 2"/>',
 flashcards:'<rect x="3" y="7" width="13" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/>',
 questions:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .2c0 1.8-2.5 2-2.5 3.8M12 17h.01"/>',
 testimonials:'<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.500-2.900-5.500 2.900 1-6.200L3 9.6l6.200-.9z"/>',
 packages:'<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
 bookings:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>',
 payouts:'<rect x="2" y="6" width="20" height="13" rx="2"/><circle cx="12" cy="12.5" r="3"/><path d="M6 12.500h.01M18 12.500h.01"/>',
 earnings:'<path d="M4 7a2 2 0 0 1 2-2h12v4"/><rect x="4" y="8" width="17" height="12" rx="2"/><path d="M17 14h.01"/>',
 mgmtbonus:'<path d="M20 12v9H4v-9M2 7h20v5H2zM12 22V7M12 7H7.500a2.500 2.500 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.500a2.500 2.500 0 1 0 0-5C13 2 12 7 12 7z"/>',
 feynman:'<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.700c.6.5 1 1.300 1 2.300h6c0-1 .4-1.800 1-2.300A7 7 0 0 0 12 2z"/>',
 riddles:'<path d="M10 3a2 2 0 0 1 4 0v2h5v5h-2a2 2 0 0 0 0 4h2v5h-5v-2a2 2 0 0 0-4 0v2H5v-5h2a2 2 0 0 0 0-4H5V5h5z"/>',
 team:'<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/>',
 meetings:'<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>',
 tutoring:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.500V17c3.500 3 8.500 3 12 0v-5.500M22 9v6"/>',
 training:'<path d="M2 4h7a3 3 0 0 1 3 3v14a3 3 0 0 0-3-3H2zM22 4h-7a3 3 0 0 0-3 3v14a3 3 0 0 1 3-3h7z"/>',
 supervisor:'<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
 weekly:'<path d="M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4"/>',
 standins:'<path d="M17 3l4 4-4 4M21 7H8M7 21l-4-4 4-4M3 17h13"/>',
 cover:'<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/>',
 todo:'<path d="M9 6h12M9 12h12M9 18h12M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>',
 support:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M5.600 5.600l3.600 3.600M14.800 14.800l3.600 3.600M18.400 5.600l-3.600 3.600M9.200 14.800l-3.600 3.600"/>'
};
function svg(name,size){return '<svg viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(P[name]||P.todo)+'</svg>';}
var HUE={tutoring:'#4fb6a8',recalls:'#e0a43a',flashcards:'#8f86e8',questions:'#5aa2e6',payouts:'#5fbf7a',earnings:'#5fbf7a',mgmtbonus:'#e07a9a',training:'#e58b55',supervisor:'#5aa2e6',meetings:'#8f86e8',team:'#4fb6a8',todo:'#e0706a',cover:'#e07a9a'};
var DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
var SHIFT={'7am':'7am \u2013 11am','11am':'11am \u2013 3pm','3pm':'3pm \u2013 7pm','7pm':'7pm \u2013 11pm'};
var TODO={fault:'Missed class to review',plan:'Study plan to approve',recording:'Recording to watch',score:'Assessment follow-up',flag:'Student needs attention',behind:'Student behind schedule'};

function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function icon(name,size,cls){var e=el('span',cls||'');e.innerHTML=svg(name,size);return e;}
function css(){
  if(document.getElementById('dfd-css'))return;
  var s=el('style');s.id='dfd-css';
  s.textContent=[
  'body.dfd-on .df-admin-sidebar{display:none!important}',
  'body.dfd-on .df-admin-layout>div:not(.df-admin-sidebar){display:flex;flex-direction:column;min-width:0;width:100%}',
  'body.dfd-on .df-admin-layout>div>*{flex-shrink:0}',
  '.df-admin-layout div:has(>.dfd-root){order:-1;max-width:1040px!important;width:100%;margin:0 auto;box-sizing:border-box;padding:16px!important}',
  '.df-admin-layout>div:has(.dfd-root) .dfd-back{display:none}',
  '.dfd-back{order:-2;align-self:flex-start;margin:14px 16px 0;padding:9px 16px;border-radius:999px;border:1px solid var(--border);background:var(--card);color:var(--text);font:600 12px Inter,sans-serif;cursor:pointer}',
  '.dfd-root{font-family:Inter,sans-serif;color:var(--text)}',
  '.dfd-hero{border-radius:20px;padding:22px;background:linear-gradient(135deg,#101a33,#1c2b52 60%,#3a3320);color:#f6f1e4;border:1px solid rgba(212,175,90,.35);box-shadow:0 10px 30px rgba(0,0,0,.25)}',
  '.dfd-date{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#d4af5a}',
  '.dfd-hi{font:700 26px "Plus Jakarta Sans",sans-serif;margin:6px 0 14px}',
  '.dfd-next{background:rgba(255,255,255,.08);border-radius:14px;padding:12px 14px;font-size:13px;line-height:1.6}',
  '.dfd-next b{display:block;font-size:16px}',
  '.dfd-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:12px 0}',
  '.dfd-card{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:16px}',
  '.dfd-num{font:700 24px "Plus Jakarta Sans",sans-serif;color:var(--gold)}',
  '.dfd-lbl{font-size:11px;color:var(--muted)}',
  '.dfd-h{font:700 16px "Plus Jakarta Sans",sans-serif;margin:22px 0 10px}',
  '.dfd-day{display:flex;gap:12px;padding:10px 0;border-top:1px solid var(--border)}',
  '.dfd-day:first-child{border-top:0}',
  '.dfd-chip{width:48px;height:52px;border-radius:12px;background:rgba(184,146,46,.12);display:flex;flex-direction:column;align-items:center;justify-content:center;flex-shrink:0;font-size:10px;text-transform:uppercase;color:var(--muted)}',
  '.dfd-chip b{font-size:18px;color:var(--text)}',
  '.dfd-today .dfd-chip{background:var(--gold);color:#14110a}.dfd-today .dfd-chip b{color:#14110a}',
  '.dfd-row{display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:4px 0}',
  '.dfd-muted{color:var(--muted);font-size:12px}',
  '.dfd-warn{color:#ff6b6b;font-weight:600}',
  '.dfd-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}',
  '@media(min-width:720px){.dfd-grid{grid-template-columns:repeat(6,1fr)}}',
  '.dfd-app{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 4px;border-radius:16px;border:1px solid var(--border);background:var(--card);color:var(--text);font:600 11.5px Inter,sans-serif;cursor:pointer;transition:transform .12s,border-color .12s}',
  '.dfd-app:hover{transform:translateY(-2px);border-color:var(--gold)}',
  '.dfd-ico{width:46px;height:46px;border-radius:14px;display:flex;align-items:center;justify-content:center}',
  '.dfd-badge{position:absolute;top:6px;right:8px;min-width:18px;padding:2px 5px;box-sizing:border-box;border-radius:10px;background:#e5484d;color:#fff;font-size:10px}',
  '.dfd-gear{display:inline-flex!important;align-items:center;justify-content:center;padding:8px 12px!important}'
  ].join('');
  document.head.appendChild(s);
}
function astToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Dominica',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function addDays(ymd,n){var d=new Date(ymd+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function weekday(ymd){return new Date(ymd+'T12:00:00Z').getUTCDay();}
function t12(t){var p=String(t||'').split(':'),h=+p[0];return ((h%12)||12)+':'+(p[1]||'00')+(h<12?' am':' pm');}

async function loadData(){
  var me=S.user.id,d={slots:[],names:{},shifts:[],todo:[],all:false,error:false};
  var cols='id,student_id,tutor_id,class_time,next_class_date,cover_tutor_id,cover_for_date';
  var q=await sb.from('tutoring_class_slots').select(cols).eq('active',true).or('tutor_id.eq.'+me+',cover_tutor_id.eq.'+me);
  if(q.error)d.error=true;
  var rows=(q.data||[]).filter(function(s){
    var covered=s.cover_tutor_id&&s.cover_for_date===s.next_class_date;
    return covered?s.cover_tutor_id===me:s.tutor_id===me;
  });
  if(!rows.length){
    var role=await sb.from('admin_roles').select('role').eq('user_id',me).maybeSingle();
    if(role.data&&role.data.role==='super_admin'){
      var a=await sb.from('tutoring_class_slots').select(cols).eq('active',true);
      rows=a.data||[];d.all=true;if(a.error)d.error=true;
    }
  }
  d.slots=rows.filter(function(s){return s.next_class_date;}).sort(function(a,b){return (a.next_class_date+a.class_time).localeCompare(b.next_class_date+b.class_time);});
  var ids={};d.slots.forEach(function(s){ids[s.student_id]=1;if(d.all)ids[s.cover_tutor_id&&s.cover_for_date===s.next_class_date?s.cover_tutor_id:s.tutor_id]=1;});
  if(Object.keys(ids).length){
    var p=await sb.from('profiles').select('id,full_name').in('id',Object.keys(ids));
    (p.data||[]).forEach(function(x){d.names[x.id]=x.full_name;});
  }
  var sh=await sb.from('shift_schedule').select('day_of_week,slot').eq('worker_id',me);
  d.shifts=sh.data||[];
  var td=await sb.rpc('todo_list');
  d.todo=(td.data&&td.data.items)||[];
  return d;
}
function classRow(s,d){
  var r=el('div','dfd-row'),who=d.names[s.student_id]||'Student';
  if(d.all){var tid=s.cover_tutor_id&&s.cover_for_date===s.next_class_date?s.cover_tutor_id:s.tutor_id;who+=' \u00b7 '+(d.names[tid]||'Tutor');}
  r.append(el('span','',who),el('span','dfd-muted',t12(s.class_time)));
  return r;
}
function paintSchedule(box,d){
  var today=astToday(),end=addDays(today,6);
  var late=d.slots.filter(function(s){return s.next_class_date<today;});
  var week=d.slots.filter(function(s){return s.next_class_date>=today&&s.next_class_date<=end;});
  box.next.replaceChildren();
  var n=week[0];
  if(d.error){box.next.textContent='Could not load your classes. Refresh to try again.';}
  else if(n){
    var when=n.next_class_date===today?'Today':n.next_class_date===addDays(today,1)?'Tomorrow':DAYS[weekday(n.next_class_date)];
    box.next.append(el('span','',d.all?'Next class on the platform':'Your next class'),el('b','',when+' \u00b7 '+t12(n.class_time)+' AST'),el('span','',d.names[n.student_id]||'Student'));
  }else box.next.textContent='No classes in the next 7 days.';
  box.nToday.textContent=week.filter(function(s){return s.next_class_date===today;}).length;
  box.nWeek.textContent=week.length;
  box.nTodo.textContent=d.todo.length+late.length;

  box.alerts.replaceChildren();
  if(late.length||d.todo.length){
    box.alerts.append(el('div','dfd-h','Needs your attention'));
    var c=el('div','dfd-card');
    late.slice(0,5).forEach(function(s){var r=el('div','dfd-row');r.append(el('span','dfd-warn','Unmarked class: '+(d.names[s.student_id]||'Student')),el('span','dfd-muted',s.next_class_date.slice(5)));c.append(r);});
    d.todo.slice(0,5).forEach(function(x){var r=el('div','dfd-row');r.append(el('span',x.overdue?'dfd-warn':'',(TODO[x.kind]||'To-do')+(x.student?': '+x.student:'')),el('span','dfd-muted',x.tutor||''));c.append(r);});
    var more=Math.max(0,late.length-5)+Math.max(0,d.todo.length-5);
    if(more)c.append(el('div','dfd-muted','+ '+more+' more'));
    box.alerts.append(c);
  }

  box.week.replaceChildren();
  var card=el('div','dfd-card');
  for(var i=0;i<7;i++){
    var day=addDays(today,i),list=week.filter(function(s){return s.next_class_date===day;});
    var dow=weekday(day),mon0=(dow+6)%7;
    var shifts=d.shifts.filter(function(x){return x.day_of_week===mon0;});
    if(!list.length&&!shifts.length&&i>0)continue;
    var row=el('div','dfd-day'+(i===0?' dfd-today':''));
    var chip=el('div','dfd-chip');chip.append(el('span','',DAYS[dow].slice(0,3)),el('b','',String(+day.slice(8))));
    var body=el('div');body.style.flex='1';body.style.minWidth='0';
    list.forEach(function(s){body.append(classRow(s,d));});
    shifts.forEach(function(x){var r=el('div','dfd-row');r.append(el('span','','Recall shift'),el('span','dfd-muted',SHIFT[x.slot]||x.slot));body.append(r);});
    if(!list.length&&!shifts.length)body.append(el('div','dfd-muted','Nothing scheduled today.'));
    row.append(chip,body);card.append(row);
  }
  box.week.append(card);
}

window.dfRenderAdminHome=function(content,tabDefs,badgeEls,open){
  css();
  var root=el('div','dfd-root');
  var first=(S.profile&&S.profile.full_name||'').split(' ')[0];
  var hour=+new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23'}).format(new Date());
  var hero=el('div','dfd-hero');
  var next=el('div','dfd-next','Loading your schedule\u2026');
  hero.append(el('div','dfd-date',new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})),
    el('div','dfd-hi',(hour<12?'Good morning':hour<17?'Good afternoon':'Good evening')+(first?', '+first:'')),next);
  var stats=el('div','dfd-stats');
  function stat(label){var c=el('div','dfd-card'),n=el('div','dfd-num','\u2013');c.append(n,el('div','dfd-lbl',label));stats.append(c);return n;}
  var box={next:next,nToday:stat('Classes today'),nWeek:stat('Next 7 days'),nTodo:stat('To attend to'),alerts:el('div'),week:el('div')};
  var grid=el('div','dfd-grid');
  tabDefs.forEach(function(t){
    var id=t[0];if(id==='home')return;
    var b=el('button','dfd-app');b.type='button';
    var colour=HUE[id]||'#c9a44c';
    var ico=icon(id==='settings'?'gear':id,24,'dfd-ico');ico.style.color=colour;ico.style.background=colour+'22';
    var badge=el('span','dfd-badge');badge.style.display='none';
    b.append(badge,ico,el('span','',String(t[1]).replace('\u2699 ','')));
    b.onclick=function(){open(id);};
    var src=badgeEls[id];
    if(src){var sync=function(){badge.textContent=src.textContent;badge.style.display=src.style.display==='none'?'none':'block';};sync();
      new MutationObserver(sync).observe(src,{attributes:true,childList:true,characterData:true,subtree:true});}
    grid.append(b);
  });
  root.append(hero,stats,box.alerts,el('div','dfd-h','Your week'),box.week,el('div','dfd-h','Everything'),grid);
  content.replaceChildren(root);
  loadData().then(function(d){paintSchedule(box,d);}).catch(function(e){console.error('dashboard',e);next.textContent='Could not load your schedule. Refresh to try again.';});
};

// Sidebar off, back button and settings gear.
function tidy(){
  var layout=document.querySelector('.df-admin-layout');
  var on=!!layout&&typeof dfAdminHomeIsDash==='function'&&dfAdminHomeIsDash();
  if(document.body.classList.contains('dfd-on')!==on)document.body.classList.toggle('dfd-on',on);
  // The mock student's review window carries the pseudonym.
  document.querySelectorAll('.df-tr-modal .card>div:first-child>div:first-child').forEach(function(h){
    if(h.textContent==='Mock student')h.textContent='Alex Morgan (Mock)';
  });
  if(!layout)return;
  css();
  document.querySelectorAll('button').forEach(function(b){
    if(b.textContent.trim()==='Notifications'&&!b.closest('.df-admin-layout')&&!b.closest('.modal-bg')){
      b.innerHTML=svg('gear',18);b.classList.add('dfd-gear');b.setAttribute('aria-label','Settings');b.title='Settings';
    }
  });
  var col=layout.children[1];
  var back=layout.querySelector('.dfd-back');
  if(on&&col&&!back){
    back=el('button','dfd-back','\u2190 Dashboard');back.type='button';
    back.onclick=function(){
      var rows=layout.querySelectorAll('.df-admin-sidebar>div');
      // The icon can put blank space before the label, so match anywhere in the row.
      for(var i=0;i<rows.length;i++)if(rows[i].textContent.indexOf('Dashboard')!==-1){rows[i].click();window.scrollTo(0,0);return;}
      showAdminPanel();
    };
    col.prepend(back);
  }else if(!on&&back)back.remove();
}
// The on/off choice is kept on this device, so the switch works without waiting on the account update.
function key(){return 'df_admin_home_'+(window.S||typeof S!=='undefined'?(S.user&&S.user.id):'');}
window.dfAdminHomeIsDash=function(){
  var v=null;try{v=localStorage.getItem(key());}catch(e){}
  if(v)return v==='dashboard';
  return !!(typeof S!=='undefined'&&S.user&&S.user.user_metadata&&S.user.user_metadata.admin_home==='dashboard');
};
document.addEventListener('click',function(e){
  var sw=e.target.closest&&e.target.closest('.df-switch');
  var row=sw&&sw.closest('.df-set-row');
  var title=row&&row.querySelector('.df-set-t');
  if(!title||title.textContent!=='Dashboard with icons')return;
  e.preventDefault();e.stopPropagation();
  try{localStorage.setItem(key(),window.dfAdminHomeIsDash()?'default':'dashboard');}
  catch(err){alert('This browser is blocking saved settings.');return;}
  var overlay=sw.closest('.modal-bg');if(overlay)overlay.remove();
  showAdminPanel();
},true);
new MutationObserver(tidy).observe(document.body,{childList:true,subtree:true});
tidy();
})();
