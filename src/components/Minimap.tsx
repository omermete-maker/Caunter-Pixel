import React, { useEffect, useRef } from 'react';
import { GameEngine } from '../game/GameEngine.ts';
import { MAPS } from '../shared/maps.ts';

interface MinimapProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
  compact?: boolean;
}

export const Minimap: React.FC<MinimapProps> = ({ engineRef, compact = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      const engine = engineRef.current;
      if (canvas && engine) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const data = engine.getRadarData();
          const map = MAPS[data.mapId];
          const size = canvas.width;
          const half = size / 2;
          const viewRadius = Math.min(map.size + 2, 42);
          const scale = half / viewRadius;

          ctx.clearRect(0, 0, size, size);
          ctx.fillStyle = 'rgba(10, 14, 20, 0.84)';
          ctx.fillRect(0, 0, size, size);

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, size, size);
          ctx.clip();

          // Subtle radar grid
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 1;
          for (let g = 32; g < size; g += 32) {
            ctx.beginPath();
            ctx.moveTo(g, 0);
            ctx.lineTo(g, size);
            ctx.moveTo(0, g);
            ctx.lineTo(size, g);
            ctx.stroke();
          }

          // Rotate map around player facing forward (-Z = up on screen)
          ctx.translate(half, half);
          ctx.rotate(data.yaw);

          // Draw map boxes
          ctx.fillStyle = 'rgba(148, 163, 184, 0.34)';
          for (const b of map.boxes) {
            if (b.collidable === false || b.h < 0.5) continue;
            const bx = (b.x - data.px - b.w / 2) * scale;
            const bz = (b.z - data.pz - b.d / 2) * scale;
            ctx.fillRect(bx, bz, b.w * scale, b.d * scale);
          }

          // Draw ramps
          ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
          for (const r of map.ramps) {
            const rx = (r.x - data.px - r.w / 2) * scale;
            const rz = (r.z - data.pz - r.d / 2) * scale;
            ctx.fillRect(rx, rz, r.w * scale, r.d * scale);
          }

          // Draw active grenades
          for (const g of data.grenades) {
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc((g.x - data.px) * scale, (g.z - data.pz) * scale, 3, 0, Math.PI * 2);
            ctx.fill();
          }

          // Draw players (teammates always visible; enemies visible when nearby or recently firing)
          const now = Date.now();
          for (const p of data.players) {
            if (p.id === data.playerId || !p.alive) continue;
            const isAlly = data.mode === 'tdm' && p.team === data.myTeam;
            const dist = Math.hypot(p.x - data.px, p.z - data.pz);
            const firedRecently = now - p.lastShotAt < 1800;
            if (!isAlly && !firedRecently && dist > 20) continue;

            const px = (p.x - data.px) * scale;
            const pz = (p.z - data.pz) * scale;
            ctx.fillStyle = isAlly ? '#38bdf8' : '#ef4444';
            ctx.beginPath();
            ctx.arc(px, pz, isAlly ? 3.5 : 3.2, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();

          // Player facing cone (fixed center pointing up)
          ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
          ctx.beginPath();
          ctx.moveTo(half, half);
          ctx.arc(half, half, 28, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
          ctx.closePath();
          ctx.fill();

          // Player arrow center
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(half, half - 5);
          ctx.lineTo(half - 4, half + 4);
          ctx.lineTo(half + 4, half + 4);
          ctx.closePath();
          ctx.fill();

          // Crisp border
          ctx.strokeStyle = 'rgba(255,255,255,0.16)';
          ctx.lineWidth = 1;
          ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engineRef]);

  return (
    <canvas
      ref={canvasRef}
      width={156}
      height={156}
      className={compact ? 'block w-[94px] h-[94px]' : 'block w-[148px] h-[148px]'}
      aria-label="Taktik Radar"
    />
  );
};
