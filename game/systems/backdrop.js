// Space scenery behind the action: a coloured nebula for each stage, planets that drift by now and then,
// and (in some levels) a special planet such as Earth shrinking behind you or Earth 2.0 coming into view.

// Called once at boot: paints a soft, posterized (chunky pixel) nebula texture for every stage colour.
function buildNebulae(textures){
    STAGES.forEach(function(st, si){
        var W = 220, H = 165, cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        var ctx = cv.getContext('2d'), rnd = Phaser.Math.RND, col = st.nebula;
        for(var i = 0; i < 10; i++){
            var x = rnd.between(0, W), y = rnd.between(0, H), r = rnd.between(26, 62);
            for(var dx = -W; dx <= W; dx += W){          // draw wrapped copies so it tiles seamlessly both ways
                for(var dy = -H; dy <= H; dy += H){
                    var g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
                    g.addColorStop(0, col + 'aa'); g.addColorStop(1, col + '00');
                    ctx.fillStyle = g;
                    ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
                }
            }
        }
        var img = ctx.getImageData(0, 0, W, H), d = img.data;
        for(var k = 0; k < d.length; k += 4) d[k + 3] = Math.round(d[k + 3] / 64) * 64;       // 4 flat shades
        ctx.putImageData(img, 0, 0);
        textures.addCanvas('nebula_' + si, cv);
    });
}

class Backdrop{
    constructor(scene, level){
        this.scene = scene;
        this.level = level;
        this.planets = [];
        // story levels: a haze cloud in the stage colour drifting over the classic backdrop.
        // (Explorer uses the random Space_Background pictures instead, which bring their own colours)
        this.nebula = null;
        if(level.bg === 'background' && scene.textures.exists('nebula_' + level.stageIndex)){
            this.nebula = scene.add.tileSprite(0, 0, config.width, config.height, 'nebula_' + level.stageIndex)
                .setOrigin(0, 0).setTileScale(3).setAlpha(0.58).setDepth(-9.5);
            if(level.haze !== undefined){          // Explorer: the same haze, but thinner (and it fades in with each sector)
                this.nebula.setAlpha(0);
                scene.tweens.add({targets: this.nebula, alpha: level.haze, duration: 1400});
            }
        }

        // Stage 1 only shows Earth. Later stages show a planet rarely: about one per level.
        this.randomPlanets = level.stageIndex > 0 && !level.noPlanets;          // (5-3: only Earth 2.0, nothing else out there)
        this.nextPlanet = Phaser.Math.Between(20000, 40000);
        if(level.planet) this.addPlanet(level.planet.frame, level.planet.x, level.planet.y, level.planet.scale, level.planet.speed, level.planet.stopAt);
    }

    addPlanet(frame, x, y, scale, speed, stopAt){
        var p = this.scene.add.image(x, y, 'planets', frame).setScale(scale).setDepth(-7).setAlpha(0.95);     // always behind ships, beams and enemies
        if(this.nebula){
            // story mode: look far away, washed out and bluish like it is seen through the haze
            p.setAlpha(0.38).setTint(0x8fa0c8);
        }
        p.vx = speed; p.stopAt = stopAt;
        this.planets.push(p);
    }

    update(delta){
        var dt = delta / 1000;
        if(this.nebula) this.nebula.tilePositionX += delta * 0.012;

        this.nextPlanet -= delta;
        if(this.randomPlanets && this.nextPlanet <= 0){
            this.nextPlanet = Phaser.Math.Between(70000, 110000);
            var frames = this.level.stage.planets, scale = Phaser.Math.FloatBetween(1.2, 3);
            this.addPlanet(Phaser.Math.RND.pick(frames), config.width + 60 * scale, Phaser.Math.Between(90, config.height - 90),
                           scale, -Phaser.Math.Between(9, 20));
        }

        this.planets = this.planets.filter(p => {
            if(!(p.stopAt && p.x <= p.stopAt)) p.x += p.vx * dt;
            if(p.x < -p.displayWidth){ p.destroy(); return false; }
            return true;
        });
    }

    destroy(){
        if(this.nebula){ this.nebula.destroy(); this.nebula = null; }
        this.planets.forEach(p => p.destroy());
        this.planets = [];
    }
}


// Cuts the orange enemy's picture into 3 pieces (left shield arc, upper right, bottom blob) for its death.
// Every pixel goes to the nearest of 3 centres; the pieces keep the original position inside a quarter-size
// canvas, so they start exactly where the whole enemy was.
function buildOrangePieces(textures){
    if(!textures.exists('bad_guy_orange')) return;
    var src = textures.get('bad_guy_orange').getSourceImage(), k = 4;
    var w = Math.ceil(src.width / k), h = Math.ceil(src.height / k);
    var base = document.createElement('canvas'); base.width = w; base.height = h;
    base.getContext('2d').drawImage(src, 0, 0, w, h);
    var data = base.getContext('2d').getImageData(0, 0, w, h).data;
    var centres = [[200, 600], [900, 380], [600, 900]].map(c => [c[0] / k, c[1] / k]);
    for(var i = 0; i < 3; i++){
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        var ctx = cv.getContext('2d'), out = ctx.createImageData(w, h);
        for(var y = 0; y < h; y++){
            for(var x = 0; x < w; x++){
                var best = 0, bd = 1e9;
                for(var c = 0; c < 3; c++){
                    var d = (x - centres[c][0]) * (x - centres[c][0]) + (y - centres[c][1]) * (y - centres[c][1]);
                    if(d < bd){ bd = d; best = c; }
                }
                if(best !== i) continue;
                var o = (y * w + x) * 4;
                out.data[o] = data[o]; out.data[o + 1] = data[o + 1]; out.data[o + 2] = data[o + 2]; out.data[o + 3] = data[o + 3];
            }
        }
        ctx.putImageData(out, 0, 0);
        textures.addCanvas('orange_piece_' + i, cv);
    }
}
