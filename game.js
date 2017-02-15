var game = new Phaser.Game(800, 640, Phaser.AUTO, 'phaser-example', { preload: preload, create: create, update: update, render: render });

function preload () {

    game.load.atlas('tank', '/tanks/tanks.png', '/tanks/tanks.json');
    game.load.atlas('enemy', '/tanks/enemy-tanks.png', '/tanks/tanks.json');
    game.load.image('bullet', '/tanks/bullet.png');
    game.load.spritesheet('kaboom', '/tanks/explosion.png', 64, 64, 23);

    game.load.image('tiles', '/tanks/main_tiles.png');
}

var layer;
var map;

var shadow;
var tank;

var explosionsCache;

var currentSpeed = 0;
var cursors;

var bulletsCache;
var bulletsAlive = [];

var myId;

var clients = {};

var spaceKey;


function create () {

    //  Resize our game world to be a 2000 x 2000 square
    game.world.setBounds(-1000, -1000, 2000, 2000);
  

    cursors = game.input.keyboard.createCursorKeys();
    spaceKey = game.input.keyboard.addKey(Phaser.Keyboard.SPACEBAR);
    game.input.keyboard.addKeyCapture([ Phaser.Keyboard.SPACEBAR ]);
    spaceKey.onDown.add(fire, this);

    onIncomingMessage = onMessage;
    wsConnect();
}


function onMessage (data) {
    if (data.joinId) {
        onJoinedMessage(data);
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

    if (data.destroyTank) {
        destroyTank(data.destroyTank);
    }
}

function onJoinedMessage(data) {
    myId = data.joinId;
    console.log("My id", myId);
    
    game.cache.addTilemap('dynamicMap', null, data.map, Phaser.Tilemap.TILED_JSON);
    map = game.add.tilemap('dynamicMap', data.map.tilewidth, data.map.tileheight);
    map.addTilesetImage('main_tiles', 'tiles');
    layer = map.createLayer('main');
    layer.resizeWorld();
    layer = map.createLayer('over');

    //  The base of our tank
    tank = game.add.sprite(0, 0, 'tank', 'tank1');
    tank.anchor.setTo(0.5, 0.5);
    //tank.animations.add('move', ['tank1', 'tank2', 'tank3', 'tank4', 'tank5', 'tank6'], 20, true);
    tank.width = 32;
    tank.height = 32;

    tank.x = data.x;
    tank.y = data.y;
    tank.angle = getAngleFromDirection(data.dr);


    game.physics.enable(tank, Phaser.Physics.ARCADE);
    tank.body.drag.set(0.2);
    tank.body.maxVelocity.setTo(200, 200);
    tank.body.collideWorldBounds = true;

    shadow = game.add.sprite(0, 0, 'tank', 'shadow');
    shadow.anchor.setTo(0.5, 0.5);
    shadow.scale.setTo(0.5, 0.5);

    tank.bringToTop();
    game.camera.follow(tank);

    //  Our bullet group
    bulletsCache = game.add.group();
    bulletsCache.createMultiple(300, 'bullet', 0, false);
    bulletsCache.setAll('anchor.x', 0.5);
    bulletsCache.setAll('anchor.y', 0.5);
    bulletsCache.setAll('scale.x', 0.5);
    bulletsCache.setAll('scale.y', 0.5);

    //  Explosion pool
    explosionsCache = game.add.group();

    for (var i = 0; i < 10; i++)
    {
        var explosionAnimation = explosionsCache.create(0, 0, 'kaboom', [0], false);
        explosionAnimation.anchor.setTo(0.5, 0.5);
        explosionAnimation.animations.add('kaboom');
    }

}

function destroyTank(data) {
    console.log("destroyTank", data);
    var id = data.id;

    var otherTank = clients[id];
    var explosionAnimation = explosionsCache.getFirstExists(false);
    explosionAnimation.reset(otherTank.x, otherTank.y);
    explosionAnimation.play('kaboom', 30, false, true);

    
    if (id == myId) {
        tank.kill();
        shadow.kill();
        var text = game.add.text(game.world.centerX, game.world.centerX, "GAME OVER");
        text.anchor.x = 0.5;
        text.anchor.y = 0.5;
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
    var tank = game.add.sprite(data.x, data.y, 'enemy', 'tank1');
    tank.anchor.setTo(0.5, 0.5);
    tank.width = 32;
    tank.height = 32;
    tank.angle = getAngleFromDirection(data.dr);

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

    if (!tank) {
        return;
    }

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

    shadow.x = tank.x;
    shadow.y = tank.y;
    shadow.rotation = tank.rotation;

    var cmd = 'st';
    if (move) {
        cmd = 'mv';
    }
    var message = {cmd: cmd, dr: tank.direction, x: tank.x, y: tank.y};
    var json = JSON.stringify(message);
    if (conn.readyState == conn.OPEN) {
        conn.send(json);
    }
    
}


function bulletHitPlayer (tank, bullet) {

    bullet.kill();

}


function fire () {
    var message = {cmd: 'f'};
    var json = JSON.stringify(message);
    if (conn.readyState == conn.OPEN) {
        conn.send(json);
    }
}

function render () {
    if (!conn || conn.readyState == conn.CLOSED) {
        var textStyle = {fill: "#f00", boundsAlignH: "center", boundsAlignV: "middle"}
        var text = game.add.text(game.world.centerX, game.world.centerY, "DISCONNECTED", textStyle);
        if (game.world.centerX > 0) {
            text.anchor.x = 0.5;
            text.anchor.y = 0.5;
        }
    }
}
