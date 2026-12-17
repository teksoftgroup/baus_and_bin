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

// ... and many more: 18 for each kind of help, [name, what it does, life on Earth 2.0]. They are numbered after the first 24,
// mixing the kinds so every page of the Elements screen has a bit of everything. (Saves keep the position in this list, so only add to the end.)
var MORE_ELEMENTS = {
    power: [
        ['WINDIUM', 'TURNS EVERY BREEZE INTO POWER', 'EVEN A QUIET DAY KEEPS THE LIGHTS ON'],
        ['GEOTHERMITE', 'DRAWS HEAT FROM DEEP UNDERGROUND', 'HOT SPRINGS HEAT WHOLE TOWNS FOR FREE'],
        ['SPARKIUM', 'HOLDS A SPARK FOR A HUNDRED YEARS', 'A SMALL BATTERY RUNS A FARM FOR A LIFETIME'],
        ['DYNAMIUM', 'TURNS MOTION INTO POWER', 'EVERY BIKE RIDE AND FOOTSTEP CHARGES A PHONE'],
        ['WAVIUM', 'CATCHES THE POWER OF OCEAN WAVES', 'SEASIDE TOWNS MAKE MORE POWER THAN THEY USE'],
        ['THERMIUM', 'TURNS WASTE HEAT BACK INTO POWER', 'NOTHING IS WASTED AND FACTORIES RUN ALMOST FOR FREE'],
        ['PULSARIUM', 'KEEPS A STEADY BEAT OF ENERGY', 'POWER GRIDS NEVER FLICKER OR FAIL'],
        ['LIGHTNITE', 'CATCHES LIGHTNING SAFELY', 'EVERY STORM FILLS THE POWER STORES'],
        ['COREIUM', 'A TINY CORE THAT NEVER BURNS OUT', 'REMOTE VILLAGES GET POWER FOR GENERATIONS'],
        ['AMPERIUM', 'CARRIES POWER FAR WITH NO LOSS', 'CITIES FAR APART SHARE THEIR POWER'],
        ['HYDRIUM', 'MAKES CLEAN FUEL FROM WATER', 'CARS, SHIPS AND PLANES RUN WITH NO SMOKE'],
        ['FLUXITE', 'FLOWS LIKE A RIVER OF ENERGY', 'A SINGLE WIRE CAN LIGHT A WHOLE DISTRICT'],
        ['CAPACITE', 'CHARGES IN ONE BREATH', 'NO ONE WAITS FOR A BATTERY EVER AGAIN'],
        ['SUNSTONE', 'GLOWS WARM FOR YEARS', 'COLD NIGHTS ARE COZY IN EVERY HOME'],
        ['MAGNETIUM', 'SPINS FOREVER WITH NO PUSH', 'QUIET MOTORS RUN EVERY MACHINE'],
        ['ARCIUM', 'HOLDS A STAR HOT ARC SAFELY', 'WORKSHOPS SHAPE METAL WITHOUT ANY SMOKE'],
        ['TURBINITE', 'GRABS POWER FROM ANY FLOWING RIVER', 'EVERY STREAM LIGHTS A LITTLE HOUSE'],
        ['EMBERIUM', 'BURNS CLEAN AND SLOW', 'COOKING AND WARMTH WITHOUT ANY SMOKE']
    ],
    health: [
        ['MENDIUM', 'CLOSES TORN SKIN IN MINUTES', 'SCRAPES AND CUTS ARE GONE BY DINNER'],
        ['BONIUM', 'GROWS STRONG BONE AGAIN', 'GRANDPARENTS RUN AND DANCE WITH STRONG BONES'],
        ['SIGHTIUM', 'CLEARS BLURRY EYES', 'NOBODY NEEDS GLASSES ANY MORE'],
        ['HEARIUM', 'WAKES UP TIRED EARS', 'EVERYONE HEARS BIRDS AND MUSIC CLEARLY'],
        ['BREATHITE', 'OPENS TIGHT LUNGS', 'ASTHMA IS ONLY A WORD IN OLD BOOKS'],
        ['PULSIUM', 'KEEPS A HEART STEADY', 'HEART TROUBLE IS RARE, EVEN FOR THE OLD'],
        ['SMILEIUM', 'KEEPS TEETH STRONG', 'TEETH GROW BACK AND NO ONE FEARS THE DENTIST'],
        ['DREAMIUM', 'MAKES SLEEP DEEP AND RESTFUL', 'EVERYONE WAKES UP READY FOR THE DAY'],
        ['ANTIDOTIUM', 'UNDOES ANY POISON', 'A BAD BERRY OR A BITE IS NO LONGER SCARY'],
        ['GROWTHIUM', 'HELPS BODIES GROW STRONG', 'KIDS GROW TALL AND HEALTHY EVERYWHERE'],
        ['FEVERITE', 'COOLS A FEVER AT ONCE', 'A SNIFFLE IS GONE BEFORE LUNCH'],
        ['NERVIUM', 'MENDS SORE MUSCLES', 'ATHLETES AND GARDENERS HAVE NO ACHES'],
        ['IMMUNITE', 'TEACHES THE BODY TO FIGHT GERMS', 'ONE TINY SHOT KEEPS A CHILD SAFE FOR LIFE'],
        ['SKINIUM', 'KEEPS SKIN SOFT AND SAFE FROM THE SUN', 'NO SUNBURNS ON THE BEACH'],
        ['CHEERIUM', 'LIFTS A HEAVY MOOD', 'PEOPLE SMILE MORE AND WORRY LESS'],
        ['FOCUSIUM', 'CALMS A BUSY MIND', 'HOMEWORK AND HARD JOBS FEEL EASY'],
        ['LIMBITE', 'GROWS BACK LOST ARMS AND LEGS', 'EVERYONE CAN RUN, JUMP AND HUG AGAIN'],
        ['SCANIUM', 'SEES INSIDE A BODY WITHOUT HURTING IT', 'DOCTORS FIND TROUBLE EARLY WITH A SINGLE WAVE']
    ],
    water: [
        ['RIVERIUM', 'KEEPS RIVERS FLOWING CLEAN', 'FISH RETURN TO EVERY STREAM'],
        ['LAKEITE', 'REFILLS DRYING LAKES', 'EVERY LAKE IS FULL AND SPARKLING'],
        ['WELLIUM', 'FINDS WATER DEEP UNDERGROUND', 'EVERY VILLAGE DIGS A WELL THAT NEVER DRIES'],
        ['SPRINGIUM', 'MAKES FRESH SPRINGS BUBBLE UP', 'FOUNTAINS IN EVERY TOWN SQUARE'],
        ['FILTRIUM', 'CATCHES EVERY TINY BIT OF DIRT', 'EVEN PUDDLES BECOME SAFE TO DRINK'],
        ['ICEIUM', 'KEEPS ICE FROM MELTING', 'THE POLES STAY FROZEN AND THE SEAS STAY LEVEL'],
        ['FLOODITE', 'SOAKS UP A FLOOD LIKE A SPONGE', 'HEAVY RAIN NEVER FLOODS A HOME'],
        ['DEWIUM', 'COLLECTS THE MORNING DEW', 'DRY HILLS HAVE WATER EVERY DAWN'],
        ['CORALITE', 'GROWS CORAL REEFS AGAIN', 'THE SEA IS FULL OF COLOUR AND FISH'],
        ['TAPIUM', 'KEEPS PIPES CLEAN AND LEAK FREE', 'EVERY HOUSE HAS FRESH WATER IN THE TAP'],
        ['MISTIUM', 'TURNS FOG INTO DRINKING WATER', 'MOUNTAIN TOWNS NEVER GO THIRSTY'],
        ['OCEANITE', 'EATS PLASTIC AND OIL FROM THE SEA', 'BEACHES ARE CLEAN AND DOLPHINS PLAY'],
        ['RAINDROPIUM', 'CATCHES AND STORES EVERY RAINDROP', 'NOT A DROP OF RAIN IS WASTED'],
        ['PONDIUM', 'HELPS LITTLE PONDS STAY ALIVE', 'FROGS, DUCKS AND DRAGONFLIES ARE EVERYWHERE'],
        ['SALTIUM', 'PULLS SALT OUT OF SOIL AND SEA', 'SALTY FIELDS TURN INTO GOOD FARMLAND'],
        ['SPLASHIUM', 'MAKES WATER SOFT AND GENTLE', 'EVERY BATH AND EVERY POOL IS SAFE AND WARM'],
        ['MOISTITE', 'KEEPS THE AIR A LITTLE DAMP', 'DUSTY TOWNS AND DRY NOSES ARE A THING OF THE PAST'],
        ['ARTESIUM', 'LIFTS WATER UP WITH NO PUMP', 'HILLTOP FARMS WATER THEMSELVES']
    ],
    food: [
        ['ORCHARDIUM', 'MAKES FRUIT TREES GIVE FRUIT ALL YEAR', 'EVERY STREET HAS A TREE FULL OF APPLES'],
        ['WHEATIUM', 'GROWS GRAIN IN ANY SOIL', 'BREAD IS FRESH AND FREE FOR EVERYONE'],
        ['BEANITE', 'PACKS A MEAL INTO A SINGLE BEAN', 'A POCKET OF BEANS FEEDS A FAMILY'],
        ['RICEIUM', 'LETS RICE GROW ON A DRY HILL', 'NO PLATE IS EVER EMPTY'],
        ['SWEETIUM', 'MAKES FRUIT EXTRA SWEET WITHOUT SUGAR', 'DESSERT IS GOOD FOR YOU'],
        ['MILKIUM', 'MAKES A CREAMY MILK FROM PLANTS', 'EVERY CHILD HAS A COLD GLASS EVERY MORNING'],
        ['HONEYITE', 'HELPS BEES MAKE MORE HONEY', 'FLOWERS BLOOM AND GARDENS BUZZ'],
        ['SEEDIUM', 'WAKES UP SEEDS THAT SLEEP IN DRY GROUND', 'WILD MEADOWS BLOOM OVERNIGHT'],
        ['ROOTIUM', 'HELPS ROOTS REACH DEEP FOR FOOD', 'POTATOES AND CARROTS GROW HUGE'],
        ['FISHIUM', 'HELPS FISH GROW STRONG AND PLENTY', 'SEAS AND PONDS ARE FULL OF FOOD FOR ALL'],
        ['SPICIUM', 'MAKES SIMPLE FOOD TASTE AMAZING', 'EVERY MEAL IS A LITTLE PARTY'],
        ['NUTRIUM', 'PUTS ALL THE VITAMINS IN A SINGLE BITE', 'NO ONE IS EVER MISSING A VITAMIN'],
        ['GREENHOUSITE', 'KEEPS A GARDEN WARM IN WINTER', 'SALAD GROWS IN THE SNOW'],
        ['PICKLITE', 'KEEPS VEGETABLES CRUNCHY FOR MONTHS', 'SUMMER FOOD IS STILL TASTY IN WINTER'],
        ['BERRIUM', 'MAKES BERRY BUSHES BEAR ALL SUMMER', 'CHILDREN PICK BERRIES ON THE WAY TO SCHOOL'],
        ['CORNITE', 'GIVES A GOLDEN COB OF CORN FROM EVERY STALK', 'POPCORN FOR EVERY MOVIE NIGHT'],
        ['SOUPIUM', 'WARMS A MEAL BY ITSELF', 'HOT LUNCH IN A COLD SNOWY FIELD'],
        ['FEASTIUM', 'MULTIPLIES FOOD WITH NO WASTE', 'EVERY FESTIVAL HAS ENOUGH FOR EVERY GUEST']
    ],
    homes: [
        ['BRICKIUM', 'BRICKS THAT MAKE THEMSELVES', 'A NEW HOUSE GROWS FROM A HANDFUL OF DIRT'],
        ['ROOFITE', 'A ROOF THAT NEVER LEAKS', 'SNUG AND DRY IN THE WILDEST STORM'],
        ['GLASSIUM', 'WINDOWS THAT STAY CLEAN AND UNBREAKABLE', 'BRIGHT AND SAFE HOMES FOR EVERYONE'],
        ['FLOORITE', 'A FLOOR THAT STAYS WARM AND SOFT', 'BAREFOOT TOES ARE ALWAYS HAPPY'],
        ['PAINTIUM', 'A PAINT THAT CHANGES COLOUR WITH YOUR MOOD', 'EVERY ROOM IS JUST AS YOU WANT IT'],
        ['ELEVATIUM', 'LIFTS A BUILDING INTO THE SKY', 'TALL TOWERS FIT MORE FAMILIES AND HAVE LOTS OF GARDENS'],
        ['FOUNDATIUM', 'KEEPS HOUSES STEADY ON ANY GROUND', 'HOMES ON SAND, ICE OR MUD ARE ALL SOLID'],
        ['SILENTIUM', 'SOAKS UP NOISE', 'QUIET NIGHTS EVEN IN THE BIGGEST CITY'],
        ['DOORIUM', 'OPENS FOR FAMILY AND CLOSES TO STRANGERS', 'EVERYONE FEELS SAFE AT HOME'],
        ['CABINITE', 'BUILDS A COZY CABIN FROM A SEED', 'EVERY FAMILY CAN HAVE A HOUSE IN THE FOREST'],
        ['BRIDGIUM', 'STRETCHES A BRIDGE ACROSS ANY RIVER', 'VILLAGES ON BOTH BANKS ARE CONNECTED'],
        ['TUNNELITE', 'DIGS SAFE TUNNELS BY ITSELF', 'ROADS AND TRAINS GO THROUGH ANY MOUNTAIN'],
        ['GARDENITE', 'TURNS A ROOF INTO A GARDEN', 'EVERY BUILDING IS COVERED WITH FLOWERS'],
        ['SCHOOLIUM', 'BUILDS A LIGHT AND SUNNY CLASSROOM', 'EVERY KID HAS A BRIGHT PLACE TO LEARN'],
        ['PIPELITE', 'NEVER RUSTS OR BREAKS', 'NO ONE FIXES A LEAKY PIPE IN THE NIGHT'],
        ['STORMITE', 'BENDS WIND AROUND A BUILDING', 'EVEN HURRICANES PASS BY UNNOTICED'],
        ['FIREPROOFIUM', 'CAN NEVER CATCH FIRE', 'HOMES ARE SAFE FROM ANY FLAME'],
        ['COMFORTIUM', 'MAKES ANY CHAIR OR BED FEEL LIKE A CLOUD', 'EVERYONE SITS AND SLEEPS LIKE A KING']
    ],
    air: [
        ['BREEZIUM', 'MAKES A GENTLE COOL WIND', 'HOT SUMMER DAYS ARE NEVER STICKY'],
        ['SMOGITE', 'SWALLOWS SMOKE AND DUST', 'CITIES HAVE CRYSTAL CLEAR MORNINGS'],
        ['POLLENIUM', 'CATCHES POLLEN BEFORE IT TICKLES', 'NO MORE SNEEZES IN SPRING'],
        ['CLOUDIUM', 'SHAPES CLOUDS INTO FUN FORMS', 'KIDS FIND DRAGONS AND BUNNIES IN THE SKY'],
        ['AURORITE', 'PAINTS THE NIGHT SKY WITH COLOUR', 'LIGHT SHOWS FILL THE SKY ABOVE EVERY TOWN'],
        ['STORMIUM', 'CALMS A STORM BEFORE IT STARTS', 'NO MORE WILD HURRICANES OR TORNADOES'],
        ['FRESHAIRITE', 'MAKES THE AIR SMELL LIKE A MEADOW', 'EVERY STREET SMELLS OF FLOWERS AND RAIN'],
        ['LUNGIUM', 'PUTS EXTRA OXYGEN IN THE AIR', 'EVERYONE HAS PLENTY OF ENERGY ALL DAY'],
        ['SNOWIUM', 'MAKES SOFT SNOW FALL ON COMMAND', 'EVERY WINTER HAS A SNOW DAY'],
        ['THERMOSITE', 'KEEPS THE AIR AT A COMFY TEMPERATURE', 'NO ONE WEARS A HEAVY COAT OR A SWEATY SHIRT'],
        ['RAINBOWITE', 'BENDS LIGHT AFTER A SHOWER', 'A RAINBOW COMES OUT AFTER EVERY RAIN'],
        ['JETIUM', 'STEERS THE HIGH WINDS', 'AIR TRAVEL IS FASTER AND SMOOTHER'],
        ['FORESTIUM', 'HELPS TREES CLEAN THE AIR TWICE AS FAST', 'CITY PARKS FEEL LIKE DEEP FORESTS'],
        ['CHIMNITE', 'CLEANS THE SMOKE FROM ANY CHIMNEY', 'FIRES ARE WARM AND THE SKY IS CLEAN'],
        ['ACIDIUM', 'UNDOES ACID RAIN', 'LAKES AND TREES ARE HEALTHY AGAIN'],
        ['ECHOITE', 'MAKES SOUND TRAVEL FAR AND CLEAR', 'A WHISPER CAN BE HEARD ACROSS A VALLEY'],
        ['SKYIUM', 'KEEPS THE SKY DEEP BLUE', 'EVERY SUNSET IS SPECTACULAR'],
        ['DRIZZLITE', 'MAKES A LITTLE MIST FOR THE GARDEN', 'PLANTS GET A SOFT SHOWER EVERY MORNING']
    ],
    travel: [
        ['ROLLIUM', 'WHEELS THAT NEVER WEAR OUT', 'BIKES AND CARTS ROLL FOR A LIFETIME'],
        ['SAILITE', 'SAILS THAT CATCH EVEN THE FAINTEST AIR', 'BOATS GLIDE ACROSS EVERY SEA'],
        ['ROADIUM', 'ROADS THAT MEND THEIR OWN HOLES', 'NO BUMPS AND NO BROKEN WHEELS'],
        ['WINGIUM', 'LIGHT WINGS FOR ANY SMALL PLANE', 'FAMILIES FLY OVER THE HILLS ON SUNDAY'],
        ['SUBMARINITE', 'KEEPS A SHIP SAFE UNDER THE DEEPEST SEA', 'EVERYONE CAN VISIT THE GLOWING FISH'],
        ['ROCKETIUM', 'LIFTS A SHIP INTO SPACE WITH LITTLE FUEL', 'SPACE TRIPS ARE FOR EVERYONE'],
        ['SPEEDITE', 'MAKES A VEHICLE FAST AND SAFE', 'A TRIP TO GRANDMA TAKES TEN MINUTES'],
        ['HOVERIUM', 'LETS A CAR FLOAT ABOVE THE GROUND', 'CITY ROADS ARE QUIET AND CLEAN'],
        ['STEERIUM', 'NEVER LETS A VEHICLE SKID', 'ICY ROADS ARE AS SAFE AS SUNNY ONES'],
        ['BRAKIUM', 'STOPS ANY VEHICLE IN A BLINK', 'CRASHES BECOME A THING OF THE PAST'],
        ['TRAILIUM', 'PAINTS A GLOWING PATH IN THE DARK', 'NO ONE EVER GETS LOST AT NIGHT'],
        ['FERRIUM', 'RUNS A BOAT WITH NO FUEL', 'THE FERRY SAILS FREE FOR EVERYONE'],
        ['TELEPORTITE', 'MOVES A SMALL BOX FROM ONE PLACE TO ANOTHER', 'PACKAGES ARRIVE BEFORE YOU FINISH ORDERING'],
        ['AIRSHIPIUM', 'FLOATS LIKE A CLOUD', 'HUGE QUIET AIRSHIPS CARRY FARM FOOD'],
        ['SCOOTITE', 'MAKES A FUN LITTLE SCOOTER WITH NO FUEL', 'EVERY KID SCOOTS TO SCHOOL'],
        ['MAPPIUM', 'DRAWS THE BEST ROUTE ON ANY MAP', 'THE LONG WAY ROUND IS FORGOTTEN'],
        ['COMPASSIUM', 'ALWAYS POINTS TO HOME', 'NO ONE IS EVER LOST FOR LONG'],
        ['TRAINITE', 'RIDES A TRACK WITH NO NOISE', 'RAILWAYS RUN THROUGH THE QUIET FOREST']
    ],
    learning: [
        ['BOOKIUM', 'PRINTS A BOOK FROM A SINGLE WORD', 'EVERY CHILD HAS A LIBRARY AT HOME'],
        ['TUTORIUM', 'TEACHES ANY LESSON IN A FRIENDLY VOICE', 'NO ONE IS EVER LEFT BEHIND IN CLASS'],
        ['LINGUIUM', 'TRANSLATES ANY LANGUAGE AS YOU TALK', 'EVERYONE ON EARTH 2.0 CAN CHAT WITH EVERYONE'],
        ['MATHIUM', 'MAKES NUMBERS FEEL LIKE A GAME', 'MATH BECOMES THE FAVOURITE SUBJECT'],
        ['SCIENTITE', 'SHOWS HOW THINGS WORK IN LIVING PICTURES', 'KIDS BUILD AND TEST THEIR OWN INVENTIONS'],
        ['MELODIUM', 'TURNS ANY SOUND INTO MUSIC', 'THE WHOLE CITY SINGS ALONG'],
        ['ARTIUM', 'PAINTS WHATEVER YOU IMAGINE', 'EVERY WALL IS AN ART GALLERY'],
        ['STORYITE', 'TELLS A NEW STORY EVERY NIGHT', 'BEDTIMES ARE FULL OF ADVENTURES'],
        ['TELESCOPIUM', 'SEES STARS A BILLION LIGHT YEARS AWAY', 'KIDS WATCH FAR GALAXIES FROM THEIR BEDROOM'],
        ['MICROITE', 'SHOWS THE TINIEST THINGS UP CLOSE', 'CURIOUS KIDS EXPLORE A SINGLE DROP OF WATER'],
        ['GEOGRAPHIUM', 'SHOWS ANY PLACE IN THREE DIMENSIONS', 'CLASSES VISIT MOUNTAINS AND JUNGLES FROM THEIR DESKS'],
        ['HISTORIUM', 'LETS YOU WATCH THE PAST', 'SCHOOLS VISIT THE DINOSAURS AND THE PYRAMIDS'],
        ['QUIZZIUM', 'TURNS ANY QUESTION INTO A GAME', 'EVERYONE LOVES TO LEARN SOMETHING NEW'],
        ['CODEIUM', 'TEACHES COMPUTERS TO UNDERSTAND CHILDREN', 'EVERY KID CAN BUILD A GAME OR A ROBOT'],
        ['PENCILITE', 'WRITES AND ERASES FOREVER', 'NO ONE RUNS OUT OF PAPER OR PENCILS'],
        ['CHESSIUM', 'MAKES A CLEVER FRIEND FOR ANY GAME', 'GRANDPARENTS AND GRANDKIDS PLAY TOGETHER'],
        ['WISDOMITE', 'KEEPS THE ADVICE OF THE WISEST PEOPLE', 'HARD CHOICES HAVE KIND AND CLEVER HELPERS'],
        ['CURIOSIUM', 'MAKES EVERYONE WONDER WHY', 'THE WHOLE WORLD STAYS CURIOUS AND KIND']
    ]
};
(function(){
    var order = Object.keys(ELEMENT_CATS), used = {};
    ELEMENTS.forEach(e => used[e.sym] = true);
    'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ').forEach(x => used[x] = true);      // the real ones too, so no new symbol looks like an old element
    for(var r = 0; r < 18; r++) order.forEach(cat => {
        var row = MORE_ELEMENTS[cat][r], name = row[0], sym = null;
        var tries = name.slice(1).toLowerCase() + 'qzxjkwyvfbpgdhmcltnsraeiou';          // letters of the name first, then any letter
        for(var b = 0; b < tries.length && !sym; b++){
            var cand = name[0] + tries[b];
            if(!used[cand]) sym = cand;         // a short symbol: the first letter and one more, not used by any other element
        }
        if(!sym) sym = name[0] + name.slice(1, 3).toLowerCase();         // (rare) all short ones are taken: three letters
        used[sym] = true;
        ELEMENTS.push({z: 119 + ELEMENTS.length, name: name, sym: sym, cat: cat, people: 0, prop: row[1], life: row[2]});
    });
    // together the elements make life better for everyone on Earth 2.0 (8000 million people): each is worth about the same
    var base = 8000 / ELEMENTS.length;
    ELEMENTS.forEach(e => { e.people = Math.max(1, Math.round(base * (0.85 + 0.075 * ((e.z * 7) % 5)))); });
})();
var EARTH2_POPULATION = ELEMENTS.reduce((a, e) => a + e.people, 0);       // millions: everyone, once all of them are found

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
