(function (global) {
  "use strict";

  const MagnetBoots = (global.MagnetBoots = global.MagnetBoots || {});

  class ScoreManager {
    constructor() {
      this.score = 0;
      this.timeLimit = 0;
      this.elapsed = 0;
      this.damageFreeTime = 0;
      this.popups = [];
    }

    reset(timeLimit) {
      this.score = 0;
      this.timeLimit = Math.max(0, Number(timeLimit) || 0);
      this.elapsed = 0;
      this.damageFreeTime = 0;
      this.popups.length = 0;
    }

    award(points, x, y, label) {
      const amount = Math.floor(Number(points));
      if (!Number.isFinite(amount) || amount <= 0) {
        return this.score;
      }
      this.score += amount;
      this.popups.push({
        x: Number.isFinite(x) ? x : 0,
        y: Number.isFinite(y) ? y : 0,
        value: amount,
        label: label || `+${amount}`,
        age: 0,
      });
      return this.score;
    }

    update(dt, player) {
      const step = Math.max(0, Math.min(Number(dt) || 0, 0.1));
      this.elapsed += step;
      this.damageFreeTime += step;
      let awarded = false;
      while (this.damageFreeTime + 1e-8 >= 15) {
        this.damageFreeTime -= 15;
        this.award(50, player ? player.x + player.w * 0.5 : 0, player ? player.y : 0, "NO DAMAGE +50");
        awarded = true;
      }
      this.popups = this.popups.filter((popup) => {
        popup.age += step;
        popup.y -= step * 30;
        return popup.age < 1.15;
      });
      return awarded;
    }

    onDamage() {
      this.damageFreeTime = 0;
    }

    awardCompletion(timeRemaining, x, y) {
      const availableTime = Number.isFinite(timeRemaining)
        ? timeRemaining
        : this.timeLimit - this.elapsed;
      const bonus = Math.max(0, Math.floor(availableTime)) * 10;
      if (bonus > 0) {
        this.award(bonus, x, y, `TIME BONUS +${bonus}`);
      }
      return bonus;
    }

    render(ctx) {
      for (let i = 0; i < this.popups.length; i += 1) {
        const popup = this.popups[i];
        const opacity = Math.max(0, 1 - popup.age / 1.15);
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.textAlign = "center";
        ctx.font = "700 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
        ctx.fillStyle = "#fde68a";
        ctx.fillText(popup.label, popup.x, popup.y);
        ctx.restore();
      }
    }
  }

  MagnetBoots.ScoreManager = ScoreManager;
})(window);
