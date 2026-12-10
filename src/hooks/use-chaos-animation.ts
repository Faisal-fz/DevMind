"use client";

import { useEffect, useRef } from "react";
import { createParticle, getTransform, move, steer, type Point } from "@/lib/chaos-motion";

const MAX_FRAME_SECONDS = 0.05; // so icons don't jump after the tab was in the background

// Where an icon sits inside the box before the animation positions it
function getStartPosition(box: HTMLElement, icon: HTMLElement): Point {
  const boxRect = box.getBoundingClientRect();
  const iconRect = icon.getBoundingClientRect();
  return {
    x: iconRect.left + iconRect.width / 2 - boxRect.left - box.clientLeft - icon.offsetWidth / 2,
    y: iconRect.top + iconRect.height / 2 - boxRect.top - box.clientTop - icon.offsetHeight / 2,
  };
}

// Tracks the mouse inside the box; get() is null while it's outside
function trackPointer(box: HTMLElement) {
  let pointer: Point | null = null;

  function handleMove(event: PointerEvent) {
    // Dragging a finger is scrolling, not hovering
    if (event.pointerType === "touch") return;
    const rect = box.getBoundingClientRect();
    pointer = {
      x: event.clientX - rect.left - box.clientLeft,
      y: event.clientY - rect.top - box.clientTop,
    };
  }

  function handleLeave() {
    pointer = null;
  }

  box.addEventListener("pointermove", handleMove);
  box.addEventListener("pointerleave", handleLeave);
  return {
    get: () => pointer,
    stop: () => {
      box.removeEventListener("pointermove", handleMove);
      box.removeEventListener("pointerleave", handleLeave);
    },
  };
}

// Calls onFrame with the time and the seconds since the last frame, only while the box is on screen
function runWhileVisible(box: HTMLElement, onFrame: (time: number, dt: number) => void) {
  let frame = 0;
  let lastTime = 0;

  function tick(now: number) {
    const dt = Math.min(Math.max(0, now - lastTime) / 1000, MAX_FRAME_SECONDS);
    lastTime = now;
    onFrame(now / 1000, dt);
    frame = requestAnimationFrame(tick);
  }

  const observer = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (!entry.isIntersecting) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  });
  observer.observe(box);

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
  };
}

function startChaos(box: HTMLElement): () => void {
  const icons = Array.from(box.children).filter((child) => child instanceof HTMLElement);
  const particles = icons.map((icon) =>
    createParticle(getStartPosition(box, icon), icon.offsetWidth),
  );
  let bounds = { width: box.clientWidth, height: box.clientHeight };

  function render(time: number) {
    icons.forEach((icon, index) => {
      icon.style.transform = getTransform(particles[index], time);
    });
  }

  box.dataset.animated = "";
  render(performance.now() / 1000);

  const resizeObserver = new ResizeObserver(() => {
    bounds = { width: box.clientWidth, height: box.clientHeight };
  });
  resizeObserver.observe(box);
  const pointer = trackPointer(box);
  const stopFrames = runWhileVisible(box, (time, dt) => {
    for (const particle of particles) {
      steer(particle, pointer.get(), dt);
      move(particle, bounds, dt);
    }
    render(time);
  });

  return () => {
    stopFrames();
    pointer.stop();
    resizeObserver.disconnect();
    delete box.dataset.animated;
    icons.forEach((icon) => icon.style.removeProperty("transform"));
  };
}

// Makes the box's children drift around and flee the cursor, unless reduced motion is on
export function useChaosAnimation() {
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return startChaos(box);
  }, []);

  return boxRef;
}
