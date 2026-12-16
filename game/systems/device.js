// What kind of device are we on? (touch screen, or launched from the home screen)
var IS_TOUCH = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || /[?&]touch=1/.test(window.location.search);
var IS_STANDALONE = !!navigator.standalone ||
    (window.matchMedia && window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches);

// DEBUG MODE: open the game with ?debug=1 (it is remembered on this device; ?debug=0 turns it off).
// Shows an FPS / object counter, error messages on the page itself (handy on a phone), and debug buttons in the game.
var DEBUG = (function(){
    try{
        var m = /[?&]debug=([01])/.exec(window.location.search);
        if(m){ if(m[1] === '1') localStorage.setItem('baus_debug', '1'); else localStorage.removeItem('baus_debug'); }
        return localStorage.getItem('baus_debug') === '1';
    }catch(e){ return !!(/[?&]debug=1/.test(window.location.search)); }
})();
if(DEBUG){
    var showDebugError = function(msg){
        var box = document.getElementById('debug-error');
        if(!box){
            box = document.createElement('div'); box.id = 'debug-error';
            box.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:40%;overflow:auto;z-index:99;background:rgba(120,0,0,0.92);color:#fff;font:12px monospace;padding:6px;white-space:pre-wrap;pointer-events:none';
            document.body.appendChild(box);
        }
        box.textContent = msg + '\n' + box.textContent.slice(0, 1500);
    };
    window.addEventListener('error', e => showDebugError('ERROR: ' + e.message + ' (' + String(e.filename).split('/').pop() + ':' + e.lineno + ')' + (e.error && e.error.stack ? '\n' + e.error.stack.split('\n').slice(0, 4).join('\n') : '')));
    window.addEventListener('unhandledrejection', e => showDebugError('PROMISE: ' + (e.reason && e.reason.message || e.reason)));
}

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
