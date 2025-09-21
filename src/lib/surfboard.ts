import * as THREE from 'three'

export type TailShape = 'rounded' | 'squash' | 'pin'
export type FinSetup = 'single' | 'twin' | 'thruster' | 'quad'

export type SurfboardParameters = {
  length: number
  maxWidth: number
  noseWidth: number
  tailWidth: number
  thickness: number
  rocker: number
  railSharpness: number
  tailShape: TailShape
  finSetup: FinSetup
}

export const defaultSurfboardParameters: SurfboardParameters = {
  length: 183,
  maxWidth: 50,
  noseWidth: 36,
  tailWidth: 33,
  thickness: 6.3,
  rocker: 6,
  railSharpness: 0.5,
  tailShape: 'rounded',
  finSetup: 'thruster',
}

const SEGMENTS_LENGTH = 80
const SEGMENTS_RADIAL = 40

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

const weight = (value: number, pow: number) => Math.pow(clamp(value, 0, 1), pow)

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
  }

  const noseTaper = THREE.MathUtils.smoothstep(t, 0, 0.2)
  const tailTaper = THREE.MathUtils.smoothstep(1 - t, 0, 0.12)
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

export const createSurfboardGeometry = (params: SurfboardParameters) => {
  const radialSegments = SEGMENTS_RADIAL
  const lengthSegments = SEGMENTS_LENGTH
  const vertexCount = (radialSegments + 1) * (lengthSegments + 1)

  const positions = new Float32Array(vertexCount * 3)
  const uvs = new Float32Array(vertexCount * 2)
  const indices = new Uint32Array(radialSegments * lengthSegments * 6)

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
      const z = (width / 2) * horizontal

      positions[vertexIndex] = x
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
