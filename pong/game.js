// ============================================
// QUANTUM PONG - Neural Network Bouncing Game
// Unique mechanics: Ball splits, phase shifting, 
// neural combo system, and reality warping
// ============================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

if (!canvas || !ctx) throw new Error('Canvas not found');

// ============ CONFIGURATION ============
const CONFIG = {
    COLORS: {
        primary: '#00d9ff',
        secondary: '#ff00ff',
        tertiary: '#00ff88',
        accent: '#ffaa00',
        danger: '#ff1744',
        quantum: '#00ff00'
    },
    
    WIN_SCORE: 5,
    
    // Paddle
    PADDLE_WIDTH: 10,
    PADDLE_HEIGHT: 90,
    PADDLE_SPEED: 6,
    
    // Ball physics
    BALL_SIZE: 6,
    INITIAL_BALL_SPEED: 3,
    MAX_BALL_SPEED: 10,
    
    // Quantum mechanics
    PHASE_SHIFT_CHANCE: 0.08,
    SPLIT_CHANCE: 0.05,
    MAX_BALLS: 6,
    
    // Portal mechanics
    PORTAL_SPAWN_CHANCE: 0.02,
    PORTAL_SIZE: 20,
    
    // Combo system
    COMBO_TIMEOUT: 120,
    MAX_COMBO: 10
};

// ============ GAME STATE ============
let gameState = {
    playerScore: 0,
    computerScore: 0,
    gameRunning: true,
    gameStarted: false,
    playerCombo: 0,
    computerCombo: 0,
    playerComboTimer: 0,
    computerComboTimer: 0,
    timeWarping: false,
    timeWarpCounter: 0
};

// ============ GAME OBJECTS ============
const player = {
    x: 15,
    y: canvas.height / 2 - CONFIG.PADDLE_HEIGHT / 2,
    width: CONFIG.PADDLE_WIDTH,
    height: CONFIG.PADDLE_HEIGHT,
    dy: 0,
    targetY: canvas.height / 2,
    speed: CONFIG.PADDLE_SPEED,
    combo: 0,
    neural: { activation: 0, sync: 0 },
    lastHitTime: 0
};

const computer = {
    x: canvas.width - 25,
    y: canvas.height / 2 - CONFIG.PADDLE_HEIGHT / 2,
    width: CONFIG.PADDLE_WIDTH,
    height: CONFIG.PADDLE_HEIGHT,
    dy: 0,
    speed: 4.5,
    combo: 0,
    neural: { activation: 0, sync: 0 },
    lastHitTime: 0
};

let balls = [];
let portals = [];
let particles = [];
let neuralNodes = [];

// Initialize balls array
function initializeBall() {
    balls = [{
        id: 0,
        x: canvas.width / 2,
        y: canvas.height / 2,
        dx: CONFIG.INITIAL_BALL_SPEED,
        dy: (Math.random() - 0.5) * 2,
        size: CONFIG.BALL_SIZE,
        speed: CONFIG.INITIAL_BALL_SPEED,
        phase: 0,
        phased: false,
        rotation: 0,
        trail: [],
        bounceCount: 0,
        lastPaddle: null
    }];
}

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

function createParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count;
        particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * 4,
            vy: Math.sin(angle) * 4,
            life: 30,
            color: color,
            size: 3
        });
    }
}

function spawnPortal() {
    const x = Math.random() * (canvas.width - 100) + 50;
    const y = Math.random() * (canvas.height - 100) + 50;
    
    portals.push({
        x: x,
        y: y,
        size: CONFIG.PORTAL_SIZE,
        rotation: 0,
        life: 300,
        linkedPortal: null
    });
    
    // Create linked portal
    if (portals.length >= 2) {
        portals[portals.length - 1].linkedPortal = portals[portals.length - 2];
        portals[portals.length - 2].linkedPortal = portals[portals.length - 1];
    }
}

function createNeuralNode(x, y) {
    neuralNodes.push({
        x: x,
        y: y,
        radius: 8,
        activation: 1,
        life: 40
    });
}

// ============ BALL SPLITTING & PHASING ============
function splitBall(ball) {
    if (balls.length >= CONFIG.MAX_BALLS) return;
    
    const newBall = {
        id: Math.max(...balls.map(b => b.id), -1) + 1,
        x: ball.x + (Math.random() - 0.5) * 20,
        y: ball.y + (Math.random() - 0.5) * 20,
        dx: ball.dx * 0.7 + (Math.random() - 0.5) * 2,
        dy: ball.dy * 0.7 + (Math.random() - 0.5) * 2,
        size: ball.size * 0.85,
        speed: ball.speed * 0.8,
        phase: Math.random() * Math.PI * 2,
        phased: false,
        rotation: 0,
        trail: [],
        bounceCount: 0,
        lastPaddle: null
    };
    
    balls.push(newBall);
    createParticles(ball.x, ball.y, CONFIG.COLORS.quantum, 6);
}

function phaseShift(ball) {
    ball.phased = true;
    ball.phase = Math.PI / 4;
    createParticles(ball.x, ball.y, CONFIG.COLORS.secondary, 4);
}

// ============ GAME LOGIC ============
function update() {
    if (!gameState.gameRunning || !gameState.gameStarted) return;

    // ---- COMBO TIMERS ----
    if (gameState.playerComboTimer > 0) {
        gameState.playerComboTimer--;
    } else {
        gameState.playerCombo = 0;
    }
    
    if (gameState.computerComboTimer > 0) {
        gameState.computerComboTimer--;
    } else {
        gameState.computerCombo = 0;
    }

    // ---- PLAYER CONTROL ----
    player.targetY = mouseY;
    if (keys['ArrowUp']) player.targetY = Math.max(0, player.targetY - 40);
    if (keys['ArrowDown']) player.targetY = Math.min(canvas.height, player.targetY + 40);
    
    player.dy = (player.targetY - (player.y + CONFIG.PADDLE_HEIGHT / 2)) * 0.12;
    player.y += player.dy;
    player.y = clamp(player.y, 0, canvas.height - CONFIG.PADDLE_HEIGHT);
    
    // Neural activation visualization
    player.neural.activation = Math.max(0, player.neural.activation - 0.02);
    player.neural.sync = Math.sin(Date.now() / 500) * 0.5 + 0.5;

    // ---- COMPUTER AI ----
    const targetBall = balls.length > 0 ? balls[0] : null;
    if (targetBall) {
        const predictedY = clamp(
            targetBall.y + targetBall.dy * 5,
            0,
            canvas.height
        );
        
        const computerCenter = computer.y + CONFIG.PADDLE_HEIGHT / 2;
        const delta = predictedY - computerCenter;
        
        if (Math.abs(delta) > 30) {
            computer.y += Math.sign(delta) * computer.speed;
        }
    }
    computer.y = clamp(computer.y, 0, canvas.height - CONFIG.PADDLE_HEIGHT);
    computer.neural.activation = Math.max(0, computer.neural.activation - 0.02);
    computer.neural.sync = Math.sin(Date.now() / 500 + Math.PI) * 0.5 + 0.5;

    // ---- PORTAL UPDATES ----
    portals = portals.filter(p => {
        p.rotation += 0.05;
        p.life--;
        return p.life > 0;
    });
    
    if (Math.random() < CONFIG.PORTAL_SPAWN_CHANCE && portals.length < 3) {
        spawnPortal();
    }

    // ---- BALL UPDATES ----
    balls.forEach((ball, ballIndex) => {
        ball.rotation += 0.1;
        
        // Phase shifting animation
        if (ball.phased) {
            ball.phase *= 0.95;
            if (ball.phase < 0.1) ball.phased = false;
        }
        
        // Movement
        ball.x += ball.dx;
        ball.y += ball.dy;
        ball.dy += 0.08; // Gravity
        
        // Trail effect
        if (Math.random() > 0.6) {
            ball.trail.push({
                x: ball.x,
                y: ball.y,
                size: ball.size,
                life: 20,
                phase: ball.phase
            });
        }
        ball.trail = ball.trail.filter(t => {
            t.life--;
            return t.life > 0;
        });

        // ---- WALL COLLISIONS ----
        if (ball.y - ball.size < 0 || ball.y + ball.size > canvas.height) {
            ball.dy = -ball.dy * 0.95;
            ball.y = clamp(ball.y, ball.size, canvas.height - ball.size);
            ball.bounceCount++;
            
            // Random split on wall bounce
            if (Math.random() < CONFIG.SPLIT_CHANCE && balls.length < CONFIG.MAX_BALLS) {
                splitBall(ball);
            }
        }

        // ---- PORTAL INTERACTIONS ----
        portals.forEach(portal => {
            const dist = distance(ball.x, ball.y, portal.x, portal.y);
            if (dist < portal.size + ball.size && portal.linkedPortal) {
                ball.x = portal.linkedPortal.x;
                ball.y = portal.linkedPortal.y;
                ball.dx *= 0.9;
                ball.dy *= 0.9;
                createParticles(ball.x, ball.y, CONFIG.COLORS.accent, 10);
            }
        });

        // ---- PADDLE COLLISIONS ----
        const checkPaddleCollision = (paddle, isPlayer) => {
            const paddleLeft = paddle.x;
            const paddleRight = paddle.x + paddle.width;
            const paddleTop = paddle.y;
            const paddleBottom = paddle.y + CONFIG.PADDLE_HEIGHT;
            
            if (
                ball.x > paddleLeft - ball.size &&
                ball.x < paddleRight + ball.size &&
                ball.y > paddleTop - ball.size &&
                ball.y < paddleBottom + ball.size
            ) {
                ball.dx = isPlayer ? Math.abs(ball.dx) : -Math.abs(ball.dx);
                ball.dx *= 1.02;
                
                const collidePoint = ball.y - (paddleTop + CONFIG.PADDLE_HEIGHT / 2);
                const spinIntensity = (collidePoint / (CONFIG.PADDLE_HEIGHT / 2)) * 6;
                ball.dy = spinIntensity + (Math.random() - 0.5) * 2;
                
                ball.x = isPlayer ? paddleRight + ball.size : paddleLeft - ball.size;
                ball.lastPaddle = isPlayer ? 'player' : 'computer';
                ball.bounceCount = 0;
                
                // Update combo
                if (isPlayer) {
                    gameState.playerCombo++;
                    gameState.playerComboTimer = CONFIG.COMBO_TIMEOUT;
                    player.neural.activation = 1;
                    createNeuralNode(player.x, ball.y);
                } else {
                    gameState.computerCombo++;
                    gameState.computerComboTimer = CONFIG.COMBO_TIMEOUT;
                    computer.neural.activation = 1;
                    createNeuralNode(computer.x, ball.y);
                }
                
                // Random effects on hit
                if (Math.random() < CONFIG.PHASE_SHIFT_CHANCE) {
                    phaseShift(ball);
                }
                if (Math.random() < CONFIG.SPLIT_CHANCE) {
                    splitBall(ball);
                }
                
                createParticles(ball.x, ball.y, CONFIG.COLORS.primary, 8);
                return true;
            }
            return false;
        };
        
        checkPaddleCollision(player, true);
        checkPaddleCollision(computer, false);

        // ---- SCORING ----
        if (ball.x < -ball.size) {
            gameState.computerScore++;
            gameState.computerCombo = 0;
            resetBall();
        }
        if (ball.x > canvas.width + ball.size) {
            gameState.playerScore++;
            gameState.playerCombo = 0;
            resetBall();
        }
    });

    // Remove off-screen balls (except primary)
    balls = balls.filter((ball, idx) => {
        return idx === 0 || (ball.x > -50 && ball.x < canvas.width + 50);
    });

    // ---- PARTICLES ----
    particles = particles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.1;
        p.life--;
        return p.life > 0;
    });

    // ---- NEURAL NODES ----
    neuralNodes = neuralNodes.filter(n => {
        n.activation *= 0.95;
        n.life--;
        return n.life > 0;
    });

    // ---- WIN CONDITION ----
    if (gameState.playerScore >= CONFIG.WIN_SCORE || gameState.computerScore >= CONFIG.WIN_SCORE) {
        gameState.gameRunning = false;
    }
}

function resetBall() {
    if (balls.length > 1) {
        balls = [balls[0]];
    }
    balls[0].x = canvas.width / 2;
    balls[0].y = canvas.height / 2;
    balls[0].dx = (Math.random() > 0.5 ? 1 : -1) * CONFIG.INITIAL_BALL_SPEED;
    balls[0].dy = (Math.random() - 0.5) * 2;
    balls[0].trail = [];
    balls[0].bounceCount = 0;
}

function resetGame() {
    gameState.playerScore = 0;
    gameState.computerScore = 0;
    gameState.playerCombo = 0;
    gameState.computerCombo = 0;
    gameState.gameRunning = true;
    gameState.gameStarted = false;
    initializeBall();
    portals = [];
    particles = [];
    neuralNodes = [];
    updateScore();
}

// ============ RENDERING ============
function draw() {
    // Dark cosmic background
    const gradient = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 0, canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height));
    gradient.addColorStop(0, '#0a0a1a');
    gradient.addColorStop(1, '#000005');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid background
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.1)';
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    // Draw center line
    ctx.strokeStyle = `rgba(255, 0, 255, ${0.3 + Math.sin(Date.now() / 300) * 0.2})`;
    ctx.setLineDash([15, 15]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw portals
    portals.forEach(portal => {
        ctx.save();
        ctx.translate(portal.x, portal.y);
        ctx.rotate(portal.rotation);
        
        ctx.strokeStyle = CONFIG.COLORS.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, portal.size, 0, Math.PI * 2);
        ctx.stroke();
        
        for (let i = 0; i < 3; i++) {
            ctx.strokeStyle = `rgba(255, 170, 0, ${0.6 - i * 0.2})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, portal.size - i * 4, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        ctx.restore();
    });

    // Draw particles
    particles.forEach(p => {
        ctx.globalAlpha = p.life / 30;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Draw neural nodes
    neuralNodes.forEach(node => {
        ctx.globalAlpha = node.life / 40;
        ctx.strokeStyle = CONFIG.COLORS.quantum;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius * node.activation, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.fillStyle = `rgba(0, 255, 0, ${node.activation * 0.5})`;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius * 0.3, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Draw paddles with neural aura
    const drawPaddle = (paddle, isPlayer) => {
        const color = isPlayer ? CONFIG.COLORS.primary : CONFIG.COLORS.secondary;
        
        // Neural aura
        ctx.globalAlpha = paddle.neural.activation * 0.6;
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 30;
        ctx.fillRect(paddle.x - 8, paddle.y, paddle.width + 16, CONFIG.PADDLE_HEIGHT);
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
        
        // Main paddle
        ctx.fillStyle = color;
        ctx.fillRect(paddle.x, paddle.y, paddle.width, CONFIG.PADDLE_HEIGHT);
        
        // Sync indicator
        const syncWidth = paddle.width * paddle.neural.sync;
        ctx.fillStyle = isPlayer ? CONFIG.COLORS.tertiary : CONFIG.COLORS.accent;
        ctx.fillRect(paddle.x, paddle.y - 5, syncWidth, 3);
    };
    
    drawPaddle(player);
    drawPaddle(computer);

    // Draw ball trails
    balls.forEach(ball => {
        ball.trail.forEach(t => {
            ctx.globalAlpha = t.life / 20;
            if (t.phase > 0.1) {
                ctx.strokeStyle = CONFIG.COLORS.secondary;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(t.x, t.y, t.size + Math.cos(t.phase) * 3, 0, Math.PI * 2);
                ctx.stroke();
            } else {
                ctx.fillStyle = CONFIG.COLORS.primary;
                ctx.beginPath();
                ctx.arc(t.x, t.y, t.size, 0, Math.PI * 2);
                ctx.fill();
            }
        });
    });
    ctx.globalAlpha = 1;

    // Draw balls with quantum effect
    balls.forEach(ball => {
        ctx.save();
        ctx.translate(ball.x, ball.y);
        ctx.rotate(ball.rotation);
        
        if (ball.phased) {
            ctx.globalAlpha = 0.5 + Math.cos(ball.phase * 20) * 0.3;
        }
        
        ctx.fillStyle = CONFIG.COLORS.tertiary;
        ctx.shadowColor = CONFIG.COLORS.tertiary;
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(0, 0, ball.size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = CONFIG.COLORS.primary;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, ball.size + 3, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.shadowBlur = 0;
        ctx.restore();
    });
    ctx.globalAlpha = 1;

    // Draw UI
    drawUI();
}

function drawUI() {
    // Scores with combo indicators
    ctx.font = 'bold 32px "Arial Mono", monospace';
    ctx.fillStyle = CONFIG.COLORS.primary;
    ctx.textAlign = 'left';
    ctx.fillText(`PLAYER: ${gameState.playerScore}`, 20, 40);
    
    if (gameState.playerCombo > 1) {
        ctx.fillStyle = CONFIG.COLORS.accent;
        ctx.font = 'bold 16px "Arial Mono", monospace';
        ctx.fillText(`${gameState.playerCombo}x COMBO`, 20, 60);
    }
    
    ctx.fillStyle = CONFIG.COLORS.secondary;
    ctx.textAlign = 'right';
    ctx.font = 'bold 32px "Arial Mono", monospace';
    ctx.fillText(`COMPUTER: ${gameState.computerScore}`, canvas.width - 20, 40);
    
    if (gameState.computerCombo > 1) {
        ctx.fillStyle = CONFIG.COLORS.accent;
        ctx.font = 'bold 16px "Arial Mono", monospace';
        ctx.fillText(`${gameState.computerCombo}x COMBO`, canvas.width - 20, 60);
    }
    
    // Ball count
    ctx.fillStyle = CONFIG.COLORS.quantum;
    ctx.font = '14px "Arial Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`🔵 ${balls.length} | 🌀 ${portals.length}`, canvas.width / 2, 40);

    // Game status
    if (!gameState.gameStarted) {
        ctx.font = 'bold 48px "Arial Mono", monospace';
        ctx.fillStyle = CONFIG.COLORS.primary;
        ctx.textAlign = 'center';
        ctx.fillText('⚛ QUANTUM PONG', canvas.width / 2, canvas.height / 2 - 40);
        
        ctx.font = '18px "Arial Mono", monospace';
        ctx.fillStyle = 'rgba(0, 217, 255, 0.8)';
        ctx.fillText('Press SPACE to Enter', canvas.width / 2, canvas.height / 2 + 20);
        
        ctx.font = '14px "Arial Mono", monospace';
        ctx.fillStyle = 'rgba(0, 217, 255, 0.5)';
        ctx.fillText('Balls split • Portals warp • Build combos', canvas.width / 2, canvas.height / 2 + 50);
    }

    if (!gameState.gameRunning && gameState.gameStarted) {
        ctx.font = 'bold 48px "Arial Mono", monospace';
        ctx.fillStyle = gameState.playerScore >= CONFIG.WIN_SCORE ? CONFIG.COLORS.primary : CONFIG.COLORS.secondary;
        ctx.textAlign = 'center';
        ctx.fillText(gameState.playerScore >= CONFIG.WIN_SCORE ? '🎯 VICTORY' : '⚡ DEFEATED', canvas.width / 2, canvas.height / 2);
        
        ctx.font = '18px "Arial Mono", monospace';
        ctx.fillStyle = 'rgba(0, 217, 255, 0.6)';
        ctx.fillText('Press R to Restart', canvas.width / 2, canvas.height / 2 + 50);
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
initializeBall();
updateScore();
gameLoop();
