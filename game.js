var game = new Phaser.Game(416, 416, Phaser.AUTO, 'phaser-example', { preload: preload, create: create, update: update, render: render });

function preload () {

    game.load.atlas('tank', '/tanks/tanks.png', '/tanks/tanks.json');
    game.load.atlas('enemy', '/tanks/enemy-tanks.png', '/tanks/tanks.json');
    game.load.image('logo', '/tanks/logo.png');
    game.load.image('bullet', '/tanks/bullet.png');
    game.load.image('earth', '/tanks/scorched_earth.png');
    game.load.spritesheet('kaboom', '/tanks/explosion.png', 64, 64, 23);

    game.load.tilemap('desert', '/tanks/desert.json', null, Phaser.Tilemap.TILED_JSON);
    game.load.tilemap('mapdes', '/tanks/tilemap.json', null, Phaser.Tilemap.TILED_JSON);
    game.load.image('tiles', '/tanks/tmw_desert_spacing_16.png');

    game.load.script('gray', 'phaser/v2/filters/Gray.js');
    
}

var land;
var layer;
var map;

var shadow;
var tank;
var turret;

var enemies;
var enemyBullets;
var enemiesTotal = 0;
var enemiesAlive = 0;
var explosions;

var logo;

var currentSpeed = 0;
var cursors;

var bulletsCache;
var bulletsAlive = [];
var fireRate = 100;
var nextFire = 0;

var myId;

var clients = {};

var spaceKey;


function create () {

    //  Resize our game world to be a 2000 x 2000 square
    game.world.setBounds(-1000, -1000, 2000, 2000);

    //  Our tiled scrolling background
    //land = game.add.tileSprite(0, 0, 800, 600, 'earth');
    //land.fixedToCamera = true;

    //map = game.add.tilemap('desert');
    map = game.add.tilemap('mapdes');
    //map.addTilesetImage('Desert', 'tiles');
    map.addTilesetImage('tmw_desert_spacing_16', 'tiles');
    //layer = map.createLayer('Ground');
    layer = map.createLayer('main');
    layer.resizeWorld();

    

    //  The base of our tank
    tank = game.add.sprite(0, 0, 'tank', 'tank1');
    tank.anchor.setTo(0.5, 0.5);
    tank.animations.add('move', ['tank1', 'tank2', 'tank3', 'tank4', 'tank5', 'tank6'], 20, true);
    tank.width = 32;
    tank.height = 32;

    //  This will force it to decelerate and limit its speed
    game.physics.enable(tank, Phaser.Physics.ARCADE);
    tank.body.drag.set(0.2);
    tank.body.maxVelocity.setTo(200, 200);
    tank.body.collideWorldBounds = true;

    tank.direction = Phaser.RIGHT;

    //  Finally the turret that we place on-top of the tank body
    turret = game.add.sprite(0, 0, 'tank', 'turret');
    turret.anchor.setTo(0.3, 0.5);

  
    //  A shadow below our tank
    shadow = game.add.sprite(0, 0, 'tank', 'shadow');
    shadow.anchor.setTo(0.5, 0.5);
    shadow.scale.setTo(0.5, 0.5);

    //  Our bullet group
    bulletsCache = game.add.group();
    bulletsCache.createMultiple(300, 'bullet', 0, false);
    bulletsCache.setAll('anchor.x', 0.5);
    bulletsCache.setAll('anchor.y', 0.5);
    bulletsCache.setAll('scale.x', 0.5);
    bulletsCache.setAll('scale.y', 0.5);

    //  Explosion pool
    explosions = game.add.group();

    for (var i = 0; i < 10; i++)
    {
        var explosionAnimation = explosions.create(0, 0, 'kaboom', [0], false);
        explosionAnimation.anchor.setTo(0.5, 0.5);
        explosionAnimation.animations.add('kaboom');
    }

    tank.bringToTop();
    turret.bringToTop();

    var grayFilter = game.add.filter('Gray');
    tank.filters = [grayFilter];

    game.camera.follow(tank);

    cursors = game.input.keyboard.createCursorKeys();
    spaceKey = game.input.keyboard.addKey(Phaser.Keyboard.SPACEBAR);
    game.input.keyboard.addKeyCapture([ Phaser.Keyboard.SPACEBAR ]);
    spaceKey.onDown.add(fire, this);

    onIncomingMessage = onMessage;
    wsConnect();
}

function onMessage (data) {
    if (data.joined) {
        myId = data.joined;
        console.log("My id", myId);
        tank.x = data.x;
        tank.y = data.y;
        tank.angle = getAngleFromDirection(data.dr);
    }

    if (data.tanks) {
        var foundTanks = [];
        for (var clientId in data.tanks) {
            if (data.tanks.hasOwnProperty(clientId)) {
                var tankPos = data.tanks[clientId];
                if (clients[clientId]) {
                    updateClient(clientId, tankPos);
                } else {
                    addNewClient(clientId, tankPos);
                }
                foundTanks.push(clientId);
            }
        }
        removeOtherTanks(foundTanks);
    }

    if (data.bullets) {
        updateBullets(data.bullets);
    }

    if (data.updateTile) {
        updateTile(data.updateTile);
    }
}

function updateTile(data) {
    map.putTile(data.gid, data.x, data.y)
}

function removeOtherTanks(foundTanks) {
    var removed=0;
    for (var clientId in clients) {
        if (clients.hasOwnProperty(clientId) && foundTanks.indexOf(clientId) < 0) {
            var t = clients[clientId];
            t.kill();
            delete clients[clientId];
            removed++;
        }
    }
    if (removed) {
        console.log("Removed tanks: ", removed);
    }
}

function addNewClient(clientId, data) {
    var tank = game.add.sprite(data.x, data.y, 'tank', 'tank1');
    tank.anchor.setTo(0.5, 0.5);
    tank.animations.add('move', ['tank1', 'tank2', 'tank3', 'tank4', 'tank5', 'tank6'], 20, true);
    tank.width = 32;
    tank.height = 32;

    tank.direction = Phaser.RIGHT;

    clients[clientId] = tank;

    console.log('added client', clientId, data);
}

function updateClient(clientId, data) {
    var clientTank = clients[clientId];

    //game.add.tween(clientTank).to( {x: data.x, y: data.y }, 1000 / 30, 'Linear', true);
    clientTank.x = data.x;
    clientTank.y = data.y;
    clientTank.angle = getAngleFromDirection(data.dr);

    if (clientId == myId) {
        tank.angle = clientTank.angle;
        //game.add.tween(tank).to( {x: data.x, y: data.y }, 1000 / 30, 'Linear', true);
        //tank.x = clientTank.x;
        //tank.y = clientTank.y;
        clientTank.visible = false;
        clientTank.alpha = 0.8;

        if (Math.abs(tank.x - clientTank.x) < 5 && Math.abs(tank.y - clientTank.y) < 5) {
            tank.x = (tank.x + clientTank.x) / 2;
            tank.y = (tank.y + clientTank.y) / 2;
        } else {
            tank.x = clientTank.x;
            tank.y = clientTank.y;
        }
       
    }
}

function updateBullets(bulletsData) {
    var shouldBeAliveBulletsId = [];
    var i, b;
    var created = 0;
    var updated = 0;
    for (i = 0; i < bulletsData.length; i++) {
        var bData = bulletsData[i];
        var foundAlive = false;
        //update
        for (b = 0; b < bulletsAlive.length; b++) {
            if (bulletsAlive[b].id == bData.id) {
                bulletsAlive[b].reset(bData.x, bData.y);
                shouldBeAliveBulletsId.push(bulletsAlive[b].id);
                foundAlive = true;
                updated++;
            }
        }
        //create
        if (!foundAlive) {
            var newBullet = bulletsCache.getFirstExists(false);
            if (newBullet) {
                newBullet.id = bData.id;
                newBullet.reset(bData.x, bData.y);
                newBullet.angle = getAngleFromDirection(bData.dr);
                bulletsAlive.push(newBullet);
                shouldBeAliveBulletsId.push(newBullet.id);
                created++;
            }
        }
    }

    //delete
    var deleted = 0;
    for (b = 0; b < bulletsAlive.length; b++) {
        var aliveBullet = bulletsAlive[b];
        if (shouldBeAliveBulletsId.indexOf(aliveBullet.id) === -1) {
            aliveBullet.kill();
            bulletsAlive.splice(b, 1);
            deleted++;
        }
    }
}

function getAngleFromDirection(direction) {
    var angle = 0;
    if (direction == Phaser.LEFT) {
        angle = 180;
    } else if (direction == Phaser.RIGHT) {
        angle = 0;
    } else if (direction == Phaser.UP) {
        angle = -90;
    } else if (direction == Phaser.DOWN) {
        angle = 90;
    }
    return angle;
}


function update () {


    var move = false;
    if (cursors.left.isDown) {
        tank.angle = 180;
        tank.direction = Phaser.LEFT;
        move = true;
    } else if (cursors.right.isDown) {
        tank.angle = 0;
        tank.direction = Phaser.RIGHT;
        move = true;
    } else if (cursors.up.isDown) {
        tank.angle = -90;
        tank.direction = Phaser.UP;
        move = true;
    } else if (cursors.down.isDown) {
        tank.angle = 90;
        tank.direction = Phaser.DOWN;
        move = true;
    }


    if (move) {
        currentSpeed = 100;
    } else {
        currentSpeed = 0;
    }
    game.physics.arcade.velocityFromRotation(tank.rotation, currentSpeed, tank.body.velocity);

    //land.tilePosition.x = -game.camera.x;
    //land.tilePosition.y = -game.camera.y;

    //  Position all the parts and align rotations
    shadow.x = tank.x;
    shadow.y = tank.y;
    shadow.rotation = tank.rotation;
    

    //turret.x = tank.x;
    //turret.y = tank.y;

    //turret.rotation = game.physics.arcade.angleToPointer(turret);


    var cmd = 'st';
    if (move) {
        cmd = 'mv';
    }
    var message = {cmd: cmd, dr: tank.direction, x: tank.x, y: tank.y};
    var json = JSON.stringify(message);
    if (conn.readyState) {
        //console.log(json);
        conn.send(json);
    }
    
    //conn.send("" + tank.x + ";" + tank.y);
    
    
}


function bulletHitPlayer (tank, bullet) {

    bullet.kill();

}


function fire () {
    var message = {cmd: 'f'};
    var json = JSON.stringify(message);
    if (conn.readyState) {
        //console.log(json);
        conn.send(json);
    }

}

function render () {

    // game.debug.text('Active Bullets: ' + bullets.countLiving() + ' / ' + bullets.length, 32, 32);
    //game.debug.text('Enemies: ' + enemiesAlive + ' / ' + enemiesTotal, 32, 32);

}

