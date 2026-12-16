// REAL places in space, by distance from Earth in light years. Explorer's distance counter (LY) is measured against
// this list: fly past a place and it is found, and it stays found (the best distance you ever reached decides).
// Distances are rounded. Text uses only the characters of the pixel font.
var PLACE_REGIONS = [
    {name: 'NEARBY STARS',        color: 0x7fe0ff},
    {name: 'THE MILKY WAY',       color: 0x58d68d},
    {name: 'NEIGHBOUR GALAXIES',  color: 0xc39bd3},
    {name: 'THE DEEP UNIVERSE',   color: 0xf1c40f}
];

var PLACES = [
    // region 0: stars within about 100 light years
    {ly: 4.24, r: 0, name: 'PROXIMA CENTAURI', fact: 'THE NEAREST STAR TO THE SUN. IT HAS A PLANET IN ITS HABITABLE ZONE'},
    {ly: 4.37, r: 0, name: 'ALPHA CENTAURI', fact: 'A TRIPLE STAR SYSTEM, OUR CLOSEST NEIGHBOURS'},
    {ly: 5.96, r: 0, name: 'BARNARDS STAR', fact: 'A RED DWARF THAT RACES ACROSS THE SKY'},
    {ly: 7.86, r: 0, name: 'WOLF 359', fact: 'A TINY, DIM RED DWARF. YOU CANNOT SEE IT WITHOUT A TELESCOPE'},
    {ly: 8.6,  r: 0, name: 'SIRIUS', fact: 'THE BRIGHTEST STAR IN OUR NIGHT SKY'},
    {ly: 10.5, r: 0, name: 'EPSILON ERIDANI', fact: 'A YOUNG, SUN-LIKE STAR SURROUNDED BY A RING OF DUST'},
    {ly: 11.4, r: 0, name: '61 CYGNI', fact: 'THE FIRST STAR WHOSE DISTANCE WAS EVER MEASURED, IN 1838'},
    {ly: 11.5, r: 0, name: 'PROCYON', fact: 'A BRIGHT STAR WITH A TINY WHITE DWARF COMPANION'},
    {ly: 11.9, r: 0, name: 'TAU CETI', fact: 'A SUN-LIKE STAR WITH SEVERAL PLANET CANDIDATES'},
    {ly: 12.5, r: 0, name: 'TEEGARDENS STAR', fact: 'A SMALL STAR WITH EARTH-SIZED PLANETS'},
    {ly: 16.7, r: 0, name: 'ALTAIR', fact: 'SPINS SO FAST THAT IT BULGES AT THE MIDDLE'},
    {ly: 20.4, r: 0, name: 'GLIESE 581', fact: 'HOME OF ONE OF THE FIRST ROCKY PLANETS FOUND AROUND ANOTHER STAR'},
    {ly: 25,   r: 0, name: 'VEGA', fact: 'A BRIGHT BLUE-WHITE STAR WITH A DISC OF DUST'},
    {ly: 25.1, r: 0, name: 'FOMALHAUT', fact: 'A YOUNG STAR WITH A HUGE RING OF DUST AND ICE'},
    {ly: 34,   r: 0, name: 'POLLUX', fact: 'AN ORANGE GIANT STAR THAT HAS A GIANT PLANET'},
    {ly: 37,   r: 0, name: 'ARCTURUS', fact: 'A BRIGHT RED-ORANGE GIANT, 25 TIMES WIDER THAN THE SUN'},
    {ly: 41,   r: 0, name: 'TRAPPIST-1', fact: 'SEVEN EARTH-SIZED WORLDS AROUND ONE SMALL STAR'},
    {ly: 43,   r: 0, name: 'CAPELLA', fact: 'TWO YELLOW GIANT STARS ORBITING EACH OTHER'},
    {ly: 65,   r: 0, name: 'ALDEBARAN', fact: 'THE ORANGE EYE OF THE BULL IN THE NIGHT SKY'},
    {ly: 79,   r: 0, name: 'REGULUS', fact: 'THE HEART OF THE LION. IT SPINS VERY FAST'},
    {ly: 90,   r: 0, name: 'ALGOL', fact: 'THE DEMON STAR: IT DIMS EVERY 3 DAYS WHEN A COMPANION PASSES IN FRONT'},

    // region 1: the Milky Way
    {ly: 430,   r: 1, name: 'POLARIS', fact: 'THE NORTH STAR, WHICH SAILORS HAVE USED TO FIND THEIR WAY'},
    {ly: 444,   r: 1, name: 'PLEIADES', fact: 'A YOUNG CLUSTER OF HOT BLUE STARS, THE SEVEN SISTERS'},
    {ly: 550,   r: 1, name: 'BETELGEUSE', fact: 'A RED SUPERGIANT THAT WILL ONE DAY EXPLODE'},
    {ly: 650,   r: 1, name: 'HELIX NEBULA', fact: 'A DYING STAR BLOWN APART INTO A GLOWING RING'},
    {ly: 1344,  r: 1, name: 'ORION NEBULA', fact: 'A NURSERY WHERE NEW STARS ARE BEING BORN'},
    {ly: 1400,  r: 1, name: 'KEPLER-452', fact: 'A SUN-LIKE STAR WITH A LARGE ROCKY PLANET CANDIDATE'},
    {ly: 6500,  r: 1, name: 'CRAB NEBULA', fact: 'WHAT IS LEFT OF A STAR THAT EXPLODED IN THE YEAR 1054'},
    {ly: 7000,  r: 1, name: 'EAGLE NEBULA', fact: 'HOME OF THE PILLARS OF CREATION, TOWERS OF GAS AND DUST'},
    {ly: 26000, r: 1, name: 'SAGITTARIUS A*', fact: 'THE BLACK HOLE AT THE CENTRE OF OUR GALAXY'},

    // region 2: the Local Group
    {ly: 160000,  r: 2, name: 'LARGE MAGELLANIC CLOUD', fact: 'A SMALL GALAXY THAT CIRCLES OURS'},
    {ly: 200000,  r: 2, name: 'SMALL MAGELLANIC CLOUD', fact: 'ANOTHER DWARF GALAXY NEXT DOOR'},
    {ly: 2500000, r: 2, name: 'ANDROMEDA GALAXY', fact: 'OUR BIGGEST NEIGHBOUR. IT WILL MERGE WITH THE MILKY WAY'},
    {ly: 2700000, r: 2, name: 'TRIANGULUM GALAXY', fact: 'THE THIRD BIGGEST GALAXY OF OUR LOCAL GROUP'},

    // region 3: far away
    {ly: 23e6,  r: 3, name: 'WHIRLPOOL GALAXY', fact: 'A PERFECT SPIRAL WITH A SMALLER GALAXY AT ITS TIP'},
    {ly: 29e6,  r: 3, name: 'SOMBRERO GALAXY', fact: 'A GALAXY WITH A BRIGHT CORE AND A DUST RING, LIKE A HAT'},
    {ly: 54e6,  r: 3, name: 'VIRGO CLUSTER', fact: 'A CROWD OF MORE THAN 1000 GALAXIES'},
    {ly: 321e6, r: 3, name: 'COMA CLUSTER', fact: 'THOUSANDS OF GALAXIES PACKED TOGETHER'},
    {ly: 1e9,   r: 3, name: 'SLOAN GREAT WALL', fact: 'A WALL OF GALAXIES 1.4 BILLION LIGHT YEARS LONG'},
    {ly: 13.4e9, r: 3, name: 'GN-Z11', fact: 'ONE OF THE FIRST GALAXIES. ITS LIGHT TRAVELLED 13.4 BILLION YEARS'},
    {ly: 46.5e9, r: 3, name: 'EDGE OF THE UNIVERSE', fact: 'THE FARTHEST ANYONE CAN EVER SEE: THE OBSERVABLE UNIVERSE'}
];

// 1234 -> "1,234 LY", 2.5e6 -> "2.5 MILLION LY"
function formatLY(ly){
    if(ly >= 1e9) return (ly / 1e9).toFixed(ly >= 1e10 ? 1 : 1).replace(/\.0$/, '') + ' BILLION LY';
    if(ly >= 1e6) return (ly / 1e6).toFixed(1).replace(/\.0$/, '') + ' MILLION LY';
    if(ly >= 1000) return String(Math.round(ly)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' LY';
    return (ly < 100 ? ly.toFixed(1).replace(/\.0$/, '') : String(Math.round(ly))) + ' LY';
}

// how many places lie at or before this distance (= the index of the next one to find)
function placesReached(ly){
    var n = 0;
    while(n < PLACES.length && PLACES[n].ly <= ly) n++;
    return n;
}
