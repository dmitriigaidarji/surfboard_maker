import * as THREE from 'three'

export type TailShape = 'rounded' | 'squash' | 'pin' | 'fish'
export type FinSetup = 'single' | 'twin' | 'thruster' | 'quad'

export const boardPatternIds = ['fire', 'sunset', 'ocean', 'lightning', 'tropical', 'retro'] as const

export type BoardPattern = (typeof boardPatternIds)[number]

export type PatternColorConfig = Record<string, string>

type PatternColorDefinition = {
  key: string
  label: string
  default: string
}

type PatternDefinition = {
  label: string
  description: string
  colors: PatternColorDefinition[]
}

export const boardPatternDefinitions: Record<BoardPattern, PatternDefinition> = {
  fire: {
    label: 'Fire',
    description: 'Red-orange burst with darker rails.',
    colors: [
      { key: 'deep', label: 'Deep Ember', default: '#1b0200' },
      { key: 'ember', label: 'Ember', default: '#7a0d00' },
      { key: 'glow', label: 'Glow', default: '#e54800' },
      { key: 'highlight', label: 'Highlight', default: '#ffe066' },
    ],
  },
  sunset: {
    label: 'Sunset Fade',
    description: 'Purple-to-gold gradient down the stringer.',
    colors: [
      { key: 'night', label: 'Night Sky', default: '#2a1e5c' },
      { key: 'dusk', label: 'Dusk', default: '#5f2f88' },
      { key: 'sun', label: 'Sun Glow', default: '#fb7d5b' },
      { key: 'horizon', label: 'Horizon', default: '#ffd166' },
    ],
  },
  ocean: {
    label: 'Ocean Swirl',
    description: 'Aqua blend with subtle wave ripples.',
    colors: [
      { key: 'deep', label: 'Deep Water', default: '#0f4c75' },
      { key: 'mid', label: 'Mid Tide', default: '#00a8cc' },
      { key: 'foam', label: 'Foam', default: '#a0f0ff' },
      { key: 'spray', label: 'Spray', default: '#ffffff' },
    ],
  },
  lightning: {
    label: 'Lightning Strike',
    description: 'Electric blues laced with branching bolts.',
    colors: [
      { key: 'skyLow', label: 'Low Sky', default: '#020617' },
      { key: 'skyHigh', label: 'High Sky', default: '#0f172a' },
      { key: 'boltCore', label: 'Bolt Core', default: '#1e3a8a' },
      { key: 'boltGlow', label: 'Bolt Glow', default: '#bfdbfe' },
    ],
  },
  tropical: {
    label: 'Tropical Palm',
    description: 'Sunwashed yellow with teal palm silhouettes.',
    colors: [
      { key: 'sand', label: 'Sand', default: '#fcd34d' },
      { key: 'sunset', label: 'Sunset', default: '#f97316' },
      { key: 'lagoon', label: 'Lagoon', default: '#14b8a6' },
      { key: 'palm', label: 'Palm', default: '#0f766e' },
    ],
  },
  retro: {
    label: 'Retro Lines',
    description: 'Offset racing stripes in 70s tones.',
    colors: [
      { key: 'background', label: 'Background', default: '#fde68a' },
      { key: 'stripeOne', label: 'Stripe One', default: '#f97316' },
      { key: 'stripeTwo', label: 'Stripe Two', default: '#dc2626' },
      { key: 'stripeThree', label: 'Stripe Three', default: '#7c3aed' },
    ],
  },
}

export const getDefaultPatternColors = (pattern: BoardPattern): PatternColorConfig => {
  const result: PatternColorConfig = {}
  boardPatternDefinitions[pattern].colors.forEach(({ key, default: defaultColor }) => {
    result[key] = defaultColor
  })
  return result
}

export const ensurePatternColors = (
  pattern: BoardPattern,
  colors?: PatternColorConfig,
): PatternColorConfig => ({ ...getDefaultPatternColors(pattern), ...(colors ?? {}) })

export type SurfboardAppearance =
  | { kind: 'solid'; color: string }
  | { kind: 'pattern'; pattern: BoardPattern; colors: PatternColorConfig }

export type SurfboardParameters = {
  length: number
  maxWidth: number
  noseWidth: number
  tailWidth: number
  thickness: number
  rocker: number
  railSharpness: number
  noseTaperLength: number
  tailShape: TailShape
  finSetup: FinSetup
  appearance: SurfboardAppearance
  finColor: string
  finScale: number
}

export const defaultSurfboardParameters: SurfboardParameters = {
  length: 183,
  maxWidth: 50,
  noseWidth: 36,
  tailWidth: 33,
  thickness: 6.3,
  rocker: 6,
  railSharpness: 0.5,
  noseTaperLength: 0.3,
  tailShape: 'rounded',
  finSetup: 'thruster',
  appearance: { kind: 'solid', color: '#f5e0b8' },
  finColor: '#2c4059',
  finScale: 0.9,
}

const SEGMENTS_LENGTH = 80
const SEGMENTS_RADIAL = 40

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

const weight = (value: number, pow: number) => Math.pow(clamp(value, 0, 1), pow)

const edgeTaper = (positionAlongEdge: number, edgeLength: number, strength: number) => {
  const normalized = clamp((edgeLength - positionAlongEdge) / edgeLength, 0, 1)
  return 1 - strength * normalized * normalized
}

const computeWidthAt = (t: number, params: SurfboardParameters) => {
  const centerCurve = Math.sin(Math.PI * t)
  const noseCurve = weight(1 - t, 2.5)
  const tailCurve = weight(t, 2.5)
  const denominator = centerCurve + noseCurve + tailCurve || 1

  let width =
    (params.maxWidth * centerCurve + params.noseWidth * noseCurve + params.tailWidth * tailCurve) /
    denominator

  if (params.tailShape === 'squash') {
    const tailZone = weight((t - 0.55) / 0.45, 2)
    width *= 1 - 0.12 * tailZone
  } else if (params.tailShape === 'pin') {
    const tailZone = weight((t - 0.45) / 0.55, 1.5)
    width *= 1 - 0.28 * tailZone
  } else if (params.tailShape === 'fish') {
    const tailZone = weight((t - 0.55) / 0.45, 2)
    width *= 1 - 0.08 * tailZone
  }

  const noseTaper = edgeTaper(t, params.noseTaperLength, 1)
  const tailTaper = edgeTaper(1 - t, 0.15, 0.45)
  width *= noseTaper * tailTaper

  return width
}

const computeThicknessAt = (t: number, params: SurfboardParameters) => {
  const centerCurve = 0.9 + 0.1 * Math.cos(Math.PI * (t - 0.5) * 2)
  const tipCurve = weight(1 - Math.abs(2 * t - 1), 0.8)
  const taper = clamp(1 - weight((Math.abs(2 * t - 1)) / 0.95, 2.6), 0.2, 1)
  return params.thickness * 0.6 * centerCurve + params.thickness * 0.4 * tipCurve * taper
}

const computeRockerOffsetAt = (t: number, params: SurfboardParameters) => {
  const distanceFromCenter = clamp(Math.abs(2 * t - 1), 0, 1)
  const noseBias = weight(1 - t, 1.2)
  const tailBias = weight(t, 1.6)
  const totalBias = noseBias + tailBias || 1
  const rockerNose = params.rocker * 0.65
  const rockerTail = params.rocker * 0.35
  const blended = (rockerNose * noseBias + rockerTail * tailBias) / totalBias
  return blended * distanceFromCenter * distanceFromCenter
}

const createCrossSectionPoint = (angle: number, lengthFraction: number, params: SurfboardParameters) => {
  const normalizedRail = clamp(params.railSharpness, 0, 1)
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)

  const railSoftness = THREE.MathUtils.lerp(2.2, 1.05, normalizedRail)
  let horizontal = Math.sign(cos) * Math.pow(Math.abs(cos), 1 / railSoftness)

  if (sin < 0) {
    const bottomBlend = Math.pow(Math.abs(sin), 0.7)
    const tuckFactor = THREE.MathUtils.lerp(0.78, 0.92, normalizedRail)
    horizontal *= THREE.MathUtils.lerp(tuckFactor, 1, bottomBlend)
  }

  const deckExponent = THREE.MathUtils.lerp(0.65, 1.15, 1 - normalizedRail)
  const bottomExponent = THREE.MathUtils.lerp(2.7, 1.45, normalizedRail)
  const centerBias = Math.pow(1 - clamp(Math.abs(lengthFraction - 0.5) / 0.5, 0, 1), 1.2)

  let vertical: number
  if (sin >= 0) {
    const deckCurve = Math.pow(Math.abs(sin), deckExponent)
    const deckCrown = THREE.MathUtils.lerp(0.68, 0.88, centerBias)
    vertical = deckCurve * deckCrown
  } else {
    const bottomCurve = Math.pow(Math.abs(sin), bottomExponent)
    const baseFlatten = THREE.MathUtils.lerp(0.42, 0.76, centerBias)
    const noseFactor = THREE.MathUtils.lerp(1, 0.82, clamp((0.28 - lengthFraction) / 0.28, 0, 1))
    const tailFactor = THREE.MathUtils.lerp(1, 0.74, clamp((lengthFraction - 0.62) / 0.38, 0, 1))
    const concaveIntensity = THREE.MathUtils.lerp(0.08, 0.02, normalizedRail)
    const concaveBlend = Math.pow(clamp((lengthFraction - 0.45) / 0.4, 0, 1), 1.4)
    const railBlend = 1 - Math.pow(Math.abs(horizontal), 2.4)
    const concave = concaveIntensity * concaveBlend * railBlend
    vertical = -bottomCurve * baseFlatten * noseFactor * tailFactor - concave
  }

  return {
    horizontal: clamp(horizontal, -1, 1),
    vertical: clamp(vertical, -1, 1),
  }
}

const BOTTOM_NORMAL_ANGLE = (3 * Math.PI) / 2

export const sampleBottomHeightAt = (fraction: number, params: SurfboardParameters) => {
  const t = clamp(fraction, 0, 1)
  const thickness = computeThicknessAt(t, params)
  const rockerOffset = computeRockerOffsetAt(t, params)
  const { vertical } = createCrossSectionPoint(BOTTOM_NORMAL_ANGLE, t, params)
  return (thickness / 2) * vertical + rockerOffset
}

export const createSurfboardGeometry = (params: SurfboardParameters) => {
  const radialSegments = SEGMENTS_RADIAL
  const lengthSegments = SEGMENTS_LENGTH
  const baseVertexCount = (radialSegments + 1) * (lengthSegments + 1)
  const extraVertices = 2 // nose and tail centers
  const vertexCount = baseVertexCount + extraVertices

  const positions = new Float32Array(vertexCount * 3)
  const uvs = new Float32Array(vertexCount * 2)
  const indices = new Uint32Array(radialSegments * lengthSegments * 6 + radialSegments * 6)

  let vertexIndex = 0
  let uvIndex = 0

  for (let i = 0; i <= lengthSegments; i += 1) {
    const t = i / lengthSegments
    const x = (t - 0.5) * params.length
    const width = computeWidthAt(t, params)
    const thickness = computeThicknessAt(t, params)
    const rockerOffset = computeRockerOffsetAt(t, params)

    for (let j = 0; j <= radialSegments; j += 1) {
      const angle = (j / radialSegments) * 2 * Math.PI
      const { horizontal, vertical } = createCrossSectionPoint(angle, t, params)
      const y = (thickness / 2) * vertical + rockerOffset
      let xPos = x
      let horizontalValue = horizontal

      if (params.tailShape === 'fish') {
        const tailInfluence = clamp((t - 0.72) / 0.28, 0, 1)
        if (tailInfluence > 0) {
          const absH = Math.abs(horizontalValue)
          const notchProfile = Math.pow(1 - clamp(absH / 0.9, 0, 1), 1.3)
          const notchDepth = params.tailWidth * 0.35 * tailInfluence * notchProfile
          xPos -= notchDepth

          const pinch = clamp(tailInfluence * notchProfile * 0.75, 0, 0.8)
          const edgeLift = tailInfluence * Math.pow(absH, 2.4) * 0.08
          const adjustedAbs = clamp(absH * (1 - pinch) + edgeLift, 0, 1)
          horizontalValue = Math.sign(horizontalValue) * adjustedAbs
        }
      }

      const z = (width / 2) * horizontalValue

      positions[vertexIndex] = xPos
      positions[vertexIndex + 1] = y
      positions[vertexIndex + 2] = z
      vertexIndex += 3

      uvs[uvIndex] = t
      uvs[uvIndex + 1] = j / radialSegments
      uvIndex += 2
    }
  }

  let indexOffset = 0
  for (let i = 0; i < lengthSegments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * (radialSegments + 1) + j
      const b = a + radialSegments + 1
      const c = a + 1
      const d = b + 1

      indices[indexOffset] = a
      indices[indexOffset + 1] = b
      indices[indexOffset + 2] = d
      indices[indexOffset + 3] = a
      indices[indexOffset + 4] = d
      indices[indexOffset + 5] = c
      indexOffset += 6
    }
  }

  const noseCenterIndex = baseVertexCount
  const tailCenterIndex = baseVertexCount + 1

  const accumulateCenter = (ringStart: number) => {
    const center = new THREE.Vector3()
    for (let j = 0; j < radialSegments; j += 1) {
      const offset = (ringStart + j) * 3
      center.x += positions[offset]
      center.y += positions[offset + 1]
      center.z += positions[offset + 2]
    }
    center.divideScalar(radialSegments)
    return center
  }

  const noseRingStart = 0
  const tailRingStart = lengthSegments * (radialSegments + 1)

  const noseCenter = accumulateCenter(noseRingStart)
  positions[noseCenterIndex * 3] = noseCenter.x
  positions[noseCenterIndex * 3 + 1] = noseCenter.y
  positions[noseCenterIndex * 3 + 2] = noseCenter.z
  uvs[noseCenterIndex * 2] = 0
  uvs[noseCenterIndex * 2 + 1] = 0.5

  const tailCenter = accumulateCenter(tailRingStart)
  positions[tailCenterIndex * 3] = tailCenter.x
  positions[tailCenterIndex * 3 + 1] = tailCenter.y
  positions[tailCenterIndex * 3 + 2] = tailCenter.z
  uvs[tailCenterIndex * 2] = 1
  uvs[tailCenterIndex * 2 + 1] = 0.5

  const addCap = (centerIndex: number, ringStart: number, outward: 1 | -1) => {
    for (let j = 0; j < radialSegments; j += 1) {
      const current = ringStart + j
      const next = ringStart + j + 1
      if (outward === 1) {
        indices[indexOffset] = centerIndex
        indices[indexOffset + 1] = current
        indices[indexOffset + 2] = next
      } else {
        indices[indexOffset] = centerIndex
        indices[indexOffset + 1] = next
        indices[indexOffset + 2] = current
      }
      indexOffset += 3
    }
  }

  addCap(noseCenterIndex, noseRingStart, -1)
  addCap(tailCenterIndex, tailRingStart, 1)

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geometry.setIndex(new THREE.BufferAttribute(indices, 1))
  geometry.computeVertexNormals()

  return geometry
}

export const calculateBoardMetrics = (params: SurfboardParameters) => {
  const steps = 256
  const segmentLength = params.length / steps
  let volumeCm3 = 0
  let planAreaCm2 = 0

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const weightFactor = i === 0 || i === steps ? 0.5 : 1
    const width = computeWidthAt(t, params)
    const thickness = computeThicknessAt(t, params)

    const crossSectionArea = Math.PI * (width / 2) * (thickness / 2)
    volumeCm3 += crossSectionArea * segmentLength * weightFactor
    planAreaCm2 += width * segmentLength * weightFactor
  }

  const volumeLiters = volumeCm3 / 1000
  const outlineAreaSquareMeters = planAreaCm2 / 10000

  return {
    volumeLiters,
    outlineAreaSquareMeters,
  }
}
