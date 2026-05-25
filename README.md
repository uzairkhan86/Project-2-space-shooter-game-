Neon Space Shooter
A fast-paced browser-based arcade space shooter built with React and HTML5 Canvas. Battle waves of alien motherships, collect power-ups, and chase the high score.

How to Play
Keyboard
Action	Keys
Move left	A or Arrow Left
Move right	D or Arrow Right
Shoot	Space
Start / Restart	Space
Mobile / Touch
Tap the screen to start the game
Tap and drag left or right to move your rocket — it auto-fires while you're touching
Game Features
Waves of enemies — alien motherships move in formation, descend over time, and shoot back
3 lives — lose a life when hit; brief shield invincibility after each hit
Levels — clear all enemies to advance; each level spawns more ships that move faster
Combo multiplier — kill enemies in quick succession to multiply your score
Power-ups — dropped randomly by destroyed enemies:
Spread — fires 3 bullets at once
Rapid Fire — increased fire rate
Shield — temporary invincibility bubble
Particle explosions — burst effects on every kill and player death
Parallax starfield — scrolling two-layer star background
8-bit sound effects — synthesized via Web Audio API (no audio files needed)
High score leaderboard — top 10 scores saved in your browser between sessions
Tech Stack
React + TypeScript — UI and game state management
HTML5 Canvas — all game rendering
Web Audio API — synthesized sound effects
Vite — development server and bundler
localStorage — persistent high score storage
Running Locally
pnpm --filter @workspace/space-shooter run dev

The game runs on the port assigned by the PORT environment variable (default configured via Vite).

Controls Summary
Desktop:  A/D or Arrows to move · SPACE to shoot
Mobile:   Tap & drag to move · auto-fires on touch
