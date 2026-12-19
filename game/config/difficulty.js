// EASY / MEDIUM / HARD (picked on the title screen, saved). They change the story levels on top of each stage's own numbers
// (see STAGES in levels.js). MEDIUM is the game as it was made, so it changes nothing.
//   hp       extra hits for tough enemies (added to the stage's bonus, never below 0)    speed    enemy speed
//   count    extra enemies per wave   bullet   enemy bullet speed   delay   time between enemy shots (< 1 = they shoot more)
//   boss     boss health multiplier   coins    how much energy enemies drop
var DIFFICULTIES = {
    easy:   {name: 'EASY',   hp: -1, speed: 0.9,  count: -1, bullet: 0.85, delay: 1.25, boss: 0.8,  coins: 2, color: 0x58d68d, dark: 0x1d7a46, tip: 'FEWER HITS, SLOWER ENEMIES, MORE ENERGY'},
    medium: {name: 'MEDIUM', hp: 0,  speed: 1,    count: 0,  bullet: 1,    delay: 1,    boss: 1,    coins: 1, color: 0xf1c40f, dark: 0x8a6200, tip: 'THE GAME AS IT WAS MADE'},
    hard:   {name: 'HARD',   hp: 1,  speed: 1.08, count: 1,  bullet: 1.1,  delay: 0.88, boss: 1.25, coins: 1, color: 0xe74c3c, dark: 0xa82a22, tip: 'TOUGHER ENEMIES AND BOSSES. HARD BADGES!'}
};
var DIFFICULTY_ORDER = ['easy', 'medium', 'hard'];
function difficultyKey(){ return DIFFICULTIES[SAVE.data.difficulty] ? SAVE.data.difficulty : 'medium'; }
function difficultyNow(){ return DIFFICULTIES[difficultyKey()]; }
