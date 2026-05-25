import React, { useEffect, useRef, useState } from 'react';
import { audio } from '@/lib/audio';

type GameState = 'START' | 'PLAYING' | 'GAMEOVER';

interface Star {
  x: number;
  y: number;
  speed: 80 ;
  size: number;
  color: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface Bullet {
  x: number;
  y: number;
  vy: number;
  isEnemy: boolean;
  color: string;
  width: number;
  height: number;
}

interface Enemy {
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  type: number;
}

interface Powerup {
  x: number;
  y: number;
  vy: number;
  type: 'spread' | 'rapid' | 'shield';
  radius: number;
}

const LS_KEY = 'neon_space_shooter_scores';

function loadScores(): number[] {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveScore(s: number): number[] {
  const scores = loadScores();
  scores.push(s);
  scores.sort((a, b) => b - a);
  const top = scores.slice(0, 10);
  localStorage.setItem(LS_KEY, JSON.stringify(top));
  return top;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rocketImgRef = useRef<HTMLImageElement | null>(null);
  const enemyImgRef = useRef<HTMLImageElement | null>(null);
  const [gameState, setGameState] = useState<GameState>('START');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [highScores, setHighScores] = useState<number[]>(() => loadScores());

  useEffect(() => {
    const img = new Image();
    img.src = '/rocket.png';
    img.onload = () => { rocketImgRef.current = img; };
    const eimg = new Image();
    eimg.src = '/enemy.webp';
    eimg.onload = () => { enemyImgRef.current = eimg; };
  }, []);

  // Mutable Game State
  const state = useRef({
    player: {
      x: 0,
      y: 0,
      width: 40,
      height: 40,
      speed: 6,
      cooldown: 0,
      powerups: {
        spread: 0,
        rapid: 0,
        shield: 0,
      }
    },
    keys: {} as Record<string, boolean>,
    bullets: [] as Bullet[],
    enemies: [] as Enemy[],
    enemyDir: 1,
    enemySpeed: 1,
    particles: [] as Particle[],
    stars: [] as Star[],
    powerups: [] as Powerup[],
    scoreMultiplier: 1,
    comboTimer: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      state.current.player.x = canvas.width / 2;
      state.current.player.y = canvas.height - 60;
      initStars();
    };

    const initStars = () => {
      state.current.stars = [];
      for (let i = 0; i < 100; i++) {
        state.current.stars.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          speed: Math.random() * 2 + 0.5,
          size: Math.random() * 2 + 1,
          color: Math.random() > 0.5 ? '#fff' : '#0ff'
        });
      }
    };

    window.addEventListener('resize', resize);
    resize();

    const handleKeyDown = (e: KeyboardEvent) => {
      state.current.keys[e.code] = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      state.current.keys[e.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    const handleTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      const t = e.touches[0];
      state.current.keys['_touchX'] = true as unknown as boolean;
      (state.current.keys as Record<string, unknown>)['_touchPosX'] = t.clientX;
      if (gameState !== 'PLAYING') {
        state.current.keys['Space'] = true;
        setTimeout(() => { state.current.keys['Space'] = false; }, 100);
      } else {
        state.current.keys['Space'] = true;
      }
    };
    const handleTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      const t = e.touches[0];
      (state.current.keys as Record<string, unknown>)['_touchPosX'] = t.clientX;
    };
    const handleTouchEnd = (e: TouchEvent) => {
      e.preventDefault();
      state.current.keys['Space'] = false;
      delete (state.current.keys as Record<string, unknown>)['_touchX'];
    };

    canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleTouchEnd, { passive: false });

    const spawnEnemies = (lvl: number) => {
      const cols = Math.min(10, 5 + lvl);
      const rows = Math.min(5, 2 + Math.floor(lvl / 2));
      const spacingX = 60;
      const spacingY = 50;
      const startX = (canvas.width - cols * spacingX) / 2;
      
      state.current.enemies = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          state.current.enemies.push({
            x: startX + c * spacingX,
            y: 50 + r * spacingY,
            width: 30,
            height: 30,
            hp: 1 + Math.floor(lvl / 3),
            type: r % 3
          });
        }
      }
      state.current.enemySpeed = 1 + lvl * 0.2;
    };

    const explode = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 5 + 2;
        state.current.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          maxLife: Math.random() * 20 + 20,
          color,
          size: Math.random() * 3 + 1
        });
      }
    };

    const update = () => {
      if (gameState !== 'PLAYING') return;

      const s = state.current;

      // Player Movement
      if (s.keys['ArrowLeft'] || s.keys['KeyA']) {
        s.player.x = Math.max(s.player.width / 2, s.player.x - s.player.speed);
      }
      if (s.keys['ArrowRight'] || s.keys['KeyD']) {
        s.player.x = Math.min(canvas.width - s.player.width / 2, s.player.x + s.player.speed);
      }
      // Touch movement — smoothly follow finger X
      if ((s.keys as Record<string, unknown>)['_touchX']) {
        const targetX = (s.keys as Record<string, unknown>)['_touchPosX'] as number;
        const dx = targetX - s.player.x;
        s.player.x = Math.max(s.player.width / 2, Math.min(canvas.width - s.player.width / 2, s.player.x + dx * 0.18));
      }

      // Player Shooting
      if (s.player.cooldown > 0) s.player.cooldown--;
      if ((s.keys['Space'] || s.keys['ArrowUp'] || s.keys['KeyW']) && s.player.cooldown <= 0) {
        audio.playShoot();
        const fireRate = s.player.powerups.rapid > 0 ? 5 : 15;
        s.player.cooldown = fireRate;
        
        if (s.player.powerups.spread > 0) {
          s.bullets.push({ x: s.player.x, y: s.player.y - 20, vy: -10, isEnemy: false, color: '#0ff', width: 4, height: 15 });
          s.bullets.push({ x: s.player.x - 15, y: s.player.y - 10, vy: -10, isEnemy: false, color: '#0ff', width: 4, height: 15 });
          s.bullets.push({ x: s.player.x + 15, y: s.player.y - 10, vy: -10, isEnemy: false, color: '#0ff', width: 4, height: 15 });
        } else {
          s.bullets.push({ x: s.player.x, y: s.player.y - 20, vy: -12, isEnemy: false, color: '#0ff', width: 4, height: 15 });
        }
      }

      // Powerups duration
      if (s.player.powerups.spread > 0) s.player.powerups.spread--;
      if (s.player.powerups.rapid > 0) s.player.powerups.rapid--;
      if (s.player.powerups.shield > 0) s.player.powerups.shield--;

      // Combo timer
      if (s.comboTimer > 0) {
        s.comboTimer--;
      } else {
        s.scoreMultiplier = 1;
      }

      // Update Bullets
      s.bullets = s.bullets.filter(b => {
        b.y += b.vy;
        return b.y > 0 && b.y < canvas.height;
      });

      // Update Powerups
      s.powerups = s.powerups.filter(p => {
        p.y += p.vy;
        
        // Collide with player
        const dx = p.x - s.player.x;
        const dy = p.y - s.player.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < p.radius + s.player.width / 2) {
          audio.playPowerup();
          if (p.type === 'spread') s.player.powerups.spread = 600;
          if (p.type === 'rapid') s.player.powerups.rapid = 600;
          if (p.type === 'shield') s.player.powerups.shield = 600;
          return false;
        }

        return p.y < canvas.height;
      });

      // Update Enemies
      let hitEdge = false;
      let bottomMost = 0;
      s.enemies.forEach(e => {
        e.x += s.enemySpeed * s.enemyDir;
        if (e.x < e.width / 2 || e.x > canvas.width - e.width / 2) hitEdge = true;
        if (e.y > bottomMost) bottomMost = e.y;
        
        // Enemy shoot
        if (Math.random() < 0.001 * level) {
          s.bullets.push({ x: e.x, y: e.y + e.height / 2, vy: 5 + level * 0.5, isEnemy: true, color: '#f0f', width: 4, height: 15 });
        }
      });

      if (hitEdge) {
        s.enemyDir *= -1;
        s.enemies.forEach(e => e.y += 20);
      }

      // Game Over if enemies reach bottom
      if (bottomMost > s.player.y - 50 && s.enemies.length > 0) {
        handlePlayerDeath();
      }

      // Collisions
      s.bullets.forEach(b => {
        if (!b.isEnemy) {
          s.enemies.forEach(e => {
            if (e.hp > 0 && Math.abs(b.x - e.x) < e.width / 2 && Math.abs(b.y - e.y) < e.height / 2) {
              e.hp--;
              b.y = -100; // remove bullet
              explode(b.x, b.y, '#0ff', 5);
              
              if (e.hp <= 0) {
                audio.playExplosion();
                explode(e.x, e.y, '#f0f', 15);
                setScore(prev => prev + 100 * s.scoreMultiplier);
                s.scoreMultiplier = Math.min(10, s.scoreMultiplier + 1);
                s.comboTimer = 120;
                
                // Drop powerup chance
                if (Math.random() < 0.1) {
                  const types: ('spread'|'rapid'|'shield')[] = ['spread', 'rapid', 'shield'];
                  s.powerups.push({
                    x: e.x, y: e.y, vy: 2, radius: 10, type: types[Math.floor(Math.random() * types.length)]
                  });
                }
              }
            }
          });
        } else {
          // Enemy bullet hits player
          if (Math.abs(b.x - s.player.x) < s.player.width / 2 && Math.abs(b.y - s.player.y) < s.player.height / 2) {
            b.y = canvas.height + 100;
            if (s.player.powerups.shield > 0) {
              s.player.powerups.shield = 0; // break shield
              explode(s.player.x, s.player.y, '#00f', 20);
            } else {
              handlePlayerDeath();
            }
          }
        }
      });

      s.enemies = s.enemies.filter(e => e.hp > 0);

      // Level complete
      if (s.enemies.length === 0 && gameState === 'PLAYING') {
        setLevel(l => {
          const next = l + 1;
          spawnEnemies(next);
          return next;
        });
      }

      // Particles
      s.particles = s.particles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life++;
        return p.life < p.maxLife;
      });
      
      // Stars
      s.stars.forEach(star => {
        star.y += star.speed;
        if (star.y > canvas.height) {
          star.y = 0;
          star.x = Math.random() * canvas.width;
        }
      });
    };

    const handlePlayerDeath = () => {
      audio.playExplosion();
      explode(state.current.player.x, state.current.player.y, '#f00', 50);
      setLives(l => {
        if (l <= 1) {
          setScore(prev => {
            setHighScores(saveScore(prev));
            return prev;
          });
          setGameState('GAMEOVER');
          return 0;
        }
        state.current.player.powerups.shield = 180;
        return l - 1;
      });
    };

    const draw = () => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'; // Trail effect
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const s = state.current;

      // Draw Stars
      s.stars.forEach(star => {
        ctx.fillStyle = star.color;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      if (gameState === 'START') {
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.font = '40px "Space Mono"';
        ctx.fillText('NEON SPACE SHOOTER', canvas.width / 2, canvas.height / 2 - 40);
        ctx.font = '20px "Space Mono"';
        ctx.fillStyle = '#0ff';
        ctx.fillText('Press SPACE to Start', canvas.width / 2, canvas.height / 2 + 20);
        ctx.fillStyle = '#aaa';
        ctx.font = '16px "Space Mono"';
        ctx.fillText('Move: A/D or Arrows | Shoot: SPACE', canvas.width / 2, canvas.height / 2 + 60);
        ctx.fillText('Mobile: Tap & drag to move, auto-fires', canvas.width / 2, canvas.height / 2 + 90);

        if (s.keys['Space']) {
          audio.init();
          setGameState('PLAYING');
          setScore(0);
          setLives(3);
          setLevel(1);
          spawnEnemies(1);
          s.bullets = [];
          s.powerups = [];
          s.particles = [];
        }
      } else if (gameState === 'PLAYING' || gameState === 'GAMEOVER') {
        // Draw Player
        if (gameState === 'PLAYING') {
          ctx.save();
          ctx.translate(s.player.x, s.player.y);
          
          // Shield
          if (s.player.powerups.shield > 0) {
            ctx.beginPath();
            ctx.arc(0, 0, 30, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(0, 100, 255, ${Math.random() * 0.5 + 0.5})`;
            ctx.lineWidth = 3;
            ctx.stroke();
          }

          const pw = 48;
          const ph = 64;
          if (rocketImgRef.current) {
            ctx.drawImage(rocketImgRef.current, -pw / 2, -ph / 2, pw, ph);
          } else {
            ctx.beginPath();
            ctx.moveTo(0, -20);
            ctx.lineTo(15, 10);
            ctx.lineTo(0, 5);
            ctx.lineTo(-15, 10);
            ctx.closePath();
            ctx.fillStyle = '#0ff';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#0ff';
            ctx.fill();
          }
          ctx.restore();
        }

        // Draw Enemies
        s.enemies.forEach(e => {
          ctx.save();
          ctx.translate(e.x, e.y);
          if (enemyImgRef.current) {
            const ew = 56;
            const eh = 34;
            ctx.rotate(Math.PI / 2);
            ctx.drawImage(enemyImgRef.current, -ew / 2, -eh / 2, ew, eh);
          } else {
            ctx.fillStyle = e.type === 0 ? '#f0f' : e.type === 1 ? '#ff0' : '#f80';
            ctx.shadowBlur = 10;
            ctx.shadowColor = ctx.fillStyle;
            ctx.beginPath();
            ctx.moveTo(-15, -10);
            ctx.lineTo(15, -10);
            ctx.lineTo(10, 10);
            ctx.lineTo(-10, 10);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        });

        // Draw Bullets
        s.bullets.forEach(b => {
          ctx.fillStyle = b.color;
          ctx.shadowBlur = 10;
          ctx.shadowColor = b.color;
          ctx.fillRect(b.x - b.width / 2, b.y - b.height / 2, b.width, b.height);
        });

        // Draw Powerups
        s.powerups.forEach(p => {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = p.type === 'spread' ? '#0f0' : p.type === 'rapid' ? '#ff0' : '#00f';
          ctx.shadowBlur = 15;
          ctx.shadowColor = ctx.fillStyle;
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = '10px "Space Mono"';
          ctx.fillText(p.type[0].toUpperCase(), p.x, p.y);
        });

        // Draw Particles
        ctx.shadowBlur = 0;
        s.particles.forEach(p => {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 1 - (p.life / p.maxLife);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;

        if (gameState === 'GAMEOVER') {
          ctx.fillStyle = '#fff';
          ctx.textAlign = 'center';
          ctx.font = '50px "Space Mono"';
          ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 20);
          ctx.font = '20px "Space Mono"';
          ctx.fillStyle = '#0ff';
          ctx.fillText(`FINAL SCORE: ${score}`, canvas.width / 2, canvas.height / 2 + 30);
          ctx.fillStyle = '#aaa';
          ctx.font = '16px "Space Mono"';
          ctx.fillText('Press SPACE to Restart', canvas.width / 2, canvas.height / 2 + 70);

          if (s.keys['Space']) {
            setGameState('START');
          }
        }
      }
    };

    const loop = () => {
      update();
      draw();
      animationFrameId = requestAnimationFrame(loop);
    };

    loop();

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
      cancelAnimationFrame(animationFrameId);
    };
  }, [gameState, level, score]); // Only depend on states that dictate phase transitions, though ideally minimal

  const rank = highScores.indexOf(score);

  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden select-none font-mono">
      <canvas ref={canvasRef} className="block w-full h-full" />
      
      {(gameState === 'PLAYING' || gameState === 'GAMEOVER') && (
        <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start pointer-events-none text-white z-10 text-xl md:text-2xl">
          <div className="flex flex-col gap-2">
            <div className="text-cyan-400 font-bold tracking-wider drop-shadow-[0_0_8px_rgba(0,255,255,0.8)]">
              SCORE: {score}
            </div>
            {highScores[0] > 0 && (
              <div className="text-yellow-300 text-xs tracking-wider opacity-80">
                BEST: {highScores[0].toLocaleString()}
              </div>
            )}
            {state.current.scoreMultiplier > 1 && gameState === 'PLAYING' && (
              <div className="text-fuchsia-400 text-sm font-bold animate-pulse">
                {state.current.scoreMultiplier}x COMBO!
              </div>
            )}
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className="text-yellow-400 tracking-wider">LEVEL {level}</div>
          </div>

          <div className="flex gap-2">
            {[...Array(3)].map((_, i) => (
              <div
                key={i}
                className={`w-6 h-6 md:w-8 md:h-8 ${i < lives ? 'opacity-100 text-cyan-400 drop-shadow-[0_0_8px_rgba(0,255,255,0.8)]' : 'opacity-20 text-gray-600'}`}
              >
                <svg viewBox="0 0 30 30" fill="currentColor">
                  <path d="M15 5 L30 25 L15 20 L0 25 Z" />
                </svg>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Leaderboard overlay — shown on START and GAMEOVER */}
      {(gameState === 'START' || gameState === 'GAMEOVER') && highScores.length > 0 && (
        <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
          <div
            className="mt-48 w-72 rounded-lg border border-cyan-800 bg-black/80 backdrop-blur-sm px-6 py-5"
            style={{ boxShadow: '0 0 24px rgba(0,255,255,0.15)' }}
          >
            <h2 className="text-center text-cyan-400 text-sm font-bold tracking-[0.25em] mb-4 drop-shadow-[0_0_6px_rgba(0,255,255,0.6)]">
              HIGH SCORES
            </h2>
            <ol className="space-y-1.5">
              {highScores.map((s, i) => {
                const isNew = gameState === 'GAMEOVER' && i === rank && s === score;
                return (
                  <li
                    key={i}
                    data-testid={`score-row-${i}`}
                    className={`flex items-center justify-between text-xs ${isNew ? 'text-yellow-300 font-bold' : 'text-gray-300'}`}
                  >
                    <span className={`w-6 text-right mr-3 ${i === 0 ? 'text-yellow-400' : i === 1 ? 'text-slate-300' : i === 2 ? 'text-amber-600' : 'text-gray-500'}`}>
                      {i + 1}.
                    </span>
                    <span className="flex-1 tabular-nums tracking-wider">
                      {s.toLocaleString()}
                    </span>
                    {isNew && (
                      <span className="ml-2 text-yellow-300 animate-pulse text-xs">NEW</span>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
} 

