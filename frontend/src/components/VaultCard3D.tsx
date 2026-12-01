import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Float,
  Lightformer,
  RoundedBox,
} from '@react-three/drei';
import * as THREE from 'three';

export type CardTheme = 'obsidian' | 'cobalt' | 'amber';

export interface CardPalette {
  label: string;
  tier: string;
  baseColor: string;
  surfaceStart: string;
  surfaceEnd: string;
  accentHex: string;
  rimColor: string;
  swatch: string;
}

export const CARD_THEMES: Record<CardTheme, CardPalette> = {
  obsidian: {
    label: 'Obsidian',
    tier: 'TITANIUM BLACK',
    baseColor: '#0c101b',
    surfaceStart: '#131a2b',
    surfaceEnd: '#070a12',
    accentHex: '#38bdf8',
    rimColor: '#38bdf8',
    swatch: 'linear-gradient(135deg, #1e293b, #020617)',
  },
  cobalt: {
    label: 'Cobalt',
    tier: 'SAPPHIRE METAL',
    baseColor: '#0c1f4a',
    surfaceStart: '#17367d',
    surfaceEnd: '#081330',
    accentHex: '#60a5fa',
    rimColor: '#6366f1',
    swatch: 'linear-gradient(135deg, #3b82f6, #1e1b4b)',
  },
  amber: {
    label: 'Solar',
    tier: 'FORGED AMBER',
    baseColor: '#3d1c0a',
    surfaceStart: '#6e3010',
    surfaceEnd: '#1c0c05',
    accentHex: '#fb923c',
    rimColor: '#f97316',
    swatch: 'linear-gradient(135deg, #fb923c, #7c2d12)',
  },
};

function formatAccountGroups(raw: string): string {
  const clean = raw.replace(/\s+/g, '');
  if (!clean) return '4920  8810  3401  7729';
  return clean.replace(/(.{4})/g, '$1  ').trim();
}

function createFrontTexture(
  palette: CardPalette,
  accountNumber: string,
  ownerName: string,
  status: string,
): THREE.CanvasTexture {
  const width = 1024;
  const height = 646;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height, 42);
    ctx.clip();

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, palette.surfaceStart);
    bg.addColorStop(0.55, palette.baseColor);
    bg.addColorStop(1, palette.surfaceEnd);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const glow = ctx.createRadialGradient(
      width * 0.82,
      height * 0.18,
      20,
      width * 0.82,
      height * 0.18,
      460,
    );
    glow.addColorStop(0, `${palette.accentHex}44`);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.032)';
    ctx.lineWidth = 1;
    for (let y = 0; y < height; y += 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(12, 12, width - 24, height - 24, 34);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 44px Inter, system-ui, sans-serif';
    ctx.fillText('VAULTX', 68, 102);

    ctx.fillStyle = palette.accentHex;
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.fillText(palette.tier, 70, 134);

    ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(width - 216, 62, 148, 42, 21);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#6ee7b7';
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`● ${status}`, width - 142, 89);
    ctx.textAlign = 'left';

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.lineWidth = 3.5;
    for (let i = 1; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.arc(286, 282, i * 14, -Math.PI / 4, Math.PI / 4);
      ctx.stroke();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 40px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(formatAccountGroups(accountNumber), 68, 452);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.font = '600 17px Inter, system-ui, sans-serif';
    ctx.fillText('ACCOUNT HOLDER', 68, 524);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = '700 28px Inter, system-ui, sans-serif';
    ctx.fillText((ownerName || 'VAULTX MEMBER').toUpperCase().slice(0, 24), 68, 566);

    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.font = '800 24px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('ACID • CORE', width - 68, 564);
    ctx.textAlign = 'left';

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createBackTexture(palette: CardPalette): THREE.CanvasTexture {
  const width = 1024;
  const height = 646;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height, 42);
    ctx.clip();

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, palette.surfaceEnd);
    bg.addColorStop(1, palette.surfaceStart);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#02040a';
    ctx.fillRect(0, 74, width, 108);

    ctx.fillStyle = 'rgba(241, 245, 249, 0.14)';
    ctx.beginPath();
    ctx.roundRect(68, 244, 620, 72, 10);
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('VAULTX-ACID-VERIFIED', 94, 288);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = '500 18px Inter, system-ui, sans-serif';
    ctx.fillText('ISSUED BY VAULTX CORE BANKING ENGINE', 68, 520);
    ctx.fillText('JWT AUTHENTICATED • SERIALIZED LEDGER', 68, 552);

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function MetalCardMesh({
  theme,
  accountNumber,
  ownerName,
  status,
  spinKey,
}: {
  theme: CardTheme;
  accountNumber: string;
  ownerName: string;
  status: string;
  spinKey: number;
}) {
  const palette = CARD_THEMES[theme];
  const groupRef = useRef<THREE.Group>(null);
  const spinTargetRef = useRef(0);
  const currentSpinRef = useRef(0);
  const prevSpinKeyRef = useRef(spinKey);

  const frontTex = useMemo(
    () => createFrontTexture(palette, accountNumber, ownerName, status),
    [palette, accountNumber, ownerName, status],
  );
  const backTex = useMemo(() => createBackTexture(palette), [palette]);

  useEffect(() => {
    return () => {
      frontTex.dispose();
      backTex.dispose();
    };
  }, [frontTex, backTex]);

  useEffect(() => {
    if (spinKey !== prevSpinKeyRef.current) {
      spinTargetRef.current += Math.PI * 2;
      prevSpinKeyRef.current = spinKey;
    }
  }, [spinKey]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    currentSpinRef.current = THREE.MathUtils.damp(
      currentSpinRef.current,
      spinTargetRef.current,
      4.5,
      delta,
    );

    const targetY = currentSpinRef.current + state.pointer.x * 0.36;
    const targetX = -state.pointer.y * 0.22;

    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, targetY, 6, delta);
    group.rotation.x = THREE.MathUtils.damp(group.rotation.x, targetX, 6, delta);
  });

  return (
    <Float speed={2} rotationIntensity={0.22} floatIntensity={0.4}>
      <group ref={groupRef}>
        <RoundedBox args={[3.4, 2.14, 0.08]} radius={0.14} smoothness={6}>
          <meshPhysicalMaterial
            color={palette.baseColor}
            metalness={0.88}
            roughness={0.22}
            clearcoat={0.9}
            clearcoatRoughness={0.12}
          />
        </RoundedBox>

        <mesh position={[0, 0, 0.0415]}>
          <planeGeometry args={[3.32, 2.06]} />
          <meshStandardMaterial
            map={frontTex}
            transparent
            metalness={0.48}
            roughness={0.28}
          />
        </mesh>

        <mesh position={[0, 0, -0.0415]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[3.32, 2.06]} />
          <meshStandardMaterial
            map={backTex}
            transparent
            metalness={0.42}
            roughness={0.34}
          />
        </mesh>

        <RoundedBox
          args={[0.48, 0.35, 0.024]}
          radius={0.04}
          smoothness={4}
          position={[-1.06, 0.14, 0.043]}
        >
          <meshStandardMaterial
            color="#f59e0b"
            metalness={0.95}
            roughness={0.2}
          />
        </RoundedBox>
      </group>
    </Float>
  );
}

export function VaultCard3D({
  theme,
  accountNumber,
  ownerName,
  status = 'ACTIVE',
  spinKey,
  onFlip,
  compact = false,
}: {
  theme: CardTheme;
  accountNumber: string;
  ownerName: string;
  status?: string;
  spinKey: number;
  onFlip: () => void;
  compact?: boolean;
}) {
  const palette = CARD_THEMES[theme];

  return (
    <div
      className={`card-stage-3d ${compact ? 'compact' : ''}`}
      onClick={onFlip}
      role="button"
      tabIndex={0}
      aria-label="Interactive 3D VaultX Card. Click to rotate 360 degrees."
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onFlip();
        }
      }}
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 5.1], fov: 35 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.45} />
        <spotLight
          position={[5, 6, 7]}
          angle={0.36}
          penumbra={1}
          intensity={2.4}
          color="#ffffff"
        />
        <pointLight
          position={[-4.5, -2, 3.5]}
          intensity={2.6}
          color={palette.rimColor}
        />
        <pointLight
          position={[4, 2.5, -3]}
          intensity={2}
          color={palette.accentHex}
        />

        <Environment resolution={256}>
          <group rotation={[-Math.PI / 3, 0, 1]}>
            <Lightformer
              form="rect"
              intensity={3}
              position={[0, 4, 4]}
              scale={[8, 2, 1]}
              color="#ffffff"
            />
            <Lightformer
              form="ring"
              intensity={2.2}
              position={[-5, 2, 2]}
              scale={4}
              color={palette.rimColor}
            />
            <Lightformer
              form="rect"
              intensity={1.8}
              position={[5, -2, 2]}
              scale={[6, 3, 1]}
              color={palette.accentHex}
            />
          </group>
        </Environment>

        <MetalCardMesh
          theme={theme}
          accountNumber={accountNumber}
          ownerName={ownerName}
          status={status}
          spinKey={spinKey}
        />

        <ContactShadows
          position={[0, -1.52, 0]}
          opacity={0.55}
          scale={7}
          blur={2.4}
          far={3.5}
        />
      </Canvas>
      <span className="stage-hint">Move to tilt &bull; Click to flip 360°</span>
    </div>
  );
}
