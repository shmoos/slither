// size of one tile in pixels
const TILE = 16; 

//size of grid in pixels
const COLS  = 40; 
const ROWS = 30; 

//total game canvas 
const WIDTH = COLS * TILE;
const HEIGHT = ROWS * TILE; 

//background, snake head, snake body, and food colors 
const COLORS = { 
    bg: 0x1d1d1d, 
    head: 0x30c452, 
    body: 0x2aa04a,
    food: 0xe94f37, 
}; 

// directional vectors 
const DIR = { 
    left:   {x: -1, y: 0, name: 'left'},
    right:  {x: 1, y: 0, name: 'right'},
    up:     {x: 0, y: -1, name: 'up'  },
    down:   {x: 0, y: 1, name: 'down' }, 
}; 

// game config
const config = {
    type: Phaser.AUTO, 
    parent: 'game',
    width: WIDTH, // canvas size
    height: HEIGHT, // same as above 
    backgroundColor: COLORS.bg, 
    scene: { preload, create, update}
}; 

//new phaser game with config
new Phaser.Game(config); 

let snake;  //array of grid cells 
let snakeRects; // array of phaser rects drawn at snake cell positions
let direction; //current snake directional movement 
let nextDirection; // next direction chosen by player
let food; //current food cell 
let score = 0; // current score 
let scoreText; // phaser text object to display score 
let moveEvent; //phaser timer event to move snake 
let speedMs = 130; // delay in ms 

let cursors; //keyboard cursor input 
let spaceKey;// phaser key object for space bar to restart the game 

/**
 * Convert grid cell (x,y) to its center of pixel position 
 * Example (0,0) -> (8,8) if Tile is equal to 16 this also ensures the rectangles are centered
 */
function gridToPixelCenter(x,y) { 
    return {px: x * TILE + TILE / 2, py: y * TILE + TILE / 2}; 
}

function randomFreeCell(excludeCells) { 
    const occupied = new Set(excludeCells.map(c => `${c.x},${c.y}`));
    while (true) { 
        const x = Math.floor(Math.random() * COLS); 
        const y = Math.floor(Math.random() * ROWS); 
        if(!occupied.has(`${x},${y}`)) return {x, y}; 
    }
}

/**
 * Check direction of a is exactly opposite of direction b 
 * preventing the snake to self turn on itself 
 */
function isOpposite(a,b) { 
    return a.x === -b.x && a.y === -b.y; 
}

/**
 * runs once before the game starts and loads images, sounds, etc 
 */
function preload() { 
    console.log('Preload called');
}

/**
 * runs once after preload and sets up the game scene 
 */
function create() {
    console.log('Create called');
    cursors = this.input.keyboard.createCursorKeys();

    //register space bar to restart key 
    spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    // initialize the game status 
    // using call(this) so that initGame runs in the context of the scene 
    initGame.call(this); 
}

// called when the game is first opened 
function initGame() { 
    console.log('InitGame called');
    if (moveEvent) moveEvent.remove(false); //removes previous timers from running from past games 
    if(snakeRects) snakeRects.forEach(r => r.destroy()); //old snake rect destroyed 

    score = 0; 
    direction = DIR.right; 
    nextDirection = direction; 

    const startX = Math.floor(COLS / 2);
    const startY = Math.floor(ROWS / 2);

    snake = [
        {x: startX, y: startY},
        {x: startX - 1, y: startY},
        {x: startX - 2, y: startY},
    ]; 

    snakeRects = snake.map((cell, i) => {
        const {px, py} = gridToPixelCenter(cell.x, cell.y); 
        const color = i === 0 ? COLORS.head : COLORS.body; 
        const rect = this.add.rectangle(px, py, TILE - 2, TILE - 2, color); 
        rect.setOrigin(0.5, 0.5); 
        return rect; 
    }); 

    food = randomFreeCell(snake); 
    const {px, py} = gridToPixelCenter(food.x, food.y); //spawns food at random free cell not including snake 

    if (this.foodRect) this.foodRect.destroy(); // if food at cell already exists.. destroy first

    this.foodRect = this.add.rectangle(px, py, TILE - 2, TILE - 2, COLORS.food); 

    if(!scoreText) { 
        scoreText = this.add.text(8, 6, 'Score: 0', {fontFamily: 'monospace', fontSize: 14, color: '#fff'}); //creates score text if not already there
        this.add.text(8, 28, 'Arrows to move. Space to restart.', {fontFamily: 'monospace', fontSize: 10, color: '#fff'}); 
    } else { 
        scoreText.setText('Score: 0'); //resets the value 
    }
    
    speedMs = 130; //reset speed 
    moveEvent = this.time.addEvent({
        delay: speedMs, 
        loop: true, 
        callback: () => stepSnake.call(this) 
    });

    if(this.gameOverText) { 
        this.gameOverText.destroy(); //removes game over text from last run  
        this.gameOverText = null; 
    }
}

function update() { //checks if arrow keys are triggered 
    if (cursors.left.isDown && !isOpposite(DIR.left, direction)) { 
        nextDirection = DIR.left; 
    } else if (cursors.right.isDown && !isOpposite(DIR.right, direction)) { 
        nextDirection = DIR.right; 
    } else if (cursors.up.isDown && !isOpposite(DIR.up, direction)) { 
        nextDirection = DIR.up; 
    } else if (cursors.down.isDown && !isOpposite(DIR.down, direction)) { 
        nextDirection = DIR.down; 
    }
    //restarts the game if the space bar is pressed after game over 

    if (this.gameOverText && Phaser.Input.Keyboard.JustDown(spaceKey)) { 
        initGame.call(this); // resets everything in the game 
    } 
}

function stepSnake() {  // runs every tick of the game based on the timer. checks for all casualties with the snake and is error reduction 
    direction = nextDirection; //apply the next direction

    const head = snake[0]; 

    const newHead = {x: head.x + direction.x, y: head.y + direction.y}; 

    // Check wall collision
    if(newHead.x < 0 || newHead.x >= COLS || newHead.y < 0 || newHead.y >= ROWS) {
        return endGame.call(this); //snake hits wall 
    }
    
    // Check self-collision (snake hits itself)
    for (let i = 0; i < snake.length; i++) {
        if (newHead.x === snake[i].x && newHead.y === snake[i].y) {
            return endGame.call(this);
        }
    }
    
    const ate = newHead.x === food.x && newHead.y === food.y; // to check for food consumption 

    snake.unshift(newHead); //adds new head to the front of the snake array 

    if (!ate) { 
        snake.pop(); 
        const tailRect = snakeRects.pop(); 
        tailRect.destroy();
    } else { 
        score += 10; 
        scoreText.setText(`Score: ${score}`); 
        placeFood.call(this); 
        maybeSpeedUp.call(this);
    }
    
    // Update all rectangle positions to match snake array
    for (let i = 0; i < snake.length; i++) {
        const {px, py} = gridToPixelCenter(snake[i].x, snake[i].y);
        if (!snakeRects[i]) {
            snakeRects[i] = this.add.rectangle(px, py, TILE - 2, TILE - 2, COLORS.body);
        } else {
            snakeRects[i].setPosition(px, py);
        }
    }
    
    if(snakeRects[1]) snakeRects[1].setFillStyle(COLORS.body);
    snakeRects[0].setFillStyle(COLORS.head);
}

function placeFood() {
    food = randomFreeCell(snake); 
    const {px, py} = gridToPixelCenter(food.x, food.y); 
    this.foodRect.setPosition(px, py);
}

function maybeSpeedUp() { 
    if (speedMs > 70) { 
        speedMs -= 3; 
        moveEvent.remove(false); 
        moveEvent = this.time.addEvent({
            delay: speedMs, 
            loop: true, 
            callback: () => stepSnake.call(this) 
        });
    }
}

function endGame() { 
    moveEvent.remove(false); 

    const style = { 
        fontFamily: 'monospace', 
        fontSize: 32, 
        color: '#fff', 
        align: 'center'
    }; 

    const msg = `Game Over\nScore: ${score}\nPress Space to Restart`;

    this.gameOverText = this.add.text(WIDTH / 2, HEIGHT / 2, msg, style);
    this.gameOverText.setOrigin(0.5);
}