import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const url = (name) => window.embeddedArt?.[name] || './art/' + name
const models = new Map()
let sharedLoader
async function load(renderer, name) {
  if (!models.has(name))
    models.set(
      name,
      (async () => {
        if (!sharedLoader) {
          const manager = new T.LoadingManager()
          manager.setURLModifier((path) => (path.startsWith('art/') ? url(path.slice(4)) : path))
          const ktx = new KTX2Loader(manager)
            .setTranscoderPath('art/')
            .detectSupport(renderer)
            .setWorkerLimit(1)
          sharedLoader = new GLTFLoader(manager).setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder)
        }
        const { scene } = await sharedLoader.loadAsync(url(name + '.glb'))
        scene.updateMatrixWorld(true)
        return scene
      })(),
    )
  return models.get(name)
}
let trees
async function evergreens(renderer) {
  const forest = []
  const names = ['norway-spruce', 'scots-pine', 'grass-clump', 'thatching-grass-tussock']
  const loaded = await Promise.all(names.map((name) => load(renderer, name)))
  for (const [i, scene] of loaded.entries()) {
    const parts = []
    scene.traverse((o) => {
      if (!o.isMesh) return
      const m = o.material
      const mat = new T.MeshLambertMaterial({
        map: m.map,
        color: m.color,
        alphaTest: m.alphaTest || 0,
        side: T.DoubleSide,
      })
      if (m.alphaTest) mat.color.multiplyScalar(i < 2 ? 1.17 : 0.66)
      mat.shadowSide = T.DoubleSide
      parts.push({ geometry: o.geometry, material: mat, matrix: o.matrixWorld.clone() })
    })
    forest.push(parts)
  }
  return forest
}
export async function loadBike(renderer, simple = false) {
  return load(renderer, simple ? 'mtb' : 'bike')
}
const maps = new Map()
export function photo(name) {
  if (!maps.has(name))
    maps.set(
      name,
      new T.TextureLoader().loadAsync(url(name + '.webp')).then((t) => {
        t.wrapS = t.wrapT = T.RepeatWrapping
        t.anisotropy = 4
        if (!name.endsWith('_nor')) t.colorSpace = T.SRGBColorSpace
        return t
      }),
    )
  return maps.get(name)
}
export async function loadLandscape(renderer, idx) {
  const road = ['brown_mud_dry', 'forest_ground_04', 'grass_path_3'][idx]
  const names = [
    road,
    road + '_nor',
    'rocky_terrain_02',
    'rocky_terrain_02_nor',
    'mossy_rock',
    'mossy_rock_nor',
    idx === 2 ? 'sunset' : 'day',
    'jersey',
  ]
  trees ??= evergreens(renderer)
  const [forest, images, racer, rival] = await Promise.all([
    trees,
    Promise.all(names.map(photo)),
    loadBike(renderer),
    loadBike(renderer, true),
  ])
  const [track, normal, grass, grassNormal, stone, stoneNormal, sky, jersey] = images
  return { forest, racer, rival, track, normal, grass, grassNormal, stone, stoneNormal, sky, jersey }
}
