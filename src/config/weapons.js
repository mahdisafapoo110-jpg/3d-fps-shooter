export const WEAPONS = {
  pulse: {
    id: 'pulse',
    name: 'Pulse Rifle',
    damage: 34,
    fireInterval: 0.32,
    magazineSize: 18,
    reserve: 72,
    reloadTime: 1.45,
    color: 0x43e8ff,
    spread: 0.002,
  },
  blaster: {
    id: 'blaster',
    name: 'Energy Blaster',
    damage: 20,
    fireInterval: 0.17,
    magazineSize: 30,
    reserve: 120,
    reloadTime: 1.8,
    color: 0xff9f43,
    spread: 0.006,
  },
};

export const DIFFICULTIES = {
  easy: { reaction: 1.25, fireInterval: 1.65, damage: 7, accuracy: 0.17 },
  normal: { reaction: 0.8, fireInterval: 1.15, damage: 10, accuracy: 0.1 },
  hard: { reaction: 0.5, fireInterval: 0.82, damage: 13, accuracy: 0.055 },
};
