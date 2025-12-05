// main.js – Humano hecho a código, con estados de animación y colisiones
// Requisitos: index.html tiene <script type="module" src="main.js"></script>

import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
import { OrbitControls } from "https://unpkg.com/three@0.160.0/examples/jsm/controls/OrbitControls.js?module";
import { RGBELoader } from "https://unpkg.com/three@0.160.0/examples/jsm/loaders/RGBELoader.js?module";

let scene, camera, renderer, clock;
let controls;
let player;              // grupo del humano
let playerParts = {};    // brazos, piernas, cabeza, etc.
let direction = new THREE.Vector3();
let colliders = [];
let state = "idle";      // idle, walk, run, jump, dance, shoot
let stateTime = 0;

const keys = {
    forward: false,
    backward: false,
    left: false,
    right: false
};

init();
animate();

function init() {
    const container = document.getElementById("container");
    clock = new THREE.Clock();

    // Escena con niebla gris clara
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x222233);
    scene.fog = new THREE.Fog(0xd0d0d0, 20, 120);

    // Cámara
    camera = new THREE.PerspectiveCamera(
        60,
        container.clientWidth / container.clientHeight,
        0.1,
        500
    );
    camera.position.set(0, 6, 15);

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    // Controles de cámara
    controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 3, 0);
    controls.update();

    // HDR opcional
    const rgbeLoader = new RGBELoader();
    rgbeLoader.load(
        "assets/env/studio.hdr",
        (tex) => {
            tex.mapping = THREE.EquirectangularReflectionMapping;
            scene.environment = tex;
        },
        undefined,
        () => console.warn("No se encontró assets/env/studio.hdr, continuando sin HDR")
    );

    // Luces
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(40, 80, 20);
    scene.add(dirLight);

    const ambient = new THREE.AmbientLight(0x404040, 1.5);
    scene.add(ambient);

    // Poste de luz
    const postGeo = new THREE.CylinderGeometry(0.15, 0.15, 6);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(-10, 3, -5);
    scene.add(post);

    const lampGeo = new THREE.SphereGeometry(0.4, 16, 16);
    const lampMat = new THREE.MeshStandardMaterial({
        emissive: 0xffffaa,
        emissiveIntensity: 2
    });
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(-10, 6, -5);
    scene.add(lamp);

    const pointLight = new THREE.PointLight(0xfff2cc, 2, 20);
    pointLight.position.copy(lamp.position);
    scene.add(pointLight);

    // Piso (con textura si existe)
    const texLoader = new THREE.TextureLoader();
    const floorTex = texLoader.load(
        "assets/textures/floor_diffuse.jpg",
        () => {},
        undefined,
        () => console.warn("No se encontró assets/textures/floor_diffuse.jpg, usando solo color")
    );
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(20, 20);

    const floorGeo = new THREE.PlaneGeometry(200, 200);
    const floorMat = new THREE.MeshStandardMaterial({
        map: floorTex,
        color: 0x555555
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Obstáculos: cajones, columnas, barreras
    createPhysicsObjects();

    // Humano en código
    createHumanoidPlayer();

    // Eventos
    window.addEventListener("resize", onWindowResize);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    console.log("✅ Escena inicializada con humano");
}

// -------------------- HUMANO HECHO A CÓDIGO --------------------

function createHumanoidPlayer() {
    const group = new THREE.Group();

    // Colores
    const skinColor = 0xffd1a4;      // piel color carne
    const pantsColor = 0x111111;     // pantalón negro
    const shirtColor = 0xffffff;     // playera blanca
    const shirtRed = 0xaa1111;       // cuadros rojos
    const shirtBlack = 0x111111;     // cuadros negros
    const shoeBase = 0xffffff;       // base blanca
    const shoeDark = 0x222222;       // detalles oscuros
    const gunColor = 0x333333;       // AK

    // Piernas
    const legGeo = new THREE.BoxGeometry(0.6, 1.8, 0.6);
    const legMat = new THREE.MeshStandardMaterial({ color: pantsColor });

    const leftLeg = new THREE.Mesh(legGeo, legMat);
    leftLeg.position.set(-0.4, 0.9, 0);
    group.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, legMat);
    rightLeg.position.set(0.4, 0.9, 0);
    group.add(rightLeg);

    // Zapatos (tipo converse, base blanca con parte oscura)
    const shoeGeo = new THREE.BoxGeometry(0.7, 0.3, 1.2);
    const shoeMatBase = new THREE.MeshStandardMaterial({ color: shoeBase });
    const shoeMatDark = new THREE.MeshStandardMaterial({ color: shoeDark });

    const leftShoeBase = new THREE.Mesh(shoeGeo, shoeMatBase);
    leftShoeBase.position.set(-0.4, 0.15, 0.2);
    group.add(leftShoeBase);
    const leftShoeFront = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.3, 0.4),
        shoeMatDark
    );
    leftShoeFront.position.set(-0.4, 0.15, 0.7);
    group.add(leftShoeFront);

    const rightShoeBase = new THREE.Mesh(shoeGeo, shoeMatBase);
    rightShoeBase.position.set(0.4, 0.15, 0.2);
    group.add(rightShoeBase);
    const rightShoeFront = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.3, 0.4),
        shoeMatDark
    );
    rightShoeFront.position.set(0.4, 0.15, 0.7);
    group.add(rightShoeFront);

    // Torso base (playera blanca)
    const torsoGeo = new THREE.BoxGeometry(1.6, 2.0, 0.9);
    const torsoMat = new THREE.MeshStandardMaterial({ color: shirtColor });
    const torso = new THREE.Mesh(torsoGeo, torsoMat);
    torso.position.set(0, 2.6, 0);
    group.add(torso);

    // Camisa de cuadros rojo/negro (simulada con 4 bloques)
    const panelGeo = new THREE.BoxGeometry(0.8, 1.9, 0.2);
    const panelRed = new THREE.MeshStandardMaterial({ color: shirtRed });
    const panelBlack = new THREE.MeshStandardMaterial({ color: shirtBlack });

    const leftPanelRed = new THREE.Mesh(panelGeo, panelRed);
    leftPanelRed.position.set(-0.45, 2.6, 0.55);
    group.add(leftPanelRed);

    const rightPanelBlack = new THREE.Mesh(panelGeo, panelBlack);
    rightPanelBlack.position.set(0.45, 2.6, 0.55);
    group.add(rightPanelBlack);

    const leftPanelBlack = new THREE.Mesh(panelGeo, panelBlack);
    leftPanelBlack.position.set(-0.45, 2.6, 0.3);
    leftPanelBlack.rotation.y = Math.PI / 16;
    group.add(leftPanelBlack);

    const rightPanelRed = new THREE.Mesh(panelGeo, panelRed);
    rightPanelRed.position.set(0.45, 2.6, 0.3);
    rightPanelRed.rotation.y = -Math.PI / 16;
    group.add(rightPanelRed);

    // Brazos
    const armGeo = new THREE.BoxGeometry(0.5, 1.6, 0.5);
    const armMat = new THREE.MeshStandardMaterial({ color: shirtColor });

    const leftArm = new THREE.Mesh(armGeo, armMat);
    leftArm.position.set(-1.15, 2.6, 0);
    group.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, armMat);
    rightArm.position.set(1.15, 2.6, 0);
    group.add(rightArm);

    // Manos
    const handGeo = new THREE.BoxGeometry(0.45, 0.4, 0.45);
    const handMat = new THREE.MeshStandardMaterial({ color: skinColor });

    const leftHand = new THREE.Mesh(handGeo, handMat);
    leftHand.position.set(-1.15, 1.7, 0);
    group.add(leftHand);

    const rightHand = new THREE.Mesh(handGeo, handMat);
    rightHand.position.set(1.15, 1.7, 0);
    group.add(rightHand);

    // Cabeza
    const headGeo = new THREE.BoxGeometry(1.1, 1.1, 1.1);
    const headMat = new THREE.MeshStandardMaterial({ color: skinColor });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.set(0, 3.9, 0);
    group.add(head);

    // “AK-47” simplificada en la mano derecha
    const gunGeoBody = new THREE.BoxGeometry(1.4, 0.2, 0.3);
    const gunGeoBarrel = new THREE.BoxGeometry(0.8, 0.1, 0.1);
    const gunMat = new THREE.MeshStandardMaterial({ color: gunColor });

    const gunBody = new THREE.Mesh(gunGeoBody, gunMat);
    gunBody.position.set(1.55, 2.0, 0.2);

    const gunBarrel = new THREE.Mesh(gunGeoBarrel, gunMat);
    gunBarrel.position.set(2.1, 2.0, 0.2);

    group.add(gunBody);
    group.add(gunBarrel);

    // Posición general del personaje
    group.position.set(0, 1.5, 0);

    // Guardar partes clave para animación
    [leftArm, rightArm, leftLeg, rightLeg, head].forEach((part) => {
        part.userData.baseRotation = part.rotation.clone();
    });

    playerParts = {
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        head
    };

    player = group;
    scene.add(player);
}

// -------------------- OBSTÁCULOS Y COLISIONES --------------------

function createPhysicsObjects() {
    // Cajones
    const crateGeo = new THREE.BoxGeometry(2, 2, 2);
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b });

    const cratePositions = [
        new THREE.Vector3(5, 1, 0),
        new THREE.Vector3(-6, 1, 4),
        new THREE.Vector3(2, 1, -7)
    ];

    cratePositions.forEach((pos) => {
        const crate = new THREE.Mesh(crateGeo, crateMat);
        crate.position.copy(pos);
        scene.add(crate);
        const collider = new THREE.Box3().setFromObject(crate);
        colliders.push({ mesh: crate, box: collider });
    });

    // Columnas
    const columnGeo = new THREE.CylinderGeometry(0.8, 0.8, 4, 16);
    const columnMat = new THREE.MeshStandardMaterial({ color: 0x444488 });

    const columnPositions = [
        new THREE.Vector3(-3, 2, -3),
        new THREE.Vector3(7, 2, -10)
    ];

    columnPositions.forEach((pos) => {
        const col = new THREE.Mesh(columnGeo, columnMat);
        col.position.copy(pos);
        scene.add(col);
        const collider = new THREE.Box3().setFromObject(col);
        colliders.push({ mesh: col, box: collider });
    });

    // Barreras
    const wallGeo = new THREE.BoxGeometry(10, 2, 1);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x884444 });

    const wall1 = new THREE.Mesh(wallGeo, wallMat);
    wall1.position.set(0, 1, -15);
    scene.add(wall1);
    colliders.push({ mesh: wall1, box: new THREE.Box3().setFromObject(wall1) });

    const wall2 = new THREE.Mesh(wallGeo, wallMat);
    wall2.rotation.y = Math.PI / 2;
    wall2.position.set(-12, 1, -5);
    scene.add(wall2);
    colliders.push({ mesh: wall2, box: new THREE.Box3().setFromObject(wall2) });
}

function willCollide(newPos) {
    // Caja de colisión del personaje
    const charBox = new THREE.Box3(
        new THREE.Vector3(newPos.x - 1, newPos.y - 1.5, newPos.z - 1),
        new THREE.Vector3(newPos.x + 1, newPos.y + 1.5, newPos.z + 1)
    );
    for (const col of colliders) {
        col.box.setFromObject(col.mesh);
        if (charBox.intersectsBox(col.box)) return true;
    }
    return false;
}

// -------------------- EVENTOS --------------------

function onWindowResize() {
    const container = document.getElementById("container");
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
}

function onKeyDown(e) {
    switch (e.code) {
        case "KeyW":
            keys.forward = true;
            break;
        case "KeyS":
            keys.backward = true;
            break;
        case "KeyA":
            keys.left = true;
            break;
        case "KeyD":
            keys.right = true;
            break;

        // Estados de animación
        case "Digit1":
            state = "walk";
            break;
        case "Digit2":
            state = "run";
            break;
        case "Digit3":
            state = "jump";
            break;
        case "Digit4":
            state = "dance";
            break;
        case "Digit5":
            state = "shoot";
            break;
        case "Space":
            state = "idle";
            break;
    }
}

function onKeyUp(e) {
    switch (e.code) {
        case "KeyW":
            keys.forward = false;
            break;
        case "KeyS":
            keys.backward = false;
            break;
        case "KeyA":
            keys.left = false;
            break;
        case "KeyD":
            keys.right = false;
            break;
    }
}

// -------------------- MOVIMIENTO + ANIMACIÓN --------------------

function updatePlayer(delta) {
    if (!player) return;

    const baseWalkSpeed = 6;
    const baseRunSpeed = 11;
    let speed = 0;

    if (state === "walk") speed = baseWalkSpeed;
    else if (state === "run") speed = baseRunSpeed;
    else speed = 4; // velocidad default

    direction.set(0, 0, 0);

    if (keys.forward) direction.z -= 1;
    if (keys.backward) direction.z += 1;
    if (keys.left) player.rotation.y += 2 * delta;
    if (keys.right) player.rotation.y -= 2 * delta;

    if (direction.lengthSq() > 0) {
        direction.normalize();

        const angle = player.rotation.y;
        const sin = Math.sin(angle);
        const cos = Math.cos(angle);

        const moveX = direction.z * sin;
        const moveZ = direction.z * cos;

        const newPos = player.position.clone();
        newPos.x += moveX * speed * delta;
        newPos.z += moveZ * speed * delta;

        if (!willCollide(newPos)) {
            player.position.copy(newPos);
        }
    }

    // Cámara tercera persona
    const camOffset = new THREE.Vector3(0, 6, 12);
    const angle = player.rotation.y;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const offsetRotated = new THREE.Vector3(
        camOffset.x * cos - camOffset.z * sin,
        camOffset.y,
        camOffset.x * sin + camOffset.z * cos
    );
    const camPos = player.position.clone().add(offsetRotated);
    camera.position.lerp(camPos, 5 * delta);
    controls.target.lerp(
        player.position.clone().add(new THREE.Vector3(0, 3, 0)),
        5 * delta
    );
    controls.update();

    // Animación del cuerpo
    updateAnimation(delta);
}

function updateAnimation(delta) {
    stateTime += delta;

    const { leftArm, rightArm, leftLeg, rightLeg, head } = playerParts;
    if (!leftArm) return;

    // Reset a rotación base
    [leftArm, rightArm, leftLeg, rightLeg, head].forEach((part) => {
        part.rotation.copy(part.userData.baseRotation);
    });

    const t = stateTime;

    switch (state) {
        case "idle":
            // leve respiración / balanceo
            leftArm.rotation.z += Math.sin(t * 1.5) * 0.1;
            rightArm.rotation.z -= Math.sin(t * 1.5) * 0.1;
            head.rotation.y += Math.sin(t * 0.5) * 0.1;
            break;

        case "walk":
            // balanceo moderado
            leftArm.rotation.x = Math.sin(t * 5) * 0.5;
            rightArm.rotation.x = -Math.sin(t * 5) * 0.5;
            leftLeg.rotation.x = -Math.sin(t * 5) * 0.5;
            rightLeg.rotation.x = Math.sin(t * 5) * 0.5;
            break;

        case "run":
            // balanceo más agresivo
            leftArm.rotation.x = Math.sin(t * 8) * 0.9;
            rightArm.rotation.x = -Math.sin(t * 8) * 0.9;
            leftLeg.rotation.x = -Math.sin(t * 8) * 0.9;
            rightLeg.rotation.x = Math.sin(t * 8) * 0.9;
            break;

        case "jump":
            // saltito simple (sube y baja)
            const jumpHeight = Math.abs(Math.sin(t * 5)) * 1.0;
            player.position.y = 1.5 + jumpHeight;
            leftArm.rotation.x = 0.8;
            rightArm.rotation.x = 0.8;
            break;

        case "dance":
            // giro loco y brazo arriba
            player.rotation.y += 3 * delta;
            leftArm.rotation.z = Math.sin(t * 8) * 1.2;
            rightArm.rotation.x = -1.0;
            head.rotation.z = Math.sin(t * 6) * 0.3;
            break;

        case "shoot":
            // brazo derecho apuntando + pequeño retroceso
            rightArm.rotation.x = -1.2;
            rightArm.rotation.z = Math.sin(t * 15) * 0.1; // efecto de recoil
            leftArm.rotation.x = -0.3;
            break;
    }

    // En estados que no son jump, aseguramos altura base
    if (state !== "jump") {
        player.position.y = 1.5;
    }
}

// -------------------- LOOP PRINCIPAL --------------------

function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();
    updatePlayer(delta);
    renderer.render(scene, camera);
}
