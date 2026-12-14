/* Rat Games service worker — network-level ad/tracker blocker for the whole site.
   Runs on static hosting (GitHub Pages / localhost), no server needed. It ONLY
   short-circuits requests to ad/tracker hosts; every other request is left untouched
   and goes to the network normally, so it can't break game or site assets. */
var AD = new RegExp([
  'doubleclick\\.net','googlesyndication','googleadservices','google-analytics',
  'googletagmanager','googletagservices','adtrafficquality','securepubads','2mdn\\.net',
  'app-measurement','adservice\\.google','google\\.com/ads','google\\.com/pagead','/pagead/','/gampad/','pagead2',
  'connect\\.facebook\\.net','facebook\\.com/tr','fbevents',
  'rev\\.iq','r9x\\.in','bidbrain','serviceclic','show-sb\\.com','show-creative','cloudpiko','bellnewyork','mamshirt','nresystems','/sb/notifications/','/sb/interstitial/',
  'criteo','openx\\.net','bidswitch','stackadapt','1rx\\.io','presage\\.io','taboola','outbrain',
  'unrulymedia','rubiconproject','pubmatic','adnxs','casalemedia','sharethrough','33across',
  'adsrvr','scorecardresearch','moatads','adroll','quantserve','bidr\\.io','media\\.net',
  'adsterra','propellerads','onclicka','popads','popcash','hilltopads','monetag','exoclick',
  'juicyads','adcash','yllix','clickadu','infolinks','ailogic'
].join('|'), 'i');

self.addEventListener('install', function(e){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function(e){
  try{
    if(AD.test(e.request.url)){
      e.respondWith(new Response(null, { status: 204, statusText: 'blocked by rat adblock' }));
    }
    // else: do nothing — request proceeds to network as normal
  }catch(err){}
});
