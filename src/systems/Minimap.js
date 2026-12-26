export class Minimap {
  constructor(canvas, blocks) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.blocks = blocks;
    this.enemyPingUntil = 0;
  }

  ping(time) {
    this.enemyPingUntil = time + 3;
  }

  update(player, enemy, heading, time) {
    const { canvas, context: ctx } = this;
    if (!ctx) return;
    const size = canvas.width;
    const center = size / 2;
    const scale = size / 112;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(7, 12, 20, 0.88)';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(102, 202, 228, 0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(1, 1, size - 2, size - 2);

    for (const block of this.blocks) {
      const x = center + block.x * scale - player.x * scale;
      const z = center + block.z * scale - player.z * scale;
      ctx.fillStyle = block.color;
      ctx.fillRect(x - block.width * scale / 2, z - block.depth * scale / 2, block.width * scale, block.depth * scale);
    }

    if (enemy && enemy.health > 0) {
      const x = center + (enemy.group.position.x - player.x) * scale;
      const z = center + (enemy.group.position.z - player.z) * scale;
      ctx.beginPath();
      ctx.fillStyle = time < this.enemyPingUntil ? '#ff4f67' : '#e3495e';
      ctx.shadowBlur = time < this.enemyPingUntil ? 13 : 5;
      ctx.shadowColor = '#ff435d';
      ctx.arc(x, z, time < this.enemyPingUntil ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.save();
    ctx.translate(center, center);
    ctx.rotate(-heading);
    ctx.fillStyle = '#57d8ff';
    ctx.shadowColor = '#57d8ff';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
