import { Suspense, useEffect, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { ContactShadows, Environment, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { createSurfboardGeometry } from '../lib/surfboard'
import type { SurfboardParameters } from '../lib/surfboard'

const boardMaterial = new THREE.MeshPhysicalMaterial({
  color: '#f5e0b8',
  roughness: 0.35,
  metalness: 0.02,
  clearcoat: 0.7,
  clearcoatRoughness: 0.18,
  sheen: 0.15,
  sheenColor: '#ffffff',
  envMapIntensity: 0.6,
  side: THREE.DoubleSide,
})

const finMaterial = new THREE.MeshStandardMaterial({
  color: '#2c4059',
  roughness: 0.35,
})

const createFinGeometry = () => {
  const shape = new THREE.Shape()
  const halfBase = 0.5

  shape.moveTo(-halfBase, 0)
  shape.bezierCurveTo(-halfBase * 0.6, -0.08, halfBase * 0.4, -0.12, halfBase, 0)
  shape.bezierCurveTo(halfBase * 0.7, -0.6, halfBase * 0.05, -1, 0, -1)
  shape.bezierCurveTo(-halfBase * 0.45, -0.82, -halfBase * 0.75, -0.32, -halfBase, 0)

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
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
  const material = useMemo(() => boardMaterial.clone(), [])

  useEffect(() => () => material.dispose(), [material])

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
  const baseDepth = -params.thickness / 2 - 1
  const tailX = params.length / 2 - 14
  const sideOffset = Math.max(params.maxWidth / 2 - 6, 8)
  const rad = THREE.MathUtils.degToRad

  const addFin = (
    position: FinDescriptor['position'],
    rotation: FinDescriptor['rotation'],
    footprint: FinDescriptor['footprint'],
  ) => {
    fins.push({ position, rotation, footprint })
  }

  switch (params.finSetup) {
    case 'single': {
      addFin([tailX - 2, baseDepth, 0], [-rad(6), 0, 0], {
        base: 19,
        height: 22,
        thickness: 1.8,
      })
      break
    }
    case 'twin': {
      addFin([tailX + 1, baseDepth, sideOffset], [-rad(6), rad(4), 0], {
        base: 21,
        height: 17,
        thickness: 1.2,
      })
      addFin([tailX + 1, baseDepth, -sideOffset], [-rad(6), -rad(4), 0], {
        base: 21,
        height: 17,
        thickness: 1.2,
      })
      break
    }
    case 'quad': {
      addFin([tailX + 2, baseDepth, sideOffset], [-rad(7), rad(4), 0], {
        base: 20,
        height: 16,
        thickness: 1.1,
      })
      addFin([tailX + 2, baseDepth, -sideOffset], [-rad(7), -rad(4), 0], {
        base: 20,
        height: 16,
        thickness: 1.1,
      })
      addFin([tailX - 3, baseDepth, sideOffset * 0.75], [-rad(5), rad(2), 0], {
        base: 17,
        height: 14,
        thickness: 1,
      })
      addFin([tailX - 3, baseDepth, -sideOffset * 0.75], [-rad(5), -rad(2), 0], {
        base: 17,
        height: 14,
        thickness: 1,
      })
      break
    }
    default: {
      addFin([tailX + 1.5, baseDepth, sideOffset], [-rad(6), rad(5), 0], {
        base: 20,
        height: 16,
        thickness: 1.1,
      })
      addFin([tailX + 1.5, baseDepth, -sideOffset], [-rad(6), -rad(5), 0], {
        base: 20,
        height: 16,
        thickness: 1.1,
      })
      addFin([tailX - 3, baseDepth, 0], [-rad(4), 0, 0], {
        base: 18,
        height: 15,
        thickness: 1,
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
  const material = useMemo(() => finMaterial.clone(), [])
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
            scale={[footprint.base, footprint.height, footprint.thickness]}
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
