// Movement of the drifting icons in the homepage hero. Distances are in px, times in seconds.

export const MIN_SPEED = 25;
export const MAX_SPEED = 60;
const FLEE_SPEED = 340;
const FLEE_SLOWDOWN = 2.5; // how quickly an icon eases back to drifting speed
const WANDER = 4.8; // how quickly icons change direction, radians per second
const REPEL_RADIUS = 120;
const REPEL_FORCE = 2200; // px per second squared, right at the cursor

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  width: number;
  height: number;
}

export interface Particle extends Point {
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function createParticle(position: Point, size: number): Particle {
  const angle = randomBetween(0, Math.PI * 2);
  const speed = randomBetween(MIN_SPEED, MAX_SPEED);
  return {
    ...position,
    size,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    phase: randomBetween(0, Math.PI * 2),
  };
}

// Turns the velocity by a small random angle
function wander(particle: Particle, dt: number) {
  const turn = randomBetween(-WANDER, WANDER) * dt;
  const { vx, vy } = particle;
  particle.vx = vx * Math.cos(turn) - vy * Math.sin(turn);
  particle.vy = vx * Math.sin(turn) + vy * Math.cos(turn);
}

function repel(particle: Particle, pointer: Point, dt: number) {
  const dx = particle.x + particle.size / 2 - pointer.x;
  const dy = particle.y + particle.size / 2 - pointer.y;
  const distance = Math.hypot(dx, dy) || 1;
  if (distance >= REPEL_RADIUS) return;
  const push = REPEL_FORCE * (1 - distance / REPEL_RADIUS) * dt;
  particle.vx += (dx / distance) * push;
  particle.vy += (dy / distance) * push;
}

function limitSpeed(particle: Particle, dt: number) {
  const speed = Math.hypot(particle.vx, particle.vy) || 1;
  let target = speed;
  if (speed > MAX_SPEED) {
    target = Math.min(
      FLEE_SPEED,
      MAX_SPEED + (speed - MAX_SPEED) * Math.exp(-FLEE_SLOWDOWN * dt),
    );
  } else if (speed < MIN_SPEED) {
    target = MIN_SPEED;
  }
  particle.vx *= target / speed;
  particle.vy *= target / speed;
}

export function steer(particle: Particle, pointer: Point | null, dt: number) {
  wander(particle, dt);
  if (pointer) repel(particle, pointer, dt);
  limitSpeed(particle, dt);
}

// Moves the particle, bouncing it off the walls
export function move(particle: Particle, bounds: Bounds, dt: number) {
  const maxX = Math.max(0, bounds.width - particle.size);
  const maxY = Math.max(0, bounds.height - particle.size);
  particle.x += particle.vx * dt;
  particle.y += particle.vy * dt;

  if (particle.x < 0 || particle.x > maxX) {
    particle.vx = Math.abs(particle.vx) * (particle.x < 0 ? 1 : -1);
    particle.x = Math.min(Math.max(particle.x, 0), maxX);
  }
  if (particle.y < 0 || particle.y > maxY) {
    particle.vy = Math.abs(particle.vy) * (particle.y < 0 ? 1 : -1);
    particle.y = Math.min(Math.max(particle.y, 0), maxY);
  }
}

// Position plus a gentle wobble
export function getTransform({ x, y, phase }: Particle, time: number): string {
  const rotation = Math.sin(time * 0.9 + phase) * 12;
  const scale = 1 + Math.sin(time * 1.7 + phase) * 0.06;
  return `translate(${x}px, ${y}px) rotate(${rotation}deg) scale(${scale})`;
}
