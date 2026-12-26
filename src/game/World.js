let THREE;

export function createWorld(three, scene) {
  THREE = three;
  const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  const colliders = [];
  const mapBlocks = [];
  const materials = {
    ground: new THREE.MeshStandardMaterial({ color: 0x151b25, roughness: 0.92 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x4a5360, roughness: 0.84 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x222b37, roughness: 0.72, metalness: 0.22 }),
    orange: new THREE.MeshStandardMaterial({ color: 0x9f542d, roughness: 0.68, metalness: 0.25 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x677684, roughness: 0.44, metalness: 0.65 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x113b53, emissive: 0x07506c, emissiveIntensity: 0.75, roughness: 0.22, metalness: 0.28 }),
    neonBlue: new THREE.MeshStandardMaterial({ color: 0x55dfff, emissive: 0x1596c8, emissiveIntensity: 2.2 }),
    neonOrange: new THREE.MeshStandardMaterial({ color: 0xffab5c, emissive: 0xb64d16, emissiveIntensity: 1.7 }),
  };

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(112, 112), materials.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  scene.add(ground);

  const grid = new THREE.GridHelper(112, 56, 0x245267, 0x1b2c3b);
  grid.position.y = -0.065;
  grid.material.transparent = true;
  grid.material.opacity = 0.23;
  scene.add(grid);

  function block(x, z, width, height, depth, material, options = {}) {
    const mesh = new THREE.Mesh(boxGeometry, material);
    mesh.position.set(x, height / 2, z);
    mesh.scale.set(width, height, depth);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (options.solid !== false) {
      colliders.push(mesh);
      mapBlocks.push({ x, z, width, depth, color: options.mapColor || '#586471' });
    }
    return mesh;
  }

  function shed(x, z, width, depth, height, tint = 0) {
    const bodyMat = tint ? materials.orange : materials.dark;
    block(x, z, width, height, depth, bodyMat, { mapColor: tint ? '#a46543' : '#596371' });
    const roof = block(x, z, width + 0.8, 0.36, depth + 0.8, materials.steel, { solid: false });
    roof.position.y = height + 0.18;
    const door = block(x, z + depth / 2 + 0.014, width * 0.34, height * 0.67, 0.08, materials.glass, { solid: false });
    door.position.y = height * 0.34;
    for (let side = -1; side <= 1; side += 2) {
      const strip = block(x + side * (width / 2 + 0.04), z, 0.12, height, 0.12, materials.neonBlue, { solid: false });
      strip.position.y = height / 2;
    }
    const lamp = new THREE.PointLight(tint ? 0xff893e : 0x43bde9, 15, 13);
    lamp.position.set(x, height - 0.4, z);
    scene.add(lamp);
  }

  shed(-31, -29, 21, 17, 10, 0);
  shed(29, -30, 20, 18, 12, 1);
  shed(-31, 31, 23, 18, 11, 1);
  shed(31, 31, 21, 17, 10, 0);
  shed(0, -42, 15, 9, 7, 0);

  const obstacles = [
    [-16, -24, 8, 3, 5, 'orange'], [-2, -28, 4, 4, 5, 'steel'], [14, -21, 10, 3, 4, 'concrete'],
    [-23, -10, 5, 5, 7, 'steel'], [-7, -13, 9, 3, 4, 'concrete'], [10, -9, 4, 5, 6, 'orange'], [23, -12, 8, 3, 5, 'steel'],
    [-28, 5, 8, 3, 4, 'orange'], [-12, 4, 4, 5, 6, 'steel'], [7, 5, 10, 3, 4, 'concrete'], [26, 6, 5, 5, 7, 'orange'],
    [-20, 21, 4, 5, 7, 'steel'], [-5, 22, 8, 3, 4, 'orange'], [14, 23, 5, 5, 7, 'steel'], [27, 21, 9, 3, 4, 'concrete'],
    [-3, 38, 12, 4, 5, 'steel'], [5, -38, 10, 3, 4, 'orange'],
  ];
  obstacles.forEach(([x, z, width, height, depth, material]) => {
    const mesh = block(x, z, width, height, depth, materials[material]);
    if (material === 'orange') {
      const stripe = block(x, z, width * 0.7, 0.12, 0.12, materials.neonOrange, { solid: false });
      stripe.position.set(x, height + 0.08, z);
    }
    return mesh;
  });

  // Outer barricades keep both combatants inside the playable arena.
  block(0, -54, 112, 8, 2, materials.dark);
  block(0, 54, 112, 8, 2, materials.dark);
  block(-54, 0, 2, 8, 112, materials.dark);
  block(54, 0, 2, 8, 112, materials.dark);

  for (let i = 0; i < 9; i += 1) {
    const x = -40 + i * 10;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 4.5, 8), materials.steel);
    post.position.set(x, 2.25, i % 2 ? 0 : -1);
    post.castShadow = true;
    scene.add(post);
    const light = new THREE.PointLight(i % 2 ? 0x4fcbff : 0xff9148, 11, 11);
    light.position.set(x, 4.1, 0);
    scene.add(light);
  }

  for (let i = 0; i < 35; i += 1) {
    const mote = new THREE.Mesh(
      new THREE.SphereGeometry(0.045 + Math.random() * 0.035, 6, 6),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0x48ceff : 0xffa354, transparent: true, opacity: 0.38 }),
    );
    mote.position.set((Math.random() - 0.5) * 90, 1 + Math.random() * 7, (Math.random() - 0.5) * 90);
    scene.add(mote);
  }

  return { colliders, mapBlocks };
}
