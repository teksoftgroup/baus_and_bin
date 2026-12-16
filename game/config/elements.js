// NEW ELEMENTS: the periodic table ends at 118 (oganesson). Explorer is a search for the ones beyond it, because each
// new element makes life on Earth 2.0 better. Collection only: finding one adds it to the Elements screen and
// raises the Earth 2.0 meter. (Text uses only characters of the pixel font.)
var ELEMENT_CATS = {
    power:    {name: 'POWER',    color: 0xf1c40f},
    health:   {name: 'HEALTH',   color: 0xff6b81},
    water:    {name: 'WATER',    color: 0x5dade2},
    food:     {name: 'FOOD',     color: 0x58d68d},
    homes:    {name: 'HOMES',    color: 0xe67e22},
    air:      {name: 'AIR',      color: 0x7fe0ff},
    travel:   {name: 'TRAVEL',   color: 0xc39bd3},
    learning: {name: 'LEARNING', color: 0xf5b7b1}
};

// people = millions of people on Earth 2.0 whose life gets better (everyone on Earth 2.0 once all are found)
var ELEMENTS = [
    {z: 119, name: 'VOLTIUM',    sym: 'Vx', cat: 'power',    people: 340, prop: 'STORES POWER WITHOUT ANY LOSS',          life: 'BATTERIES NEVER RUN DOWN. EVERY HOME HAS LIGHT ALL NIGHT'},
    {z: 120, name: 'SOLARIUM',   sym: 'Sq', cat: 'power',    people: 320, prop: 'TURNS ANY LIGHT INTO POWER',             life: 'EVERY ROOFTOP MAKES POWER, EVEN ON CLOUDY DAYS'},
    {z: 121, name: 'FUSIONITE',  sym: 'Fq', cat: 'power',    people: 360, prop: 'STARTS FUSION AT LOW HEAT',              life: 'SMALL SAFE REACTORS POWER WHOLE CITIES'},
    {z: 122, name: 'HEALIUM',    sym: 'Hq', cat: 'health',   people: 350, prop: 'MAKES DAMAGED CELLS REPAIR THEMSELVES',  life: 'BROKEN BONES AND DEEP CUTS HEAL IN A FEW DAYS'},
    {z: 123, name: 'VITALIUM',   sym: 'Vz', cat: 'health',   people: 330, prop: 'STOPS VIRUSES FROM SPREADING',           life: 'THE COMMON ILLNESSES ARE GONE FROM EARTH 2.0'},
    {z: 124, name: 'CALMIUM',    sym: 'Cq', cat: 'health',   people: 300, prop: 'SOOTHES THE NERVES',                     life: 'BETTER SLEEP, LESS PAIN AND HAPPIER PEOPLE'},
    {z: 125, name: 'AQUITE',     sym: 'Aq', cat: 'water',    people: 340, prop: 'PULLS WATER OUT OF DRY AIR',             life: 'DESERT VILLAGES HAVE FRESH WATER FOR EVERYONE'},
    {z: 126, name: 'PURIX',      sym: 'Px', cat: 'water',    people: 320, prop: 'CLEANS ANY WATER IN SECONDS',            life: 'EVERY RIVER AND WELL IS SAFE TO DRINK'},
    {z: 127, name: 'TIDALIUM',   sym: 'Tq', cat: 'water',    people: 290, prop: 'TURNS SEAWATER INTO FRESH WATER',        life: 'COAST CITIES NEVER RUN OUT OF WATER'},
    {z: 128, name: 'BLOOMIUM',   sym: 'Bx', cat: 'food',     people: 350, prop: 'MAKES TIRED SOIL RICH AGAIN',            life: 'BARREN LAND TURNS INTO GREEN FARMS'},
    {z: 129, name: 'GRAINITE',   sym: 'Gx', cat: 'food',     people: 330, prop: 'LETS CROPS GROW WITH LITTLE WATER',      life: 'HARVESTS ARE BIG, EVEN IN A DRY YEAR'},
    {z: 130, name: 'FRESHIUM',   sym: 'Fz', cat: 'food',     people: 310, prop: 'KEEPS FOOD FRESH FOR YEARS',             life: 'NO WASTED FOOD AND NO HUNGRY NIGHTS'},
    {z: 131, name: 'STRUCTIUM',  sym: 'Sx', cat: 'homes',    people: 340, prop: 'LIGHT AS A FEATHER, STRONG AS STEEL',    life: 'A HOME CAN BE BUILT IN ONE DAY FOR EVERY FAMILY'},
    {z: 132, name: 'WARMITE',    sym: 'Wx', cat: 'homes',    people: 310, prop: 'KEEPS HEAT AND COLD OUT',                life: 'NO ONE FREEZES OR SWELTERS AT HOME ANYMORE'},
    {z: 133, name: 'QUAKIUM',    sym: 'Qx', cat: 'homes',    people: 300, prop: 'SOAKS UP SHOCKS AND VIBRATIONS',         life: 'CITIES STAND SAFE THROUGH STORMS AND QUAKES'},
    {z: 134, name: 'CLEANITE',   sym: 'Cz', cat: 'air',      people: 350, prop: 'EATS CARBON OUT OF THE AIR',             life: 'THE SKY OVER EARTH 2.0 TURNS BLUE AGAIN'},
    {z: 135, name: 'OZONIUM',    sym: 'Oz', cat: 'air',      people: 320, prop: 'MENDS THE SHIELD HIGH IN THE SKY',       life: 'THE SUN IS SAFE AGAIN. KIDS PLAY OUTSIDE ALL DAY'},
    {z: 136, name: 'RAINITE',    sym: 'Rz', cat: 'air',      people: 300, prop: 'CALLS GENTLE RAIN FROM THE CLOUDS',      life: 'DROUGHTS END AND THE RIVERS FLOW AGAIN'},
    {z: 137, name: 'WARPIUM',    sym: 'Wz', cat: 'travel',   people: 330, prop: 'BENDS SPACE JUST A LITTLE',              life: 'TRAINS CROSS A WHOLE CONTINENT IN MINUTES'},
    {z: 138, name: 'GLIDIUM',    sym: 'Gz', cat: 'travel',   people: 300, prop: 'HAS NO FRICTION AT ALL',                 life: 'SILENT FLOATING TRAINS RUN FOR EVERYONE'},
    {z: 139, name: 'BEAMITE',    sym: 'Bz', cat: 'travel',   people: 280, prop: 'SENDS ENERGY ACROSS THE SKY',            life: 'SHIPS AND CARS CHARGE IN THE AIR, NO WAITING'},
    {z: 140, name: 'LINKIUM',    sym: 'Lq', cat: 'learning', people: 330, prop: 'TALKS ACROSS SPACE INSTANTLY',           life: 'EVERY CHILD CAN CHAT WITH ANYONE, ANYWHERE'},
    {z: 141, name: 'MEMORIUM',   sym: 'Mq', cat: 'learning', people: 320, prop: 'KEEPS A WHOLE LIBRARY IN A GRAIN OF DUST', life: 'EVERY BOOK AND EVERY LESSON IS FREE FOR ALL'},
    {z: 142, name: 'LUMINITE',   sym: 'Lm', cat: 'learning', people: 310, prop: 'GLOWS FOREVER WITHOUT POWER',            life: 'SCHOOLS AND STREETS GLOW ALL NIGHT, FOR FREE'}
];
var EARTH2_POPULATION = ELEMENTS.reduce((a, e) => a + e.people, 0);       // millions: everyone, once all 24 are found

var EARTH2_LEVELS = [
    {at: 0,    name: 'STRUGGLING'},
    {at: 0.06, name: 'RECOVERING'},
    {at: 0.25, name: 'HOPEFUL'},
    {at: 0.5,  name: 'THRIVING'},
    {at: 0.8,  name: 'GOLDEN AGE'},
    {at: 1,    name: 'A NEW EARTH'}
];

// how much better life is on Earth 2.0, from the elements found so far
function earth2Status(found){
    var people = 0, cats = {};
    found.forEach(i => { var e = ELEMENTS[i]; if(e){ people += e.people; cats[e.cat] = (cats[e.cat] || 0) + 1; } });
    var frac = Math.min(1, people / EARTH2_POPULATION), level = EARTH2_LEVELS[0];
    EARTH2_LEVELS.forEach(l => { if(frac >= l.at) level = l; });
    return {people: people, frac: frac, level: level.name, cats: cats};
}

// the element that a find gives: a random one that is not found yet (null when you have them all)
function pickNewElement(found){
    var left = ELEMENTS.map((e, i) => i).filter(i => found.indexOf(i) < 0);
    return left.length ? Phaser.Math.RND.pick(left) : null;
}

// a small periodic-table tile: number, symbol and name, in the colour of what it helps
function elementTile(scene, x, y, w, h, el, depth){
    var c = ELEMENT_CATS[el.cat].color, d = depth || 0, objs = [];
    var g = scene.add.graphics().setDepth(d);
    g.fillStyle(0x0b1230, 0.95).fillRoundedRect(x - w / 2, y - h / 2, w, h, 6);
    g.lineStyle(3, c, 1).strokeRoundedRect(x - w / 2, y - h / 2, w, h, 6);
    objs.push(g);
    objs.push(scene.add.bitmapText(x - w / 2 + 6, y - h / 2 + 5, "pixelFont", String(el.z), 16).setScale(0.8).setDepth(d + 1).setTint(c));
    objs.push(scene.add.bitmapText(x, y - 2, "pixelFont", el.sym, 16).setOrigin(0.5).setScale(w / 30).setDepth(d + 1));
    objs.push(scene.add.bitmapText(x, y + h / 2 - 7, "pixelFont", el.name, 16).setOrigin(0.5, 1).setScale(Math.min(0.8, (w - 6) / (el.name.length * 8.5))).setDepth(d + 1).setTint(c));
    return objs;
}
