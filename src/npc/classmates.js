import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

/**
 * 下课后留在教室的三个同学：鲸鱼娘（VRM）+ 奶龙 / 奶蛙（透明立牌兜底）。
 * 框架先接好：靠近 2m 按 E → 转向你 + 头顶气泡 + 一句字幕；走开 / 5 秒自动结束。
 * 台词从 lines.json 的 CM_1/2/3 读，内容以后替换。
 */
export class Classmates {
  constructor({ scene, data, world, player, bits, state, ui, audio, lines }) {
    this.scene = scene
    this.data = data
    this.world = world
    this.player = player
    this.bits = bits
    this.state = state
    this.ui = ui
    this.audio = audio
    this.lines = lines

    this.rooms = data.rooms || []
    this.roomById = new Map(this.rooms.map((r) => [r.id, r]))
    this.roomIds = new Set(this.rooms.map((r) => r.id))
    this.currentRoom = null
    this.origin = [100, 0, 0]
    this.list = []
    this.nearest = null
    this.talk = null
    this.talkTimer = 0
    this.bubbleEl = document.getElementById('bubble')
    this.canTalk = false
    this.vrmReady = false
    this.seatH = 0.46

    this._tmp = new THREE.Vector3()
    this._build()
    // 12MB 的 VRM 不阻塞冷启动：进教室或 5 秒后再拉
    this._whaleStarted = false
    this._whaleTimer = 0
  }

  _build() {
    const [ox, oy, oz] = this.origin
    // 三个人的座位相对房间中心固定；换教室时整组搬过去。
    // 站位从左到右：鲸鱼娘、奶蛙、奶龙，后排也留一组视觉纵深。
    const defs = [
      // baseRotY: 可选固定朝向（弧度）；默认 null，继续跟随玩家/镜头动态转向
      { id: 'cm_whale', name: '鲸鱼娘', line: 'CM_1', lines: ['CM_1', 'CM_1B', 'CM_1C'], kind: 'vrm', pos: [-3.25, 0, -0.35], baseRotY: null },
      { id: 'cm_nailong', name: '奶龙', line: 'CM_2', lines: ['CM_2', 'CM_2B', 'CM_2C'], kind: 'mascot', pos: [3.25, 0, -0.35], baseRotY: null },
      { id: 'cm_naiwa', name: '奶蛙', line: 'CM_3', lines: ['CM_3', 'CM_3B', 'CM_3C'], kind: 'mascot', pos: [1.65, 0, -1.25], baseRotY: null }
    ]
    for (const d of defs) {
      const g = new THREE.Group()
      g.position.set(ox + d.pos[0], oy + d.pos[1], oz + d.pos[2])
      g.visible = false
      this.scene.add(g)
      const cm = { ...d, group: g, object: null, baseY: oy + d.pos[1], chair: null }
      cm.chair = this._chair()
      g.add(cm.chair)
      // 桌子放在人物和镜头之间，挡住腿；远看就是三个人坐在课桌前
      cm.desk = this._desk()
      g.add(cm.desk)
      if (d.kind === 'vrm') {
        cm.object = this._placeholder()
        g.add(cm.object)
      } else if (d.kind === 'mascot') {
        this._mascot(cm)
      } else {
        this._billboard(cm)
      }
      this.list.push(cm)
    }
  }

  /** 简单椅子：坐面在 seatH，靠背朝 -Z，和人物朝向一起转 */
  _chair() {
    const g = new THREE.Group()
    const mat = new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.7, metalness: 0.45 })
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.56), mat)
    seat.position.set(0, this.seatH, 0)
    seat.castShadow = true
    g.add(seat)
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.07), mat)
    back.position.set(0, this.seatH + 0.36, -0.245)
    back.castShadow = true
    g.add(back)
    for (const [x, z] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.2], [0.24, 0.2]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, this.seatH, 0.055), mat)
      leg.position.set(x, this.seatH / 2, z)
      g.add(leg)
    }
    return g
  }

  /** 小课桌：朝镜头一侧放，遮住腿，让立牌/VRM 都像坐在桌前 */
  _desk() {
    const g = new THREE.Group()
    const wood = new THREE.MeshStandardMaterial({ color: 0xcbb999, roughness: 0.9 })
    const metal = new THREE.MeshStandardMaterial({ color: 0x62656a, roughness: 0.6, metalness: 0.4 })
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 0.56), wood)
    top.position.set(0, 0.74, 0.62)
    top.castShadow = true
    top.receiveShadow = true
    g.add(top)
    for (const x of [-0.48, 0.48]) {
      for (const z of [0.42, 0.82]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.05), metal)
        leg.position.set(x, 0.36, z)
        g.add(leg)
      }
    }
    return g
  }

  _placeholder() {
    const g = new THREE.Group()
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.3, 0.9, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0x5b6f8a, roughness: 0.8 })
    )
    body.position.y = 0.8
    body.castShadow = true
    g.add(body)
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xe6c9ae, roughness: 0.9 })
    )
    head.position.y = 1.52
    head.castShadow = true
    g.add(head)
    return g
  }

  _mascotGeo() {
    if (!this._mg) {
      this._mg = {
        sphere: new THREE.SphereGeometry(1, 24, 16),
        cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
        cone: new THREE.ConeGeometry(1, 1, 10),
        box: new THREE.BoxGeometry(1, 1, 1)
      }
      this._mgMat = new Map()
    }
    return this._mg
  }

  _mascotMat(color, roughness = 0.72) {
    const key = color + ':' + roughness
    if (!this._mgMat.has(key)) {
      this._mgMat.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 }))
    }
    return this._mgMat.get(key)
  }

  _mascotPart(parent, kind, color, pos, scale, rot) {
    const m = new THREE.Mesh(this._mascotGeo()[kind], this._mascotMat(color))
    m.position.set(pos[0], pos[1], pos[2])
    if (typeof scale === 'number') m.scale.setScalar(scale)
    else m.scale.set(scale[0], scale[1], scale[2])
    if (rot) m.rotation.set(rot[0], rot[1], rot[2])
    m.castShadow = true
    m.receiveShadow = true
    parent.add(m)
    return m
  }

  _mascotLimb(parent, color, a, b, r) {
    const dir = new THREE.Vector3().subVectors(b, a)
    const len = dir.length()
    const m = new THREE.Mesh(this._mascotGeo().cyl, this._mascotMat(color))
    m.position.copy(a).add(b).multiplyScalar(0.5)
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
    m.scale.set(r, len, r)
    m.castShadow = true
    parent.add(m)
    return m
  }

  _mascotEye(parent, x, y, z, size = 1) {
    // 眼白 + 绿色虹膜 + 黑瞳 + 高光，做出厚度，避免 2D 贴片感
    this._mascotPart(parent, 'sphere', 0xf8f1d6, [x, y, z], [0.115 * size, 0.125 * size, 0.06 * size])
    this._mascotPart(parent, 'sphere', 0x4c8a45, [x, y, z + 0.055 * size], [0.082 * size, 0.095 * size, 0.035 * size])
    this._mascotPart(parent, 'sphere', 0x171a17, [x, y, z + 0.082 * size], [0.045 * size, 0.055 * size, 0.022 * size])
    this._mascotPart(parent, 'sphere', 0xffffff, [x - 0.018 * size, y + 0.03 * size, z + 0.102 * size], 0.016 * size)
  }

  _mascotSeatedLegs(g, color, hipY = 0.56, z = 0.05) {
    for (const side of [-1, 1]) {
      const hip = new THREE.Vector3(side * 0.19, hipY, z)
      const knee = new THREE.Vector3(side * 0.22, hipY - 0.03, z + 0.26)
      const ankle = new THREE.Vector3(side * 0.23, 0.14, z + 0.4)
      this._mascotLimb(g, color, hip, knee, 0.085)
      this._mascotLimb(g, color, knee, ankle, 0.07)
      this._mascotPart(g, 'sphere', color, [side * 0.23, 0.08, z + 0.47], [0.12, 0.065, 0.18])
    }
  }

  _mascot(cm) {
    const g = new THREE.Group()
    if (cm.id === 'cm_nailong') this._buildNailong(g)
    else this._buildNaiwa(g)
    // 缩到接近 1.5m 的坐姿比例，并抬到椅面上
    g.scale.setScalar(0.78)
    g.position.y = 0.12
    cm.object = g
    cm.group.add(g)
  }

  _buildNailong(g) {
    const body = 0xf3a23a
    const dark = 0xdf7f28
    const belly = 0xf7e4c4
    const hand = 0x8e5a2f
    // 奶龙：橙色圆身、大脑袋、奶油肚、绿色大眼睛、短手短脚
    this._mascotPart(g, 'sphere', body, [0, 0.94, 0], [0.47, 0.53, 0.39])
    this._mascotPart(g, 'sphere', belly, [0, 0.91, 0.33], [0.33, 0.38, 0.08])
    this._mascotPart(g, 'sphere', body, [0, 1.45, 0.01], [0.49, 0.44, 0.42])
    this._mascotPart(g, 'sphere', body, [0, 1.32, 0.34], [0.28, 0.16, 0.16])
    // 头顶小角
    this._mascotPart(g, 'cone', dark, [-0.22, 1.79, 0.0], [0.07, 0.14, 0.07], [0, 0, -0.28])
    this._mascotPart(g, 'cone', dark, [0.22, 1.79, 0.0], [0.07, 0.14, 0.07], [0, 0, 0.28])
    this._mascotEye(g, -0.17, 1.52, 0.37, 1.0)
    this._mascotEye(g, 0.17, 1.52, 0.37, 1.0)
    this._mascotPart(g, 'sphere', dark, [0, 1.34, 0.5], [0.055, 0.035, 0.03])
    this._mascotPart(g, 'box', 0x3a2115, [0, 1.29, 0.48], [0.16, 0.018, 0.018])
    // 坐着的前腿；桌面会挡住小腿
    this._mascotSeatedLegs(g, body, 0.58, 0.03)
    // 手臂自然搭在桌面/身前
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Vector3(side * 0.39, 1.12, 0.06)
      const elbow = new THREE.Vector3(side * 0.53, 0.9, 0.21)
      const handP = new THREE.Vector3(side * 0.45, 0.76, 0.35)
      this._mascotLimb(g, body, shoulder, elbow, 0.075)
      this._mascotLimb(g, body, elbow, handP, 0.06)
      this._mascotPart(g, 'sphere', hand, [side * 0.45, 0.75, 0.36], [0.075, 0.06, 0.055])
    }
    // 尾巴
    this._mascotPart(g, 'cone', dark, [0, 0.5, -0.36], [0.11, 0.42, 0.11], [1.2, 0, 0])
  }

  _buildNaiwa(g) {
    const body = 0xf0cd3b
    const belly = 0xf5e7ad
    const hand = 0x9b8a49
    // 奶蛙：黄色梨形身体、大圆头、绿色大眼、橄榄色手
    this._mascotPart(g, 'sphere', body, [0, 0.93, 0], [0.51, 0.54, 0.44])
    this._mascotPart(g, 'sphere', belly, [0, 0.9, 0.37], [0.36, 0.4, 0.09])
    this._mascotPart(g, 'sphere', body, [0, 1.46, 0.01], [0.43, 0.38, 0.38])
    this._mascotEye(g, -0.16, 1.53, 0.32, 1.1)
    this._mascotEye(g, 0.16, 1.53, 0.32, 1.1)
    this._mascotPart(g, 'box', 0x5b3b1e, [0, 1.34, 0.45], [0.18, 0.018, 0.018])
    // 双手抱在肚前
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Vector3(side * 0.41, 1.17, 0.05)
      const elbow = new THREE.Vector3(side * 0.42, 0.93, 0.25)
      const handP = new THREE.Vector3(side * 0.07, 0.82, 0.45)
      this._mascotLimb(g, body, shoulder, elbow, 0.085)
      this._mascotLimb(g, body, elbow, handP, 0.07)
      this._mascotPart(g, 'sphere', hand, [side * 0.07, 0.81, 0.47], [0.09, 0.075, 0.06])
    }
    this._mascotSeatedLegs(g, body, 0.56, 0.03)
  }

  _billboard(cm) {
    const tex = new THREE.TextureLoader().load(cm.img)
    tex.colorSpace = THREE.SRGBColorSpace
    const aspect = tex.image ? tex.image.width / tex.image.height : 0.55
    const h = 1.38
    const w = Math.max(0.45, Math.min(1.3, h * aspect))
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    )
    // 立牌底边落在椅面上，看起来是坐着而不是悬空
    mesh.position.y = this.seatH + h / 2
    mesh.castShadow = false
    cm.group.add(mesh)
    cm.object = mesh
    cm.billboard = true
  }

  async _loadWhale() {
    const cm = this.list.find((c) => c.kind === 'vrm')
    if (!cm) return
    const t0 = performance.now()
    try {
      // 动态引入：three-vrm 只在真正要加载 VRM 时才进主包
      const { VRMLoaderPlugin, VRMUtils } = await import('@pixiv/three-vrm')
      const loader = new GLTFLoader()
      loader.register((parser) => new VRMLoaderPlugin(parser))
      const gltf = await new Promise((resolve, reject) => {
        loader.load('/models/characters/deepseek-reset.vrm', resolve, undefined, reject)
      })
      const vrm = gltf.userData.vrm
      if (!vrm) throw new Error('VRM 没有 userData.vrm')
      VRMUtils.removeUnnecessaryVertices?.(gltf.scene)
      VRMUtils.combineSkeletons?.(gltf.scene)
      vrm.scene.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true
          o.receiveShadow = true
          o.frustumCulled = false
        }
      })
      // 按包围盒缩放到 1.55m，并把脚底对到 y=0
      const box = new THREE.Box3().setFromObject(vrm.scene)
      const size = box.getSize(new THREE.Vector3())
      const scale = size.y > 0.01 ? 1.55 / size.y : 1
      vrm.scene.scale.setScalar(scale)
      const box2 = new THREE.Box3().setFromObject(vrm.scene)
      vrm.scene.position.y = -box2.min.y
      vrm.scene.rotation.y = Math.PI // VRM 默认朝 +Z，先面向房间内侧
      cm.group.remove(cm.object)
      cm.object = vrm.scene
      cm.group.add(vrm.scene)
      cm.vrm = vrm
      this._seatVrm(vrm)
      this.vrmReady = true
      window.__PERF__?.push({ type: 'whale', dur: performance.now() - t0 })
      window.__BOOT__?.push({ name: 'vrm', t: +performance.now().toFixed(0), dur: +(performance.now() - t0).toFixed(0) })
      console.info('[classmates] 鲸鱼娘 VRM 已加载')
    } catch (err) {
      window.__PERF__?.push({ type: 'whale-failed', dur: performance.now() - t0 })
      console.warn('[classmates] VRM 加载失败，保留占位小人：', err)
    }
  }

  /** 把 VRM 摆成坐姿：髋部下沉 + 大腿前伸 + 小腿垂下来 */
  _seatVrm(vrm) {
    try {
      const hips = vrm.humanoid.getNormalizedBoneNode('hips')
      if (hips) hips.position.y -= 0.26
      for (const side of ['left', 'right']) {
        const upper = vrm.humanoid.getNormalizedBoneNode(side + 'UpperLeg')
        const lower = vrm.humanoid.getNormalizedBoneNode(side + 'LowerLeg')
        if (upper) upper.rotation.x = -Math.PI / 2
        if (lower) lower.rotation.x = Math.PI / 2
      }
    } catch (err) {
      console.warn('[classmates] 坐姿骨骼调整失败：', err)
    }
  }

  /** 任意一间教室里都能聊天；答题 / 被追时禁用 */
  _refreshCanTalk() {
    this.canTalk =
      this.state.is('Play') &&
      this.roomIds.has(this.player.zone) &&
      !this.bits.questionOpen &&
      this.bits.getPhase('phone_walk') !== 'chase'
    return this.canTalk
  }

  _facePlayer(cm) {
    if (!cm.object) return
    // 只转人物本体，椅子和桌子保持不动
    if (typeof cm.baseRotY === 'number') {
      cm.object.rotation.y = cm.baseRotY
      return
    }
    const dx = this.player.pos.x - cm.group.position.x
    const dz = this.player.pos.z - cm.group.position.z
    cm.object.rotation.y = Math.atan2(dx, dz)
  }

  _faceCamera(camera) {
    for (const cm of this.list) {
      if (!cm.object) continue
      if (typeof cm.baseRotY === 'number') {
        cm.object.rotation.y = cm.baseRotY
        continue
      }
      // 立牌和 VRM 都转向镜头；坐着也能看清脸
      cm.object.rotation.y =
        Math.atan2(camera.position.x - cm.group.position.x, camera.position.z - cm.group.position.z)
    }
  }

  _startTalk(cm) {
    this.talk = cm
    this.talkTimer = 5
    this._facePlayer(cm)
    this.audio.select()
    const keys = cm.lines && cm.lines.length ? cm.lines : [cm.line]
    const key = keys[cm.lineIndex % keys.length]
    cm.lineIndex = ((cm.lineIndex || 0) + 1) % keys.length
    this.ui.subtitle(this.lines[key], 3)
    this._bubble(`…`)
  }

  endTalk() {
    this.talk = null
    this.talkTimer = 0
    this._hideBubble()
  }

  /** E 键入口：靠近同学时开始/结束对话；返回 true 表示这次 E 已被聊天消费 */
  tryTalk() {
    if (!this._refreshCanTalk()) return false
    if (this.talk) {
      this.endTalk()
      return true
    }
    if (!this.nearest) return false
    this._startTalk(this.nearest)
    return true
  }

  promptText() {
    if (!this._refreshCanTalk()) return ''
    if (this.talk) return 'End'
    return this.nearest ? 'Talk' : ''
  }

  _bubble(text) {
    if (!this.bubbleEl) return
    this.bubbleEl.textContent = text
    this.bubbleEl.classList.add('show')
    this.bubbleShownAt = performance.now()
  }

  _hideBubble() {
    if (!this.bubbleEl) return
    this.bubbleEl.classList.remove('show')
  }

  /** 三个人共用一套模型：玩家进哪间教室，就把整组座位搬到那间教室 */
  _syncRoom() {
    const room = this.roomById.get(this.player.zone) || null
    if (room === this.currentRoom) return
    if (this.talk) this.endTalk()
    this.currentRoom = room
    for (const cm of this.list) {
      if (!room) {
        cm.group.visible = false
        continue
      }
      const [ox, oy, oz] = room.origin
      this.origin = [ox, oy, oz]
      cm.baseY = oy
      cm.group.position.set(ox + cm.pos[0], oy, oz + cm.pos[2])
      cm.group.visible = true
    }
  }

  /** 开场后主动预加载 VRM：避免第一次进 01 班才解析 12MB 文件 */
  preload() {
    if (this._whaleStarted) return
    this._whaleStarted = true
    this._loadWhale()
  }

  update(dt, camera) {
    this._refreshCanTalk()
    this._syncRoom()

    this._whaleTimer += dt
    if (!this._whaleStarted && (this.roomIds.has(this.player.zone) || this._whaleTimer > 5)) {
      this._whaleStarted = true
      this._loadWhale()
    }

    const visible = !!this.currentRoom
    for (const cm of this.list) cm.group.visible = visible

    if (visible) {
      // 鲸鱼娘的 VRM 需要每帧 update（spring bone / lookAt 用）
      for (const cm of this.list) {
        if (cm.vrm) cm.vrm.update(dt)
      }
      // 轻微呼吸浮动
      const t = performance.now() / 1000
      for (const cm of this.list) {
        if (cm.group.children.length) cm.group.position.y = cm.baseY + Math.sin(t * 1.6 + cm.pos[0]) * 0.012
      }
      this._faceCamera(camera)
    }

    // 最近的同学（2m 内）
    this.nearest = null
    if (visible && this.canTalk) {
      let best = null
      let bestD = 4
      for (const cm of this.list) {
        const dx = cm.group.position.x - this.player.pos.x
        const dz = cm.group.position.z - this.player.pos.z
        const d = dx * dx + dz * dz
        if (d < bestD) {
          bestD = d
          best = cm
        }
      }
      this.nearest = best
    }

    if (this.talk) {
      this.talkTimer -= dt
      const cm = this.talk
      const dx = cm.group.position.x - this.player.pos.x
      const dz = cm.group.position.z - this.player.pos.z
      if (!this.canTalk || this.talkTimer <= 0 || dx * dx + dz * dz > 6.25) {
        this.endTalk()
      } else {
        this._facePlayer(cm)
      }
    }

    // 气泡 1.5 秒后自动收，字幕继续留到 3 秒
    if (this.talk && this.bubbleEl?.classList.contains('show') && performance.now() - this.bubbleShownAt > 1500) {
      this._hideBubble()
    }
    this._projectBubble(camera)
  }

  _projectBubble(camera) {
    const el = this.bubbleEl
    if (!el || !this.talk || !camera) return
    if (!el.classList.contains('show')) return
    const cm = this.talk
    this._tmp.set(cm.group.position.x, cm.group.position.y + 1.95, cm.group.position.z)
    this._tmp.project(camera)
    const x = (this._tmp.x * 0.5 + 0.5) * window.innerWidth
    const y = (-this._tmp.y * 0.5 + 0.5) * window.innerHeight
    el.style.left = `${x}px`
    el.style.top = `${y}px`
  }
}
