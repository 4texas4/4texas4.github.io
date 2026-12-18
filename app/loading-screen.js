/**
 * Destination page loading screen
 * Place this as the FIRST script in <head>.
 * Shows a full-screen overlay immediately (before any content paints),
 * then fades it out once window.load fires.
 */
(function () {
  'use strict';

  // Inject styles synchronously so they're available before first paint
  var style = document.createElement('style');
  style.textContent = [
    '#_pg_screen{',
      'position:fixed;inset:0;z-index:999999;',
      'display:flex;align-items:center;justify-content:center;',
      'flex-direction:column;gap:18px;',
      'background:#0c0703;',
      'transition:opacity .3s ease, visibility .3s ease;',
    '}',
    '#_pg_screen.done{opacity:0;visibility:hidden;pointer-events:none}',
    '@keyframes _pg_spin{to{transform:rotate(360deg)}}',
    '#_pg_ring{',
      'width:52px;height:52px;',
      'border:4px solid rgba(192,98,47,0.2);',
      'border-top-color:#c0622f;',
      'border-radius:50%;',
      'animation:_pg_spin .75s linear infinite',
    '}',
    '#_pg_lbl{',
      'color:rgba(246,232,214,0.6);',
      'font-family:Inter,system-ui,sans-serif;',
      'font-size:.85rem;font-weight:600;letter-spacing:.06em',
    '}'
  ].join('');

  // Write the overlay div as early as possible
  function inject() {
    if (document.getElementById('_pg_screen')) return;
    var scr = document.createElement('div');
    scr.id = '_pg_screen';

    var ring = document.createElement('div');
    ring.id = '_pg_ring';

    var lbl = document.createElement('div');
    lbl.id = '_pg_lbl';
    lbl.textContent = 'Loading…';

    scr.appendChild(ring);
    scr.appendChild(lbl);

    // Append to body if available, otherwise html element
    var parent = document.body || document.documentElement;
    parent.appendChild(scr);
    // Prepend style
    var head = document.head || document.documentElement;
    head.insertBefore(style, head.firstChild);
  }

  inject();

  // If DOM wasn't ready yet, re-inject after it is
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inject);
  }

  // Hide when everything (images, iframes, scripts) has loaded
  function hide() {
    var scr = document.getElementById('_pg_screen');
    if (scr) scr.classList.add('done');
  }

  if (document.readyState === 'complete') {
    hide();
  } else {
    window.addEventListener('load', hide);
    // Safety fallback: never block the page for more than 12 s
    setTimeout(hide, 12000);
  }
})();
