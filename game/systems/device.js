// What kind of device are we on? (touch screen, or launched from the home screen)
var IS_TOUCH = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || /[?&]touch=1/.test(window.location.search);
var IS_STANDALONE = !!navigator.standalone ||
    (window.matchMedia && window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches);

// stop the browser from zooming / selecting / opening menus while playing with fingers
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('touchmove', e => e.preventDefault(), {passive: false});

// Play area: 600 tall, as wide as the screen is (4:3 up to ~19.5:9) so phones are filled edge to edge.
// Menus were laid out for 800x600: they stay that size and are centred (see centerMenu).
var MENU_W = 800;
var GAME_W = (function(){
    var a = Math.max(window.innerWidth, window.innerHeight) / Math.max(1, Math.min(window.innerWidth, window.innerHeight));
    a = Math.min(Math.max(a, 4 / 3), 2.2);
    return Math.round(600 * a / 2) * 2;
})();
var MENU_X = (GAME_W - MENU_W) / 2;
// the camera covers the whole canvas (opaque black, so a menu hides the game behind it) and shifts the 800 px layout to the middle
function centerMenu(scene){ scene.cameras.main.setViewport(0, 0, GAME_W, 600).setScroll(-MENU_X, 0).setBackgroundColor(0x000000); }
