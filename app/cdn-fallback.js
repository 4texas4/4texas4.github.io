/* jsDelivr -> githack auto-fallback for game assets.
   If a cdn.jsdelivr.net/gh/ request is blocked (403/451, e.g. "User <x> is blocked"),
   flag it, reload, and on reload route every jsDelivr gh URL to githack (a GitHub CDN
   that serves correct MIME and has no 50MB/account block). raw.githubusercontent is not
   used because it sends .js as text/plain+nosniff, so Unity's loader scripts won't run. */
(function(){
  if (window.__cdnFallback) return; window.__cdnFallback = true;
  var RE = /https?:\/\/cdn\.jsdelivr\.net\/gh\//i;
  function toGithack(u){
    try{ u = String(u); if(!RE.test(u)) return u;
      return u.replace(/https?:\/\/cdn\.jsdelivr\.net\/gh\/([^\/]+)\/([^\/@]+)@([^\/]+)\//i, 'https://raw.githack.com/$1/$2/$3/')
              .replace(/https?:\/\/cdn\.jsdelivr\.net\/gh\/([^\/]+)\/([^\/@]+)\//i, 'https://raw.githack.com/$1/$2/main/');
    }catch(e){ return u; }
  }
  var FALL = false;
  try{ FALL = sessionStorage.getItem('cdnFallback') === '1'; }catch(e){}
  function trigger(){
    try{ if(sessionStorage.getItem('cdnFallback') === '1') return; sessionStorage.setItem('cdnFallback','1'); }catch(e){ if(FALL) return; }
    location.reload();
  }

  // detect a blocked jsDelivr <script>/<img>/<link> (fires on element load error)
  window.addEventListener('error', function(e){
    var t = e && e.target; var src = t && (t.src || t.href);
    if (src && RE.test(String(src))) trigger();
  }, true);

  // fetch: rewrite in fallback mode; otherwise watch for a block response
  var _f = window.fetch;
  if (_f) window.fetch = function(i, o){
    var url = (i && i.url) ? i.url : i;
    if (FALL && typeof url === 'string' && RE.test(url)){ url = toGithack(url); if (i && i.url) i = new Request(url, i); else i = url; }
    return _f.call(this, i, o).then(function(r){
      if (!FALL && typeof url === 'string' && RE.test(url) && (r.status === 403 || r.status === 451)) trigger();
      return r;
    });
  };

  // XHR: same
  var _o = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(m, u){
    var self = this; this.__u = u;
    if (FALL && RE.test(String(u))) u = toGithack(u);
    try{ this.addEventListener('load', function(){ if (!FALL && RE.test(String(self.__u)) && (self.status === 403 || self.status === 451)) trigger(); }); }catch(e){}
    return _o.apply(this, [m, u].concat([].slice.call(arguments, 2)));
  };

  // in fallback, rewrite any jsDelivr gh URL set on elements
  if (FALL){
    ['HTMLScriptElement','HTMLImageElement','HTMLLinkElement','HTMLMediaElement','HTMLSourceElement'].forEach(function(tn){
      try{ var p = window[tn] && window[tn].prototype; if(!p) return;
        ['src','href'].forEach(function(prop){ var d = Object.getOwnPropertyDescriptor(p, prop); if(!d || !d.set) return;
          Object.defineProperty(p, prop, { configurable:true, enumerable:d.enumerable, get:d.get, set:function(v){ return d.set.call(this, toGithack(v)); } }); });
      }catch(e){}
    });
    try{ var _sa = Element.prototype.setAttribute; Element.prototype.setAttribute = function(n, v){ if(n==='src'||n==='href') v = toGithack(v); return _sa.call(this, n, v); }; }catch(e){}
  }
})();
