// What kind of device are we on? (touch screen, or launched from the home screen)
var IS_TOUCH = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || /[?&]touch=1/.test(window.location.search);
var IS_STANDALONE = !!navigator.standalone ||
    (window.matchMedia && window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches);

// stop the browser from zooming / selecting / opening menus while playing with fingers
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('touchmove', e => e.preventDefault(), {passive: false});
