const waypoints = [
  { x: 755, y: 372 },
  { x: 741, y: 165 },
  { x: 222, y: 155 },
  { x: 182, y: 387 },
];

const byDistance = (player, from, to) =>
  Math.hypot(player.x - from.x, player.y - from.y) -
  Math.hypot(player.x - to.x, player.y - to.y);

class BrowserDriver {
  constructor(page) {
    this.page = page;
    this.pressed = new Set();
    this.waypoint = 0;
    this.actions = { movement: 0, evade: 0, skill: 0, interact: 0, growth: 0, restarts: 0 };
  }

  async clear() {
    for (const key of this.pressed) await this.page.keyboard.up(key);
    this.pressed.clear();
  }

  movement(state) {
    const { objective, player, enemies } = state;
    if (!objective || !player) return [];
    let target;
    const spatial = ['escape', 'checkpoint', 'interact', 'extract', 'escort', 'defend'];
    if (spatial.includes(objective.type)) target = objective;
    else if (objective.type === 'survive') {
      target = waypoints[this.waypoint];
      if (Math.hypot(target.x - player.x, target.y - player.y) < 40) {
        this.waypoint = (this.waypoint + 1) % waypoints.length;
        target = waypoints[this.waypoint];
      }
    } else {
      const enemy = enemies?.filter(({ invincible }) => !invincible).sort((a, b) => byDistance(player, a, b))[0];
      if (!enemy) return [];
      const gap = Math.hypot(enemy.x - player.x, enemy.y - player.y);
      if (gap > player.range * .7) target = enemy;
      else if (gap < 58) {
        const x = player.x + (player.x - enemy.x) * 4;
        const y = player.y + (player.y - enemy.y) * 4;
        target = { x: Math.min(900, Math.max(60, x)), y: Math.min(485, Math.max(55, y)) };
      } else target = { x: player.x + (enemy.y - player.y), y: player.y - (enemy.x - player.x) };
    }
    const deltaX = target.x - player.x;
    const deltaY = target.y - player.y;
    const keys = [];
    if (Math.abs(deltaX) > 15) keys.push(deltaX < 0 ? 'a' : 'd');
    if (Math.abs(deltaY) > 15) keys.push(deltaY < 0 ? 'w' : 's');
    return keys;
  }

  async choose() {
    await this.clear();
    await this.page.locator('[data-choose="0"]').click();
    this.actions.growth++;
  }

  async run(state) {
    const intent = this.movement(state);
    for (const key of this.pressed) {
      if (!intent.includes(key)) {
        await this.page.keyboard.up(key);
        this.pressed.delete(key);
      }
    }
    for (const key of intent) {
      if (!this.pressed.has(key)) {
        await this.page.keyboard.down(key);
        this.pressed.add(key);
        this.actions.movement++;
      }
    }
    const { player, objective, enemies = [], telegraphs = [] } = state;
    const closestEnemy = enemies.filter(({ invincible }) => !invincible)
      .sort((a, b) => byDistance(player, a, b))[0];
    const gap = closestEnemy ? Math.hypot(closestEnemy.x - player.x, closestEnemy.y - player.y) : Infinity;
    const danger = telegraphs.some(({ remaining }) => remaining < .24) || gap < 35;
    if (player.dodgeCooldown <= 0 && danger && intent.length > 0) {
      await this.page.keyboard.press('Space');
      this.actions.evade++;
    }
    if (player.skillReady && gap < player.range * 1.05) {
      await this.page.keyboard.press('e');
      this.actions.skill++;
    }
    if (['interact', 'extract'].includes(objective?.type) &&
        Math.hypot(objective.x - player.x, objective.y - player.y) < objective.r + 20) {
      await this.page.keyboard.press('f');
      this.actions.interact++;
    }
  }

  async retry() {
    await this.clear();
    await this.page.locator('#retryBtn').click();
    this.waypoint = 0;
    this.actions.restarts++;
  }
}

module.exports = { BrowserDriver };
