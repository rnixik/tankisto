
EnemyTank = function (index, game, player, bullets) {

    var x = game.world.randomX;
    var y = game.world.randomY;

    this.game = game;
    this.health = 3;
    this.player = player;
    this.bullets = bullets;
    this.fireRate = 1000;
    this.nextFire = 0;
    this.alive = true;

    this.shadow = game.add.sprite(x, y, 'enemy', 'shadow');
    this.shadow.width = this.shadow.height = 32;

    this.tank = game.add.sprite(x, y, 'enemy', 'tank1');
    this.turret = game.add.sprite(x, y, 'enemy', 'turret');
    this.turret.width = this.turret.height = 32;

    this.shadow.anchor.set(0.5);
    this.tank.anchor.set(0.5);
    this.turret.anchor.set(0.3, 0.5);

    this.tank.name = index.toString();
    game.physics.enable(this.tank, Phaser.Physics.ARCADE);
    this.tank.body.immovable = false;
    this.tank.body.collideWorldBounds = true;
    this.tank.body.bounce.setTo(1, 1);
    this.tank.width = this.tank.height = 32;

    this.tank.angle = game.rnd.angle();

    //game.physics.arcade.velocityFromRotation(this.tank.rotation, 100, this.tank.body.velocity);

};

EnemyTank.prototype.damage = function() {

    this.health -= 1;

    if (this.health <= 0)
    {
        this.alive = false;

        this.shadow.kill();
        this.tank.kill();
        this.turret.kill();

        return true;
    }

    return false;

}

EnemyTank.prototype.update = function() {

    this.shadow.x = this.tank.x;
    this.shadow.y = this.tank.y;
    this.shadow.rotation = this.tank.rotation;

    this.turret.x = this.tank.x;
    this.turret.y = this.tank.y;
    this.turret.rotation = this.game.physics.arcade.angleBetween(this.tank, this.player);

    if (this.game.physics.arcade.distanceBetween(this.tank, this.player) < 300)
    {
        if (this.game.time.now > this.nextFire && this.bullets.countDead() > 0)
        {
            this.nextFire = this.game.time.now + this.fireRate;

            var bullet = this.bullets.getFirstDead();

            bullet.reset(this.turret.x, this.turret.y);

            bullet.rotation = this.game.physics.arcade.moveToObject(bullet, this.player, 500);
        }
    }

};

var game = new Phaser.Game(832, 832, Phaser.AUTO, 'phaser-example', { preload: preload, create: create, update: update, render: render });

function preload () {

    game.load.atlas('tank', '/tanks/tanks.png', '/tanks/tanks.json');
    game.load.atlas('enemy', '/tanks/enemy-tanks.png', '/tanks/tanks.json');
    game.load.image('logo', '/tanks/logo.png');
    game.load.image('bullet', '/tanks/bullet.png');
    game.load.image('earth', '/tanks/scorched_earth.png');
    game.load.spritesheet('kaboom', '/tanks/explosion.png', 64, 64, 23);

    game.load.tilemap('desert', '/tanks/desert.json', null, Phaser.Tilemap.TILED_JSON);
    game.load.tilemap('mapdes', '/tanks/tilemap.json', null, Phaser.Tilemap.TILED_JSON);
    game.load.image('tiles', '/tanks/tmw_desert_spacing.png');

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

var bullets;
var fireRate = 100;
var nextFire = 0;

var myId;

var clients = {};


function create () {

    //  Resize our game world to be a 2000 x 2000 square
    game.world.setBounds(-1000, -1000, 2000, 2000);

    //  Our tiled scrolling background
    //land = game.add.tileSprite(0, 0, 800, 600, 'earth');
    //land.fixedToCamera = true;

    //map = game.add.tilemap('desert');
    map = game.add.tilemap('mapdes');
    //map.addTilesetImage('Desert', 'tiles');
    map.addTilesetImage('tmw_desert_spacing', 'tiles');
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

    //  The enemies bullet group
    enemyBullets = game.add.group();
    enemyBullets.enableBody = true;
    enemyBullets.physicsBodyType = Phaser.Physics.ARCADE;
    enemyBullets.createMultiple(100, 'bullet');
    
    enemyBullets.setAll('anchor.x', 0.5);
    enemyBullets.setAll('anchor.y', 0.5);
    enemyBullets.setAll('outOfBoundsKill', true);
    enemyBullets.setAll('checkWorldBounds', true);
    enemyBullets.setAll('scale.x', 0.5);
    enemyBullets.setAll('scale.y', 0.5);

    //  Create some baddies to waste :)
    enemies = [];

    enemiesTotal = 20;
    enemiesAlive = 20;

    for (var i = 0; i < enemiesTotal; i++)
    {
        enemies.push(new EnemyTank(i, game, tank, enemyBullets));
    }

    //  A shadow below our tank
    shadow = game.add.sprite(0, 0, 'tank', 'shadow');
    shadow.anchor.setTo(0.5, 0.5);

    //  Our bullet group
    bullets = game.add.group();
    bullets.enableBody = true;
    bullets.physicsBodyType = Phaser.Physics.ARCADE;
    bullets.createMultiple(30, 'bullet', 0, false);
    bullets.setAll('anchor.x', 0.5);
    bullets.setAll('anchor.y', 0.5);
    bullets.setAll('outOfBoundsKill', true);
    bullets.setAll('checkWorldBounds', true);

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
    } else if (data.tanks) {
        for (var clientId in data.tanks) {
            if (data.tanks.hasOwnProperty(clientId)) {
                var tankPos = data.tanks[clientId];
                if (clients[clientId]) {
                    updateClient(clientId, tankPos);
                } else {
                    addNewClient(clientId, tankPos);
                }
            }
        }
    } else {
        console.log(data);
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
        //clientTank.visible = false;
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

    game.physics.arcade.overlap(enemyBullets, tank, bulletHitPlayer, null, this);

    enemiesAlive = 0;

    for (var i = 0; i < enemies.length; i++)
    {
        if (enemies[i].alive)
        {
            enemiesAlive++;
            game.physics.arcade.collide(tank, enemies[i].tank);
            game.physics.arcade.overlap(bullets, enemies[i].tank, bulletHitEnemy, null, this);
            enemies[i].update();
        }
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

    //land.tilePosition.x = -game.camera.x;
    //land.tilePosition.y = -game.camera.y;

    //  Position all the parts and align rotations
    //shadow.x = tank.x;
    //shadow.y = tank.y;
    //shadow.rotation = tank.rotation;

    //turret.x = tank.x;
    //turret.y = tank.y;

    //turret.rotation = game.physics.arcade.angleToPointer(turret);

    if (game.input.activePointer.isDown)
    {
        //  Boom!
        //fire();

        
    }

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

function bulletHitEnemy (tank, bullet) {

    bullet.kill();

    var destroyed = enemies[tank.name].damage();

    if (destroyed)
    {
        var explosionAnimation = explosions.getFirstExists(false);
        explosionAnimation.reset(tank.x, tank.y);
        explosionAnimation.play('kaboom', 30, false, true);
    }

}

function fire () {

    if (game.time.now > nextFire && bullets.countDead() > 0)
    {
        nextFire = game.time.now + fireRate;

        var bullet = bullets.getFirstExists(false);

        bullet.reset(turret.x, turret.y);

        bullet.rotation = game.physics.arcade.moveToPointer(bullet, 1000, game.input.activePointer, 500);
    }

}

function render () {

    // game.debug.text('Active Bullets: ' + bullets.countLiving() + ' / ' + bullets.length, 32, 32);
    game.debug.text('Enemies: ' + enemiesAlive + ' / ' + enemiesTotal, 32, 32);

}

