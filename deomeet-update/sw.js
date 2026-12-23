// Deo Fortis — App Shell Service Worker
// Purpose: let the app itself (index.html, app.js, fonts, icon, CDN libs)
// launch with zero connectivity — not just the flashcard/data caching that
// already lives inside app.js. This only ever touches static shell files;
// it never intercepts Supabase requests, which app.js already handles its
// own way (see the offline flashcard cache + pending-sync queue).

const CACHE_NAME='deo-fortis-shell-v2';

const SHELL_ASSETS=[
  '/',
  '/index.html',
  '/app.js',
  '/manifest.json',
  '/icon-512.png',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
  'https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js',
  'https://cdn.jsdelivr.net/npm/twemoji@14.0.2/dist/twemoji.min.js',
  'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700&family=Playfair+Display:ital,wght@0,700;1,400;1,700&family=DM+Mono:wght@400;500&display=swap'
];

self.addEventListener('install',function(event){
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache){
      return Promise.all(SHELL_ASSETS.map(function(url){
        return cache.add(url).catch(function(err){
          console.warn('[sw] could not precache',url,err);
        });
      }));
    })
  );
});

self.addEventListener('activate',function(event){
  event.waitUntil(
    caches.keys().then(function(names){
      return Promise.all(names.filter(function(n){return n!==CACHE_NAME;}).map(function(n){return caches.delete(n);}));
    }).then(function(){return self.clients.claim();})
  );
});

self.addEventListener('fetch',function(event){
  var req=event.request;
  if(req.method!=='GET')return;

  var url=new URL(req.url);

  // Never touch Supabase (or any other) API calls — those are dynamic
  // data, and app.js already has its own offline cache + sync queue for
  // flashcards. Let those requests go straight to the network so they
  // fail fast and app.js's own fallback logic can take over.
  if(url.hostname.indexOf('supabase.co')!==-1)return;

  // Our own files: ask the network first, so an update shows at once. The saved
  // copy is used only when the network is down or takes more than 4 seconds.
  // Fonts and CDN libraries: saved copy first, refreshed quietly for next time.
  var ours=url.origin===self.location.origin;
  event.respondWith(
    caches.match(req).then(function(cached){
      var networkFetch=fetch(req,ours?{cache:'no-cache'}:undefined).then(function(res){
        if(res&&res.status===200){
          var copy=res.clone();
          caches.open(CACHE_NAME).then(function(cache){cache.put(req,copy);});
        }
        return res;
      });
      if(!cached)return networkFetch;
      if(!ours){networkFetch.catch(function(){});return cached;}
      return Promise.race([
        networkFetch.catch(function(){return cached;}),
        new Promise(function(ok){setTimeout(function(){ok(cached);},4000);})
      ]);
    })
  );
});


// ---------------------------------------------------------------------------
// Web Push (added) — the send-push Edge Function delivers JSON payloads of the
// form {title, body, url, tag}. Nothing here touches the caching logic above.
// ---------------------------------------------------------------------------
self.addEventListener('push',function(event){
  var data={};
  try{data=event.data?event.data.json():{};}catch(e){
    data={title:'Deo Fortis',body:event.data?event.data.text():''};
  }
  var title=data.title||'Deo Fortis';
  var options={
    body:data.body||'',
    icon:'/icon-512.png',
    badge:'/icon-512.png',
    tag:data.tag||undefined,
    renotify:false,
    data:{url:data.url||'/'}
  };
  event.waitUntil(self.registration.showNotification(title,options));
});

self.addEventListener('notificationclick',function(event){
  event.notification.close();
  var target=(event.notification.data&&event.notification.data.url)||'/';
  event.waitUntil(
    self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(list){
      for(var i=0;i<list.length;i++){
        var c=list[i];
        if('focus' in c){
          if('navigate' in c){c.navigate(target).catch(function(){});}
          return c.focus();
        }
      }
      if(self.clients.openWindow)return self.clients.openWindow(target);
    })
  );
});
