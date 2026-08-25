const canvas = document.getElementById('tetris-canvas');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');

const scoreElement = document.getElementById('score');
const linesElement = document.getElementById('lines');
const levelElement = document.getElementById('level');

const pauseBtn = document.getElementById('pause-btn');
const restartBtn = document.getElementById('restart-btn');
const pauseScreen = document.getElementById('pause-screen');
const resumeBtnOverlay = document.getElementById('resume-btn-overlay');
const gameOverScreen = document.getElementById('game-over-screen');
const restartBtnOverlay = document.getElementById('restart-btn-overlay');

const ROWS = 20;
const COLS = 10;
const BLOCK_SIZE = 30;
const NEXT_BLOCK_SIZE = 30;

// Colors for the Tetrominoes
const COLORS = [
    null,
    '#0ea5e9', // I - Cyan
    '#3b82f6', // J - Blue
    '#f97316', // L - Orange
    '#eab308', // O - Yellow
    '#22c55e', // S - Green
    '#a855f7', // T - Purple
    '#ef4444'  // Z - Red
];

// Tetromino definitions
const PIECES = [
    [],
    // I
    [[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]],
    // J
    [[2, 0, 0], [2, 2, 2], [0, 0, 0]],
    // L
    [[0, 0, 3], [3, 3, 3], [0, 0, 0]],
    // O
    [[4, 4], [4, 4]],
    // S
    [[0, 5, 5], [5, 5, 0], [0, 0, 0]],
    // T
    [[0, 6, 0], [6, 6, 6], [0, 0, 0]],
    // Z
    [[7, 7, 0], [0, 7, 7], [0, 0, 0]]
];

let board = [];
let piece;
let nextPiece;
let score = 0;
let lines = 0;
let level = 1;
let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;
let animationId;
let isPaused = false;
let isGameOver = false;

// Initialize Board
function initBoard() {
    board = Array.from({length: ROWS}, () => Array(COLS).fill(0));
}

// Random piece generator
function randomPiece() {
    const typeId = Math.floor(Math.random() * (PIECES.length - 1)) + 1;
    return new Piece(typeId);
}

class Piece {
    constructor(typeId) {
        this.typeId = typeId;
        this.shape = PIECES[typeId];
        this.color = COLORS[typeId];
        this.x = Math.floor(COLS / 2) - Math.floor(this.shape[0].length / 2);
        this.y = 0;
    }

    draw(context, blockSize, offsetX = 0, offsetY = 0) {
        this.shape.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value > 0) {
                    drawBlock(context, this.x + x + offsetX, this.y + y + offsetY, this.typeId, blockSize);
                }
            });
        });
    }

    move(dx, dy) {
        if (!this.collide(dx, dy, this.shape)) {
            this.x += dx;
            this.y += dy;
            return true;
        }
        return false;
    }

    rotate() {
        const newShape = this.shape[0].map((val, index) => 
            this.shape.map(row => row[index]).reverse()
        );
        
        let kick = 0;
        if (this.collide(0, 0, newShape)) {
            if (!this.collide(1, 0, newShape)) kick = 1;
            else if (!this.collide(-1, 0, newShape)) kick = -1;
            else if (!this.collide(2, 0, newShape)) kick = 2; // For I piece
            else if (!this.collide(-2, 0, newShape)) kick = -2;
            else return; // Cannot rotate
        }
        
        this.shape = newShape;
        this.x += kick;
    }

    collide(dx, dy, shape) {
        for (let y = 0; y < shape.length; y++) {
            for (let x = 0; x < shape[y].length; x++) {
                if (shape[y][x] !== 0) {
                    let newX = this.x + x + dx;
                    let newY = this.y + y + dy;

                    if (newX < 0 || newX >= COLS || newY >= ROWS) {
                        return true;
                    }
                    if (newY >= 0 && board[newY][newX] !== 0) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    lock() {
        this.shape.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value > 0) {
                    if (this.y + y < 0) {
                        gameOver();
                        return;
                    }
                    board[this.y + y][this.x + x] = this.typeId;
                }
            });
        });
        clearLines();
        spawnPiece();
    }
}

function drawBlock(context, x, y, typeId, size) {
    context.fillStyle = COLORS[typeId];
    context.fillRect(x * size, y * size, size, size);
    
    // Add shine effect for premium look
    context.fillStyle = 'rgba(255, 255, 255, 0.3)';
    context.fillRect(x * size, y * size, size, size * 0.2);
    context.fillRect(x * size, y * size, size * 0.2, size);
    
    // Shadow border
    context.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    context.strokeRect(x * size, y * size, size, size);
}

function drawBoard() {
    board.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value > 0) {
                drawBlock(ctx, x, y, value, BLOCK_SIZE);
            }
        });
    });
}

function drawNextPiece() {
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    if (!nextPiece) return;

    // Center the piece in the next box
    const offsetX = (nextCanvas.width / NEXT_BLOCK_SIZE - nextPiece.shape[0].length) / 2 - nextPiece.x;
    const offsetY = (nextCanvas.height / NEXT_BLOCK_SIZE - nextPiece.shape.length) / 2 - nextPiece.y;
    
    nextPiece.draw(nextCtx, NEXT_BLOCK_SIZE, offsetX, offsetY);
}

function clearLines() {
    let linesCleared = 0;
    
    for (let y = ROWS - 1; y >= 0; y--) {
        if (board[y].every(value => value !== 0)) {
            board.splice(y, 1);
            board.unshift(Array(COLS).fill(0));
            linesCleared++;
            y++; // Check the same row again since everything moved down
        }
    }
    
    if (linesCleared > 0) {
        updateScore(linesCleared);
    }
}

function updateScore(cleared) {
    const basePoints = [0, 40, 100, 300, 1200];
    score += basePoints[cleared] * level;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 100);
    
    scoreElement.innerText = score;
    linesElement.innerText = lines;
    levelElement.innerText = level;
}

function spawnPiece() {
    piece = nextPiece || randomPiece();
    nextPiece = randomPiece();
    drawNextPiece();
    
    if (piece.collide(0, 0, piece.shape)) {
        gameOver();
    }
}

function gameOver() {
    isGameOver = true;
    cancelAnimationFrame(animationId);
    gameOverScreen.classList.remove('hidden');
}

function resetGame() {
    initBoard();
    score = 0;
    lines = 0;
    level = 1;
    dropInterval = 1000;
    
    scoreElement.innerText = score;
    linesElement.innerText = lines;
    levelElement.innerText = level;
    
    isGameOver = false;
    isPaused = false;
    gameOverScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    
    nextPiece = randomPiece();
    spawnPiece();
    
    lastTime = 0;
    dropCounter = 0;
    
    update();
}

function togglePause() {
    if (isGameOver) return;
    
    isPaused = !isPaused;
    if (isPaused) {
        pauseScreen.classList.remove('hidden');
        cancelAnimationFrame(animationId);
    } else {
        pauseScreen.classList.add('hidden');
        lastTime = performance.now();
        update();
    }
}

function drop() {
    if (!piece.move(0, 1)) {
        piece.lock();
    }
    dropCounter = 0;
}

function hardDrop() {
    while (piece.move(0, 1)) {}
    piece.lock();
    dropCounter = 0;
}

function draw() {
    ctx.fillStyle = '#0b0f19';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    for (let i = 0; i < COLS; i++) {
        ctx.beginPath();
        ctx.moveTo(i * BLOCK_SIZE, 0);
        ctx.lineTo(i * BLOCK_SIZE, canvas.height);
        ctx.stroke();
    }
    for (let i = 0; i < ROWS; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * BLOCK_SIZE);
        ctx.lineTo(canvas.width, i * BLOCK_SIZE);
        ctx.stroke();
    }
    
    drawBoard();
    piece.draw(ctx, BLOCK_SIZE);
}

function update(time = 0) {
    if (isPaused || isGameOver) return;
    
    const deltaTime = time - lastTime;
    lastTime = time;
    
    dropCounter += deltaTime;
    if (dropCounter > dropInterval) {
        drop();
    }
    
    draw();
    animationId = requestAnimationFrame(update);
}

// Event Listeners
document.addEventListener('keydown', event => {
    if (isGameOver || isPaused) {
        if (event.code === 'KeyP') togglePause();
        return;
    }
    
    switch (event.code) {
        case 'ArrowLeft':
            piece.move(-1, 0);
            break;
        case 'ArrowRight':
            piece.move(1, 0);
            break;
        case 'ArrowDown':
            drop();
            break;
        case 'ArrowUp':
            piece.rotate();
            break;
        case 'Space':
            hardDrop();
            break;
        case 'KeyP':
            togglePause();
            break;
    }
});

pauseBtn.addEventListener('click', togglePause);
resumeBtnOverlay.addEventListener('click', togglePause);
restartBtn.addEventListener('click', resetGame);
restartBtnOverlay.addEventListener('click', resetGame);

// Start Game
resetGame();
