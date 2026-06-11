// ============================================
// GRAVITY PONG - A unique twist on classic Pong
// Features: Gravity, Power-ups, Speed escalation
// ============================================

// Canvas and Context
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

if (!canvas || !ctx) throw new Error('Canvas not found');

// ============ CONFIGURATION ============
const CONFIG = {
    // Colors
    COLORS: {
        primary: '#00ff88',
        secondary: '#ff006e',
        powerUp: '#ffbe0b',
        danger: '#ff6b6b',
        glow: 'rgba(0, 255, 136, 0.3)'
    },
    
    // Gameplay
    GRAVITY: 0.15,
    MAX_BALL_SPEED: 12,
    WIN_SCORE: 7,
    
    // Paddle
    PADDLE_WIDTH: 12,
    PADDLE_HEIGHT: 100,
    PADDLE_SPEED: 5,
    PADDLE_FRICTION: 0.92,
    
    // Ball
    BALL_SIZE: 7,
    INITIAL_BALL_SPEED: 4,
    AI_DEAD_ZONE: 40,
    AI_BASE_SPEED: 3.5,
    
    // Power-ups
    POWERUP_SIZE: 12,
    POWERUP_SPAWN_CHANCE: 0.015, // Per frame
    POWERUP_DURATION: 300, // frames
    
    // Screen shake
    SCREEN_SHAKE_INTENSITY: 2
};

// ============ GAME STATE ============
let gameState = {
    playerScore: 0,
    computerScore: 0,
    gameRunning: true,
    gameStarted: false,
    screenShakeTimer: 0,
    multiplier: 1,
    rallyLength: 0,
};

// ============ GAME OBJECTS ============
const player = {
    x: 20,
    y: canvas.height / 2 - CONFIG.PADDLE_HEIGHT / 2,
    width: CONFIG.PADDLE_WIDTH,
    height: CONFIG.PADDLE_HEIGHT,
    dy: 0,
    targetY: canvas.height / 2,
    speed: CONFIG.PADDLE_SPEED,
    friction: CONFIG.PADDLE_FRICTION,
    activePowerUp: null,
    powerUpTimer: 0
};

const computer = {
    x: canvas.width - 30,
    y: canvas.height / 2 - CONFIG.PADDLE_HEIGHT / 2,
    width: CONFIG.PADDLE_WIDTH,
    height: CONFIG.PADDLE_HEIGHT,
    dy: 0,
    speed: CONFIG.AI_BASE_SPEED,
    activePowerUp: null,
    powerUpTimer: 0,
    predictedBallY: canvas.height / 2
};

const ball = {
    x: canvas.width / 2,
    y: canvas.height / 2,
    dx: CONFIG.INITIAL_BALL_SPEED,
    dy: 0,
    size: CONFIG.BALL_SIZE,
    speed: CONFIG.INITIAL_BALL_SPEED,
    maxSpeed: CONFIG.MAX_BALL_SPEED,
    gravity: CONFIG.GRAVITY,
    trail: []
};

let powerUps = [];

// ============ POWER-UP DEFINITIONS ============
const POWER_UP_TYPES = {
    SLOW_MO: {
        name: 'Slow Mo',
        color: '#4ecdc4',
        effect: (paddle) => {
            paddle.activePowerUp = 'SLOW_MO';
        },
        apply: () => {
            // Slow down ball globally - handled in update
        }
    },
    PADDLE_EXPAND: {
        name: 'Paddle Expand',
        color: '#ff006e',
        effect: (paddle) => {
            paddle.activePowerUp = 'PADDLE_EXPAND';
            paddle.height = CONFIG.PADDLE_HEIGHT * 1.5;
        },
        undo: (paddle) => {
            paddle.height = CONFIG.PADDLE_HEIGHT;
        }
    },
    SPIN_BOOST: {
        name: 'Spin Boost',
        color: '#a8dadc',
        effect: (paddle) => {
            paddle.activePowerUp = 'SPIN_BOOST';
        }
    },
    WALL_BOUNCE: {
        name: 'Wall Bounce',
        color: '#457b9d',
        effect: (paddle) => {
            paddle.activePowerUp = 'WALL_BOUNCE';
        }
    },
    TRAIL_BLAST: {
        name: 'Trail Blast',
        color: '#f1faee',
        effect: (paddle) => {
            paddle.activePowerUp = 'TRAIL_BLAST';
        }
    }
};

// ============ INPUT HANDLING ============
const keys = {};
document.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (e.key === ' ' && !gameState.gameStarted) {
        gameState.gameStarted = true;
    }
    if (e.key === 'r' || e.key === 'R') {
        resetGame();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

let mouseY = canvas.height / 2;
document.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseY = e.clientY - rect.top;
});

// ============ UTILITY FUNCTIONS ============
function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function distance(x1, y1, x2, y2) {
    return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
}

function predictBallY(paddle) {
    // Predict where ball will be when it reaches paddle x
    let predictedX = ball.x;
    let predictedY = ball.y;
    let predictedDx = ball.dx;
    let predictedDy = ball.dy;
    
    let iterations = 0;
    const maxIterations = 100;
    
    while (iterations < maxIterations) {
        if ((predictedDx > 0 && paddle.x > predictedX) || (predictedDx < 0 && paddle.x < predictedX)) {
            break;
        }
        
        predictedX += predictedDx;
        predictedY += predictedDy;
        predictedDy += ball.gravity;
        
        if (predictedY < 0 || predictedY > canvas.height) {
            predictedDy = -predictedDy;
            predictedY = clamp(predictedY, 0, canvas.height);
        }
        
        iterations++;
    }
    
    return clamp(predictedY, 0, canvas.height);
}

function spawnPowerUp() {
    const types = Object.keys(POWER_UP_TYPES);
    const randomType = types[Math.floor(Math.random() * types.length)];
    
    powerUps.push({
        x: ball.x,
        y: ball.y,
        type: randomType,
        size: CONFIG.POWERUP_SIZE,
        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 2
    });
}

function applyPowerUp(paddle, powerUp) {
    if (POWER_UP_TYPES[powerUp.type]) {
        POWER_UP_TYPES[powerUp.type].effect(paddle);
        paddle.powerUpTimer = CONFIG.POWERUP_DURATION;
    }
}

function screenShake() {
    gameState.screenShakeTimer = 10;
}

// ============ GAME LOGIC ============
function update() {
    if (!gameState.gameRunning || !gameState.gameStarted) return;

    const slowMoMultiplier = player.activePowerUp === 'SLOW_MO' || computer.activePowerUp === 'SLOW_MO' ? 0.5 : 1;

    // ---- PLAYER CONTROL ----
    player.targetY = mouseY;
    
    if (keys['ArrowUp']) player.targetY = Math.max(0, player.targetY - 50);
    if (keys['ArrowDown']) player.targetY = Math.min(canvas.height, player.targetY + 50);
    
    // Smooth paddle movement with velocity
    player.dy = (player.targetY - (player.y + player.height / 2)) * 0.1;
    player.y += player.dy * slowMoMultiplier;
    player.y = clamp(player.y, 0, canvas.height - player.height);

    // ---- COMPUTER AI ----
    computer.predictedBallY = predictBallY(computer);
    const computerCenter = computer.y + computer.height / 2;
    
    if (Math.abs(computerCenter - computer.predictedBallY) > CONFIG.AI_DEAD_ZONE) {
        if (computerCenter < computer.predictedBallY) {
            computer.y += computer.speed * slowMoMultiplier;
        } else {
            computer.y -= computer.speed * slowMoMultiplier;
        }
    }
    computer.y = clamp(computer.y, 0, canvas.height - computer.height);

    // ---- BALL PHYSICS ----
    ball.dx *= slowMoMultiplier;
    ball.dy *= slowMoMultiplier;
    
    ball.x += ball.dx;
    ball.y += ball.dy;
    ball.dy += ball.gravity * slowMoMultiplier;

    // Add trail effect
    if (Math.random() > 0.7) {
        ball.trail.push({
            x: ball.x,
            y: ball.y,
            size: ball.size,
            life: 30
        });
    }
    
    // Update trail
    ball.trail = ball.trail.filter(t => {
        t.life--;
        return t.life > 0;
    });

    // ---- WALL BOUNCE ----
    if (ball.y - ball.size < 0 || ball.y + ball.size > canvas.height) {
        ball.dy = -ball.dy * 0.98;
        ball.y = clamp(ball.y, ball.size, canvas.height - ball.size);
        
        if (player.activePowerUp === 'WALL_BOUNCE' || computer.activePowerUp === 'WALL_BOUNCE') {
            ball.dx *= 1.05;
        }
    }

    // ---- PADDLE COLLISIONS ----
    // Player paddle
    if (
        ball.x - ball.size < player.x + player.width &&
        ball.x > player.x &&
        ball.y > player.y &&
        ball.y < player.y + player.height
    ) {
        ball.dx = Math.abs(ball.dx);
        ball.x = player.x + player.width + ball.size;
        
        const collidePoint = ball.y - (player.y + player.height / 2);
        const spinFactor = player.activePowerUp === 'SPIN_BOOST' ? 1.8 : 1.3;
        ball.dy = (collidePoint / (player.height / 2)) * ball.maxSpeed * spinFactor;
        ball.dy = clamp(ball.dy, -ball.maxSpeed, ball.maxSpeed);
        
        gameState.rallyLength++;
        gameState.multiplier = 1 + gameState.rallyLength * 0.05;
        screenShake();
        
        if (Math.random() < CONFIG.POWERUP_SPAWN_CHANCE * 10) {
            spawnPowerUp();
        }
    }

    // Computer paddle
    if (
        ball.x + ball.size > computer.x &&
        ball.x < computer.x + computer.width &&
        ball.y > computer.y &&
        ball.y < computer.y + computer.height
    ) {
        ball.dx = -Math.abs(ball.dx);
        ball.x = computer.x - ball.size;
        
        const collidePoint = ball.y - (computer.y + computer.height / 2);
        const spinFactor = computer.activePowerUp === 'SPIN_BOOST' ? 1.8 : 1.3;
        ball.dy = (collidePoint / (computer.height / 2)) * ball.maxSpeed * spinFactor;
        ball.dy = clamp(ball.dy, -ball.maxSpeed, ball.maxSpeed);
        
        gameState.rallyLength++;
        gameState.multiplier = 1 + gameState.rallyLength * 0.05;
        screenShake();
        
        if (Math.random() < CONFIG.POWERUP_SPAWN_CHANCE * 10) {
            spawnPowerUp();
        }
    }

    // ---- BALL SPEED ESCALATION ----
    const currentSpeed = Math.sqrt(ball.dx ** 2 + ball.dy ** 2);
    if (currentSpeed < ball.speed * gameState.multiplier) {
        const speedMultiplier = (ball.speed * gameState.multiplier) / Math.max(currentSpeed, 0.1);
        ball.dx *= speedMultiplier;
        ball.dy *= speedMultiplier;
    }

    // ---- SCORING ----
    if (ball.x - ball.size < 0) {
        gameState.computerScore++;
        resetBall();
        gameState.rallyLength = 0;
        gameState.multiplier = 1;
    }
    if (ball.x + ball.size > canvas.width) {
        gameState.playerScore++;
        resetBall();
        gameState.rallyLength = 0;
        gameState.multiplier = 1;
    }

    // ---- POWER-UP DURATION ----
    if (player.powerUpTimer > 0) {
        player.powerUpTimer--;
        if (player.powerUpTimer === 0 && POWER_UP_TYPES[player.activePowerUp]?.undo) {
            POWER_UP_TYPES[player.activePowerUp].undo(player);
            player.activePowerUp = null;
        }
    }
    if (computer.powerUpTimer > 0) {
        computer.powerUpTimer--;
        if (computer.powerUpTimer === 0 && POWER_UP_TYPES[computer.activePowerUp]?.undo) {
            POWER_UP_TYPES[computer.activePowerUp].undo(computer);
            computer.activePowerUp = null;
        }
    }

    // ---- POWER-UP COLLISION ----
    powerUps = powerUps.filter(powerUp => {
        // Player paddle collision
        if (
            distance(powerUp.x, powerUp.y, player.x + player.width / 2, player.y + player.height / 2) < powerUp.size + player.width
        ) {
            applyPowerUp(player, powerUp);
            return false;
        }
        
        // Computer paddle collision
        if (
            distance(powerUp.x, powerUp.y, computer.x + computer.width / 2, computer.y + computer.height / 2) < powerUp.size + computer.width
        ) {
            applyPowerUp(computer, powerUp);
            return false;
        }
        
        // Move power-ups
        powerUp.x += powerUp.vx;
        powerUp.y += powerUp.vy;
        powerUp.vy += 0.1; // gravity
        
        // Remove if off-screen
        return powerUp.x > -20 && powerUp.x < canvas.width + 20 && powerUp.y > -20 && powerUp.y < canvas.height + 20;
    });

    // ---- SPAWN POWER-UPS ----
    if (Math.random() < CONFIG.POWERUP_SPAWN_CHANCE) {
        spawnPowerUp();
    }

    // ---- CHECK WIN CONDITION ----
    if (gameState.playerScore >= CONFIG.WIN_SCORE || gameState.computerScore >= CONFIG.WIN_SCORE) {
        gameState.gameRunning = false;
    }

    gameState.screenShakeTimer = Math.max(0, gameState.screenShakeTimer - 1);
}

function resetBall() {
    ball.x = canvas.width / 2;
    ball.y = canvas.height / 2;
    ball.dx = (Math.random() > 0.5 ? 1 : -1) * CONFIG.INITIAL_BALL_SPEED;
    ball.dy = (Math.random() - 0.5) * CONFIG.INITIAL_BALL_SPEED;
    ball.trail = [];
}

function resetGame() {
    gameState.playerScore = 0;
    gameState.computerScore = 0;
    gameState.gameRunning = true;
    gameState.gameStarted = false;
    gameState.rallyLength = 0;
    gameState.multiplier = 1;
    player.activePowerUp = null;
    player.powerUpTimer = 0;
    computer.activePowerUp = null;
    computer.powerUpTimer = 0;
    powerUps = [];
    resetBall();
    updateScore();
}

// ============ RENDERING ============
function draw() {
    const shakeX = gameState.screenShakeTimer > 0 ? (Math.random() - 0.5) * CONFIG.SCREEN_SHAKE_INTENSITY : 0;
    const shakeY = gameState.screenShakeTimer > 0 ? (Math.random() - 0.5) * CONFIG.SCREEN_SHAKE_INTENSITY : 0;
    
    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Clear canvas with gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#0a0e27');
    gradient.addColorStop(1, '#16213e');
    ctx.fillStyle = gradient;
    ctx.fillRect(-shakeX, -shakeY, canvas.width, canvas.height);

    // Draw center line with pulsing effect
    const pulseAlpha = 0.3 + Math.sin(Date.now() / 200) * 0.2;
    ctx.strokeStyle = `rgba(0, 255, 136, ${pulseAlpha})`;
    ctx.setLineDash([10, 10]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw paddles with glow
    const drawPaddle = (paddle, isPlayer) => {
        const glowColor = paddle.activePowerUp ? POWER_UP_TYPES[paddle.activePowerUp].color : CONFIG.COLORS.primary;
        
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 15;
        ctx.fillStyle = glowColor;
        ctx.fillRect(paddle.x, paddle.y, paddle.width, paddle.height);
        ctx.shadowBlur = 0;
        
        // Power-up indicator
        if (paddle.activePowerUp) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            const barWidth = (paddle.powerUpTimer / CONFIG.POWERUP_DURATION) * paddle.width;
            ctx.fillRect(paddle.x, paddle.y - 5, barWidth, 3);
        }
    };
    
    drawPaddle(player);
    drawPaddle(computer);

    // Draw ball trail
    ball.trail.forEach(t => {
        ctx.globalAlpha = t.life / 30;
        ctx.fillStyle = CONFIG.COLORS.primary;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.size, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Draw ball
    ctx.shadowColor = CONFIG.COLORS.primary;
    ctx.shadowBlur = 20;
    ctx.fillStyle = CONFIG.COLORS.primary;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Draw power-ups
    powerUps.forEach(powerUp => {
        const type = POWER_UP_TYPES[powerUp.type];
        ctx.fillStyle = type.color;
        ctx.shadowColor = type.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(powerUp.x, powerUp.y, powerUp.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    });

    // Draw UI
    drawUI();

    ctx.restore();
}

function drawUI() {
    const fontSize = 24;
    ctx.font = `bold ${fontSize}px 'Arial', sans-serif`;
    ctx.fillStyle = CONFIG.COLORS.primary;
    ctx.textAlign = 'center';

    // Scores
    ctx.textAlign = 'left';
    ctx.fillText(`Player: ${gameState.playerScore}`, 30, 40);
    ctx.textAlign = 'right';
    ctx.fillText(`Computer: ${gameState.computerScore}`, canvas.width - 30, 40);

    // Multiplier
    ctx.textAlign = 'center';
    ctx.font = `bold 16px 'Arial', sans-serif`;
    ctx.fillStyle = `rgba(255, 190, 11, ${0.5 + Math.sin(Date.now() / 200) * 0.5})`;
    ctx.fillText(`Rally x${gameState.multiplier.toFixed(2)}`, canvas.width / 2, 70);

    // Game status
    if (!gameState.gameStarted) {
        ctx.font = 'bold 32px "Arial", sans-serif';
        ctx.fillStyle = CONFIG.COLORS.primary;
        ctx.textAlign = 'center';
        ctx.fillText('Press SPACE to Start', canvas.width / 2, canvas.height / 2);
        ctx.font = '16px "Arial", sans-serif';
        ctx.fillStyle = 'rgba(0, 255, 136, 0.6)';
        ctx.fillText('Arrow Keys or Mouse to Control | R to Reset', canvas.width / 2, canvas.height / 2 + 50);
    }

    if (!gameState.gameRunning && gameState.gameStarted) {
        ctx.font = 'bold 48px "Arial", sans-serif';
        ctx.fillStyle = gameState.playerScore >= CONFIG.WIN_SCORE ? CONFIG.COLORS.primary : CONFIG.COLORS.danger;
        ctx.textAlign = 'center';
        ctx.fillText(gameState.playerScore >= CONFIG.WIN_SCORE ? '🎉 YOU WIN! 🎉' : '💻 COMPUTER WINS!', canvas.width / 2, canvas.height / 2);
        ctx.font = '18px "Arial", sans-serif';
        ctx.fillStyle = 'rgba(0, 255, 136, 0.6)';
        ctx.fillText('Press R to play again', canvas.width / 2, canvas.height / 2 + 60);
    }
}

function updateScore() {
    const playerScoreEl = document.getElementById('playerScore');
    const computerScoreEl = document.getElementById('computerScore');
    if (playerScoreEl) playerScoreEl.textContent = gameState.playerScore;
    if (computerScoreEl) computerScoreEl.textContent = gameState.computerScore;
}

// ============ GAME LOOP ============
function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// Initialize
updateScore();
gameLoop();
