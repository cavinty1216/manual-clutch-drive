  _buildCar() {
    const car = new THREE.Group();
    car.rotation.order = 'YXZ';

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xc8202f, roughness: 0.30, metalness: 0.55 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.65, metalness: 0.25 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x8fb6d6, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.34,
      side: THREE.DoubleSide
    });
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xfff2c8, emissiveIntensity: 1.7 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x8c0f1c, emissive: 0xff2233, emissiveIntensity: 0.9 });

    // ---------- lower body ----------
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.48, 4.34), bodyMat);
    lower.position.y = 0.72;
    lower.castShadow = true; lower.receiveShadow = true;
    car.add(lower);

    // front + rear bumpers
    const bumpF = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.26, 0.34), trimMat);
    bumpF.position.set(0, 0.56, 2.16);
    car.add(bumpF);
    const bumpR = bumpF.clone(); bumpR.position.z = -2.16; car.add(bumpR);

    // hood + trunk decks
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.1, 1.5), bodyMat);
    hood.position.set(0, 0.99, 1.38);
    hood.castShadow = true;
    car.add(hood);
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 0.95), bodyMat);
    trunk.position.set(0, 1.01, -1.62);
    trunk.castShadow = true;
    car.add(trunk);

    // ---------- glass canopy (transparent, so the cockpit view sees out) ----------
    const canopy = new THREE.Mesh(frustum(1.74, 2.52, 1.44, 1.5, 0.5), glassMat);
    canopy.position.set(0, 0.96, -0.18);
    car.add(canopy);

    // roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 1.6), bodyMat);
    roof.position.set(0, 1.47, -0.24);
    roof.castShadow = true;
    car.add(roof);

    // pillars (corners of the canopy)
    const pillarGeo = new THREE.BoxGeometry(0.09, 0.56, 0.09);
    [[-0.82, 0.72], [0.82, 0.72], [-0.72, -1.3], [0.72, -1.3]].forEach(([x, z]) => {
      const p = new THREE.Mesh(pillarGeo, trimMat);
      p.position.set(x, 1.2, z);
      p.rotation.x = z > 0 ? -0.18 : 0.16;
      car.add(p);
    });

    // side mirrors
    [[-1, 0.98], [1, -0.98]].forEach(([s, x]) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.05), trimMat);
      arm.position.set(x + s * 0.06, 1.16, 0.62);
      car.add(arm);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.18), bodyMat);
      mir.position.set(x + s * 0.14, 1.17, 0.6);
      car.add(mir);
    });

    // rear spoiler
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.32), trimMat);
    spoiler.position.set(0, 1.13, -2.0);
    car.add(spoiler);

    // ---------- interior (cockpit view) ----------
    const interior = new THREE.Group();
    const dashMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.95 });
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.3, 0.42), dashMat);
    dash.position.set(0, 1.05, 0.78);
    dash.rotation.x = -0.14;
    interior.add(dash);

    const binnacle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.14), dashMat);
    binnacle.position.set(-0.38, 1.16, 0.72);
    interior.add(binnacle);
    const binFace = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.15),
      new THREE.MeshStandardMaterial({ color: 0x08202c, emissive: 0x0f6a86, emissiveIntensity: 0.9 }));
    binFace.position.set(-0.38, 1.16, 0.795);
    binFace.rotation.y = Math.PI;
    interior.add(binFace);

    // steering wheel
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(-0.38, 1.12, 0.6);
    wheelGroup.rotation.x = -0.34;
    wheelGroup.add(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.026, 8, 24), trimMat));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.02), new THREE.MeshStandardMaterial({ color: 0x2a2e36 }));
      spoke.position.set(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0);
      spoke.rotation.z = a;
      wheelGroup.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10), trimMat);
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(hub);
    interior.add(wheelGroup);
    this.steeringWheel = wheelGroup;

    // floor, seats, shifter
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 2.6), dashMat);
    floor.position.set(0, 0.86, -0.2);
    interior.add(floor);
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x232830, roughness: 1 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.54), seatMat);
    seat.position.set(-0.38, 0.95, -0.32);
    interior.add(seat);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.12), seatMat);
    seatBack.position.set(-0.38, 1.26, -0.58);
    seatBack.rotation.x = 0.12;
    interior.add(seatBack);

    const shifterArm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.26, 8), trimMat);
    shifterArm.position.set(0.02, 1.0, 0.36);
    shifterArm.rotation.x = 0.2;
    interior.add(shifterArm);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xd0d4dc, roughness: 0.3, metalness: 0.7 }));
    knob.position.set(0.02, 1.13, 0.33);
    interior.add(knob);

    // rear-view mirror + roof lining
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.04), trimMat);
    mirror.position.set(0, 1.38, 0.34);
    interior.add(mirror);
    const lining = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.04, 1.55), new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 1, side: THREE.DoubleSide }));
    lining.position.set(0, 1.43, -0.24);
    interior.add(lining);

    car.add(interior);

    // ---------- lights ----------
    const headGeo = new THREE.BoxGeometry(0.4, 0.13, 0.06);
    [-0.62, 0.62].forEach((x) => {
      const h = new THREE.Mesh(headGeo, lightMat);
      h.position.set(x, 0.86, 2.19);
      car.add(h);
    });
    const tailGeo = new THREE.BoxGeometry(0.44, 0.12, 0.05);
    [-0.6, 0.6].forEach((x) => {
      const t2 = new THREE.Mesh(tailGeo, tailMat);
      t2.position.set(x, 0.88, -2.19);
      car.add(t2);
    });
    this.brakeLightMat = tailMat;

    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.7 }));
    plate.position.set(0, 0.66, -2.2);
    plate.rotation.y = Math.PI;
    car.add(plate);

    // ---------- wheels ----------
    this.wheels = [];
    const tireGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.26, 20);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.95 });
    const rimGeo = new THREE.CylinderGeometry(0.195, 0.195, 0.27, 10);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xc3c8d2, roughness: 0.32, metalness: 0.9 });
    [[-0.88, 1.38, true], [0.88, 1.38, true], [-0.88, -1.36, false], [0.88, -1.36, false]].forEach(([x, z, front]) => {
      const g = new THREE.Group();
      g.position.set(x, 0.33, z);
      g.rotation.order = 'YXZ';
      const t = new THREE.Mesh(tireGeo, tireMat);
      t.rotation.z = Math.PI / 2;
      t.castShadow = true;
      const r = new THREE.Mesh(rimGeo, rimMat);
      r.rotation.z = Math.PI / 2;
      g.add(t, r);
      g.userData.front = front;
      car.add(g);
      this.wheels.push(g);
    });

    this.carGroup = car;
    this.scene.add(car);
  }
