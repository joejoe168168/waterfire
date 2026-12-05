'use strict';

(() => {
  const currents = Render.currents, gravityPads = Render.gpads;
  const fire = '#ffbe78', water = '#9cf0ff', astral = '#98fff4';

  Render.currents = function (level) {
    if (level.season !== 3) return currents.call(this, level);
    for (const current of level.currents) {
      const { x, y, w, h, on } = current;
      const color = current.only === 'fire' ? fire : current.only === 'water' ? water : astral;
      ctx.save();
      ctx.strokeStyle = color + (on ? '88' : '42');
      ctx.lineWidth = on ? 1.5 : 1;
      if (!on) ctx.setLineDash([3, 7]);
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 7);
      ctx.stroke();
      if (on) {
        const speed = Math.hypot(current.curFx, current.curFy);
        const ux = speed ? current.curFx / speed : 0, uy = speed ? current.curFy / speed : 0;
        const step = 54;
        const shift = motionPreference.matches ? 0 : current.phase * .45 % step;
        ctx.clip();
        ctx.fillStyle = color + '22';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = color + 'a8';
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let row = y + Math.min(17, h / 2); row < y + h + step; row += step) {
          for (let column = x - step / 2; column < x + w + step; column += step) {
            const px = column + ux * shift, py = row + uy * shift;
            ctx.moveTo(px - ux * 9, py - uy * 9);
            ctx.lineTo(px + ux * 7, py + uy * 7);
            ctx.moveTo(px + ux * 2 - uy * 4, py + uy * 2 + ux * 4);
            ctx.lineTo(px + ux * 7, py + uy * 7);
            ctx.lineTo(px + ux * 2 + uy * 4, py + uy * 2 - ux * 4);
          }
        }
        ctx.stroke();
      }
      ctx.restore();
      if (current.id?.includes('&')) this.lockBadge(level, current.id, x + w / 2, y + h / 2);
    }
  };

  Render.gpads = function (level) {
    if (level.season !== 3) return gravityPads.call(this, level);
    for (const pad of level.gpads) {
      const cx = pad.x + T / 2, y = pad.ceil ? pad.y : pad.y + T - 11;
      const color = pad.dir < 0 ? '#dcb0ff' : pad.dir > 0 ? astral : '#e4d9ff';
      ctx.save();
      ctx.fillStyle = '#172138';
      ctx.strokeStyle = pad.on ? color : '#77859e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(pad.x + 3, y + 1, T - 6, 9, 3);
      ctx.fill();
      ctx.stroke();
      const badgeY = y + (pad.ceil ? 21 : -11);
      ctx.strokeStyle = pad.on ? color : '#b4bece';
      if (pad.on) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 5 + pad.anim * 8;
      }
      ctx.beginPath();
      for (const direction of pad.dir ? [pad.dir] : [-1, 1]) {
        const offset = pad.dir ? 0 : 4 * direction;
        ctx.moveTo(cx - 5, badgeY + offset - 3 * direction);
        ctx.lineTo(cx, badgeY + offset + 2 * direction);
        ctx.lineTo(cx + 5, badgeY + offset - 3 * direction);
      }
      ctx.stroke();
      ctx.restore();
      if (pad.only) this.elemSigil(pad.only, cx + 13, badgeY);
      if (pad.id?.includes('&')) this.lockBadge(level, pad.id, cx, y + 5);
    }
  };
})();
