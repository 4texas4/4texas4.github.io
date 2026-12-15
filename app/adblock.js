/* Rat Games ad/tracker blocker — network-level, runs before a game's ad loader.
   Blocks ad/tracker requests at fetch / XHR / sendBeacon / script-src, neutralizes
   AdSense + GPT + Poki, and removes ad DOM nodes. Lightweight: every check is a single
   regex test on a URL string. It cannot touch cross-origin (proxy/cloud) games. */
(function(){
  if (window.__ratAdblock) return; window.__ratAdblock = true;

  // register the site-wide service worker (works from any game page; origin-based so the jsDelivr <base> can't misresolve it)
  try{ if('serviceWorker' in navigator) navigator.serviceWorker.register(location.origin + '/sw.js').catch(function(){}); }catch(e){}

  // Ad / tracker hosts & paths. Game assets (jsdelivr, fonts, github, the site's own
  // hosts) deliberately do NOT match any of these.
  var AD = new RegExp([
    'doubleclick\\.net','googlesyndication','googleadservices','google-analytics',
    'googletagmanager','googletagservices','adtrafficquality','securepubads','2mdn\\.net',
    'app-measurement','adservice\\.google','google\\.com/ads','google\\.com/pagead','/pagead/','/gampad/','pagead2',
    'connect\\.facebook\\.net','facebook\\.com/tr','fbevents',
    'rev\\.iq','r9x\\.in','bidbrain','serviceclic','show-sb\\.com','cloudpiko','bellnewyork','mamshirt',
    'criteo','openx\\.net','bidswitch','stackadapt','1rx\\.io','presage\\.io','taboola','outbrain',
    'unrulymedia','rubiconproject','pubmatic','adnxs','casalemedia','sharethrough','33across',
    'adsrvr','scorecardresearch','moatads','adroll','quantserve','bidr\\.io','media\\.net',
    'adsterra','propellerads','onclicka','popads','popcash','hilltopads','monetag','exoclick',
    'juicyads','adcash','yllix','clickadu','infolinks','ailogic'
  ].join('|'), 'i');
  function isAd(u){ try{ return !!u && AD.test(String(u)); }catch(e){ return false; } }

  // 1) fetch
  try{ var _f = window.fetch; if(_f) window.fetch = function(i,o){
    var u = (i && i.url) ? i.url : i;
    if(isAd(u)) return Promise.resolve(new Response('{}',{status:200,headers:{'content-type':'application/json'}}));
    return _f.apply(this, arguments);
  }; }catch(e){}

  // 2) XHR
  try{ var _o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function(m,u){
    this.__ad = isAd(u); return _o.apply(this, arguments);
  };
  var _s = XMLHttpRequest.prototype.send; XMLHttpRequest.prototype.send = function(){
    if(this.__ad) return;                       // silently drop ad/tracker requests
    return _s.apply(this, arguments);
  }; }catch(e){}

  // 3) sendBeacon
  try{ var _b = navigator.sendBeacon && navigator.sendBeacon.bind(navigator);
    if(_b) navigator.sendBeacon = function(u,d){ return isAd(u) ? true : _b(u,d); };
  }catch(e){}

  // 4) element src/href setters + setAttribute (dynamic script/img/iframe injection)
  function guardProp(tn){ try{ var p = window[tn] && window[tn].prototype; if(!p) return;
    ['src','href'].forEach(function(prop){ var d = Object.getOwnPropertyDescriptor(p, prop);
      if(!d || !d.set) return;
      Object.defineProperty(p, prop, { configurable:true, enumerable:d.enumerable, get:d.get,
        set:function(v){ if(isAd(v)) return; return d.set.call(this, v); } });
    }); }catch(e){} }
  ['HTMLScriptElement','HTMLImageElement','HTMLIFrameElement','HTMLLinkElement','HTMLMediaElement'].forEach(guardProp);
  try{ var _sa = Element.prototype.setAttribute; Element.prototype.setAttribute = function(n,v){
    if((n==='src'||n==='href'||n==='data-src')&&isAd(v)) return; return _sa.apply(this, arguments);
  }; }catch(e){}

  // 5) window.open (popunders)
  try{ var _wo = window.open; window.open = function(u){ if(isAd(u)) return null; return _wo.apply(this, arguments); }; }catch(e){}

  // 6) neutralize ad SDK globals
  try{ var _ab={loaded:true,length:0,push:function(){return 0;}};
    Object.defineProperty(window,'adsbygoogle',{configurable:true,get:function(){return _ab;},set:function(){}}); }catch(e){}
  try{ window.googletag = window.googletag || {}; window.googletag.cmd = window.googletag.cmd || { push:function(){return 0;} }; }catch(e){}
  try{ var P=window.PokiSDK=window.PokiSDK||{}; var noop=function(){}; var pres=function(){return Promise.resolve();};
    var stub={ init:pres, setDebug:noop, gameLoadingStart:noop, gameLoadingFinished:noop, gameplayStart:noop, gameplayStop:noop,
      commercialBreak:pres, rewardedBreak:function(){return Promise.resolve(false);}, displayAd:noop, destroyAd:noop,
      shareableURL:function(){return Promise.resolve(location.href);}, getURLParam:function(k){try{return new URLSearchParams(location.search).get(k)||'';}catch(e){return '';}},
      isAdBlocked:function(){return false;}, captureError:noop, sendTrackingEvent:noop, trackHit:noop, muteAd:noop, unmuteAd:noop,
      setPlaytestChannel:noop, playtestGetAABTestValue:function(){return Promise.resolve(null);}, getViewPort:function(){return Promise.resolve({});} };
    for(var k in stub){ if(typeof P[k]!=='function') P[k]=stub[k]; } }catch(e){}

  // 7) remove ad DOM nodes (observer inspects only newly-added nodes = cheap)
  function kill(n){ try{ if(n&&n.parentNode) n.parentNode.removeChild(n); }catch(e){} }
  function bad(n){ if(!n||n.nodeType!==1) return false; var t=n.tagName;
    if(t==='INS'&&/adsbygoogle/i.test(n.className||'')) return true;
    if(n.hasAttribute&&(n.hasAttribute('data-ad-client')||n.hasAttribute('data-ad-slot'))) return true;
    if((t==='SCRIPT'||t==='IFRAME'||t==='IMG'||t==='LINK')&&isAd((n.getAttribute&&n.getAttribute('src'))||n.src||n.href||'')) return true;
    return false; }
  function sweep(){ try{ document.querySelectorAll('script,iframe,ins,img,link,[data-ad-client],[data-ad-slot]').forEach(function(n){ if(bad(n)) kill(n); }); }catch(e){} }
  try{ new MutationObserver(function(m){ for(var i=0;i<m.length;i++){ var a=m[i].addedNodes; for(var j=0;j<a.length;j++){ if(bad(a[j])) kill(a[j]); } } }).observe(document.documentElement||document,{childList:true,subtree:true}); }catch(e){}
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',sweep); else sweep();
  window.addEventListener('load',sweep);
})();
