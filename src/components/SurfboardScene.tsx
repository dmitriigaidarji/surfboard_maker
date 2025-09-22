import { Suspense, useEffect, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { ContactShadows, Environment, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { createSurfboardGeometry, ensurePatternColors, sampleBottomHeightAt } from '../lib/surfboard'
import type { BoardPattern, PatternColorConfig, SurfboardParameters } from '../lib/surfboard'

const baseBoardMaterialProps: THREE.MeshPhysicalMaterialParameters = {
  roughness: 0.35,
  metalness: 0.02,
  clearcoat: 0.7,
  clearcoatRoughness: 0.18,
  sheen: 0.15,
  sheenColor: '#ffffff',
  envMapIntensity: 0.6,
  side: THREE.DoubleSide,
}

const drawFirePattern = (ctx: CanvasRenderingContext2D, size: number, colors: PatternColorConfig) => {
  const deep = colors.deep ?? '#1b0200'
  const ember = colors.ember ?? '#7a0d00'
  const glow = colors.glow ?? '#e54800'
  const highlight = colors.highlight ?? '#ffe066'

  const gradient = ctx.createLinearGradient(0, size, size, 0)
  gradient.addColorStop(0, deep)
  gradient.addColorStop(0.25, ember)
  gradient.addColorStop(0.55, glow)
  gradient.addColorStop(1, highlight)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)

  ctx.globalAlpha = 0.35
  ctx.fillStyle = highlight
  for (let i = 0; i < 8; i += 1) {
    const waveHeight = size * 0.12
    const offset = (i / 8) * size
    ctx.beginPath()
    ctx.moveTo(0, size - offset)
    for (let x = 0; x <= size; x += size / 40) {
      const y =
        size - offset - waveHeight * Math.sin((x / size) * Math.PI * 3 + i * 0.6) -
        waveHeight * 0.3 * Math.sin((x / size) * Math.PI * 7)
      ctx.lineTo(x, y)
    }
    ctx.lineTo(size, size)
    ctx.closePath()
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

const drawSunsetPattern = (ctx: CanvasRenderingContext2D, size: number, colors: PatternColorConfig) => {
  const night = colors.night ?? '#2a1e5c'
  const dusk = colors.dusk ?? '#5f2f88'
  const sun = colors.sun ?? '#fb7d5b'
  const horizon = colors.horizon ?? '#ffd166'

  const gradient = ctx.createLinearGradient(0, 0, 0, size)
  gradient.addColorStop(0, night)
  gradient.addColorStop(0.35, dusk)
  gradient.addColorStop(0.6, sun)
  gradient.addColorStop(1, horizon)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)

  ctx.globalAlpha = 0.2
  ctx.fillStyle = horizon
  const bandHeight = size * 0.06
  for (let i = 0; i < 6; i += 1) {
    const y = bandHeight * 1.5 * i + bandHeight
    ctx.beginPath()
    ctx.ellipse(size / 2, y, size * 0.6, bandHeight, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

const drawOceanPattern = (ctx: CanvasRenderingContext2D, size: number, colors: PatternColorConfig) => {
  const deep = colors.deep ?? '#0f4c75'
  const mid = colors.mid ?? '#00a8cc'
  const foam = colors.foam ?? '#a0f0ff'
  const spray = colors.spray ?? '#ffffff'

  const gradient = ctx.createLinearGradient(0, 0, size, size)
  gradient.addColorStop(0, deep)
  gradient.addColorStop(0.5, mid)
  gradient.addColorStop(1, foam)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)

  ctx.strokeStyle = spray
  ctx.globalAlpha = 0.3
  ctx.lineWidth = size * 0.01
  for (let i = 0; i < 12; i += 1) {
    const offset = (i / 12) * size
    ctx.beginPath()
    for (let x = 0; x <= size; x += size / 80) {
      const y =
        offset +
        size * 0.05 * Math.sin((x / size) * Math.PI * 4 + i * 0.6) +
        size * 0.03 * Math.sin((x / size) * Math.PI * 9 + i)
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

const drawLightningPattern = (ctx: CanvasRenderingContext2D, size: number, colors: PatternColorConfig) => {
  const skyLow = colors.skyLow ?? '#020617'
  const skyHigh = colors.skyHigh ?? '#0f172a'
  const boltCore = colors.boltCore ?? '#1e3a8a'
  const boltGlow = colors.boltGlow ?? '#bfdbfe'

  const gradient = ctx.createLinearGradient(0, 0, size, size)
  gradient.addColorStop(0, skyLow)
  gradient.addColorStop(0.45, skyHigh)
  gradient.addColorStop(1, boltCore)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)

  const boltCount = 4
  for (let i = 0; i < boltCount; i += 1) {
    const startX = (i + 0.5) * (size / boltCount)
    let x = startX
    let y = size * -0.1
    ctx.beginPath()
    ctx.moveTo(x, y)
    while (y < size * 1.1) {
      const stepY = size * (0.15 + Math.random() * 0.08)
      const stepX = (Math.random() - 0.5) * size * 0.18
      x += stepX
      y += stepY
      ctx.lineTo(x, y)
    }
    ctx.strokeStyle = boltGlow
    ctx.lineWidth = size * 0.015
    ctx.shadowBlur = size * 0.02
    ctx.shadowColor = boltGlow
    ctx.stroke()

    ctx.lineWidth = size * 0.005
    ctx.strokeStyle = '#ffffff'
    ctx.shadowBlur = 0
    ctx.stroke()
  }
}

const drawTropicalPattern = (ctx: CanvasRenderingContext2D, size: number, colors: PatternColorConfig) => {
  const sand = colors.sand ?? '#fcd34d'
  const sunset = colors.sunset ?? '#f97316'
  const lagoon = colors.lagoon ?? '#14b8a6'
  const palm = colors.palm ?? '#0f766e'

  const gradient = ctx.createLinearGradient(0, size, size, 0)
  gradient.addColorStop(0, sand)
  gradient.addColorStop(0.45, sunset)
  gradient.addColorStop(1, lagoon)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)

  ctx.globalAlpha = 0.6
  ctx.fillStyle = palm
  const frondCount = 9
  for (let i = 0; i < frondCount; i += 1) {
    const originX = (i / (frondCount - 1)) * size
    const originY = size * (0.55 + Math.random() * 0.25)
    const frondLength = size * (0.35 + Math.random() * 0.1)
    const segments = 14
    ctx.beginPath()
    ctx.moveTo(originX, originY)
    for (let s = 1; s <= segments; s += 1) {
      const t = s / segments
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.4
      const spread = Math.sin(t * Math.PI) * size * 0.08
      const x = originX + Math.cos(angle) * frondLength * t + spread
      const y = originY - Math.sin(angle) * frondLength * t
      ctx.lineTo(x, y)
    }
    ctx.strokeStyle = palm
    ctx.lineWidth = size * 0.014
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

const drawRetroPattern = (ctx: CanvasRenderingContext2D, size: number, colors: PatternColorConfig) => {
  const background = colors.background ?? '#fde68a'
  const stripeOne = colors.stripeOne ?? '#f97316'
  const stripeTwo = colors.stripeTwo ?? '#dc2626'
  const stripeThree = colors.stripeThree ?? '#7c3aed'

  ctx.fillStyle = background
  ctx.fillRect(0, 0, size, size)

  const stripeColors = [stripeOne, stripeTwo, stripeThree, stripeOne]
  const stripeWidth = size * 0.16
  const stripeAngle = Math.PI / 9
  const centerX = size * 0.2
  const centerY = size * 0.85

  ctx.save()
  ctx.translate(centerX, centerY)
  ctx.rotate(-stripeAngle)
  stripeColors.forEach((color, index) => {
    ctx.fillStyle = color
    const offset = index * stripeWidth
    ctx.fillRect(-stripeWidth / 2, offset - size, stripeWidth, size * 2.4)
  })
  ctx.restore()

  ctx.globalAlpha = 0.14
  ctx.fillStyle = stripeTwo
  ctx.fillRect(0, 0, size, size)
  ctx.globalAlpha = 1
}

const createPatternTexture = (pattern: BoardPattern, colors: PatternColorConfig) => {
  const canvas = document.createElement('canvas')
  const size = 1024
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  if (!ctx) {
    return null
  }

  switch (pattern) {
    case 'fire':
      drawFirePattern(ctx, size, colors)
      break
    case 'sunset':
      drawSunsetPattern(ctx, size, colors)
      break
    case 'ocean':
      drawOceanPattern(ctx, size, colors)
      break
    case 'lightning':
      drawLightningPattern(ctx, size, colors)
      break
    case 'tropical':
      drawTropicalPattern(ctx, size, colors)
      break
    case 'retro':
      drawRetroPattern(ctx, size, colors)
      break
    default:
      break
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.MirroredRepeatWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.repeat.set(2.8, 1.5)
  texture.anisotropy = 8
  texture.needsUpdate = true

  return texture
}

const createBoardMaterial = (appearance: SurfboardParameters['appearance']) => {
  const material = new THREE.MeshPhysicalMaterial({ ...baseBoardMaterialProps })

  if (appearance.kind === 'solid') {
    material.color = new THREE.Color(appearance.color)
    material.map = null
    return material
  }

  const palette = ensurePatternColors(appearance.pattern, appearance.colors)
  const texture = createPatternTexture(appearance.pattern, palette)
  if (texture) {
    material.color = new THREE.Color('#ffffff')
    material.map = texture
    material.userData.generatedMap = texture
    material.needsUpdate = true
  } else {
    material.color = new THREE.Color('#f5e0b8')
  }

  material.roughness = 0.32

  return material
}

const baseFinMaterialProps: THREE.MeshStandardMaterialParameters = {
  roughness: 0.35,
  metalness: 0.1,
}

const createFinGeometry = () => {
  const shape = new THREE.Shape()
  const halfBase = 0.5

  shape.moveTo(-halfBase, 0);
  shape.lineTo(halfBase, 0);
  shape.bezierCurveTo(halfBase * 0.95, -0.1, halfBase * 0.7, -0.3, halfBase * 0.4, -0.8);
  shape.bezierCurveTo(halfBase * 0.2, -1.1, 0, -1.2, -halfBase * 0.4, -0.8);
  shape.bezierCurveTo(-halfBase * 0.7, -0.3, -halfBase * 0.95, -0.1, -halfBase, 0);
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
    steps: 24,
    curveSegments: 32,
  })

  geometry.translate(0, 0, -0.5)
  geometry.computeVertexNormals()

  return geometry
}

type SurfboardMeshProps = {
  params: SurfboardParameters
}

const SurfboardMesh = ({ params }: SurfboardMeshProps) => {
  const geometry = useMemo(() => createSurfboardGeometry(params), [params])
  const material = useMemo(() => createBoardMaterial(params.appearance), [params.appearance])

  useEffect(
    () => () => {
      const generatedMap = material.userData.generatedMap as THREE.Texture | undefined
      if (generatedMap) {
        generatedMap.dispose()
      }
      material.dispose()
    },
    [material],
  )

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <mesh geometry={geometry} material={material} castShadow receiveShadow />
  )
}

type FinDescriptor = {
  position: [number, number, number]
  rotation: [number, number, number]
  footprint: {
    base: number
    height: number
    thickness: number
  }
}

const buildFins = (params: SurfboardParameters): FinDescriptor[] => {
  const fins: FinDescriptor[] = []
  const tailX = params.length / 2
  const halfWidth = params.maxWidth / 2
  const tailAnchor = tailX - Math.max(22, params.length * 0.15)
  const sideLeadOffset = Math.max(3.2, params.length * 0.02)
  const centerRearOffset = Math.max(5.5, params.length * 0.03)
  const quadRearOffset = Math.max(3.8, params.length * 0.022)
  const primaryOffset = Math.min(halfWidth - 4.5, Math.max(halfWidth * 0.45, 6.2))
  const secondaryOffset = Math.max(primaryOffset * 0.6, 5.1)
  const rad = THREE.MathUtils.degToRad

  const clampFraction = (x: number) => THREE.MathUtils.clamp(x / params.length + 0.5, 0, 1)
  const mountOffset = params.thickness * 0.02

  const makePosition = (x: number, z: number) => {
    const fraction = clampFraction(x)
    const baseY = sampleBottomHeightAt(fraction, params) + mountOffset
    return [x, baseY, z] as [number, number, number]
  }

  const addFin = (
    x: number,
    z: number,
    rotation: FinDescriptor['rotation'],
    footprint: FinDescriptor['footprint'],
  ) => {
    fins.push({ position: makePosition(x, z), rotation, footprint })
  }

  switch (params.finSetup) {
    case 'single': {
      addFin(tailAnchor - centerRearOffset * 0.4, 0, [0, 0, 0], {
        base: 17,
        height: 18.5,
        thickness: 1.4,
      })
      break
    }
    case 'twin': {
      addFin(tailAnchor + sideLeadOffset, primaryOffset, [0, 0, 0], {
        base: 17.5,
        height: 14.5,
        thickness: 0.9,
      })
      addFin(tailAnchor + sideLeadOffset, -primaryOffset, [0, 0, 0], {
        base: 17.5,
        height: 14.5,
        thickness: 0.9,
      })
      break
    }
    case 'quad': {
      addFin(tailAnchor + sideLeadOffset * 1.1, primaryOffset, [0, 0, 0], {
        base: 16.5,
        height: 13,
        thickness: 0.85,
      })
      addFin(tailAnchor + sideLeadOffset * 1.1, -primaryOffset, [0, 0, 0], {
        base: 16.5,
        height: 13,
        thickness: 0.85,
      })
      addFin(tailAnchor - quadRearOffset, secondaryOffset, [0, 0, 0], {
        base: 14,
        height: 11.5,
        thickness: 0.75,
      })
      addFin(tailAnchor - quadRearOffset, -secondaryOffset, [0, 0, 0], {
        base: 14,
        height: 11.5,
        thickness: 0.75,
      })
      break
    }
    default: {
      addFin(tailAnchor + sideLeadOffset, primaryOffset, [0, 0, 0], {
        base: 16.5,
        height: 13.5,
        thickness: 0.85,
      })
      addFin(tailAnchor + sideLeadOffset, -primaryOffset, [0, 0, 0], {
        base: 16.5,
        height: 13.5,
        thickness: 0.85,
      })
      addFin(tailAnchor - centerRearOffset, 0, [0, 0, 0], {
        base: 14.5,
        height: 12,
        thickness: 0.78,
      })
    }
  }

  return fins
}

type FinsProps = {
  params: SurfboardParameters
}

const Fins = ({ params }: FinsProps) => {
  const descriptors = useMemo(() => buildFins(params), [params])
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        ...baseFinMaterialProps,
        color: new THREE.Color(params.finColor),
      }),
    [params.finColor],
  )
  const geometry = useMemo(() => createFinGeometry(), [])

  useEffect(() => () => material.dispose(), [material])
  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <group>
      {descriptors.map(({ position, rotation, footprint }) => {
        const key = `${position.join('-')}-${rotation.join('-')}-${footprint.base}-${footprint.height}`
        return (
          <mesh
            key={key}
            position={position}
            rotation={rotation}
            castShadow
            material={material}
            geometry={geometry}
            scale={[
              footprint.base * params.finScale,
              footprint.height * params.finScale,
              footprint.thickness * params.finScale,
            ]}
          />
        )
      })}
    </group>
  )
}

type SurfboardSceneProps = {
  params: SurfboardParameters
}

export const SurfboardScene = ({ params }: SurfboardSceneProps) => (
  <Canvas shadows camera={{ position: [230, 120, 210], fov: 35 }}>
    <color attach="background" args={[0.94, 0.96, 1]} />
    <ambientLight intensity={0.4} />
    <directionalLight
      position={[160, 180, 120]}
      intensity={1.2}
      castShadow
      shadow-mapSize-width={2048}
      shadow-mapSize-height={2048}
    />
    <Suspense fallback={null}>
      <group rotation-y={Math.PI / 2}>
        <SurfboardMesh params={params} />
        <Fins params={params} />
      </group>
      <ContactShadows
        position={[0, -params.thickness / 2 - 3, 0]}
        opacity={0.3}
        width={200}
        height={200}
        blur={2.2}
      />
      <Environment preset="sunset" background={false} />
    </Suspense>
    <OrbitControls
      target={[0, 0, 0]}
      enablePan
      enableZoom
      minPolarAngle={0}
      maxPolarAngle={Math.PI}
      minDistance={120}
      maxDistance={360}
    />
  </Canvas>
)
