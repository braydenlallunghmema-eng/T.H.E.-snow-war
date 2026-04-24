// Canvas Setup
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

// Game State
const game = {
    player: {
        x: 0,
        y: 0,
        width: 30,
        height: 40,
        vx: 0,
        vy: 0,
        speed: 5,
        sprintSpeed: 8,
        isJumping: false,
        jumpPower: 12,
        gravity: 0.6,
    },
    snowInHand: 0,
    maxSnowInHand: 100,
    packedSnowballs: 0,
    packLevel: 0, // 0-100
    snowballsThrown: 0,
    cameraX: 0,
    cameraY: 0,
    zoomLevel: 1,
};

// Input handling
const keys = {};
window.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    
    // Pack snow with P key
    if (e.key.toLowerCase() === 'p') {
        startPacking();
    }
});

window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
    
    // Stop packing with P key release
    if (e.key.toLowerCase() === 'p') {
        stopPacking();
    }
});

// Pack button
const packButton = document.getElementById('pack-button');
let isPacking = false;
let packStartTime = 0;

function startPacking() {
    if (game.snowInHand > 0 && !isPacking) {
        isPacking = true;
        packStartTime = Date.now();
        document.getElementById('pack-progress').classList.add('active');
    }
}

function stopPacking() {
    if (isPacking) {
        isPacking = false;
        document.getElementById('pack-progress').classList.remove('active');
    }
}

packButton.addEventListener('mousedown', startPacking);
packButton.addEventListener('mouseup', stopPacking);
packButton.addEventListener('mouseleave', stopPacking);

// Mouse click to throw
canvas.addEventListener('click', (e) => {
    if (game.packedSnowballs > 0) {
        const angle = Math.atan2(e.clientY - canvas.height / 2, e.clientX - canvas.width / 2);
        throwSnowball(angle);
    }
});

// Seeded random number generator
function seededRandom(seed) {
    const x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
}

// Procedural terrain
function getTerrainHeight(x, y, seed = 12345) {
    let height = 0;
    let frequency = 0.01;
    let amplitude = 30;

    for (let i = 0; i < 3; i++) {
        const nx = (x * frequency) % 2048;
        const ny = (y * frequency) % 2048;
        height += amplitude * (seededRandom(Math.sin(nx) * 100000 + Math.cos(ny) * 100000 + seed) - 0.5) * 2;
        frequency *= 2;
        amplitude *= 0.5;
    }
    return height;
}

// Snow chunks on the ground (grabbable)
let snowChunks = [];

function generateSnowChunks() {
    const radius = 40; // Generate in this radius around player
    const existingChunks = new Set(snowChunks.map(c => `${Math.round(c.x / 40)},${Math.round(c.y / 40)}`));

    for (let i = 0; i < 30; i++) {
        const angle = Math.random() * Math.PI * 2;
        const distance = Math.random() * radius + 20;
        const x = game.player.x + Math.cos(angle) * distance;
        const y = game.player.y + Math.sin(angle) * distance;
        const key = `${Math.round(x / 40)},${Math.round(y / 40)}`;

        if (!existingChunks.has(key) && Math.random() > 0.3) {
            snowChunks.push({
                x: x,
                y: y,
                size: 10 + Math.random() * 8,
                grabbed: false
            });
            existingChunks.add(key);
        }
    }

    // Remove far chunks
    snowChunks = snowChunks.filter(c => {
        const dist = Math.hypot(c.x - game.player.x, c.y - game.player.y);
        return dist < radius * 2;
    });
}

// Throw snowball
function throwSnowball(angle) {
    const damage = game.packLevel / 100; // 0-1 damage multiplier
    const speed = 15 + game.packLevel / 5; // Up to 20 speed
    
    const snowball = {
        x: game.player.x,
        y: game.player.y - game.player.height / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 8 + game.packLevel / 10,
        damage: damage,
        life: 300
    };

    snowballs.push(snowball);
    game.packedSnowballs--;
    game.snowballsThrown++;
    game.packLevel = 0; // Reset pack level after throw
}

let snowballs = [];

// Update game
function update() {
    // Movement
    let moveX = 0;
    let moveY = 0;
    let isSprinting = keys['shift'];
    const currentSpeed = isSprinting ? game.player.sprintSpeed : game.player.speed;

    if (keys['arrowup'] || keys['w']) moveY -= currentSpeed;
    if (keys['arrowdown'] || keys['s']) moveY += currentSpeed;
    if (keys['arrowleft'] || keys['a']) moveX -= currentSpeed;
    if (keys['arrowright'] || keys['d']) moveX += currentSpeed;

    game.player.vx = moveX;
    game.player.vy = moveY;

    game.player.x += game.player.vx;
    game.player.y += game.player.vy;

    // Jump (simplified)
    if (keys[' '] && !game.player.isJumping) {
        game.player.isJumping = true;
        game.player.vy -= game.player.jumpPower;
    }

    // Gravity
    game.player.vy += game.player.gravity;

    // Ground collision
    const groundY = 0;
    if (game.player.y > groundY) {
        game.player.y = groundY;
        game.player.vy = 0;
        game.player.isJumping = false;
    }

    // Grab snow chunks
    generateSnowChunks();
    snowChunks.forEach((chunk, index) => {
        const dist = Math.hypot(chunk.x - game.player.x, chunk.y - game.player.y);
        if (dist < 40 && game.snowInHand < game.maxSnowInHand) {
            game.snowInHand += 1;
            snowChunks.splice(index, 1);
        }
    });

    // Update packing
    if (isPacking && game.snowInHand > 0) {
        const packTime = (Date.now() - packStartTime) / 10; // 10ms per pack unit
        game.packLevel = Math.min(packTime, 100);
        document.getElementById('pack-progress-bar').style.width = game.packLevel + '%';

        // Auto-create packed snowball at 100%
        if (game.packLevel >= 100) {
            if (game.snowInHand >= 5) { // Need 5 snow to pack
                game.snowInHand -= 5;
                game.packedSnowballs++;
                game.packLevel = 0;
                stopPacking();
                packStartTime = Date.now();
            }
        }
    }

    // Update snowballs
    snowballs.forEach((ball, index) => {
        ball.x += ball.vx;
        ball.y += ball.vy;
        ball.vy += 0.3; // gravity
        ball.life--;

        if (ball.life <= 0) {
            snowballs.splice(index, 1);
        }
    });

    // Camera follow player
    game.cameraX = game.player.x - canvas.width / 2;
    game.cameraY = game.player.y - canvas.height / 2;

    // Update UI
    updateUI();
}

function updateUI() {
    document.getElementById('pos').textContent = `X: ${Math.round(game.player.x)}, Y: ${Math.round(game.player.y)}`;
    document.getElementById('snowCount').textContent = game.snowInHand;
    document.getElementById('speed').textContent = (Math.hypot(game.player.vx, game.player.vy)).toFixed(1);
    document.getElementById('thrown').textContent = game.snowballsThrown;
    document.getElementById('packedCount').textContent = game.packedSnowballs;
    document.getElementById('packLevel').textContent = Math.round(game.packLevel) + '%';
    document.getElementById('packDamage').textContent = (0.5 + game.packLevel / 200).toFixed(2) + 'x';

    // Update button state
    if (game.snowInHand > 0) {
        packButton.classList.remove('no-snow');
        packButton.textContent = `PACK SNOW (P) - ${game.snowInHand} available`;
    } else {
        packButton.classList.add('no-snow');
        packButton.textContent = 'PACK SNOW - No Snow!';
    }
}

// Draw game
function draw() {
    // Clear canvas
    ctx.fillStyle = '#E0F6FF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw sky gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#87CEEB');
    gradient.addColorStop(1, '#E0F6FF');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(-game.cameraX, -game.cameraY);

    // Draw terrain
    const tileSize = 100;
    const startX = Math.floor(game.cameraX / tileSize) * tileSize - tileSize;
    const startY = Math.floor(game.cameraY / tileSize) * tileSize - tileSize;

    for (let x = startX; x < startX + canvas.width + tileSize * 2; x += tileSize) {
        for (let y = startY; y < startY + canvas.height + tileSize * 2; y += tileSize) {
            ctx.fillStyle = '#F0F8FF';
            ctx.fillRect(x, y, tileSize, tileSize);
            ctx.strokeStyle = '#E0E6FF';
            ctx.lineWidth = 1;
            ctx.strokeRect(x, y, tileSize, tileSize);

            // Add some snow texture
            for (let i = 0; i < 20; i++) {
                const px = x + Math.sin(x + y + i * 123) * 50;
                const py = y + Math.cos(x + y + i * 456) * 50;
                ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                ctx.fillRect(px, py, 3, 3);
            }
        }
    }

    // Draw snow chunks (grabbable)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.strokeStyle = '#B0E0E6';
    ctx.lineWidth = 2;
    snowChunks.forEach(chunk => {
        ctx.beginPath();
        ctx.arc(chunk.x, chunk.y, chunk.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    });

    // Draw player
    ctx.fillStyle = '#FF6B6B';
    ctx.fillRect(game.player.x - game.player.width / 2, game.player.y - game.player.height, game.player.width, game.player.height);

    // Draw player head
    ctx.fillStyle = '#FFB3BA';
    ctx.beginPath();
    ctx.arc(game.player.x, game.player.y - game.player.height - 15, 15, 0, Math.PI * 2);
    ctx.fill();

    // Draw eyes
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(game.player.x - 7, game.player.y - game.player.height - 20, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(game.player.x + 7, game.player.y - game.player.height - 20, 3, 0, Math.PI * 2);
    ctx.fill();

    // Draw snowballs in flight
    ctx.fillStyle = '#FFFACD';
    ctx.strokeStyle = '#FFD700';
    ctx.lineWidth = 2;
    snowballs.forEach(ball => {
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Draw packing indicator on snowball
        if (ball.damage > 0.5) {
            ctx.fillStyle = `rgba(255, 100, 100, ${ball.damage})`;
            ctx.beginPath();
            ctx.arc(ball.x, ball.y, ball.size * 0.6, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    ctx.restore();

    // Draw crosshair
    if (game.packedSnowballs > 0) {
        ctx.strokeStyle = '#FF4444';
        ctx.lineWidth = 2;
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(centerX - 20, centerY);
        ctx.lineTo(centerX + 20, centerY);
        ctx.moveTo(centerX, centerY - 20);
        ctx.lineTo(centerX, centerY + 20);
        ctx.stroke();
    }
}

// Game loop
function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// Handle window resize
window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});

// Start game
gameLoop();
