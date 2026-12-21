import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { audioFX } from './audio';
import { buildCarMesh, BuiltCarMesh } from './carBuilder';
import {
  ARENA,
  BASE_BALL_R,
  CARS_CATALOG,
  DEFAULT_MUTATORS,
  DIFFICULTY_REWARDS,
  FREE_PAINTS,
  MAPS,
  MATCH_DURATION_SEC,
  RACE_LAPS,
  RACE_PLACE_REWARDS,
  RACE_PLACE_REWARDS_BY_DIFF,
  RACE_TRACKS,
  TRAINING_DURATION_SEC,
  TRAINING_WIN_REWARDS,
  createWinDrop,
  findVariantColor,
} from './catalogs';
import { buildRaceTrack, BuiltRaceTrack } from './raceBuilder';
import { buildStadium, BuiltStadium } from './stadiumBuilder';
import {
  buildBallIndicatorTexture,
  buildContactShadowTexture,
  buildSoccerBallTexture,
} from './textures';
import {
  BindAction,
  Difficulty,
  DropItem,
  GameHudSnapshot,
  GameMode,
  MapId,
  MatchPhase,
  Mutators,
  PaintFinishId,
  PostMatchResult,
  RaceRacerStanding,
  RaceTrackId,
  RebindTarget,
  SaveData,
} from './types';

interface InputState {
  throttle: number;
  brake: number;
  steer: number;
  pitch: number;
  jumpPressed: boolean;
  boost: boolean;
  drift: boolean;
  airRollLeft: boolean;
  airRollRight: boolean;
  ballCamToggle: boolean;
}

interface CarEntity {
  id: string;
  name: string;
  paintCss: string;
  team: 'blue' | 'orange';
  isPlayer: boolean;
  mesh: BuiltCarMesh;
  shadow: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  quat: THREE.Quaternion;
  surfaceNormal: THREE.Vector3;
  boost: number;
  grounded: boolean;
  airTime: number;
  canFlip: boolean;
  flipElapsed: number;
  flipDuration: number;
  flipPrevEase: number;
  flipLocalAxis: THREE.Vector3;
  flipping: boolean;
  dodgeCooldown: number;
  wheelAngle: number;
  // Ring Race tracking
  sampleIdx: number;
  lap: number;
  nextRingIdx: number;
  ringsHit: number;
  totalProgress: number;
  finishTime: number | null;
  botPace: number;
  inFlightZone: boolean;
  launchCooldown: number;
  lapHalfway: boolean;
  obstacleCooldown: number;
  padCooldowns: Map<number, number>;
  speedPadCooldowns: Map<number, number>;
  speedBoostTimer: number;
  rampCooldown: number;
  ceilingTime: number;
  ceilingDetachCooldown: number;
}

interface ParticleEntity {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  gravity: number;
}

interface ReplayCarState {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  flameVisible: boolean;
  wheelAngle: number;
}

interface ReplayFrame {
  time: number;
  ballPos: THREE.Vector3;
  ballQuat: THREE.Quaternion;
  ballSpeedKmh: number;
  cars: ReplayCarState[];
}

// Pre-allocated math helpers to minimize GC in the loop
const _vFwd = new THREE.Vector3();
const _vUp = new THREE.Vector3();
const _vRgt = new THREE.Vector3();
const _vTanFwd = new THREE.Vector3();
const _vTanRgt = new THREE.Vector3();
const _vTmp1 = new THREE.Vector3();
const _vTmp2 = new THREE.Vector3();
const _vTmp3 = new THREE.Vector3();
const _vTmp4 = new THREE.Vector3();
const _vDesiredCam = new THREE.Vector3();
const _vLookTarget = new THREE.Vector3();
const _vFinalLook = new THREE.Vector3();
const _vDirCarToTarget = new THREE.Vector3();
const _qTmp1 = new THREE.Quaternion();
const _qTmp2 = new THREE.Quaternion();
const _qTmp3 = new THREE.Quaternion();
const _eTmp = new THREE.Euler();
const _axisY = new THREE.Vector3(0, 1, 0);

// Invisible oriented bounding box (OBB) hitbox shared by ball hits and ground/wall/ceiling clearance
const CAR_HITBOX = {
  halfW: 2.05,
  minY: 0.0,
  maxY: 2.65,
  halfL: 3.45,
  centerY: 1.325,
  hy: 1.325,
} as const;

const _carCorners: ReadonlyArray<readonly [number, number, number]> = [
  [-CAR_HITBOX.halfW, CAR_HITBOX.minY, -CAR_HITBOX.halfL],
  [CAR_HITBOX.halfW, CAR_HITBOX.minY, -CAR_HITBOX.halfL],
  [-CAR_HITBOX.halfW, CAR_HITBOX.minY, CAR_HITBOX.halfL],
  [CAR_HITBOX.halfW, CAR_HITBOX.minY, CAR_HITBOX.halfL],
  [-CAR_HITBOX.halfW, CAR_HITBOX.maxY, -CAR_HITBOX.halfL],
  [CAR_HITBOX.halfW, CAR_HITBOX.maxY, -CAR_HITBOX.halfL],
  [-CAR_HITBOX.halfW, CAR_HITBOX.maxY, CAR_HITBOX.halfL],
  [CAR_HITBOX.halfW, CAR_HITBOX.maxY, CAR_HITBOX.halfL],
];
const _vCorner = new THREE.Vector3();
const _vCornerOrig = new THREE.Vector3();
const _vCornerN = new THREE.Vector3();
const _vZeroVel = new THREE.Vector3();
const _vBestN = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: GameHudSnapshot) => void;
  onCoinsEarned: (amount: number) => void;
  onDropEarned: (drop: DropItem) => void;
  onRebindCaptured: (target: RebindTarget, value: string) => void;
  onPadStatusChange: (connected: boolean, shortName: string, fullName: string) => void;
}

export class RocketArenaEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private stadium: BuiltStadium | null = null;
  private raceTrack: BuiltRaceTrack | null = null;
  private ballGroup: THREE.Group;
  private ballMesh: THREE.Mesh;
  private ballIndicator: THREE.Mesh;
  private ballPos = new THREE.Vector3(0, BASE_BALL_R, 0);
  private ballVel = new THREE.Vector3();
  private ballRadius = BASE_BALL_R;
  private contactShadowGeo: THREE.PlaneGeometry;
  private contactShadowMat: THREE.MeshBasicMaterial;
  private particleGeo: THREE.SphereGeometry;
  private boostPuffGeo: THREE.IcosahedronGeometry;

  private cars: CarEntity[] = [];
  private particles: ParticleEntity[] = [];

  private save: SaveData;
  private mode: GameMode = '1v1';
  private diff: Difficulty = 'rookie';
  private mapId: MapId = 'dfh';
  private raceTrackId: RaceTrackId = 'skyline';
  private mutators: Mutators = { ...DEFAULT_MUTATORS };

  private active = false;
  private paused = false;
  private phase: MatchPhase = 'idle';
  private phaseTimer = 0;
  private timeLeft = MATCH_DURATION_SEC;
  private raceElapsed = 0;
  private overtime = false;
  private blueScore = 0;
  private orangeScore = 0;
  private coinsEarnedThisMatch = 0;
  private ballCam = true;
  private postMatch: PostMatchResult | null = null;
  private banner = { visible: false, big: '', sub: '', color: '#ffffff' };
  private bannerTimeoutId: number | null = null;
  private lastCountdownNum = -1;
  private ringBurstAccum = 0;
  private playerObstaclesHit = 0;
  private camHeading = new THREE.Vector3(0, 0, -1);

  private camLookPos = new THREE.Vector3();
  private camInit = false;
  private cameraShakeMag = 0;

  // 3-second goal replay ring buffer & playback state
  private replayElapsed = 0;
  private replayBuffer: ReplayFrame[] = [];
  private replayFrames: ReplayFrame[] = [];
  private replayClock = 0;
  private replayDuration = 3.0;
  private replayGraceTimer = 0;
  private replayBallSpeedKmh = 0;
  private replayGoalSpeedKmh = 0;
  private replayScorer: 'blue' | 'orange' | null = null;
  private replayPendingEnd = false;
  private replayFocusPos = new THREE.Vector3();
  private currentFov = 98;

  private keysDown = new Set<string>();
  private prevKeysDown = new Set<string>();
  private activeGamepadIndex: number | null = null;
  private prevGpButtons: Record<number, boolean> = {};
  private rebindTarget: RebindTarget | null = null;
  private padConnected = false;
  private padShortName = '';
  private padFullName = '';

  private callbacks: EngineCallbacks;
  private frameId = 0;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private boostSoundAccum = 0;
  private disposed = false;

  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onGamepadConnectedBound: (e: GamepadEvent) => void;
  private onGamepadDisconnectedBound: (e: GamepadEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(container: HTMLElement, initialSave: SaveData, callbacks: EngineCallbacks) {
    this.container = container;
    this.save = initialSave;
    this.callbacks = callbacks;
    this.currentFov = initialSave.camera.fov;
    audioFX.setMuted(initialSave.muted);

    this.isSoftwareGl = detectSoftwareGl();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(this.currentFov, aspect, 0.5, 2200);

    // Three-point studio/stadium lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xbfdfff, 0x1e3824, 1.0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff5e4, 1.85);
    this.keyLight.position.set(85, 195, 72);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.left = -215;
    this.keyLight.shadow.camera.right = 215;
    this.keyLight.shadow.camera.top = 230;
    this.keyLight.shadow.camera.bottom = -230;
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 460;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x7cc4ff, 0.65);
    this.rimLight.position.set(-90, 110, -145);
    this.scene.add(this.rimLight);

    // Shared geometries/materials
    this.contactShadowGeo = new THREE.PlaneGeometry(5.6, 8.2);
    this.contactShadowGeo.rotateX(-Math.PI / 2);
    this.contactShadowMat = new THREE.MeshBasicMaterial({
      map: buildContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    this.particleGeo = new THREE.SphereGeometry(1, 6, 6);
    this.boostPuffGeo = new THREE.IcosahedronGeometry(0.65, 0);

    // Soccer Ball with PBR leather panels & bump seam depth
    const ballTextures = buildSoccerBallTexture(this.maxAnisotropy);
    this.ballGroup = new THREE.Group();
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 24),
      new THREE.MeshStandardMaterial({
        map: ballTextures.map,
        bumpMap: ballTextures.bumpMap,
        bumpScale: 0.06,
        roughness: 0.42,
        metalness: 0.14,
      }),
    );
    this.ballMesh.castShadow = true;
    this.ballMesh.scale.setScalar(this.ballRadius);
    this.ballGroup.add(this.ballMesh);
    this.ballGroup.position.copy(this.ballPos);
    this.scene.add(this.ballGroup);

    // Ground target indicator under the soccer ball for crisp aerial judgment
    this.ballIndicator = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({
        map: buildBallIndicatorTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.78,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    this.ballIndicator.rotation.x = -Math.PI / 2;
    this.ballIndicator.position.set(0, 0.08, 0);
    this.ballIndicator.scale.setScalar(this.ballRadius);
    this.scene.add(this.ballIndicator);

    this.loadMap(this.mapId);

    // Bind listeners
    this.onResizeBound = () => this.handleResize();
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onGamepadConnectedBound = (e) => {
      this.activeGamepadIndex = e.gamepad.index;
      this.pollGamepadStatus();
    };
    this.onGamepadDisconnectedBound = (e) => {
      if (this.activeGamepadIndex === e.gamepad.index) {
        this.activeGamepadIndex = null;
      }
      this.pollGamepadStatus();
    };
    this.onContextLostBound = (e) => e.preventDefault();
    this.onContextRestoredBound = () => {
      this.loadMap(this.mapId);
    };

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('gamepadconnected', this.onGamepadConnectedBound);
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnectedBound);
    canvas.addEventListener('webglcontextlost', this.onContextLostBound);
    canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.emitHud();
    this.loop(this.lastTime);
  }

  public updateSave(nextSave: SaveData): void {
    this.save = nextSave;
    audioFX.setMuted(nextSave.muted);
  }

  public setRebindTarget(target: RebindTarget | null): void {
    this.rebindTarget = target;
  }

  public setMatchConfig(cfg: {
    mode: GameMode;
    diff: Difficulty;
    mapId: MapId;
    raceTrackId: RaceTrackId;
    mutators: Mutators;
  }): void {
    const modeChanged = cfg.mode !== this.mode;
    const mapChanged = cfg.mapId !== this.mapId;
    const trackChanged = cfg.raceTrackId !== this.raceTrackId;
    this.mode = cfg.mode;
    this.diff = cfg.diff;
    this.mapId = cfg.mapId;
    this.raceTrackId = cfg.raceTrackId;
    this.mutators = { ...cfg.mutators };
    if (!this.active) {
      const isTrack = this.mode === 'race' || this.mode === 'training';
      if (isTrack && (modeChanged || trackChanged || !this.raceTrack)) {
        this.loadRaceTrack(this.raceTrackId, this.mode === 'training');
      } else if (!isTrack && (modeChanged || mapChanged || !this.stadium)) {
        this.loadMap(this.mapId);
      }
    }
    this.emitHud();
  }

  public startMatch(cfg?: {
    mode: GameMode;
    diff: Difficulty;
    mapId: MapId;
    raceTrackId: RaceTrackId;
    mutators: Mutators;
  }): void {
    if (cfg) {
      this.mode = cfg.mode;
      this.diff = cfg.diff;
      this.mapId = cfg.mapId;
      this.raceTrackId = cfg.raceTrackId;
      this.mutators = { ...cfg.mutators };
    }
    this.clearParticles();
    this.blueScore = 0;
    this.orangeScore = 0;
    this.coinsEarnedThisMatch = 0;
    this.timeLeft =
      this.mode === 'training'
        ? TRAINING_DURATION_SEC
        : this.mode === 'freeplay'
          ? 0
          : MATCH_DURATION_SEC;
    this.raceElapsed = 0;
    this.playerObstaclesHit = 0;
    this.overtime = false;
    this.active = true;
    this.paused = false;
    this.postMatch = null;
    this.camInit = false;
    this.currentFov = this.save.camera.fov;
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();

    if (this.mode === 'race' || this.mode === 'training') {
      this.loadRaceTrack(this.raceTrackId, this.mode === 'training');
      this.ballGroup.visible = false;
      this.ballIndicator.visible = false;
      this.spawnRaceCars();
      this.resetPositionsForRace();
    } else {
      this.loadMap(this.mapId);
      this.ballGroup.visible = true;
      this.ballIndicator.visible = true;
      this.spawnCars();
      this.resetPositionsForKickoff();
    }
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (!this.active) return;
    this.paused = paused;
    this.emitHud();
  }

  public returnToMenu(): void {
    this.active = false;
    this.paused = false;
    this.phase = 'idle';
    this.postMatch = null;
    this.hideBanner();
    this.clearCars();
    this.clearParticles();
    if (this.mode === 'race' || this.mode === 'training') {
      this.loadRaceTrack(this.raceTrackId, this.mode === 'training');
      this.ballGroup.visible = false;
      this.ballIndicator.visible = false;
    } else {
      this.loadMap(this.mapId);
      this.ballGroup.visible = true;
      this.ballIndicator.visible = true;
      this.ballPos.set(0, BASE_BALL_R, 0);
      this.ballVel.set(0, 0, 0);
      this.ballRadius = BASE_BALL_R;
      this.ballMesh.scale.setScalar(this.ballRadius);
      this.ballGroup.position.copy(this.ballPos);
      this.ballIndicator.scale.setScalar(this.ballRadius);
    }
    this.emitHud();
  }

  public toggleBallCam(): void {
    this.ballCam = !this.ballCam;
    this.emitHud();
  }

  private clearWorlds(): void {
    if (this.stadium) {
      this.scene.remove(this.stadium.group);
      this.stadium.dispose();
      this.stadium = null;
    }
    if (this.raceTrack) {
      this.scene.remove(this.raceTrack.group);
      this.raceTrack.dispose();
      this.raceTrack = null;
    }
  }

  private loadMap(mapId: MapId): void {
    const mapCfg = MAPS.find((m) => m.id === mapId) ?? MAPS[0];
    this.scene.background = new THREE.Color(mapCfg.sky);
    this.scene.fog = new THREE.FogExp2(mapCfg.fog, mapCfg.fogDensity);
    this.keyLight.color.setHex(mapCfg.keyLightColor);
    this.keyLight.intensity = mapCfg.keyLightIntensity;
    this.hemiLight.color.setHex(mapCfg.hemiSky);
    this.hemiLight.groundColor.setHex(mapCfg.hemiGround);
    this.hemiLight.intensity = mapCfg.hemiIntensity;

    this.clearWorlds();
    this.stadium = buildStadium(mapCfg, this.maxAnisotropy);
    this.scene.add(this.stadium.group);
    this.ballGroup.visible = true;
    this.ballIndicator.visible = true;
  }

  private loadRaceTrack(trackId: RaceTrackId, trainingMode = false): void {
    const cfg = RACE_TRACKS.find((t) => t.id === trackId) ?? RACE_TRACKS[0];
    this.scene.background = new THREE.Color(cfg.sky);
    this.scene.fog = new THREE.FogExp2(cfg.fog, cfg.fogDensity);
    this.keyLight.color.setHex(cfg.keyLightColor);
    this.keyLight.intensity = cfg.keyLightIntensity;
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;

    this.clearWorlds();
    this.raceTrack = buildRaceTrack(cfg, this.maxAnisotropy, { trainingMode });
    this.scene.add(this.raceTrack.group);
    this.ballGroup.visible = false;
    this.ballIndicator.visible = false;
  }

  private clearCars(): void {
    this.cars.forEach((c) => {
      this.scene.remove(c.mesh.group);
      this.scene.remove(c.shadow);
      c.mesh.dispose();
    });
    this.cars = [];
  }

  private clearParticles(): void {
    this.particles.forEach((p) => {
      this.scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    });
    this.particles = [];
  }

  private makeCarEntity(
    id: string,
    name: string,
    team: 'blue' | 'orange',
    isPlayer: boolean,
    carId: string,
    wheelId: string,
    boostId: string,
    paintHex: number,
    botPace = 1,
    finishId: PaintFinishId = 'glossy',
    boostColorOverride?: number | null,
    boostCoreOverride?: number | null,
    carPainted = false,
  ): CarEntity {
    const mesh = buildCarMesh(
      carId,
      wheelId,
      boostId,
      paintHex,
      finishId,
      boostColorOverride,
      boostCoreOverride,
      carPainted,
    );
    const shadow = new THREE.Mesh(this.contactShadowGeo, this.contactShadowMat);
    shadow.position.y = 0.05;
    this.scene.add(mesh.group);
    this.scene.add(shadow);

    return {
      id,
      name,
      paintCss: `#${paintHex.toString(16).padStart(6, '0')}`,
      team,
      isPlayer,
      mesh,
      shadow,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      surfaceNormal: new THREE.Vector3(0, 1, 0),
      boost: 45,
      grounded: true,
      airTime: 0,
      canFlip: false,
      flipElapsed: 0,
      flipDuration: 0.72,
      flipPrevEase: 0,
      flipLocalAxis: new THREE.Vector3(1, 0, 0),
      flipping: false,
      dodgeCooldown: 0,
      wheelAngle: 0,
      sampleIdx: 0,
      lap: 0,
      nextRingIdx: 0,
      ringsHit: 0,
      totalProgress: 0,
      finishTime: null,
      botPace,
      inFlightZone: false,
      launchCooldown: 0,
      lapHalfway: false,
      obstacleCooldown: 0,
      padCooldowns: new Map(),
      speedPadCooldowns: new Map(),
      speedBoostTimer: 0,
      rampCooldown: 0,
      ceilingTime: 0,
      ceilingDetachCooldown: 0,
    };
  }

  private spawnCars(): void {
    this.clearCars();
    const carVariant = findVariantColor(this.save.equippedCarColors?.[this.save.equippedCar]);
    const boostVariant = findVariantColor(this.save.equippedBoostColors?.[this.save.equippedBoost]);
    const playerPaint =
      carVariant?.hex ??
      FREE_PAINTS.find((p) => p.id === this.save.equippedPaint)?.hex ??
      0x2277ff;
    this.cars.push(
      this.makeCarEntity(
        'player',
        'You',
        'blue',
        true,
        this.save.equippedCar,
        this.save.equippedWheel,
        this.save.equippedBoost,
        playerPaint,
        1,
        this.save.equippedFinish ?? 'glossy',
        boostVariant?.hex ?? null,
        boostVariant?.core ?? null,
        Boolean(carVariant),
      ),
    );
    if (this.mode === 'freeplay') {
      return;
    }
    if (this.mode === '2v2') {
      this.cars.push(this.makeCarEntity('blue_bot', 'Wingman', 'blue', false, 'fennec', 'stock', 'ion', 0x2563eb));
      this.cars.push(
        this.makeCarEntity(
          'orange_bot1',
          'Orange Bot 1',
          'orange',
          false,
          CARS_CATALOG[Math.floor(Math.random() * CARS_CATALOG.length)].id,
          'stock',
          'flame',
          0xf97316,
        ),
      );
      this.cars.push(
        this.makeCarEntity(
          'orange_bot2',
          'Orange Bot 2',
          'orange',
          false,
          CARS_CATALOG[Math.floor(Math.random() * CARS_CATALOG.length)].id,
          'stock',
          'flame',
          0xea580c,
        ),
      );
    } else {
      this.cars.push(
        this.makeCarEntity(
          'orange_bot1',
          'Orange Bot',
          'orange',
          false,
          CARS_CATALOG[Math.floor(Math.random() * CARS_CATALOG.length)].id,
          'stock',
          'flame',
          0xf97316,
        ),
      );
    }
  }

  private spawnRaceCars(): void {
    this.clearCars();
    const carVariant = findVariantColor(this.save.equippedCarColors?.[this.save.equippedCar]);
    const boostVariant = findVariantColor(this.save.equippedBoostColors?.[this.save.equippedBoost]);
    const playerPaint =
      carVariant?.hex ??
      FREE_PAINTS.find((p) => p.id === this.save.equippedPaint)?.hex ??
      0x2277ff;
    this.cars.push(
      this.makeCarEntity(
        'player',
        'You',
        'blue',
        true,
        this.save.equippedCar,
        this.save.equippedWheel,
        this.save.equippedBoost,
        playerPaint,
        1,
        this.save.equippedFinish ?? 'glossy',
        boostVariant?.hex ?? null,
        boostVariant?.core ?? null,
        Boolean(carVariant),
      ),
    );

    const botConfigs =
      this.mode === 'training'
        ? [
            { id: 'bot_apex', name: 'Apex Bot', car: 'viper', wheel: 'apex', boost: 'synth', paint: 0xf43f5e, pace: 1.02 },
            { id: 'bot_vortex', name: 'Vortex Bot', car: 'fennec', wheel: 'vortex', boost: 'emerald', paint: 0x22c55e, pace: 0.99 },
            { id: 'bot_blaze', name: 'Blaze Bot', car: 'dominus', wheel: 'draco', boost: 'solar', paint: 0xf97316, pace: 0.97 },
            { id: 'bot_nova', name: 'Nova Bot', car: 'hauler', wheel: 'neon', boost: 'ion', paint: 0x38bdf8, pace: 0.95 },
            { id: 'bot_drift', name: 'Drift Bot', car: 'octane', wheel: 'crimson', boost: 'frost', paint: 0xa855f7, pace: 0.93 },
            { id: 'bot_titan', name: 'Titan Bot', car: 'titan', wheel: 'tuner', boost: 'alpha_rush', paint: 0xeab308, pace: 0.91 },
            { id: 'bot_pulse', name: 'Pulse Bot', car: 'merc', wheel: 'neon', boost: 'synth', paint: 0xec4899, pace: 0.89 },
            { id: 'bot_cipher', name: 'Cipher Bot', car: 'dominus', wheel: 'apex', boost: 'void', paint: 0x6366f1, pace: 0.87 },
            { id: 'bot_striker', name: 'Striker Bot', car: 'fennec', wheel: 'crimson', boost: 'flame', paint: 0x14b8a6, pace: 0.85 },
            { id: 'bot_phantom', name: 'Phantom Bot', car: 'viper', wheel: 'alpha_stone', boost: 'frost', paint: 0xe2e8f0, pace: 0.83 },
          ]
        : [
            { id: 'bot_apex', name: 'Apex Bot', car: 'viper', wheel: 'apex', boost: 'synth', paint: 0xf43f5e, pace: 1.02 },
            { id: 'bot_vortex', name: 'Vortex Bot', car: 'fennec', wheel: 'vortex', boost: 'emerald', paint: 0x22c55e, pace: 0.96 },
            { id: 'bot_blaze', name: 'Blaze Bot', car: 'dominus', wheel: 'draco', boost: 'solar', paint: 0xf97316, pace: 0.91 },
          ];
    botConfigs.forEach((b) => {
      this.cars.push(
        this.makeCarEntity(b.id, b.name, 'orange', false, b.car, b.wheel, b.boost, b.paint, b.pace),
      );
    });
  }

  private getMutatorValues() {
    const m = this.mutators;
    let ballScale = 1.0;
    // Keep soccer ball gravity weight consistent while raising car gravity
    let ballGravityScale = 0.84;
    if (m.ballSize === 'giant') ballScale = 1.6;
    if (m.ballSize === 'beach') {
      ballScale = 1.8;
      ballGravityScale = 0.42;
    }
    if (m.ballSize === 'mini') ballScale = 0.65;

    let grav = 52;
    if (m.gravity === 'low') grav = 28;
    if (m.gravity === 'high') grav = 76;

    let bounce = 0.68;
    if (m.bounce === 'super') bounce = 0.96;
    if (m.bounce === 'low') bounce = 0.4;

    return {
      ballScale,
      ballGravityScale,
      grav,
      bounce,
      boostMode: m.boost,
      speedScale: parseFloat(m.speed) || 1.0,
    };
  }

  private resetPositionsForKickoff(): void {
    const mv = this.getMutatorValues();
    this.ballRadius = BASE_BALL_R * mv.ballScale;
    this.ballMesh.scale.setScalar(this.ballRadius);
    this.ballIndicator.scale.setScalar(this.ballRadius);
    this.ballPos.set(0, this.ballRadius, 0);
    this.ballVel.set(0, 0, 0);

    if (this.stadium) {
      this.stadium.boostPads.forEach((p) => {
        p.cooldown = 0;
        p.orb.visible = true;
        p.holoRingMat.opacity = 1;
      });
    }

    const setCar = (car: CarEntity, x: number, z: number, yaw: number) => {
      car.pos.set(x, 0, z);
      car.vel.set(0, 0, 0);
      car.quat.setFromAxisAngle(_axisY, yaw);
      car.surfaceNormal.set(0, 1, 0);
      car.boost = mv.boostMode === 'unlimited' ? 100 : 45;
      car.grounded = true;
      car.airTime = 0;
      car.canFlip = false;
      car.flipping = false;
      car.padCooldowns.clear();
      car.ceilingTime = 0;
      car.ceilingDetachCooldown = 0;
      car.mesh.flame.visible = false;
      car.mesh.group.position.copy(car.pos);
      car.mesh.group.quaternion.copy(car.quat);
    };

    this.replayBuffer = [];
    this.replayFrames = [];
    this.replayElapsed = 0;
    this.replayClock = 0;
    this.replayPendingEnd = false;
    this.replayScorer = null;
    this.replayBallSpeedKmh = 0;
    this.replayGoalSpeedKmh = 0;

    if (this.mode === 'freeplay') {
      setCar(this.cars[0], 0, 100, Math.PI);
      this.cars[0].boost = 100;
      this.phase = 'play';
      this.phaseTimer = 0;
      this.lastCountdownNum = -1;
      this.hideBanner();
      this.camInit = false;
      return;
    } else if (this.mode === '1v1') {
      setCar(this.cars[0], 0, 133, Math.PI);
      setCar(this.cars[1], 0, -133, 0);
    } else {
      setCar(this.cars[0], -47, 117, Math.PI - 0.3);
      setCar(this.cars[1], 0, 174, Math.PI);
      setCar(this.cars[2], 47, -117, -0.3);
      setCar(this.cars[3], 0, -174, 0);
    }

    this.phase = 'kickoff';
    this.phaseTimer = 2.6;
    this.lastCountdownNum = -1;
    this.camInit = false;
  }

  public resetFreeplayBall(): void {
    if (this.mode !== 'freeplay' || !this.active) return;
    this.hideBanner();
    this.resetPositionsForKickoff();
    this.emitHud();
  }

  private resetPositionsForRace(): void {
    const track = this.raceTrack;
    if (!track) return;
    const mv = this.getMutatorValues();
    const s0 = track.samples[0];
    const gridSlots = [
      { lat: -11, back: 2 },
      { lat: 0, back: 2 },
      { lat: 11, back: 2 },
      { lat: -11, back: 12 },
      { lat: 0, back: 12 },
      { lat: 11, back: 12 },
      { lat: -11, back: 22 },
      { lat: 0, back: 22 },
      { lat: 11, back: 22 },
      { lat: -6, back: 32 },
      { lat: 6, back: 32 },
    ];
    const lookM = new THREE.Matrix4();
    const targetQ = new THREE.Quaternion();
    this.cars.forEach((car, idx) => {
      const slot = gridSlots[idx] ?? { lat: 0, back: idx * 8 };
      const startPos = s0.pos
        .clone()
        .addScaledVector(s0.right, slot.lat)
        .addScaledVector(s0.tangent, -slot.back);
      startPos.y += 0.2;
      car.pos.copy(startPos);
      car.vel.set(0, 0, 0);
      lookM.lookAt(startPos.clone().add(s0.tangent), startPos, s0.up);
      targetQ.setFromRotationMatrix(lookM);
      car.quat.copy(targetQ);
      car.surfaceNormal.copy(s0.up);
      car.boost = mv.boostMode === 'unlimited' ? 100 : 60;
      car.grounded = true;
      car.airTime = 0;
      car.canFlip = false;
      car.flipping = false;
      car.sampleIdx = 0;
      car.lap = 0;
      car.nextRingIdx = 0;
      car.ringsHit = 0;
      car.totalProgress = -slot.back;
      car.finishTime = null;
      car.inFlightZone = false;
      car.launchCooldown = 0;
      car.lapHalfway = false;
      car.obstacleCooldown = 0;
      car.padCooldowns.clear();
      car.speedPadCooldowns.clear();
      car.speedBoostTimer = 0;
      car.rampCooldown = 0;
      car.ceilingTime = 0;
      car.ceilingDetachCooldown = 0;
      car.mesh.flame.visible = false;
      car.mesh.group.position.copy(car.pos);
      car.mesh.group.quaternion.copy(car.quat);
    });

    for (const p of track.boostPads) {
      p.cooldown = 0;
      p.orb.visible = true;
    }

    this.updateRaceRingVisuals();
    this.phase = 'kickoff';
    this.phaseTimer = 2.6;
    this.lastCountdownNum = -1;
    this.camInit = false;
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.rebindTarget && this.rebindTarget.type === 'key') {
      e.preventDefault();
      if (e.code !== 'Escape') {
        this.callbacks.onRebindCaptured(this.rebindTarget, e.code);
      }
      this.rebindTarget = null;
      return;
    }
    if (e.code === 'Escape' && this.active) {
      e.preventDefault();
      this.paused = !this.paused;
      this.emitHud();
      return;
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && this.active && !this.paused) {
      e.preventDefault();
    }
    this.keysDown.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysDown.delete(e.code);
  }

  private getActiveGamepad(): Gamepad | null {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (this.activeGamepadIndex !== null && pads[this.activeGamepadIndex]) {
      return pads[this.activeGamepadIndex];
    }
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i]!.connected) {
        this.activeGamepadIndex = i;
        return pads[i];
      }
    }
    return null;
  }

  private pollGamepadStatus(): Gamepad | null {
    const gp = this.getActiveGamepad();
    const connected = !!gp;
    const fullName = gp ? gp.id : '';
    const shortName = gp ? gp.id.split('(')[0].trim().slice(0, 26) || 'Gamepad' : '';
    if (connected !== this.padConnected || fullName !== this.padFullName) {
      this.padConnected = connected;
      this.padShortName = shortName;
      this.padFullName = fullName;
      this.callbacks.onPadStatusChange(connected, shortName, fullName);
    }
    return gp;
  }

  private pollGamepadRebind(gp: Gamepad | null): void {
    if (!gp || !this.rebindTarget || this.rebindTarget.type !== 'gp') return;
    for (let i = 0; i < gp.buttons.length; i++) {
      if (gp.buttons[i].pressed && !this.prevGpButtons[i]) {
        const target = this.rebindTarget;
        this.rebindTarget = null;
        this.callbacks.onRebindCaptured(target, `Btn ${i}`);
        return;
      }
    }
  }

  private readGamepadButton(gp: Gamepad | null, bindStr: string): number {
    if (!gp || !bindStr) return 0;
    const m = bindStr.match(/^Btn (\d+)$/);
    if (m) {
      const idx = parseInt(m[1], 10);
      return gp.buttons[idx] ? gp.buttons[idx].value || (gp.buttons[idx].pressed ? 1 : 0) : 0;
    }
    if (bindStr.includes('RT')) return gp.buttons[7] ? gp.buttons[7].value : 0;
    if (bindStr.includes('LT')) return gp.buttons[6] ? gp.buttons[6].value : 0;
    return 0;
  }

  private readPlayerInput(): InputState {
    const gp = this.pollGamepadStatus();
    this.pollGamepadRebind(gp);
    const dz = this.save.deadzone;
    const axisVal = (idx: number) => {
      if (!gp || gp.axes[idx] === undefined) return 0;
      const v = gp.axes[idx];
      return Math.abs(v) < dz ? 0 : (v - Math.sign(v) * dz) / (1 - dz);
    };

    const k = (act: BindAction) => (this.keysDown.has(this.save.binds[act].key) ? 1 : 0);
    const kJust = (act: BindAction) =>
      this.keysDown.has(this.save.binds[act].key) && !this.prevKeysDown.has(this.save.binds[act].key);
    const gpBtn = (act: BindAction) => this.readGamepadButton(gp, this.save.binds[act].gp);
    const gpBtnJust = (act: BindAction) => {
      if (!gp) return false;
      const m = (this.save.binds[act].gp || '').match(/^Btn (\d+)$/);
      if (!m) return false;
      const i = parseInt(m[1], 10);
      return !!(gp.buttons[i] && gp.buttons[i].pressed && !this.prevGpButtons[i]);
    };

    const stickX = axisVal(0);
    const stickY = axisVal(1);

    const throttle = Math.min(1, Math.max(k('throttle'), gpBtn('throttle')));
    const brake = Math.min(1, Math.max(k('brake'), gpBtn('brake')));

    let steer = 0;
    if (k('steerLeft') || gpBtn('steerLeft') > 0.3) steer += 1;
    if (k('steerRight') || gpBtn('steerRight') > 0.3) steer -= 1;
    if (Math.abs(stickX) > 0.05) steer = -stickX;

    let pitch = 0;
    if (k('throttle')) pitch += 1;
    if (k('brake')) pitch -= 1;
    if (Math.abs(stickY) > 0.08) pitch = -stickY;
    if (this.save.camera.invertAir) pitch = -pitch;

    const input: InputState = {
      throttle,
      brake,
      steer,
      pitch,
      jumpPressed: kJust('jump') || gpBtnJust('jump'),
      boost: !!(k('boost') || gpBtn('boost') > 0.35),
      drift: !!(k('drift') || gpBtn('drift') > 0.35),
      airRollLeft: !!(k('airRollLeft') || gpBtn('airRollLeft') > 0.35),
      airRollRight: !!(k('airRollRight') || gpBtn('airRollRight') > 0.35),
      ballCamToggle: kJust('ballCam') || gpBtnJust('ballCam'),
    };

    this.prevKeysDown.clear();
    this.keysDown.forEach((c) => this.prevKeysDown.add(c));
    this.prevGpButtons = {};
    if (gp) {
      gp.buttons.forEach((b, idx) => {
        this.prevGpButtons[idx] = b.pressed;
      });
    }

    return input;
  }

  private computeBotInput(car: CarEntity, dt: number): InputState {
    const cfg = {
      rookie: { maxSpeed: 0.72, boostUse: 0.35, predict: 0.15, jumpChance: 0.08, aerial: false, aerialRange: 0, aerialPitchGain: 0 },
      pro: { maxSpeed: 0.9, boostUse: 0.72, predict: 0.55, jumpChance: 0.38, aerial: true, aerialRange: 40, aerialPitchGain: 1.5 },
      allstar: { maxSpeed: 1.0, boostUse: 1.0, predict: 0.92, jumpChance: 0.78, aerial: true, aerialRange: 64, aerialPitchGain: 2.3 },
    }[this.diff];

    const oppGoalZ = car.team === 'blue' ? -ARENA.halfL : ARENA.halfL;
    const ownGoalZ = car.team === 'blue' ? ARENA.halfL : -ARENA.halfL;

    // Predict future ball intercept (including vertical arc for real aerials!)
    const distBallNow = car.pos.distanceTo(this.ballPos);
    const leadTime = THREE.MathUtils.clamp((distBallNow / 68) * cfg.predict, 0.08, 0.85);
    _vTmp1.copy(this.ballPos).addScaledVector(this.ballVel, leadTime);
    _vTmp1.x = Math.max(-ARENA.halfW + 8, Math.min(ARENA.halfW - 8, _vTmp1.x));
    _vTmp1.y = Math.max(this.ballRadius, Math.min(ARENA.height - 6, _vTmp1.y + 0.5 * (-44) * leadTime * leadTime * 0.35));
    _vTmp1.z = Math.max(-ARENA.halfL + 6, Math.min(ARENA.halfL - 6, _vTmp1.z));

    _vTmp2.set(-_vTmp1.x, 0, oppGoalZ - _vTmp1.z).normalize();
    // Aim slightly behind the ball on offense so hits drive toward opponent net
    const isHighBall = _vTmp1.y > 7.5;
    _vTmp3.copy(_vTmp1).addScaledVector(_vTmp2, isHighBall && cfg.aerial ? -4.5 : -7);

    const teammates = this.cars.filter((c) => c.team === car.team);
    const isClosestOnTeam = teammates.every(
      (other) => other === car || distBallNow <= other.pos.distanceTo(this.ballPos) + 2,
    );
    const isBallAtKickoff =
      this.phase === 'play' &&
      Math.abs(this.ballPos.x) < 4 &&
      Math.abs(this.ballPos.z) < 4 &&
      this.ballVel.lengthSq() < 25;

    // Dedicated kickoff rush: closest bot charges full-boost straight through center and flips into the ball
    if (isBallAtKickoff && isClosestOnTeam) {
      _vFwd.set(0, 0, 1).applyQuaternion(car.quat);
      _vRgt.set(1, 0, 0).applyQuaternion(car.quat);
      _vTmp2.set(-this.ballPos.x, 0, oppGoalZ - this.ballPos.z).normalize();
      _vTmp3.set(this.ballPos.x, 0, this.ballPos.z).addScaledVector(_vTmp2, 2.5);
      _vTmp4.copy(_vTmp3).sub(car.pos);
      _vTmp4.y = 0;
      const kDist = _vTmp4.length();
      if (kDist > 0.01) _vTmp4.divideScalar(kDist);
      const kFwdDot = _vFwd.x * _vTmp4.x + _vFwd.z * _vTmp4.z;
      const kLeftDot = _vRgt.x * _vTmp4.x + _vRgt.z * _vTmp4.z;
      const kSteer = THREE.MathUtils.clamp(kLeftDot * 3.8, -1, 1);

      const flipDist = this.diff === 'rookie' ? 24 : this.diff === 'pro' ? 30 : 34;
      let kJump = false;
      let kPitch = 0;
      if (car.grounded) {
        if (distBallNow < flipDist && kFwdDot > 0.9) kJump = true;
      } else if (car.canFlip && car.airTime > 0.04 && distBallNow < flipDist + 4) {
        kJump = true;
        kPitch = 1.0;
      }

      return {
        throttle: 1.0,
        brake: 0,
        steer: kSteer,
        pitch: kPitch,
        jumpPressed: kJump,
        boost: car.boost > 0.2,
        drift: false,
        airRollLeft: false,
        airRollRight: false,
        ballCamToggle: false,
      };
    }

    // 2v2 rotation: trailing teammate defends midfield
    let defending = false;
    if (teammates.length > 1) {
      const other = teammates.find((c) => c !== car);
      if (other && distBallNow > other.pos.distanceTo(this.ballPos) + 10 && this.diff !== 'rookie') {
        _vTmp3.set(this.ballPos.x * 0.4, 0, (this.ballPos.z + ownGoalZ) * 0.52);
        defending = true;
      }
    }

    // Avoid own-goaling when ahead of the ball
    const wrongSide =
      (car.team === 'blue' && car.pos.z < this.ballPos.z - 6) ||
      (car.team === 'orange' && car.pos.z > this.ballPos.z + 6);
    if (wrongSide && this.diff !== 'rookie' && !defending) {
      const sideOffset = car.pos.x < this.ballPos.x ? -18 : 18;
      _vTmp3.set(
        Math.max(-ARENA.halfW + 12, Math.min(ARENA.halfW - 12, this.ballPos.x + sideOffset)),
        0,
        this.ballPos.z + (car.team === 'blue' ? 20 : -20),
      );
    }

    _vFwd.set(0, 0, 1).applyQuaternion(car.quat);
    // In Three.js right-handed space with +Z forward and +Y up, local +X is LEFT
    _vRgt.set(1, 0, 0).applyQuaternion(car.quat);
    _vTmp4.copy(_vTmp3).sub(car.pos);
    const heightDiff = _vTmp1.y - car.pos.y;
    _vTmp4.y = 0;
    const dist = _vTmp4.length();
    if (dist > 0.01) _vTmp4.divideScalar(dist);

    const fwdDot = _vFwd.x * _vTmp4.x + _vFwd.z * _vTmp4.z;
    const leftDot = _vRgt.x * _vTmp4.x + _vRgt.z * _vTmp4.z;
    const steer = Math.max(-1, Math.min(1, leftDot * (car.grounded ? 2.6 : 3.2)));
    const speed = car.vel.length();

    let jumpPressed = false;
    let pitch = 0;
    let boost = false;
    let airRollLeft = false;
    let airRollRight = false;

    const wantsAerial =
      cfg.aerial &&
      !defending &&
      !wrongSide &&
      car.boost > 18 &&
      _vTmp1.y > 8.5 &&
      _vTmp1.y < 46 &&
      distBallNow < cfg.aerialRange &&
      distBallNow > 8 &&
      fwdDot > 0.72;

    // Ground takeoff for low hops OR full predictive aerial launches
    if (car.grounded) {
      if (wantsAerial && speed > 16 && fwdDot > 0.8) {
        if (this.diff === 'allstar' || Math.random() < cfg.jumpChance * dt * 8) {
          jumpPressed = true;
        }
      } else if (distBallNow < 16 && this.ballPos.y > 4.5 && this.ballPos.y < 14 && fwdDot > 0.8) {
        if (Math.random() < cfg.jumpChance * dt * 10) jumpPressed = true;
      }
      boost = fwdDot > 0.78 && dist > 20 && car.boost > 5 && Math.random() < cfg.boostUse;
    } else {
      // Mid-air active aerial control: pitch nose straight onto the ball intercept & boost!
      if (cfg.aerial && !defending && _vTmp1.y > 5.5 && distBallNow < cfg.aerialRange + 14) {
        const desiredAngle = Math.atan2(heightDiff - car.vel.y * 0.14, Math.max(8, dist));
        const curPitch = Math.asin(THREE.MathUtils.clamp(_vFwd.y, -0.98, 0.98));
        const pitchErr = desiredAngle - curPitch;
        // Negative pitch lifts nose upward (+Y)
        pitch = THREE.MathUtils.clamp(-pitchErr * cfg.aerialPitchGain, -1, 1);

        // Fire boost whenever aligned toward the elevated ball
        if (car.boost > 2 && fwdDot > 0.55 && (heightDiff > -1.5 || distBallNow > 12)) {
          boost = true;
        }

        // Gentle double-jump / dodge flip into ball when right next to it in the air
        if (car.canFlip && car.airTime > 0.14 && car.airTime < 1.35 && distBallNow < 14 && fwdDot > 0.78 && heightDiff > -3 && heightDiff < 5) {
          jumpPressed = true;
          pitch = 0.75;
        }

        // Subtle air-roll stabilization toward upright
        const rollAngle = _vRgt.y;
        if (rollAngle > 0.25) airRollLeft = true;
        else if (rollAngle < -0.25) airRollRight = true;
      }
    }

    return {
      throttle: fwdDot > -0.25 ? cfg.maxSpeed : 0.4,
      brake: fwdDot < -0.5 && speed < 15 ? 0.6 : 0,
      steer,
      pitch,
      jumpPressed,
      boost,
      drift: Math.abs(leftDot) > 0.65 && speed > 22 && this.diff !== 'rookie' && car.grounded,
      airRollLeft,
      airRollRight,
      ballCamToggle: false,
    };
  }

  private getCarHitboxSupport(car: CarEntity, normal: THREE.Vector3): number {
    _vRgt.set(1, 0, 0).applyQuaternion(car.quat);
    _vUp.set(0, 1, 0).applyQuaternion(car.quat);
    _vFwd.set(0, 0, 1).applyQuaternion(car.quat);
    return (
      Math.abs(_vRgt.dot(normal)) * CAR_HITBOX.halfW +
      Math.abs(_vUp.dot(normal)) * CAR_HITBOX.hy +
      Math.abs(_vFwd.dot(normal)) * CAR_HITBOX.halfL
    );
  }

  private resolveArenaHullCollision(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    radius: number,
    allowGoalBox: boolean,
    bounce: number,
    outNormal: THREE.Vector3 | null,
  ): boolean {
    const insideGoalWidth = Math.abs(pos.x) < ARENA.goalHalfW - radius * 0.35;
    const insideGoalHeight = pos.y < ARENA.goalH - radius * 0.3;
    const inGoalZ = Math.abs(pos.z) > ARENA.halfL - 1.5;

    if (allowGoalBox && insideGoalWidth && insideGoalHeight && inGoalZ) {
      const gR = Math.min(ARENA.goalCurveR, ARENA.goalDepth * 0.48, ARENA.goalH * 0.46, ARENA.goalHalfW * 0.46);
      const innerBack = ARENA.goalDepth - gR;
      const innerSide = ARENA.goalHalfW - gR;
      const innerTop = ARENA.goalH - gR;
      const zSign = pos.z >= 0 ? 1 : -1;
      const depth = Math.abs(pos.z) - ARENA.halfL;
      let hit = false;
      let hitNormalSet = false;

      // Smooth curved back shell (floor-to-back ramp, back-to-ceiling cove, and rounded back corners)
      if (depth > innerBack) {
        const axGoal = Math.abs(pos.x);
        const ox = Math.max(0, axGoal - innerSide);
        const oy = pos.y < gR ? gR - pos.y : pos.y > innerTop ? pos.y - innerTop : 0;
        const oz = depth - innerBack;
        const dist = Math.hypot(ox, oy, oz) || 0.001;
        const maxR = gR - radius;
        if (dist > maxR) {
          const pen = dist - maxR;
          const nx = -(Math.sign(pos.x || 1) * ox) / dist;
          const ny = (pos.y < gR ? oy : pos.y > innerTop ? -oy : 0) / dist;
          const nz = -(zSign * oz) / dist;
          _vTmp4.set(nx, ny, nz).normalize();
          pos.addScaledVector(_vTmp4, pen);
          const vn = vel.dot(_vTmp4);
          if (vn < 0) vel.addScaledVector(_vTmp4, -(1 + bounce) * vn);
          if (outNormal) {
            outNormal.copy(_vTmp4);
            hitNormalSet = true;
          }
          hit = true;
        }
      }

      // Straight front side walls, goal ceiling, and flat floor
      const xLim = ARENA.goalHalfW - radius;
      if (pos.x > xLim) {
        pos.x = xLim;
        if (vel.x > 0) vel.x *= -bounce;
        if (outNormal && !hitNormalSet) {
          outNormal.set(-1, 0, 0);
          hitNormalSet = true;
        }
        hit = true;
      } else if (pos.x < -xLim) {
        pos.x = -xLim;
        if (vel.x < 0) vel.x *= -bounce;
        if (outNormal && !hitNormalSet) {
          outNormal.set(1, 0, 0);
          hitNormalSet = true;
        }
        hit = true;
      }
      if (pos.y > ARENA.goalH - radius) {
        pos.y = ARENA.goalH - radius;
        if (vel.y > 0) vel.y *= -bounce;
        if (outNormal && !hitNormalSet) {
          outNormal.set(0, -1, 0);
          hitNormalSet = true;
        }
        hit = true;
      }
      if (pos.y < radius) {
        pos.y = radius;
        if (vel.y < 0) vel.y *= -bounce;
        if (outNormal) outNormal.set(0, 1, 0);
        return true;
      }
      if (hit) return true;
      if (outNormal) outNormal.set(0, 1, 0);
      return pos.y <= radius + 0.35;
    }

    const innerX = ARENA.halfW - ARENA.cornerR;
    const innerZ = ARENA.halfL - ARENA.cornerR;
    const ax = Math.abs(pos.x);
    const az = Math.abs(pos.z);

    let dWall: number;
    let hnx: number;
    let hnz: number;

    if (ax > innerX && az > innerZ) {
      const cx = Math.sign(pos.x) * innerX;
      const cz = Math.sign(pos.z) * innerZ;
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const r = Math.hypot(dx, dz) || 0.001;
      dWall = ARENA.cornerR - r;
      hnx = -dx / r;
      hnz = -dz / r;
    } else {
      const dx = ARENA.halfW - ax;
      const dz = ARENA.halfL - az;
      if (dx < dz) {
        dWall = dx;
        hnx = -Math.sign(pos.x || 1);
        hnz = 0;
      } else {
        dWall = dz;
        hnx = 0;
        hnz = -Math.sign(pos.z || 1);
      }
    }

    const nearGoalMouth =
      allowGoalBox && insideGoalWidth && insideGoalHeight && Math.abs(pos.z) > ARENA.halfL - ARENA.rampR - 2;
    let hit = false;

    // 1. Bottom curved driveable slant
    if (!nearGoalMouth && dWall < ARENA.rampR && pos.y < ARENA.rampR) {
      const cw = ARENA.rampR - dWall;
      const cf = ARENA.rampR - pos.y;
      const dist = Math.hypot(cw, cf) || 0.001;
      const maxR = ARENA.rampR - radius;
      if (dist > maxR) {
        const pen = dist - maxR;
        const wFactor = cw / dist;
        const yFactor = cf / dist;
        _vTmp4.set(hnx * wFactor, yFactor, hnz * wFactor).normalize();
        pos.addScaledVector(_vTmp4, pen);
        const vn = vel.dot(_vTmp4);
        if (vn < 0) vel.addScaledVector(_vTmp4, -(1 + bounce) * vn);
        if (outNormal) outNormal.copy(_vTmp4);
        hit = true;
      }
    }
    // 2. Top wall-to-ceiling curved slant
    else if (dWall < ARENA.topR && pos.y > ARENA.height - ARENA.topR) {
      const cw = ARENA.topR - dWall;
      const cc = pos.y - (ARENA.height - ARENA.topR);
      const dist = Math.hypot(cw, cc) || 0.001;
      const maxR = ARENA.topR - radius;
      if (dist > maxR) {
        const pen = dist - maxR;
        const wFactor = cw / dist;
        const yFactor = -cc / dist;
        _vTmp4.set(hnx * wFactor, yFactor, hnz * wFactor).normalize();
        pos.addScaledVector(_vTmp4, pen);
        const vn = vel.dot(_vTmp4);
        if (vn < 0) vel.addScaledVector(_vTmp4, -(1 + bounce) * vn);
        if (outNormal) outNormal.copy(_vTmp4);
        hit = true;
      }
    }
    // 3. Flat floor, ceiling, or vertical walls
    else {
      if (pos.y < radius) {
        pos.y = radius;
        if (vel.y < 0) vel.y *= -bounce;
        if (outNormal) outNormal.set(0, 1, 0);
        hit = true;
      } else if (pos.y > ARENA.height - radius) {
        pos.y = ARENA.height - radius;
        if (vel.y > 0) vel.y *= -bounce;
        if (outNormal) outNormal.set(0, -1, 0);
        hit = true;
      }
      if (!nearGoalMouth && dWall < radius) {
        const pen = radius - dWall;
        _vTmp4.set(hnx, 0, hnz);
        pos.addScaledVector(_vTmp4, pen);
        const vn = vel.dot(_vTmp4);
        if (vn < 0) vel.addScaledVector(_vTmp4, -(1 + bounce) * vn);
        if (outNormal) outNormal.copy(_vTmp4);
        hit = true;
      }
    }

    return hit;
  }

  private spawnBoostTrail(car: CarEntity): void {
    if (this.particles.length > 140) return;
    const mat = new THREE.MeshBasicMaterial({
      color: Math.random() < 0.3 ? car.mesh.boostCore : car.mesh.boostColor,
      transparent: true,
      opacity: 0.72,
    });
    const m = new THREE.Mesh(this.boostPuffGeo, mat);
    _vTmp1.copy(car.mesh.exhaustOffset).applyQuaternion(car.quat).add(car.pos);
    m.position.copy(_vTmp1);
    _vTmp2.set(0, 0, -1).applyQuaternion(car.quat).multiplyScalar(14);
    _vTmp2.x += (Math.random() - 0.5) * 3;
    _vTmp2.y += (Math.random() - 0.5) * 2.5;
    _vTmp2.z += (Math.random() - 0.5) * 3;
    this.scene.add(m);
    this.particles.push({
      mesh: m,
      vel: _vTmp2.clone(),
      life: 0.28,
      maxLife: 0.28,
      startScale: 0.72 + Math.random() * 0.45,
      gravity: 0,
    });
  }

  private spawnDriftSmoke(car: CarEntity): void {
    if (this.particles.length > 150) return;
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.45,
    });
    const side = Math.random() < 0.5 ? -1.4 : 1.4;
    const m = new THREE.Mesh(this.boostPuffGeo, mat);
    _vTmp1.set(side, 0.35, -1.8).applyQuaternion(car.quat).add(car.pos);
    m.position.copy(_vTmp1);
    _vTmp2.set((Math.random() - 0.5) * 4, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 4);
    this.scene.add(m);
    this.particles.push({
      mesh: m,
      vel: _vTmp2.clone(),
      life: 0.34,
      maxLife: 0.34,
      startScale: 0.55 + Math.random() * 0.35,
      gravity: -2,
    });
  }

  private spawnGoalExplosion(pos: THREE.Vector3, colorHex: number): void {
    for (let i = 0; i < 44; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffffff : colorHex,
        transparent: true,
        opacity: 0.95,
      });
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.copy(pos);
      const startScale = 0.9 + Math.random() * 1.15;
      m.scale.setScalar(startScale);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 78,
        Math.random() * 52 + 12,
        (Math.random() - 0.5) * 78,
      );
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel,
        life: 1.55,
        maxLife: 1.55,
        startScale,
        gravity: 28,
      });
    }
  }

  private stepCarPhysics(car: CarEntity, inp: InputState, dt: number, spawnVisualTrail: boolean): void {
    const mv = this.getMutatorValues();
    _vFwd.set(0, 0, 1).applyQuaternion(car.quat).normalize();
    _vUp.set(0, 1, 0).applyQuaternion(car.quat).normalize();
    _vRgt.set(1, 0, 0).applyQuaternion(car.quat).normalize();

    if (car.dodgeCooldown > 0) car.dodgeCooldown -= dt;
    if (car.ceilingDetachCooldown > 0) car.ceilingDetachCooldown -= dt;

    // Smooth, slower 0.72s directional flip animation
    if (car.flipping) {
      car.flipElapsed += dt;
      const u = Math.min(1, car.flipElapsed / car.flipDuration);
      const ease = u * u * (3 - 2 * u);
      const dAng = (ease - car.flipPrevEase) * Math.PI * 2;
      car.flipPrevEase = ease;
      _qTmp1.setFromAxisAngle(car.flipLocalAxis, dAng);
      car.quat.multiply(_qTmp1).normalize();
      if (u >= 1) car.flipping = false;
    }

    // Boost economy (infinite in Freeplay or unlimited mutator; 15.8/s burn otherwise)
    const unlimitedBoost = mv.boostMode === 'unlimited' || this.mode === 'freeplay';
    if (unlimitedBoost) {
      car.boost = 100;
    } else if (mv.boostMode === 'regen') {
      car.boost = Math.min(100, car.boost + 28 * dt);
    }

    const isBoosting = inp.boost && car.boost > 0.2;
    if (isBoosting) {
      if (!unlimitedBoost) car.boost = Math.max(0, car.boost - 15.8 * dt);
      car.mesh.flame.visible = true;
      car.mesh.flame.scale.set(1, 1, 0.78 + Math.random() * 0.48);
      if (spawnVisualTrail && Math.random() < 0.6) {
        this.spawnBoostTrail(car);
      }
      if (car.isPlayer && spawnVisualTrail) {
        this.boostSoundAccum += dt;
        if (this.boostSoundAccum > 0.085) {
          this.boostSoundAccum = 0;
          audioFX.boostPulse();
        }
      }
    } else {
      car.mesh.flame.visible = false;
    }

    if (car.grounded) {
      car.airTime = 0;
      const n = car.surfaceNormal;

      // Tangent axes along current surface (floor, curved slant, vertical wall, top cove, or ceiling!)
      _vTanFwd.copy(_vFwd).addScaledVector(n, -_vFwd.dot(n));
      if (_vTanFwd.lengthSq() < 0.001) _vTanFwd.set(0, 0, 1);
      _vTanFwd.normalize();
      _vTanRgt.crossVectors(n, _vTanFwd).normalize();

      let fwdSpd = car.vel.dot(_vTanFwd);
      let latSpd = car.vel.dot(_vTanRgt);

      const botKickoffEdge =
        !car.isPlayer &&
        this.phase === 'play' &&
        Math.abs(this.ballPos.x) < 4 &&
        Math.abs(this.ballPos.z) < 4 &&
        this.ballVel.lengthSq() < 25;
      const maxGroundSpd = isBoosting ? (botKickoffEdge ? 95 : 85) : 54;
      fwdSpd += (inp.throttle * 60 - inp.brake * 50) * dt;
      if (isBoosting) fwdSpd += (botKickoffEdge ? 72 : 60) * dt;
      if (Math.abs(inp.throttle) < 0.05 && Math.abs(inp.brake) < 0.05 && !isBoosting) {
        fwdSpd *= Math.pow(0.45, dt);
      }
      fwdSpd = Math.max(-32, Math.min(maxGroundSpd, fwdSpd));

      const latGrip = inp.drift ? 2.4 : n.y < 0.96 ? 18.0 : 13.0;
      latSpd *= Math.exp(-latGrip * dt);

      if (inp.drift && Math.abs(latSpd) > 8 && spawnVisualTrail && Math.random() < 0.45) {
        this.spawnDriftSmoke(car);
      }

      car.vel.copy(_vTanFwd).multiplyScalar(fwdSpd).addScaledVector(_vTanRgt, latSpd);

      // Wall & curved ramp/top-cove tire suction so cars climb side walls effortlessly,
      // then gently peel off after a short drive on the flat ceiling
      const speedNow = car.vel.length();
      if (n.y <= -0.88) {
        car.ceilingTime += dt;
        if (car.ceilingTime > 0.55 || speedNow < 10) {
          car.grounded = false;
          car.canFlip = true;
          car.ceilingTime = 0;
          car.ceilingDetachCooldown = 0.6;
          car.vel.y = Math.min(car.vel.y, -2.0);
          car.surfaceNormal.set(0, 1, 0);
        } else {
          car.vel.addScaledVector(n, -22 * dt);
        }
      } else {
        car.ceilingTime = 0;
        if (n.y < 0.65 && speedNow < 7) {
          car.vel.y -= mv.grav * 0.75 * dt;
          car.grounded = false;
        } else if (n.y < 0.3) {
          car.vel.addScaledVector(n, -68 * dt);
        } else if (n.y < 0.96) {
          car.vel.addScaledVector(n, -34 * dt);
        }
      }

      // Steer around surface normal
      const speedFactor = Math.min(1, Math.abs(fwdSpd) / 14);
      const revSign = fwdSpd >= -1 ? 1 : -1;
      const turnRate = (inp.drift ? 4.2 : 2.6) * speedFactor * revSign;
      _qTmp1.setFromAxisAngle(n, inp.steer * turnRate * dt);
      car.quat.premultiply(_qTmp1).normalize();

      // Align car +Y quickly & smoothly to surface normal so ramps pitch straight up onto side walls
      _vUp.set(0, 1, 0).applyQuaternion(car.quat).normalize();
      _qTmp2.setFromUnitVectors(_vUp, n);
      _qTmp3.copy(_qTmp2).multiply(car.quat).normalize();
      car.quat.slerp(_qTmp3, 1 - Math.exp(-32 * dt));

      // Jump perpendicular to current surface
      if (inp.jumpPressed) {
        if (n.y <= -0.5) car.ceilingDetachCooldown = 0.35;
        car.ceilingTime = 0;
        car.vel.addScaledVector(n, 22);
        car.pos.addScaledVector(n, 0.55);
        car.grounded = false;
        car.canFlip = true;
        car.airTime = 0.01;
        inp.jumpPressed = false;
        if (car.isPlayer) audioFX.jump();
      }

      // Wheel rotation visual
      car.wheelAngle += fwdSpd * dt * 0.85;
    } else {
      // Airborne / Easy Flight — gently float/fall slower right after peeling off the ceiling
      car.airTime += dt;
      let g = mv.grav;
      if (this.save.easyFly && isBoosting) {
        g = mv.grav * 0.68;
        car.vel.y += 8 * dt;
      } else if (car.pos.y > ARENA.height - 24 && car.vel.y <= 4) {
        const ceilProximity = THREE.MathUtils.clamp((car.pos.y - (ARENA.height - 24)) / 24, 0, 1);
        g = mv.grav * (1 - ceilProximity * 0.65);
      }
      car.vel.y -= g * dt;

      if (isBoosting) car.vel.addScaledVector(_vFwd, 84 * dt);
      if (car.vel.length() > 104) car.vel.setLength(104);

      // Smooth directional & diagonal flip dodge (works seamlessly with Q/E air-roll AND A/D steer!)
      if (inp.jumpPressed && car.canFlip && car.airTime < 1.8 && car.dodgeCooldown <= 0) {
        car.canFlip = false;
        car.dodgeCooldown = 0.45;
        inp.jumpPressed = false;
        if (car.isPlayer && this.camInit) {
          _vTmp1.copy(this.camHeading);
        } else {
          _vTmp1.set(_vFwd.x, 0, _vFwd.z);
          if (_vTmp1.lengthSq() < 0.01) _vTmp1.set(0, 0, 1);
          _vTmp1.normalize();
        }
        // Local +X is LEFT -> horizontal left is cross(up, fwd) = (fwd.z, 0, -fwd.x)
        _vTmp2.set(_vTmp1.z, 0, -_vTmp1.x); // left

        const arSide = (inp.airRollLeft ? 1 : 0) - (inp.airRollRight ? 1 : 0);
        // Never let airRollLeft + joystick right (or opposite) cancel the flip to 0!
        const oppositeSteerRoll =
          (inp.airRollLeft && inp.steer < -0.15) || (inp.airRollRight && inp.steer > 0.15);
        const flipSide = oppositeSteerRoll
          ? inp.steer
          : THREE.MathUtils.clamp(inp.steer + arSide, -1, 1);
        const hasDir = Math.abs(inp.pitch) > 0.2 || Math.abs(flipSide) > 0.2;
        if (hasDir) {
          _vTmp3
            .set(0, 0, 0)
            .addScaledVector(_vTmp1, inp.pitch)
            .addScaledVector(_vTmp2, flipSide);
          if (_vTmp3.lengthSq() > 0.01) _vTmp3.normalize();
          car.vel.addScaledVector(_vTmp3, 25);
          car.vel.y = Math.max(car.vel.y * 0.35 + 4, 4);

          car.flipLocalAxis.set(inp.pitch, 0, -flipSide).normalize();
          car.flipElapsed = 0;
          car.flipPrevEase = 0;
          car.flipping = true;
        } else {
          car.vel.y += 19;
        }
        if (car.isPlayer) audioFX.flip();
      }

      // Air rotation: Yaw / Pitch / Air Roll (with crisp tornado spin on opposite stick + DAR)
      let rollInput = 0;
      if (inp.airRollLeft) rollInput -= 1;
      if (inp.airRollRight) rollInput += 1;
      let yawInput = inp.steer;
      let rollRate = 4.6;
      if (inp.airRollLeft && inp.steer < -0.05) {
        // Air Roll Left + Joystick Right -> smooth full-speed tornado air roll!
        rollInput = -1;
        rollRate = 5.4;
        yawInput = inp.steer * 0.9;
      } else if (inp.airRollRight && inp.steer > 0.05) {
        // Air Roll Right + Joystick Left -> smooth full-speed tornado air roll!
        rollInput = 1;
        rollRate = 5.4;
        yawInput = inp.steer * 0.9;
      } else if (inp.drift && Math.abs(inp.steer) > 0.05) {
        rollInput = -inp.steer;
        yawInput = 0;
      }

      _qTmp1.setFromAxisAngle(_vUp, yawInput * 2.9 * dt);
      _qTmp2.setFromAxisAngle(_vRgt, inp.pitch * 3.1 * dt);
      _qTmp3.setFromAxisAngle(_vFwd, rollInput * rollRate * dt);
      car.quat.premultiply(_qTmp1).premultiply(_qTmp2).premultiply(_qTmp3).normalize();

      if (this.save.easyFly && !car.flipping && Math.abs(inp.pitch) < 0.05 && rollInput === 0) {
        _eTmp.setFromQuaternion(car.quat, 'YXZ');
        _eTmp.z *= Math.exp(-2.0 * dt);
        if (!isBoosting) _eTmp.x *= Math.exp(-1.4 * dt);
        car.quat.setFromEuler(_eTmp);
      }

      car.wheelAngle += car.vel.length() * dt * 0.35;
    }

    car.pos.addScaledVector(car.vel, dt);

    // Invisible OBB hull contact: smooth single-point wheel tracking when grounded so ramps/walls drive dead-straight;
    // full 8-corner OBB clamp when airborne or flipping so nose/tail/roof never glitch through any surface
    const wasGrounded = car.grounded;
    _vUp.set(0, 1, 0).applyQuaternion(car.quat).normalize();
    _vTmp1.copy(car.pos).addScaledVector(_vUp, CAR_HITBOX.centerY);
    const hitBounce = wasGrounded ? 0 : 0.16;
    let hit = this.resolveArenaHullCollision(_vTmp1, car.vel, CAR_HITBOX.hy, true, hitBounce, _vTmp2);
    const wheelOffNormal = wasGrounded && hit && !car.flipping ? _vTmp2 : _vUp;
    car.pos.copy(_vTmp1).addScaledVector(wheelOffNormal, -CAR_HITBOX.centerY);

    if (!wasGrounded || car.flipping) {
      let cornerHit = false;
      let bestPenSq = 0;
      for (let i = 0; i < _carCorners.length; i++) {
        const c = _carCorners[i];
        _vCorner.set(c[0], c[1], c[2]).applyQuaternion(car.quat).add(car.pos);
        _vCornerOrig.copy(_vCorner);
        _vZeroVel.set(0, 0, 0);
        this.resolveArenaHullCollision(_vCorner, _vZeroVel, 0.04, true, 0, _vCornerN);
        const dx = _vCorner.x - _vCornerOrig.x;
        const dy = _vCorner.y - _vCornerOrig.y;
        const dz = _vCorner.z - _vCornerOrig.z;
        const penSq = dx * dx + dy * dy + dz * dz;
        if (penSq > 1e-6) {
          car.pos.x += dx;
          car.pos.y += dy;
          car.pos.z += dz;
          cornerHit = true;
          if (penSq > bestPenSq) {
            bestPenSq = penSq;
            _vBestN.copy(_vCornerN);
          }
        }
      }

      if (cornerHit) {
        const vn = car.vel.dot(_vBestN);
        if (vn < 0) car.vel.addScaledVector(_vBestN, -(1 + hitBounce) * vn);
        if (!hit) {
          _vTmp2.copy(_vBestN);
          if (!car.flipping) hit = true;
        }
      }
    }

    if (hit) {
      if (_vTmp2.y <= -0.92 && car.ceilingDetachCooldown > 0) {
        // Keep peeling smoothly off the flat ceiling without re-snapping
        car.grounded = false;
        car.canFlip = true;
        car.surfaceNormal.set(0, 1, 0);
        car.vel.y = Math.min(car.vel.y, -1.5);
      } else {
        car.grounded = true;
        car.surfaceNormal.copy(_vTmp2);
      }
    } else if (
      car.pos.y > 0.55 &&
      Math.abs(car.pos.x) < ARENA.halfW - ARENA.rampR - 2 &&
      Math.abs(car.pos.z) < ARENA.halfL - ARENA.rampR - 2 &&
      car.pos.y < ARENA.height - 3.5
    ) {
      car.grounded = false;
      car.ceilingTime = 0;
      car.surfaceNormal.set(0, 1, 0);
    }

    // Per-car boost pad cooldowns so another racer collecting a pad never blocks others
    if (car.padCooldowns.size > 0) {
      for (const [idx, rem] of car.padCooldowns) {
        if (rem <= dt) car.padCooldowns.delete(idx);
        else car.padCooldowns.set(idx, rem - dt);
      }
    }

    // Boost Pad Pickups (1.2x bigger pads — independent per car)
    if (this.stadium) {
      for (let i = 0; i < this.stadium.boostPads.length; i++) {
        const p = this.stadium.boostPads[i];
        if ((car.padCooldowns.get(i) ?? 0) <= 0 && car.boost < 99.5) {
          const dx = car.pos.x - p.x;
          const dz = car.pos.z - p.z;
          if (dx * dx + dz * dz < p.pickupSq && car.pos.y < 5.6) {
            car.boost = Math.min(100, car.boost + p.amount);
            car.padCooldowns.set(i, p.maxCooldown);
            if (car.isPlayer) {
              p.cooldown = p.maxCooldown;
              p.orb.visible = false;
              p.holoRingMat.opacity = 0.22;
              audioFX.pad(p.big);
            }
          }
        }
      }
    }

    // Sync car mesh, spinning wheels, and ground contact shadow
    car.mesh.group.position.copy(car.pos);
    car.mesh.group.quaternion.copy(car.quat);
    for (const w of car.mesh.wheels) {
      w.rotation.x = car.wheelAngle;
    }

    car.shadow.position.set(car.pos.x, 0.05, car.pos.z);
    const heightFade = THREE.MathUtils.clamp(1 - car.pos.y / 30, 0.12, 1);
    car.shadow.scale.setScalar(0.95 + (1 - heightFade) * 0.45);
    car.shadow.visible = car.pos.y < 32;
    _eTmp.setFromQuaternion(car.quat, 'YXZ');
    car.shadow.rotation.y = _eTmp.y;
  }

  private stepBallPhysics(dt: number, allowGoal: boolean): void {
    const mv = this.getMutatorValues();
    this.ballVel.y -= mv.grav * mv.ballGravityScale * dt;
    this.ballVel.multiplyScalar(Math.pow(0.955, dt));
    this.ballPos.addScaledVector(this.ballVel, dt);

    if (this.ballPos.y <= this.ballRadius + 0.05 && Math.abs(this.ballVel.y) < 2.2) {
      this.ballVel.x *= Math.pow(0.82, dt);
      this.ballVel.z *= Math.pow(0.82, dt);
    }

    this.resolveArenaHullCollision(this.ballPos, this.ballVel, this.ballRadius, true, mv.bounce, null);

    // Visual rolling rotation
    this.ballGroup.position.copy(this.ballPos);
    const speedXZ = Math.hypot(this.ballVel.x, this.ballVel.z);
    if (speedXZ > 0.2) {
      _vTmp1.set(this.ballVel.z, 0, -this.ballVel.x).normalize();
      this.ballGroup.rotateOnWorldAxis(_vTmp1, (speedXZ / this.ballRadius) * dt);
    }

    // Ground indicator under ball scales subtly with ball height
    this.ballIndicator.position.set(this.ballPos.x, 0.08, this.ballPos.z);
    const heightScale = THREE.MathUtils.clamp(1 + (this.ballPos.y - this.ballRadius) * 0.015, 1, 1.85);
    this.ballIndicator.scale.setScalar(this.ballRadius * heightScale);

    // Car <-> Ball collisions using the shared invisible OBB hitbox
    for (const car of this.cars) {
      _qTmp1.copy(car.quat).invert();
      _vTmp1.copy(this.ballPos).sub(car.pos).applyQuaternion(_qTmp1);
      _vTmp2.set(
        THREE.MathUtils.clamp(_vTmp1.x, -CAR_HITBOX.halfW, CAR_HITBOX.halfW),
        THREE.MathUtils.clamp(_vTmp1.y, CAR_HITBOX.minY, CAR_HITBOX.maxY),
        THREE.MathUtils.clamp(_vTmp1.z, -CAR_HITBOX.halfL, CAR_HITBOX.halfL),
      );
      _vTmp3.copy(_vTmp1).sub(_vTmp2);
      const dist = _vTmp3.length();
      if (dist < this.ballRadius) {
        if (dist > 0.001) _vTmp3.divideScalar(dist);
        else _vTmp3.set(0, 1, 0);
        // normalWorld
        _vTmp3.applyQuaternion(car.quat).normalize();
        this.ballPos.addScaledVector(_vTmp3, this.ballRadius - dist + 0.015);

        _vTmp4.copy(this.ballVel).sub(car.vel);
        const vn = _vTmp4.dot(_vTmp3);
        if (vn < 0) {
          const impactSpd = -vn;
          // Soft cushion restitution on light touches/dribbles; full power impulse on hard hits
          const tPow = THREE.MathUtils.clamp(impactSpd / 14, 0, 1);
          const restitution = 0.12 + 0.36 * tPow;
          const carryScale = THREE.MathUtils.clamp(impactSpd / 18, 0, 1) * 0.22;
          this.ballVel.addScaledVector(_vTmp3, -(1 + restitution) * vn);
          this.ballVel.addScaledVector(car.vel, carryScale);
          if (car.flipping) {
            this.ballVel.addScaledVector(_vTmp3, 15);
            if (this.save.camera.shake) this.cameraShakeMag = Math.max(this.cameraShakeMag, 0.45);
          }
          if (this.ballVel.length() > 115) this.ballVel.setLength(115);
          if (impactSpd >= 2.2 || car.flipping) {
            audioFX.hit(Math.max(4, impactSpd * 1.4));
          }
        }
      }
    }

    // Car <-> Car separation
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        const a = this.cars[i];
        const b = this.cars[j];
        _vTmp1.copy(b.pos).sub(a.pos);
        const d = _vTmp1.length();
        if (d < 4.7 && d > 0.001) {
          _vTmp1.divideScalar(d);
          const push = (4.7 - d) * 0.5;
          a.pos.addScaledVector(_vTmp1, -push);
          b.pos.addScaledVector(_vTmp1, push);
        }
      }
    }

    if (allowGoal && this.phase === 'play') {
      if (this.ballPos.z < -ARENA.halfL - 0.8 && Math.abs(this.ballPos.x) < ARENA.goalHalfW && this.ballPos.y < ARENA.goalH) {
        this.onGoalScored('blue');
      } else if (this.ballPos.z > ARENA.halfL + 0.8 && Math.abs(this.ballPos.x) < ARENA.goalHalfW && this.ballPos.y < ARENA.goalH) {
        this.onGoalScored('orange');
      }
    }
  }

  private onGoalScored(scoringTeam: 'blue' | 'orange'): void {
    audioFX.goal();
    if (this.save.camera.shake) this.cameraShakeMag = 1.45;
    if (this.mode === 'freeplay') {
      this.blueScore++;
      this.coinsEarnedThisMatch += 1;
      this.callbacks.onCoinsEarned(1);
      audioFX.coin();
      this.spawnGoalExplosion(this.ballPos, scoringTeam === 'blue' ? 0x38bdf8 : 0x34d399);
      this.showBanner('GOAL!', '+1 Coin!', '#34d399');
    } else if (scoringTeam === 'blue') {
      this.blueScore++;
      const goalReward = DIFFICULTY_REWARDS[this.diff];
      this.coinsEarnedThisMatch += goalReward;
      this.callbacks.onCoinsEarned(goalReward);
      audioFX.coin();
      this.spawnGoalExplosion(this.ballPos, 0x38bdf8);
      this.showBanner(
        'BLUE SCORES!',
        `+${goalReward} ${goalReward === 1 ? 'Coin' : 'Coins'}!`,
        '#38bdf8',
      );
    } else {
      this.orangeScore++;
      this.spawnGoalExplosion(this.ballPos, 0xf97316);
      this.showBanner('ORANGE SCORES!', 'Goal!', '#fb923c');
    }

    this.cars.forEach((c) => {
      _vTmp1.copy(c.pos).sub(this.ballPos);
      if (_vTmp1.lengthSq() > 0.01) {
        c.vel.addScaledVector(_vTmp1.normalize(), 50);
      }
      c.vel.y += 18;
    });

    this.replayScorer = scoringTeam;
    this.replayGoalSpeedKmh = Math.round(this.ballVel.length() * 1.95);
    this.replayPendingEnd = this.overtime && this.mode !== 'freeplay';
    this.phase = 'goal';
    this.phaseTimer = 1.2;
    this.emitHud();
  }

  private recordReplayFrame(): void {
    const ballSpeedKmh = Math.round(this.ballVel.length() * 1.95);
    this.replayBuffer.push({
      time: this.replayElapsed,
      ballPos: this.ballPos.clone(),
      ballQuat: this.ballGroup.quaternion.clone(),
      ballSpeedKmh,
      cars: this.cars.map((c) => ({
        pos: c.pos.clone(),
        quat: c.quat.clone(),
        flameVisible: c.mesh.flame.visible,
        wheelAngle: c.wheelAngle,
      })),
    });
    const cutoff = this.replayElapsed - 4.8;
    while (this.replayBuffer.length > 2 && this.replayBuffer[0].time < cutoff) {
      this.replayBuffer.shift();
    }
  }

  private startGoalReplay(): void {
    if (this.replayBuffer.length < 2) {
      if (this.replayPendingEnd) {
        this.hideBanner();
        this.finishMatch();
      } else {
        this.hideBanner();
        this.resetPositionsForKickoff();
      }
      return;
    }
    const endT = this.replayBuffer[this.replayBuffer.length - 1].time;
    const startT = endT - this.replayDuration;
    this.replayFrames = this.replayBuffer.filter((f) => f.time >= startT);
    if (this.replayFrames.length < 2) {
      this.replayFrames = this.replayBuffer.slice();
    }
    this.replayClock = 0;
    this.replayGraceTimer = 0.45;
    this.replayBallSpeedKmh = this.replayFrames[0].ballSpeedKmh;
    this.phase = 'replay';
    this.phaseTimer = this.replayDuration;
    this.hideBanner();
    this.applyReplayFrame(0);
    this.emitHud();
  }

  private applyReplayFrame(clockSec: number): void {
    const frames = this.replayFrames;
    if (frames.length === 0) return;
    const fStart = frames[0].time;
    const fEnd = frames[frames.length - 1].time;
    const span = Math.max(0.01, fEnd - fStart);
    const u = THREE.MathUtils.clamp(clockSec / this.replayDuration, 0, 1);
    const targetT = fStart + u * span;

    let idx = 0;
    while (idx < frames.length - 2 && frames[idx + 1].time < targetT) {
      idx++;
    }
    const a = frames[idx];
    const b = frames[Math.min(frames.length - 1, idx + 1)];
    const segSpan = Math.max(0.0001, b.time - a.time);
    const alpha = THREE.MathUtils.clamp((targetT - a.time) / segSpan, 0, 1);

    this.replayFocusPos.copy(a.ballPos).lerp(b.ballPos, alpha);
    this.ballGroup.position.copy(this.replayFocusPos);
    this.ballGroup.quaternion.copy(a.ballQuat).slerp(b.ballQuat, alpha);
    this.ballIndicator.position.set(this.replayFocusPos.x, 0.08, this.replayFocusPos.z);
    const heightScale = THREE.MathUtils.clamp(
      1 + (this.replayFocusPos.y - this.ballRadius) * 0.015,
      1,
      1.85,
    );
    this.ballIndicator.scale.setScalar(this.ballRadius * heightScale);
    this.replayBallSpeedKmh = Math.round(THREE.MathUtils.lerp(a.ballSpeedKmh, b.ballSpeedKmh, alpha));

    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      const ca = a.cars[i];
      const cb = b.cars[i];
      if (!ca || !cb) continue;
      _vTmp1.copy(ca.pos).lerp(cb.pos, alpha);
      car.mesh.group.position.copy(_vTmp1);
      car.mesh.group.quaternion.copy(ca.quat).slerp(cb.quat, alpha);
      car.mesh.flame.visible = alpha < 0.5 ? ca.flameVisible : cb.flameVisible;
      const wAng = THREE.MathUtils.lerp(ca.wheelAngle, cb.wheelAngle, alpha);
      for (const w of car.mesh.wheels) w.rotation.x = wAng;
      car.shadow.position.set(_vTmp1.x, 0.05, _vTmp1.z);
      const heightFade = THREE.MathUtils.clamp(1 - _vTmp1.y / 30, 0.12, 1);
      car.shadow.scale.setScalar(0.95 + (1 - heightFade) * 0.45);
      car.shadow.visible = _vTmp1.y < 32;
      _eTmp.setFromQuaternion(car.mesh.group.quaternion, 'YXZ');
      car.shadow.rotation.y = _eTmp.y;
    }
  }

  public skipReplay(): void {
    if (this.phase !== 'replay') return;
    if (this.replayPendingEnd) {
      this.hideBanner();
      this.finishMatch();
    } else {
      this.hideBanner();
      this.resetPositionsForKickoff();
      this.emitHud();
    }
  }

  private finishMatch(): void {
    this.active = false;
    this.phase = 'ended';
    const won = this.blueScore > this.orangeScore;
    let dropEarned: DropItem | null = null;
    if (won) {
      dropEarned = createWinDrop(this.mode, this.diff);
      this.callbacks.onDropEarned(dropEarned);
    }
    this.postMatch = {
      won,
      blueScore: this.blueScore,
      orangeScore: this.orangeScore,
      diff: this.diff,
      earned: this.coinsEarnedThisMatch,
      overtime: this.overtime,
      dropEarned,
    };
    this.emitHud();
  }

  private findClosestTrackSample(pos: THREE.Vector3, hintIdx: number, searchRadius: number): number {
    const track = this.raceTrack;
    if (!track) return 0;
    const N = track.samples.length;
    let bestIdx = hintIdx;
    let bestDistSq = Infinity;
    const count = searchRadius >= N ? N : searchRadius * 2 + 1;
    for (let k = 0; k < count; k++) {
      const idx = searchRadius >= N ? k : (hintIdx - searchRadius + k + N) % N;
      const d = track.samples[idx].pos.distanceToSquared(pos);
      if (d < bestDistSq) {
        bestDistSq = d;
        bestIdx = idx;
      }
    }
    return bestIdx;
  }

  private computeRaceBotInput(car: CarEntity): InputState {
    const track = this.raceTrack;
    if (!track) {
      return {
        throttle: 0,
        brake: 0,
        steer: 0,
        pitch: 0,
        jumpPressed: false,
        boost: false,
        drift: false,
        airRollLeft: false,
        airRollRight: false,
        ballCamToggle: false,
      };
    }
    const isTraining = this.mode === 'training';
    const isAllStar = this.diff === 'allstar';
    const diffMult = isAllStar ? 1.05 : this.diff === 'pro' ? 0.94 : 0.82;
    const N = track.samples.length;
    const targetRing = isTraining ? undefined : track.rings[car.nextRingIdx];
    const lookIdx = (car.sampleIdx + (isAllStar ? 10 : 8)) % N;
    const lookSample = track.samples[lookIdx];

    _vFwd.set(0, 0, 1).applyQuaternion(car.quat).normalize();
    _vRgt.set(1, 0, 0).applyQuaternion(car.quat).normalize();

    // Aim cleanly toward the next upcoming ring if inside/near flight zone, else follow track line
    const distToRing = targetRing ? car.pos.distanceTo(targetRing.pos) : 999;
    let chosePad = false;
    if (car.grounded && !car.inFlightZone && car.boost < (isAllStar ? 78 : 55)) {
      // Seek closest available mini boost pad ahead along the track (independent per car)
      let bestPadDistSq = 68 * 68;
      for (let i = 0; i < track.boostPads.length; i++) {
        if ((car.padCooldowns.get(i) ?? 0) > 0) continue;
        const p = track.boostPads[i];
        _vTmp4.copy(p.pos).sub(car.pos);
        const fwdP = _vTmp4.x * _vFwd.x + _vTmp4.z * _vFwd.z;
        if (fwdP < 8 || fwdP > 64) continue;
        const dSq = _vTmp4.lengthSq();
        if (dSq < bestPadDistSq) {
          bestPadDistSq = dSq;
          _vTmp3.copy(p.pos);
          _vTmp3.y += 1.0;
          chosePad = true;
        }
      }
    }

    if (!chosePad) {
      if (targetRing && (targetRing.isAerial || !car.grounded || distToRing < 95)) {
        _vTmp3.copy(targetRing.pos);
      } else {
        _vTmp3.copy(lookSample.pos);
        _vTmp3.y += 1;
      }
    }

    // In Obstacle Race training mode, aim for ramps over barriers, seek speed pads, and dodge obstacles
    if (isTraining) {
      let aimedRamp = false;
      if (car.grounded && track.ramps.length > 0) {
        let bestRampDist = 82;
        for (const r of track.ramps) {
          const idxDelta = (r.sampleIdx - car.sampleIdx + N) % N;
          if (idxDelta === 0 || idxDelta > 20) continue;
          const d = car.pos.distanceTo(r.pos);
          if (d < bestRampDist) {
            bestRampDist = d;
            _vTmp3.copy(r.pos);
            _vTmp3.y += 1.0;
            aimedRamp = true;
          }
        }
      }

      if (!aimedRamp && car.grounded && track.speedPads.length > 0 && !chosePad) {
        let bestSpDistSq = 66 * 66;
        for (let i = 0; i < track.speedPads.length; i++) {
          if ((car.speedPadCooldowns.get(i) ?? 0) > 0) continue;
          const sp = track.speedPads[i];
          const idxDelta = (sp.sampleIdx - car.sampleIdx + N) % N;
          if (idxDelta === 0 || idxDelta > 16) continue;
          const dSq = car.pos.distanceToSquared(sp.pos);
          if (dSq < bestSpDistSq) {
            bestSpDistSq = dSq;
            _vTmp3.copy(sp.pos);
            _vTmp3.y += 1.0;
          }
        }
      }

      if (!aimedRamp && track.obstacles.length > 0) {
        const carSample = track.samples[car.sampleIdx];
        let bestObsDist = 74;
        let dodgeObs: typeof track.obstacles[number] | null = null;
        for (const obs of track.obstacles) {
          const idxDelta = (obs.sampleIdx - car.sampleIdx + N) % N;
          if (idxDelta === 0 || idxDelta > 28) continue;
          const d = car.pos.distanceTo(obs.pos);
          if (d < bestObsDist && d > 2) {
            bestObsDist = d;
            dodgeObs = obs;
          }
        }
        if (dodgeObs) {
          _vTmp1.subVectors(car.pos, dodgeObs.basePos);
          const carLat = _vTmp1.dot(dodgeObs.right);
          const threatHalf = dodgeObs.halfWidth + 3.8;
          if (Math.abs(carLat - dodgeObs.currentLat) < threatHalf) {
            // Pick the wider open lane around the obstacle
            const roadHalf = carSample.halfWidth - 3.6;
            const roomRight = roadHalf - (dodgeObs.currentLat + dodgeObs.halfWidth);
            const roomLeft = dodgeObs.currentLat - dodgeObs.halfWidth - -roadHalf;
            const safeLat =
              roomRight >= roomLeft
                ? Math.min(roadHalf, dodgeObs.currentLat + dodgeObs.halfWidth + 5.6)
                : Math.max(-roadHalf, dodgeObs.currentLat - dodgeObs.halfWidth - 5.6);
            _vTmp3.copy(dodgeObs.basePos).addScaledVector(dodgeObs.right, safeLat);
            _vTmp3.y += 1;
          }
        }
      }
    }

    _vTmp4.copy(_vTmp3).sub(car.pos);
    const heightDiff = _vTmp4.y;
    const flatDist = Math.hypot(_vTmp4.x, _vTmp4.z) || 0.001;
    _vTmp4.y = 0;
    _vTmp4.divideScalar(flatDist);

    const fwdDot = _vFwd.x * _vTmp4.x + _vFwd.z * _vTmp4.z;
    const leftDot = _vRgt.x * _vTmp4.x + _vRgt.z * _vTmp4.z;
    const steer = Math.max(-1, Math.min(1, leftDot * (car.grounded ? 2.7 : 3.2)));

    // Predictive aerial pitch & roll control to thread cleanly through elevated hoops
    let pitch = 0;
    let airRollLeft = false;
    let airRollRight = false;
    if (!car.grounded) {
      const desiredAngle = Math.atan2(heightDiff - car.vel.y * 0.16, Math.max(10, flatDist));
      const curPitch = Math.asin(THREE.MathUtils.clamp(_vFwd.y, -0.98, 0.98));
      const pitchErr = desiredAngle - curPitch;
      pitch = THREE.MathUtils.clamp(-pitchErr * (isAllStar ? 2.4 : 1.7), -0.95, 0.95);
      if (_vRgt.y > 0.22) airRollLeft = true;
      else if (_vRgt.y < -0.22) airRollRight = true;
    }

    const pace = Math.min(1.0, diffMult * car.botPace);
    const boostNow =
      car.boost > 3 &&
      (car.inFlightZone ||
        !car.grounded ||
        (isAllStar ? fwdDot > 0.76 && car.boost > 6 : fwdDot > 0.85 && car.boost > 24));

    return {
      throttle: pace,
      brake: 0,
      steer,
      pitch,
      jumpPressed: false,
      boost: boostNow,
      drift: Math.abs(leftDot) > 0.62 && car.vel.length() > 36 && car.grounded,
      airRollLeft,
      airRollRight,
      ballCamToggle: false,
    };
  }

  private stepRaceCarPhysics(car: CarEntity, inp: InputState, dt: number, spawnVisualTrail: boolean): void {
    const track = this.raceTrack;
    if (!track) return;
    const mv = this.getMutatorValues();
    const N = track.samples.length;

    const isTraining = this.mode === 'training';
    if (car.dodgeCooldown > 0) car.dodgeCooldown -= dt;
    if (car.launchCooldown > 0) car.launchCooldown -= dt;
    if (car.obstacleCooldown > 0) car.obstacleCooldown -= dt;
    if (car.rampCooldown > 0) car.rampCooldown -= dt;
    if (car.speedBoostTimer > 0) car.speedBoostTimer = Math.max(0, car.speedBoostTimer - dt);
    if (car.speedPadCooldowns.size > 0) {
      for (const [idx, rem] of car.speedPadCooldowns) {
        if (rem <= dt) car.speedPadCooldowns.delete(idx);
        else car.speedPadCooldowns.set(idx, rem - dt);
      }
    }

    _vFwd.set(0, 0, 1).applyQuaternion(car.quat).normalize();
    _vUp.set(0, 1, 0).applyQuaternion(car.quat).normalize();
    _vRgt.set(1, 0, 0).applyQuaternion(car.quat).normalize();

    if (car.flipping) {
      car.flipElapsed += dt;
      const u = Math.min(1, car.flipElapsed / car.flipDuration);
      const ease = u * u * (3 - 2 * u);
      const dAng = (ease - car.flipPrevEase) * Math.PI * 2;
      car.flipPrevEase = ease;
      _qTmp1.setFromAxisAngle(car.flipLocalAxis, dAng);
      car.quat.multiply(_qTmp1).normalize();
      if (u >= 1) car.flipping = false;
    }

    // Boost economy (extra generous in Ring Race so flying feels joyful!)
    if (mv.boostMode === 'unlimited') {
      car.boost = 100;
    } else if (mv.boostMode === 'regen') {
      car.boost = Math.min(100, car.boost + 32 * dt);
    }
    const isBoosting = inp.boost && car.boost > 0.2;
    if (isBoosting) {
      if (mv.boostMode !== 'unlimited') car.boost = Math.max(0, car.boost - 15.2 * dt);
      car.mesh.flame.visible = true;
      car.mesh.flame.scale.set(1, 1, 0.8 + Math.random() * 0.45);
      if (spawnVisualTrail && Math.random() < 0.6) this.spawnBoostTrail(car);
      if (car.isPlayer && spawnVisualTrail) {
        this.boostSoundAccum += dt;
        if (this.boostSoundAccum > 0.085) {
          this.boostSoundAccum = 0;
          audioFX.boostPulse();
        }
      }
    } else {
      car.mesh.flame.visible = false;
    }

    if (car.grounded) {
      car.airTime = 0;
      const n = car.surfaceNormal;
      _vTanFwd.copy(_vFwd).addScaledVector(n, -_vFwd.dot(n));
      if (_vTanFwd.lengthSq() < 0.001) _vTanFwd.set(0, 0, 1);
      _vTanFwd.normalize();
      _vTanRgt.crossVectors(n, _vTanFwd).normalize();

      let fwdSpd = car.vel.dot(_vTanFwd);
      let latSpd = car.vel.dot(_vTanRgt);

      const speedPadBonus = car.speedBoostTimer > 0 ? 30 : 0;
      const allStarTargetSpd = (track.totalLength * RACE_LAPS) / 110;
      const baseMaxGroundSpd = car.isPlayer
        ? isBoosting
          ? 92
          : 59
        : this.diff === 'allstar'
          ? (isBoosting ? allStarTargetSpd * 1.15 : allStarTargetSpd * 0.99) * car.botPace
          : (isBoosting ? 92 : 59) * (this.diff === 'pro' ? 0.9 : 0.78) * car.botPace;
      const maxGroundSpd = baseMaxGroundSpd + speedPadBonus;
      fwdSpd += (inp.throttle * 72 - inp.brake * 52) * dt;
      if (isBoosting) fwdSpd += 68 * dt;
      if (car.speedBoostTimer > 0) fwdSpd += 42 * dt;
      if (Math.abs(inp.throttle) < 0.05 && Math.abs(inp.brake) < 0.05 && !isBoosting && car.speedBoostTimer <= 0) {
        fwdSpd *= Math.pow(0.45, dt);
      }
      fwdSpd = Math.max(-28, Math.min(maxGroundSpd, fwdSpd));

      const latGrip = inp.drift ? 2.8 : 13.5;
      latSpd *= Math.exp(-latGrip * dt);

      if (inp.drift && Math.abs(latSpd) > 8 && spawnVisualTrail && Math.random() < 0.45) {
        this.spawnDriftSmoke(car);
      }

      car.vel.copy(_vTanFwd).multiplyScalar(fwdSpd).addScaledVector(_vTanRgt, latSpd);

      const speedFactor = Math.min(1, Math.abs(fwdSpd) / 14);
      const revSign = fwdSpd >= -1 ? 1 : -1;
      const turnRate = (inp.drift ? 3.9 : 2.35) * speedFactor * revSign;
      _qTmp1.setFromAxisAngle(n, inp.steer * turnRate * dt);
      car.quat.premultiply(_qTmp1).normalize();

      _vUp.set(0, 1, 0).applyQuaternion(car.quat).normalize();
      _qTmp2.setFromUnitVectors(_vUp, n);
      _qTmp3.copy(_qTmp2).multiply(car.quat).normalize();
      car.quat.slerp(_qTmp3, 1 - Math.exp(-18 * dt));

      if (inp.jumpPressed && !isTraining) {
        car.vel.addScaledVector(n, 24);
        car.pos.addScaledVector(n, 0.7);
        car.grounded = false;
        car.canFlip = true;
        car.airTime = 0.01;
        inp.jumpPressed = false;
        if (car.isPlayer) audioFX.jump();
      } else if (isTraining) {
        inp.jumpPressed = false;
      }
      car.wheelAngle += fwdSpd * dt * 0.85;
    } else {
      // Smooth buoyant flying through aerial ring sections (ballistic jump arc only in Obstacle Race!)
      car.airTime += dt;
      let g = mv.grav * 0.96;
      if (isBoosting && !isTraining) {
        g = mv.grav * (car.inFlightZone ? 0.56 : 0.68);
        car.vel.y += (car.inFlightZone ? 11 : 8) * dt;
      }
      car.vel.y -= g * dt;

      if (isBoosting && !isTraining) car.vel.addScaledVector(_vFwd, (car.inFlightZone ? 54 : 74) * dt);
      const baseAirCap = (car.inFlightZone ? 92 : 104) + (car.speedBoostTimer > 0 ? 22 : 0);
      const allStarAirFloor =
        !car.isPlayer && this.diff === 'allstar' ? ((track.totalLength * RACE_LAPS) / 110) * 1.06 * car.botPace : 0;
      const airCap = Math.max(baseAirCap, allStarAirFloor);
      if (car.vel.length() > airCap) car.vel.setLength(airCap);

      if (isTraining) {
        inp.jumpPressed = false;
      } else if (inp.jumpPressed && car.canFlip && car.airTime < 1.8 && car.dodgeCooldown <= 0) {
        car.canFlip = false;
        car.dodgeCooldown = 0.45;
        inp.jumpPressed = false;
        if (car.isPlayer && this.camInit) {
          _vTmp1.copy(this.camHeading);
        } else {
          _vTmp1.set(_vFwd.x, 0, _vFwd.z);
          if (_vTmp1.lengthSq() < 0.01) _vTmp1.set(0, 0, 1);
          _vTmp1.normalize();
        }
        _vTmp2.set(_vTmp1.z, 0, -_vTmp1.x);
        const arSide = (inp.airRollLeft ? 1 : 0) - (inp.airRollRight ? 1 : 0);
        const oppositeSteerRoll =
          (inp.airRollLeft && inp.steer < -0.15) || (inp.airRollRight && inp.steer > 0.15);
        const flipSide = oppositeSteerRoll
          ? inp.steer
          : THREE.MathUtils.clamp(inp.steer + arSide, -1, 1);
        const hasDir = Math.abs(inp.pitch) > 0.2 || Math.abs(flipSide) > 0.2;
        if (hasDir) {
          _vTmp3
            .set(0, 0, 0)
            .addScaledVector(_vTmp1, inp.pitch)
            .addScaledVector(_vTmp2, flipSide);
          if (_vTmp3.lengthSq() > 0.01) _vTmp3.normalize();
          car.vel.addScaledVector(_vTmp3, 25);
          car.vel.y = Math.max(car.vel.y * 0.4 + 5, 5);
          car.flipLocalAxis.set(inp.pitch, 0, -flipSide).normalize();
          car.flipElapsed = 0;
          car.flipPrevEase = 0;
          car.flipping = true;
        } else {
          car.vel.y += 20;
        }
        if (car.isPlayer) audioFX.flip();
      }

      let rollInput = 0;
      if (inp.airRollLeft) rollInput -= 1;
      if (inp.airRollRight) rollInput += 1;
      let yawInput = inp.steer;
      let rollRate = 4.4;
      if (inp.airRollLeft && inp.steer < -0.05) {
        rollInput = -1;
        rollRate = 5.2;
        yawInput = inp.steer * 0.9;
      } else if (inp.airRollRight && inp.steer > 0.05) {
        rollInput = 1;
        rollRate = 5.2;
        yawInput = inp.steer * 0.9;
      } else if (inp.drift && Math.abs(inp.steer) > 0.05) {
        rollInput = -inp.steer;
        yawInput = 0;
      }
      _qTmp1.setFromAxisAngle(_vUp, yawInput * 2.8 * dt);
      _qTmp2.setFromAxisAngle(_vRgt, inp.pitch * 3.0 * dt);
      _qTmp3.setFromAxisAngle(_vFwd, rollInput * rollRate * dt);
      car.quat.premultiply(_qTmp1).premultiply(_qTmp2).premultiply(_qTmp3).normalize();

      if (!car.flipping && Math.abs(inp.pitch) < 0.05 && rollInput === 0) {
        _eTmp.setFromQuaternion(car.quat, 'YXZ');
        _eTmp.z *= Math.exp(-2.6 * dt);
        if (!isBoosting) _eTmp.x *= Math.exp(-1.5 * dt);
        car.quat.setFromEuler(_eTmp);
      }
      car.wheelAngle += car.vel.length() * dt * 0.35;
    }

    car.pos.addScaledVector(car.vel, dt);

    // Track surface snapping, guardrails, launch pads & flight gap transitions
    const prevIdx = car.sampleIdx;
    const nearestIdx = this.findClosestTrackSample(car.pos, prevIdx, 20);
    car.sampleIdx = nearestIdx;
    const sample = track.samples[nearestIdx];
    car.inFlightZone = !isTraining && (sample.isGap || sample.isLaunchPad);

    // Track halfway point so every forward finish-line crossing counts cleanly (even if final ring wrapped nextRingIdx to 0)
    if (nearestIdx > N * 0.42 && nearestIdx < N * 0.72) {
      car.lapHalfway = true;
    }

    // Detect lap wrap across Start/Finish line
    if (prevIdx > N * 0.78 && nearestIdx < N * 0.22 && car.lapHalfway) {
      car.lap += 1;
      car.lapHalfway = false;
      car.nextRingIdx = 0;
      if (isTraining) {
        if (car.isPlayer) {
          audioFX.beep(true);
          this.showBanner(`LAP ${car.lap + 1}`, 'Keep dodging!', '#38bdf8', 1100);
        }
      } else {
        if (car.isPlayer) {
          if (car.lap < RACE_LAPS) {
            audioFX.beep(true);
            this.showBanner(`LAP ${car.lap + 1} / ${RACE_LAPS}`, car.lap === RACE_LAPS - 1 ? 'Final Lap!' : '', '#38bdf8', 1300);
          }
        }
        if (car.lap >= RACE_LAPS && car.finishTime === null) {
          car.finishTime = this.raceElapsed;
          if (car.isPlayer) {
            this.finishRace();
          }
        }
      }
    }

    car.totalProgress = car.lap * track.totalLength + sample.dist;

    // Smooth launch ramp assistance (Ring Race only)
    if (!isTraining && sample.isLaunchPad) {
      if (car.launchCooldown <= 0 && car.boost < 40) {
        car.boost = 40;
      }
      const nextS = track.samples[(nearestIdx + 1) % N];
      if (nextS.isGap && car.launchCooldown <= 0) {
        car.launchCooldown = 1.4;
        car.vel.y = Math.max(car.vel.y, 26);
        const curSpd = Math.hypot(car.vel.x, car.vel.z);
        const rampCap = car.isPlayer ? 64 : this.diff === 'allstar' ? 76 : 62;
        if (curSpd > rampCap) {
          const damp = rampCap / curSpd;
          car.vel.x *= damp;
          car.vel.z *= damp;
        }
        car.grounded = false;
        car.canFlip = true;
        if (car.isPlayer) audioFX.pad(true);
      }
    }

    if (!sample.isGap) {
      const suppUp = this.getCarHitboxSupport(car, sample.up);
      const suppRight = this.getCarHitboxSupport(car, sample.right);
      // Recompute world up after getCarHitboxSupport touched _vUp (it matches car's up axis)
      _vTmp1.copy(car.pos).addScaledVector(_vUp, CAR_HITBOX.centerY).sub(sample.pos);
      const lat = _vTmp1.dot(sample.right);
      const bottomH = _vTmp1.dot(sample.up) - suppUp;

      if (Math.abs(lat) <= sample.halfWidth + 2.5 && bottomH <= 0.15 && bottomH >= -10) {
        const vn = car.vel.dot(sample.up);
        if (bottomH < 0) {
          car.pos.addScaledVector(sample.up, -bottomH);
          if (vn < 0) car.vel.addScaledVector(sample.up, -vn);
        } else if (vn <= 14 && !car.flipping) {
          car.pos.addScaledVector(sample.up, -bottomH);
          if (vn < 0) car.vel.addScaledVector(sample.up, -vn);
        }
        if (!car.flipping && vn <= 14) {
          car.grounded = true;
          car.surfaceNormal.copy(sample.up);
        }
      } else if (bottomH > 1.0) {
        car.grounded = false;
      }

      // Soft guardrails along solid road deck respecting invisible box width
      const wallLim = Math.max(2, sample.halfWidth - Math.max(1.6, suppRight));
      if (bottomH < 5.5 && bottomH > -6 && Math.abs(lat) > wallLim) {
        const sign = Math.sign(lat);
        car.pos.addScaledVector(sample.right, sign * wallLim - lat);
        const vLat = car.vel.dot(sample.right);
        if (vLat * sign > 0) {
          car.vel.addScaledVector(sample.right, -vLat * 1.15);
        }
      }
    } else {
      // Open sky gap — car stays airborne through aerial rings with gentle anti-stall floor
      car.grounded = false;
      if (car.boost < 28) car.boost += 12 * dt;
    }

    // Per-car mini boost pad cooldowns so another racer collecting a pad never blocks others
    if (car.padCooldowns.size > 0) {
      for (const [idx, rem] of car.padCooldowns) {
        if (rem <= dt) car.padCooldowns.delete(idx);
        else car.padCooldowns.set(idx, rem - dt);
      }
    }

    // Collectible mini boost pads along the track (independent per car)
    if (!sample.isGap) {
      for (let i = 0; i < track.boostPads.length; i++) {
        if ((car.padCooldowns.get(i) ?? 0) > 0) continue;
        const p = track.boostPads[i];
        if (car.pos.distanceToSquared(p.pos) <= 34) {
          car.boost = Math.min(100, car.boost + p.amount);
          car.padCooldowns.set(i, 4.5);
          if (car.isPlayer) {
            p.cooldown = 4.5;
            p.orb.visible = false;
            audioFX.pad(false);
            this.spawnGoalExplosion(p.orb.position, 0xfbbf24);
          }
        }
      }
    }

    // Ring checkpoint detection (Ring Race only)
    if (!isTraining) {
      const targetRing = track.rings[car.nextRingIdx];
      if (targetRing) {
        const distSq = car.pos.distanceToSquared(targetRing.pos);
        const hitRadSq = targetRing.radius * targetRing.radius;
        // Advance if car passes through ring OR if car safely clears past the landing deck after a ring
        const idxDelta = (nearestIdx - targetRing.sampleIdx + N) % N;
        const passedWayBeyond = !targetRing.isAerial && idxDelta > 10 && idxDelta < 45;
        const clearedAerialGap = targetRing.isAerial && idxDelta > 18 && idxDelta < 50 && !sample.isGap;

        if (distSq <= hitRadSq) {
          car.ringsHit++;
          car.nextRingIdx = (car.nextRingIdx + 1) % track.rings.length;
          car.boost = Math.min(100, car.boost + 10);
          if (car.isPlayer) {
            audioFX.pad(targetRing.isAerial);
            this.spawnGoalExplosion(targetRing.pos, targetRing.isAerial ? 0xffd700 : 0x34d399);
            if (targetRing.isAerial) {
              this.ringBurstAccum += dt;
              if (this.save.camera.shake) this.cameraShakeMag = Math.max(this.cameraShakeMag, 0.25);
            }
          }
        } else if (passedWayBeyond || clearedAerialGap) {
          car.nextRingIdx = (car.nextRingIdx + 1) % track.rings.length;
        }
      }
    }

    // Cyan chevron Speed Boost Pads (make cars genuinely faster with temporary top-speed surge!)
    if (isTraining && track.speedPads.length > 0 && !sample.isGap) {
      for (let i = 0; i < track.speedPads.length; i++) {
        if ((car.speedPadCooldowns.get(i) ?? 0) > 0) continue;
        const sp = track.speedPads[i];
        _vTmp1.subVectors(car.pos, sp.pos);
        if (_vTmp1.lengthSq() > (sp.halfLength + 4) * (sp.halfLength + 4)) continue;
        const fwdDelta = _vTmp1.dot(sp.tangent);
        const latDelta = _vTmp1.dot(sp.right);
        const relY = _vTmp1.dot(sp.up);
        if (Math.abs(fwdDelta) <= sp.halfLength + 1.8 && Math.abs(latDelta) <= sp.halfWidth + 1.5 && relY < 3.0) {
          car.speedPadCooldowns.set(i, 1.5);
          car.speedBoostTimer = Math.max(car.speedBoostTimer, 1.45);
          car.boost = Math.min(100, car.boost + 12);
          car.vel.addScaledVector(sp.tangent, 26);
          const spCap = 114;
          if (car.vel.length() > spCap) car.vel.setLength(spCap);
          if (car.isPlayer) {
            audioFX.pad(true);
            this.spawnGoalExplosion(sp.pos, 0x00f5ff);
            if (this.save.camera.shake) this.cameraShakeMag = Math.max(this.cameraShakeMag, 0.22);
          }
          break;
        }
      }
    }

    // Amber Jump Ramps to vault cleanly over barriers (Obstacle Race training mode)
    if (isTraining && car.rampCooldown <= 0 && track.ramps.length > 0 && !sample.isGap) {
      for (const r of track.ramps) {
        _vTmp1.subVectors(car.pos, r.pos);
        if (_vTmp1.lengthSq() > (r.halfLength + 5) * (r.halfLength + 5)) continue;
        const fwdDelta = _vTmp1.dot(r.tangent);
        const latDelta = _vTmp1.dot(r.right);
        const relY = _vTmp1.dot(r.up);
        if (Math.abs(latDelta) <= r.halfWidth + 1.3 && Math.abs(fwdDelta) <= r.halfLength + 1.5 && relY < r.height + 2.2) {
          if (fwdDelta >= -1.2) {
            car.rampCooldown = 0.7;
            car.grounded = false;
            car.pos.addScaledVector(r.up, 1.5);
            car.vel.y = Math.max(car.vel.y, 28);
            car.vel.addScaledVector(r.tangent, 10);
            if (car.isPlayer) {
              audioFX.jump();
              this.spawnGoalExplosion(r.pos, 0xfbbf24);
            }
            break;
          }
        }
      }
    }

    // Dodge obstacle collision check (Obstacle Race training mode — allows jumping right OVER obstacles!)
    if (isTraining && car.obstacleCooldown <= 0 && track.obstacles.length > 0) {
      for (const obs of track.obstacles) {
        _vTmp1.subVectors(car.pos, obs.pos);
        if (_vTmp1.lengthSq() > (obs.halfWidth + 4.5) * (obs.halfWidth + 4.5)) continue;
        const fwdDelta = _vTmp1.dot(obs.tangent);
        const latDelta = _vTmp1.dot(obs.right);
        const carRelY = _vTmp1.dot(obs.up);
        if (carRelY > obs.height * 0.85) continue; // vaulted cleanly over obstacle off a ramp!
        if (Math.abs(fwdDelta) < obs.depth * 0.5 + 2.35 && Math.abs(latDelta) < obs.halfWidth + 1.55) {
          car.obstacleCooldown = 0.55;
          car.vel.multiplyScalar(0.38);
          car.vel.addScaledVector(obs.tangent, fwdDelta >= 0 ? 10 : -14);
          car.pos.addScaledVector(obs.tangent, fwdDelta >= 0 ? 1.8 : -2.6);
          if (car.isPlayer) {
            this.playerObstaclesHit += 1;
            audioFX.hit(0.9);
            this.spawnGoalExplosion(obs.pos, 0xff4500);
            if (this.save.camera.shake) this.cameraShakeMag = Math.max(this.cameraShakeMag, 0.55);
          }
          break;
        }
      }
    }

    // Safe fall recovery — respawn upright on nearest deck just behind the car
    if (car.pos.y < sample.pos.y - 44) {
      let safeIdx = nearestIdx;
      for (let step = 0; step < 30; step++) {
        const probe = (nearestIdx - step + N) % N;
        if (!track.samples[probe].isGap) {
          safeIdx = probe;
          break;
        }
      }
      const rs = track.samples[safeIdx];
      car.pos.copy(rs.pos);
      car.pos.y += 1.0;
      car.vel.copy(rs.tangent).multiplyScalar(18);
      const lookM = new THREE.Matrix4().lookAt(car.pos.clone().add(rs.tangent), car.pos, rs.up);
      car.quat.setFromRotationMatrix(lookM);
      car.surfaceNormal.copy(rs.up);
      car.grounded = true;
      car.boost = Math.max(car.boost, 85);
      if (car.isPlayer) {
        this.showBanner('RESET TO TRACK', '', '#fbbf24', 800);
      }
    }

    // Sync mesh & contact shadow
    car.mesh.group.position.copy(car.pos);
    car.mesh.group.quaternion.copy(car.quat);
    for (const w of car.mesh.wheels) {
      w.rotation.x = car.wheelAngle;
    }
    if (!sample.isGap) {
      car.shadow.position.set(car.pos.x, sample.pos.y + 0.09, car.pos.z);
      car.shadow.visible = Math.abs(car.pos.y - sample.pos.y) < 30;
      _eTmp.setFromQuaternion(car.quat, 'YXZ');
      car.shadow.rotation.y = _eTmp.y;
    } else {
      car.shadow.visible = false;
    }
  }

  private updateRaceRingVisuals(): void {
    const track = this.raceTrack;
    const player = this.cars[0];
    if (!track || !player) return;
    const activeIdx = player.nextRingIdx;
    const nextIdx = (activeIdx + 1) % track.rings.length;

    for (let i = 0; i < track.rings.length; i++) {
      const r = track.rings[i];
      if (i === activeIdx) {
        r.torusMat.color.setHex(0x34d399);
        r.torusMat.emissive.setHex(0x10b981);
        r.torusMat.emissiveIntensity = 1.25;
        r.torusMat.opacity = 1.0;
        r.beacon.visible = true;
      } else if (i === nextIdx) {
        r.torusMat.color.setHex(r.baseColor);
        r.torusMat.emissive.setHex(r.baseColor);
        r.torusMat.emissiveIntensity = 0.95;
        r.torusMat.opacity = 0.9;
        r.beacon.visible = false;
      } else {
        r.torusMat.color.setHex(r.baseColor);
        r.torusMat.emissive.setHex(r.baseColor);
        r.torusMat.emissiveIntensity = r.isAerial ? 0.65 : 0.35;
        r.torusMat.opacity = r.isAerial ? 0.8 : 0.55;
        r.beacon.visible = false;
      }
    }
  }

  private updateRaceBoostPads(dt: number): void {
    const track = this.raceTrack;
    if (!track) return;
    const t = performance.now() * 0.004;
    for (const p of track.boostPads) {
      if (p.cooldown > 0) {
        p.cooldown -= dt;
        if (p.cooldown <= 0) {
          p.cooldown = 0;
          p.orb.visible = true;
        }
      }
      if (p.orb.visible) {
        p.orb.rotation.y += 2.6 * dt;
        p.orb.position.y = p.baseY + Math.sin(t + p.pos.x * 0.1) * 0.35;
      }
    }
  }

  private updateRaceObstacles(dt: number): void {
    const track = this.raceTrack;
    if (!track || track.obstacles.length === 0) return;
    void dt;
    const t = performance.now() * 0.001;
    for (const obs of track.obstacles) {
      if (obs.kind !== 'sweeper' || obs.sweepAmp <= 0) continue;
      const lat = obs.baseLat + Math.sin(t * obs.sweepSpeed + obs.phase) * obs.sweepAmp;
      obs.currentLat = lat;
      obs.pos.copy(obs.basePos).addScaledVector(obs.right, lat);
      obs.mesh.position.copy(obs.pos);
    }
  }

  private getRaceStandings(): RaceRacerStanding[] {
    const sorted = [...this.cars].sort((a, b) => {
      if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
      if (a.finishTime !== null) return -1;
      if (b.finishTime !== null) return 1;
      return b.totalProgress - a.totalProgress;
    });
    return sorted.map((c, idx) => ({
      id: c.id,
      name: c.name,
      isPlayer: c.isPlayer,
      place: idx + 1,
      color: c.paintCss,
      finishTime: c.finishTime,
    }));
  }

  private finishRace(): void {
    const track = this.raceTrack;
    const player = this.cars[0];
    if (!track || !player) return;

    this.active = false;
    this.phase = 'ended';
    const standings = this.getRaceStandings();
    const playerStanding = standings.find((s) => s.isPlayer);
    const place = playerStanding?.place ?? 4;
    const rewardTable = RACE_PLACE_REWARDS_BY_DIFF[this.diff] ?? RACE_PLACE_REWARDS;
    const earned = rewardTable[place] ?? rewardTable[4];

    this.callbacks.onCoinsEarned(earned);
    let dropEarned: DropItem | null = null;
    if (place === 1) {
      dropEarned = createWinDrop('race', this.diff);
      this.callbacks.onDropEarned(dropEarned);
    }
    audioFX.coin();

    this.postMatch = {
      won: place === 1,
      blueScore: 0,
      orangeScore: 0,
      diff: this.diff,
      earned,
      overtime: false,
      isRace: true,
      raceTrackId: this.raceTrackId,
      racePlace: place,
      raceTime: this.raceElapsed,
      ringsHit: player.ringsHit,
      ringsTotal: track.rings.length * RACE_LAPS,
      standings,
      dropEarned,
    };
    this.emitHud();
  }

  private finishTraining(): void {
    const track = this.raceTrack;
    const player = this.cars[0];
    if (!track || !player) return;

    this.active = false;
    this.phase = 'ended';
    const standings = this.getRaceStandings();
    const playerStanding = standings.find((s) => s.isPlayer);
    const place = playerStanding?.place ?? standings.length;
    const earned = place === 1 ? (TRAINING_WIN_REWARDS[this.diff] ?? 3) : 0;

    let dropEarned: DropItem | null = null;
    if (earned > 0) {
      this.callbacks.onCoinsEarned(earned);
      audioFX.coin();
    } else {
      audioFX.beep(false);
    }
    if (place === 1) {
      dropEarned = createWinDrop('training', this.diff);
      this.callbacks.onDropEarned(dropEarned);
    }

    this.postMatch = {
      won: place === 1,
      blueScore: 0,
      orangeScore: 0,
      diff: this.diff,
      earned,
      overtime: false,
      isRace: true,
      isTraining: true,
      raceTrackId: this.raceTrackId,
      racePlace: place,
      raceTime: TRAINING_DURATION_SEC,
      obstaclesHit: this.playerObstaclesHit,
      standings,
      dropEarned,
    };
    this.emitHud();
  }

  private showBanner(big: string, sub: string, color: string, autoHideMs?: number): void {
    if (this.bannerTimeoutId !== null) {
      window.clearTimeout(this.bannerTimeoutId);
      this.bannerTimeoutId = null;
    }
    this.banner = { visible: true, big, sub, color };
    if (autoHideMs) {
      this.bannerTimeoutId = window.setTimeout(() => {
        if (this.phase === 'play') {
          this.hideBanner();
        }
      }, autoHideMs);
    }
  }

  private hideBanner(): void {
    if (this.bannerTimeoutId !== null) {
      window.clearTimeout(this.bannerTimeoutId);
      this.bannerTimeoutId = null;
    }
    this.banner = { visible: false, big: '', sub: '', color: '#ffffff' };
  }

  private updateCamera(dt: number): void {
    const player = this.cars[0];
    if (!player) {
      const t = performance.now() * 0.0002;
      if ((this.mode === 'race' || this.mode === 'training') && this.raceTrack) {
        this.camera.position.set(120 + Math.cos(t) * 460, 170, 80 + Math.sin(t) * 520);
        this.camera.lookAt(120, 26, 60);
      } else {
        this.camera.position.set(Math.cos(t) * 140, 72, Math.sin(t) * 206);
        this.camera.lookAt(0, 8, 0);
      }
      return;
    }

    // Dramatic inside-arena broadcast camera during 3-second goal replay
    if (this.phase === 'replay') {
      const progress = THREE.MathUtils.clamp(this.replayClock / this.replayDuration, 0, 1);
      const zSide = this.replayScorer === 'blue' ? 1 : -1;
      const angle = (progress - 0.5) * 0.72;
      const dist = 56;
      _vDesiredCam.set(
        THREE.MathUtils.clamp(this.replayFocusPos.x + Math.sin(angle) * dist, -ARENA.halfW + 10, ARENA.halfW - 10),
        THREE.MathUtils.clamp(Math.max(14, this.replayFocusPos.y + 12), 10, ARENA.height - 10),
        THREE.MathUtils.clamp(this.replayFocusPos.z + zSide * Math.cos(angle) * dist, -ARENA.halfL + 10, ARENA.halfL - 10),
      );
      this.camera.position.lerp(_vDesiredCam, 1 - Math.exp(-7 * dt));
      this.camLookPos.lerp(this.replayFocusPos, 1 - Math.exp(-10 * dt));
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.camLookPos);
      return;
    }

    const cfg = this.save.camera;
    // Slight dynamic FOV widening at high speed for visceral feel
    const speedRatio = THREE.MathUtils.clamp((player.vel.length() - 36) / 54, 0, 1);
    const targetFov = cfg.fov + speedRatio * 9;
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Keep a rock-steady horizontal heading so air-rolling or flipping never spins the camera!
    const hSpd = Math.hypot(player.vel.x, player.vel.z);
    if (!this.camInit) {
      _vFwd.set(0, 0, 1).applyQuaternion(player.quat);
      _vFwd.y = 0;
      if (_vFwd.lengthSq() > 0.001) {
        this.camHeading.copy(_vFwd.normalize());
      } else {
        this.camHeading.set(0, 0, -1);
      }
    } else if (player.grounded) {
      _vFwd.set(0, 0, 1).applyQuaternion(player.quat);
      _vFwd.y = 0;
      if (_vFwd.lengthSq() > 0.02) {
        _vFwd.normalize();
        const align = 1 - Math.exp(-12 * dt);
        this.camHeading.lerp(_vFwd, align).normalize();
      }
    } else if (hSpd > 12) {
      // Airborne / air-rolling: stay straight along horizontal flight velocity instead of car body spin
      _vFwd.set(player.vel.x / hSpd, 0, player.vel.z / hSpd);
      if (this.camHeading.dot(_vFwd) > 0.2) {
        const align = 1 - Math.exp(-4.5 * dt);
        this.camHeading.lerp(_vFwd, align).normalize();
      }
    }

    const isRace = this.mode === 'race' || this.mode === 'training';
    if (!isRace && this.ballCam) {
      _vLookTarget.copy(this.ballPos);
      _vDirCarToTarget.copy(this.ballPos).sub(player.pos);
      _vDirCarToTarget.y = 0;
      if (_vDirCarToTarget.lengthSq() < 1) {
        _vDirCarToTarget.copy(this.camHeading);
      } else {
        _vDirCarToTarget.normalize();
      }
    } else {
      _vDirCarToTarget.copy(this.camHeading);
      _vLookTarget.copy(player.pos).addScaledVector(_vDirCarToTarget, isRace ? 26 : 20);
      _vLookTarget.y += isRace ? 4.2 : 2.5;
    }

    const pitchRad = THREE.MathUtils.degToRad(cfg.angle);
    _vDesiredCam
      .copy(player.pos)
      .addScaledVector(_vDirCarToTarget, -cfg.distance * (isRace ? 1.15 : 1));
    _vDesiredCam.y += cfg.height * (isRace ? 1.18 : 1) - Math.sin(pitchRad) * 3.5;

    if (!isRace) {
      _vDesiredCam.x = THREE.MathUtils.clamp(_vDesiredCam.x, -ARENA.halfW + 3, ARENA.halfW - 3);
      _vDesiredCam.z = THREE.MathUtils.clamp(_vDesiredCam.z, -ARENA.halfL + 3, ARENA.halfL - 3);
      _vDesiredCam.y = THREE.MathUtils.clamp(_vDesiredCam.y, 2.2, ARENA.height - 2.5);
    }

    const posRate = 1 - Math.exp(-(6 + cfg.stiffness * 22) * dt);
    const lookRate = 1 - Math.exp(-(8 + cfg.swivel * 16) * dt);

    if (!this.camInit) {
      this.camera.position.copy(_vDesiredCam);
      this.camLookPos.copy(_vLookTarget);
      this.camInit = true;
    } else {
      this.camera.position.lerp(_vDesiredCam, posRate);
      this.camLookPos.lerp(_vLookTarget, lookRate);
    }

    if (this.cameraShakeMag > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShakeMag;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShakeMag;
      this.cameraShakeMag *= Math.exp(-6 * dt);
    } else {
      this.cameraShakeMag = 0;
    }

    _vFinalLook.copy(this.camLookPos);
    this.camera.up.set(0, 1, 0);
    _vFinalLook.y += Math.tan(pitchRad) * cfg.distance * 0.45 + 1.8;
    this.camera.lookAt(_vFinalLook);
  }

  private emitHud(): void {
    const player = this.cars[0];
    const speedKmh = player ? Math.round(player.vel.length() * 1.95) : 0;
    const isRace = this.mode === 'race';
    const isTraining = this.mode === 'training';
    const isTrack = isRace || isTraining;
    let racePlace = 1;
    if (isTrack && player) {
      const st = this.getRaceStandings();
      racePlace = st.find((s) => s.isPlayer)?.place ?? 1;
    }

    this.callbacks.onHudUpdate({
      active: this.active,
      paused: this.paused,
      phase: this.phase,
      blueScore: this.blueScore,
      orangeScore: this.orangeScore,
      timeLeft: isTraining ? this.timeLeft : isRace ? this.raceElapsed : this.timeLeft,
      overtime: this.overtime,
      boost: player ? Math.round(player.boost) : 0,
      speedKmh,
      supersonic: player ? player.vel.length() > 64 : false,
      grounded: player ? player.grounded : true,
      flipReady: player ? player.canFlip && player.airTime < 1.8 : true,
      flipTimeLeft: player
        ? player.grounded
          ? 1.8
          : player.canFlip
            ? Math.max(0, 1.8 - player.airTime)
            : 0
        : 1.8,
      flipMaxTime: 1.8,
      ballCam: this.ballCam,
      mode: this.mode,
      diff: this.diff,
      mapId: this.mapId,
      raceTrackId: this.raceTrackId,
      racePlace,
      raceLap: player ? (isTraining ? player.lap + 1 : Math.min(RACE_LAPS, player.lap + 1)) : 1,
      raceTotalLaps: RACE_LAPS,
      raceRingIndex: player ? player.nextRingIdx + 1 : 1,
      raceRingsPerLap: this.raceTrack ? this.raceTrack.rings.length : 1,
      raceRingsHit: player ? player.ringsHit : 0,
      raceInFlightZone: player ? player.inFlightZone : false,
      trainingObstaclesHit: this.playerObstaclesHit,
      padConnected: this.padConnected,
      padName: this.padShortName,
      padFullName: this.padFullName,
      replayBallSpeedKmh: this.replayBallSpeedKmh,
      replayGoalSpeedKmh: this.replayGoalSpeedKmh,
      replayTimeLeft: this.phase === 'replay' ? Math.max(0, this.replayDuration - this.replayClock) : 0,
      replayScorer: this.replayScorer,
      banner: { ...this.banner },
      postMatch: this.postMatch ? { ...this.postMatch } : null,
    });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.loop(performance.now()), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame((t) => this.loop(t));
    }
  }

  private loop(now: number): void {
    if (this.disposed) return;
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    // Ambient weather/environment particles (snow, rising embers, floating spores, static stars)
    const amb = this.stadium?.ambientParticles ?? this.raceTrack?.ambientParticles;
    const driftY = this.raceTrack ? this.raceTrack.particleDriftY : -10;
    if (amb && driftY !== 0) {
      const attr = amb.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] += driftY * rawDt;
        if (driftY < 0 && arr[i + 1] < -20) arr[i + 1] = 140;
        else if (driftY > 0 && arr[i + 1] > 165) arr[i + 1] = -20;
      }
      attr.needsUpdate = true;
    }

    // Subtle rotation on the active ring beacon
    if (this.raceTrack) {
      for (const r of this.raceTrack.rings) {
        if (r.beacon.visible) {
          r.beacon.rotation.y += 3.2 * rawDt;
        }
      }
    }

    // Animate boost pads
    if (this.stadium) {
      for (const p of this.stadium.boostPads) {
        if (p.cooldown > 0) {
          p.cooldown -= rawDt;
          if (p.cooldown <= 0) {
            p.orb.visible = true;
            p.holoRingMat.opacity = 1;
          }
        } else {
          p.orb.rotation.y += 2.3 * rawDt;
          if (p.orb.children[1]) p.orb.children[1].rotation.z += 2.0 * rawDt;
        }
      }
    }

    // Update particles (goal/ring explosions & boost puffs)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= rawDt;
      p.vel.y -= p.gravity * rawDt;
      p.mesh.position.addScaledVector(p.vel, rawDt);
      const frac = Math.max(0, p.life / p.maxLife);
      p.mesh.scale.setScalar(Math.max(0.01, p.startScale * frac));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = frac * 0.85;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }

    if (this.active && !this.paused) {
      const mv = this.getMutatorValues();
      const simDt = rawDt * mv.speedScale;
      const playerInp = this.readPlayerInput();

      const isTrack = this.mode === 'race' || this.mode === 'training';
      if (playerInp.ballCamToggle && !isTrack) {
        this.ballCam = !this.ballCam;
      }

      if (this.phase === 'kickoff') {
        this.phaseTimer -= rawDt;
        const sec = Math.ceil(this.phaseTimer);
        if (sec !== this.lastCountdownNum && sec >= 1) {
          this.lastCountdownNum = sec;
          audioFX.beep(false);
        }
        if (this.phaseTimer > 0) {
          this.showBanner(
            String(Math.max(1, sec)),
            this.mode === 'training'
              ? `Dodge obstacles · 1st wins ${TRAINING_WIN_REWARDS[this.diff] ?? 3} Coins!`
              : this.mode === 'race'
                ? 'Fly through glowing rings!'
                : 'Kickoff',
            '#fbbf24',
          );
        } else {
          this.phase = 'play';
          this.lastCountdownNum = -1;
          audioFX.beep(true);
          this.showBanner('GO!', '', '#34d399', 650);
        }
      } else if (this.phase === 'play' || this.phase === 'goal') {
        if (this.mode === 'race' || this.mode === 'training') {
          if (this.mode === 'training') {
            this.timeLeft -= rawDt;
            this.updateRaceObstacles(rawDt);
          } else {
            this.raceElapsed += rawDt;
          }
          const SUBSTEPS = simDt > 0.02 ? 3 : 2;
          const subDt = simDt / SUBSTEPS;
          const pInpStep: InputState = { ...playerInp };

          for (let s = 0; s < SUBSTEPS; s++) {
            for (const car of this.cars) {
              const inp = car.isPlayer ? pInpStep : this.computeRaceBotInput(car);
              this.stepRaceCarPhysics(car, inp, subDt, s === SUBSTEPS - 1);
            }
          }
          if (this.mode === 'race') {
            this.updateRaceRingVisuals();
          }
          this.updateRaceBoostPads(rawDt);
          if (this.mode === 'training' && this.timeLeft <= 0) {
            this.timeLeft = 0;
            this.finishTraining();
          }
        } else {
          if (this.phase === 'play') {
            if (this.mode === 'freeplay') {
              this.timeLeft += rawDt;
            } else if (!this.overtime) {
              this.timeLeft -= rawDt;
              if (this.timeLeft <= 0) {
                this.timeLeft = 0;
                if (this.blueScore === this.orangeScore) {
                  this.overtime = true;
                  this.showBanner('OVERTIME', 'Next goal wins', '#fbbf24', 1800);
                } else {
                  this.phase = 'ended';
                  this.phaseTimer = 1.0;
                }
              }
            } else {
              this.timeLeft += rawDt;
            }
          } else {
            this.phaseTimer -= rawDt;
          }

          // Fixed sub-stepping for smooth slants & anti-tunneling ball bounces
          const SUBSTEPS = simDt > 0.02 ? 3 : 2;
          const subDt = simDt / SUBSTEPS;
          const idleBotInput: InputState = {
            throttle: 0,
            brake: 0,
            steer: 0,
            pitch: 0,
            jumpPressed: false,
            boost: false,
            drift: false,
            airRollLeft: false,
            airRollRight: false,
            ballCamToggle: false,
          };
          const pInpStep: InputState = { ...playerInp };

          for (let s = 0; s < SUBSTEPS; s++) {
            for (const car of this.cars) {
              const inp =
                this.phase === 'goal'
                  ? idleBotInput
                  : car.isPlayer
                    ? pInpStep
                    : this.computeBotInput(car, subDt);
              this.stepCarPhysics(car, inp, subDt, s === SUBSTEPS - 1);
            }
            this.stepBallPhysics(subDt, this.phase === 'play');
          }

          // Capture frames for the 5-second goal replay
          this.replayElapsed += rawDt;
          this.recordReplayFrame();

          if (this.phase === 'goal' && this.phaseTimer <= 0) {
            this.startGoalReplay();
          }
        }
      } else if (this.phase === 'replay') {
        this.replayClock += rawDt;
        this.phaseTimer = Math.max(0, this.replayDuration - this.replayClock);
        if (this.replayGraceTimer > 0) this.replayGraceTimer -= rawDt;
        this.applyReplayFrame(this.replayClock);
        if (
          this.replayClock >= this.replayDuration ||
          (this.replayGraceTimer <= 0 && playerInp.jumpPressed)
        ) {
          this.skipReplay();
        }
      } else if (this.phase === 'ended') {
        this.phaseTimer -= rawDt;
        if (this.phaseTimer <= 0) {
          this.hideBanner();
          this.finishMatch();
        }
      }

      this.hudEmitAccum += rawDt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    } else {
      const gp = this.pollGamepadStatus();
      this.pollGamepadRebind(gp);
      if (gp) {
        gp.buttons.forEach((b, idx) => {
          this.prevGpButtons[idx] = b.pressed;
        });
      }
    }

    this.updateCamera(rawDt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.bannerTimeoutId !== null) window.clearTimeout(this.bannerTimeoutId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('gamepadconnected', this.onGamepadConnectedBound);
    window.removeEventListener('gamepaddisconnected', this.onGamepadDisconnectedBound);

    this.clearCars();
    this.clearParticles();
    this.clearWorlds();
    this.contactShadowGeo.dispose();
    this.contactShadowMat.map?.dispose();
    this.contactShadowMat.dispose();
    this.particleGeo.dispose();
    this.boostPuffGeo.dispose();

    const bm = this.ballMesh.material as THREE.MeshStandardMaterial;
    bm.map?.dispose();
    bm.bumpMap?.dispose();
    bm.dispose();
    this.ballMesh.geometry.dispose();

    const im = this.ballIndicator.material as THREE.MeshBasicMaterial;
    im.map?.dispose();
    im.dispose();
    this.ballIndicator.geometry.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
