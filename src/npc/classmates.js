import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { loadClassroomModel } from './character-models.js'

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
    this._addDeskColliders()
    // 01 班固定保留原来的三人组；鲸鱼娘的 VRM 只加载一次，离开教室时缓存复用。
    this._whaleStarted = true
    this._whaleTimer = 0
    this.whaleScene = null
    this.whaleVrm = null
    // 用户提供的 5 个角色 GLB/FBX：后台加载，加载完成后替换程序化占位模型。
    this._loadSuppliedModels()
  }

  async _loadSuppliedModels() {
    const loaded = await Promise.all(this.rosterIds.map(async (id) => [id, await loadClassroomModel(id)]))
    for (const [id, model] of loaded) {
      if (!model) continue
      const old = this.roster.get(id)
      if (old && old.parent) old.parent.remove(old)
      model.visible = false
      this.scene.add(model)
      this.roster.set(id, model)
      const cm = this.list.find((c) => c.character === id)
      if (cm) {
        if (cm.object && cm.object.parent) cm.object.parent.remove(cm.object)
        cm.faceOffset = 0
        model.position.set(0, 0, cm.seatModelZ ?? 0.04)
        model.rotation.set(0, Math.PI, 0)
        model.visible = true
        cm.object = model
        cm.group.add(model)
      }
    }
  }

  _build() {
    const [ox, oy, oz] = this.origin
    // 每个教室固定三把椅子/三张桌子；具体坐哪三个形象由 _assignRoom 随机抽。
    const slots = [
      { id: 'cm_slot_a', pos: [-3.2, 0, -0.45], modelZ: 0 },
      { id: 'cm_slot_b', pos: [0, 0, -1.15], modelZ: 0 },
      { id: 'cm_slot_c', pos: [3.2, 0, -0.45], modelZ: 0 }
    ]
    for (const d of slots) {
      const g = new THREE.Group()
      g.position.set(ox + d.pos[0], oy + d.pos[1], oz + d.pos[2])
      g.visible = false
      this.scene.add(g)
      const cm = { ...d, name: '', line: 'CM_1', lines: ['CM_1'], baseRotY: null, faceOffset: 0, group: g, object: null, baseY: oy + d.pos[1], chair: null }
      cm.chair = this._chair()
      // 椅子与桌面统一朝向黑板/讲台（-Z），靠背在 +Z 侧，避免桌椅与同学坐反
      cm.chair.position.z = 0
      g.add(cm.chair)
      cm.desk = this._desk()
      g.add(cm.desk)
      this.list.push(cm)
    }
    // 10 个参考形象只建一次，教室里每次随机把其中 3 个挂到座位上。
    this._buildRoster()
  }

  /** 仅给 01 班的 3 张专属课桌登记碰撞体（其余教室不生成多余桌椅，避免空气墙与穿模）。 */
  _addDeskColliders() {
    const desks = [
      { x: -3.2, z: -0.45 },
      { x: 0, z: -1.15 },
      { x: 3.2, z: -0.45 }
    ]
    for (const room of this.rooms) {
      if (room.id !== 'classroom') continue
      const zone = this.world?.zones?.[room.id]
      if (!zone || !Array.isArray(zone.colliders) || !room.origin) continue
      const [ox, oy, oz] = room.origin
      for (const d of desks) {
        // 桌面 1.15 x 0.56，朝黑板方向位于角色组本地 z=-0.64
        const cx = ox + d.x
        const cz = oz + d.z - 0.64
        zone.colliders.push({
          min: new THREE.Vector3(cx - 0.575, oy, cz - 0.28),
          max: new THREE.Vector3(cx + 0.575, oy + 0.74, cz + 0.28)
        })
      }
    }
  }

  _buildRoster() {
    this.rosterIds = ['dino', 'capyA', 'bullA', 'grubB', 'rooA']
    this.roster = new Map()
    for (const id of this.rosterIds) {
      const g = this._buildCharacter(id)
      g.visible = false
      this.scene.add(g)
      this.roster.set(id, g)
    }
  }

  /**
   * 固定两间教室放 5 位不重复同学，其余 6 间保持空旷整洁：
   * - 01 班（classroom）：奶龙 + 水豚噜噜 + 牛来（3 人，用专属前排桌椅）
   * - 03 班（classroom_3）：奶蛙 + 美团袋鼠团团（2 人，直接落座在教室原有课桌椅上，零重叠穿模）
   */
  _assignRoom(room) {
    if (!room) return
    const ROOM_CAST = {
      classroom: [
        { id: 'dino', pos: [-3.2, 0, -0.45], lines: ['CM_1', 'CM_1B', 'CM_1C'], ownFurniture: true, seatModelZ: 0.04 },
        { id: 'capyA', pos: [0, 0, -1.15], lines: ['CM_2', 'CM_2B', 'CM_2C'], ownFurniture: true, seatModelZ: 0.04 },
        { id: 'bullA', pos: [3.2, 0, -0.45], lines: ['CM_3', 'CM_3B', 'CM_3C'], ownFurniture: true, seatModelZ: 0.04 }
      ],
      classroom_3: [
        { id: 'grubB', pos: [-2.6, 0, -0.66], lines: ['CM_4', 'CM_4B'], ownFurniture: false, seatModelZ: -0.02 },
        { id: 'rooA', pos: [2.6, 0, -0.66], lines: ['CM_5', 'CM_5B'], ownFurniture: false, seatModelZ: -0.02 }
      ]
    }
    const cast = ROOM_CAST[room.id] || []
    const [ox, oy, oz] = room.origin
    this.list.forEach((cm, i) => {
      const spec = cast[i]
      if (cm.object && cm.object.parent) cm.object.parent.remove(cm.object)
      cm.object = null
      cm.character = null
      cm.vrm = null
      if (!spec) {
        cm.activeSlot = false
        cm.group.visible = false
        return
      }
      cm.activeSlot = true
      cm.character = spec.id
      cm.name = this._characterName(spec.id)
      cm.kind = 'roster'
      cm.line = spec.lines[0]
      cm.lines = spec.lines
      cm.lineIndex = 0
      cm.seatModelZ = spec.seatModelZ
      cm.pos = spec.pos
      cm.baseY = oy
      cm.group.position.set(ox + spec.pos[0], oy, oz + spec.pos[2])
      cm.group.visible = true
      if (cm.chair) cm.chair.visible = spec.ownFurniture
      if (cm.desk) cm.desk.visible = spec.ownFurniture

      const proto = this.roster.get(spec.id)
      if (!proto) return
      cm.object = proto
      cm.faceOffset = 0
      proto.position.set(0, 0, spec.seatModelZ)
      proto.rotation.set(0, Math.PI, 0)
      proto.visible = true
      cm.group.add(proto)
    })
  }

  _assignOriginals() {
    const defs = [
      { id: 'cm_whale', name: '鲸鱼娘', kind: 'vrm', lines: ['CM_1', 'CM_1B', 'CM_1C'] },
      { id: 'cm_naiwa', name: '奶蛙', kind: 'mascot', lines: ['CM_3', 'CM_3B', 'CM_3C'] },
      { id: 'cm_nailong', name: '奶龙', kind: 'mascot', lines: ['CM_2', 'CM_2B', 'CM_2C'] }
    ]
    this.list.forEach((cm, i) => {
      const d = defs[i]
      if (!d) return
      if (cm.object && cm.object.parent) cm.object.parent.remove(cm.object)
      cm.id = d.id
      cm.name = d.name
      cm.line = d.lines[0]
      cm.lines = d.lines
      cm.kind = d.kind
      cm.character = d.id
      cm.vrm = null
      cm.billboard = false
      if (d.kind === 'vrm') {
        if (this.whaleScene) {
          cm.object = this.whaleScene
          cm.group.add(this.whaleScene)
          cm.vrm = this.whaleVrm
        } else {
          cm.object = this._placeholder()
          cm.group.add(cm.object)
          this._loadWhale(cm)
        }
      } else {
        const g = new THREE.Group()
        if (d.id === 'cm_nailong') this._buildNailong(g)
        else this._buildNaiwa(g)
        g.scale.setScalar(0.78)
        g.position.y = 0.12
        cm.object = g
        cm.group.add(g)
      }
    })
  }

  _characterName(id) {
    const names = {
      grubB: '奶蛙', dino: '奶龙', capyA: '水豚噜噜',
      bullA: '牛来', rooA: '美团袋鼠团团', whale: '大肥鱼'
    }
    return names[id] || id
  }

  _charEyePair(g, y, z, size = 1, iris = 0x4c8a45, x = 0.15) {
    this._mascotEye(g, -x, y, z, size, iris)
    this._mascotEye(g, x, y, z, size, iris)
  }

  _charMouth(g, y, z, w = 0.16, color = 0x5b3b1e) {
    this._mascotPart(g, 'box', color, [0, y, z], [w, 0.018, 0.018])
  }

  _charCheeks(g, color = 0xf3b49f, y = 1.12, z = 0.36, spread = 0.3) {
    for (const side of [-1, 1]) {
      this._mascotPart(g, 'sphere', color, [side * spread, y, z], [0.085, 0.045, 0.025])
    }
  }

  _charBody(g, {
    body, belly, headY = 1.24, bodyY = 0.72,
    bodyScale = [0.44, 0.5, 0.38], headScale = [0.46, 0.41, 0.4],
    bellyScale = [0.3, 0.35, 0.08], eyeY = 1.28, eyeZ = 0.34,
    eyeSize = 1, iris = 0x4c8a45, eyeX = 0.15, legs = true
  }) {
    this._mascotPart(g, 'sphere', body, [0, bodyY, 0], bodyScale)
    if (belly) this._mascotPart(g, 'sphere', belly, [0, bodyY - 0.03, bodyScale[2] + 0.02], bellyScale)
    this._mascotPart(g, 'sphere', body, [0, headY, 0.02], headScale)
    this._charEyePair(g, eyeY, eyeZ, eyeSize, iris, eyeX)
    if (legs) this._mascotSeatedLegs(g, body, 0.54, 0.03)
  }

  _charArms(g, body, hand = 0x8e5a2f, pose = 'lap') {
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Vector3(side * 0.37, 1.03, 0.04)
      if (pose === 'cheek') {
        const elbow = new THREE.Vector3(side * 0.55, 0.94, 0.18)
        const handP = new THREE.Vector3(side * 0.3, 1.16, 0.32)
        this._mascotLimb(g, body, shoulder, elbow, 0.072)
        this._mascotLimb(g, body, elbow, handP, 0.06)
        this._mascotPart(g, 'sphere', hand, [handP.x, handP.y, handP.z], [0.075, 0.06, 0.055])
      } else {
        const elbow = new THREE.Vector3(side * 0.5, 0.84, 0.2)
        const handP = new THREE.Vector3(side * 0.26, 0.78, 0.36)
        this._mascotLimb(g, body, shoulder, elbow, 0.075)
        this._mascotLimb(g, body, elbow, handP, 0.06)
        this._mascotPart(g, 'sphere', hand, [handP.x, handP.y, handP.z], [0.08, 0.065, 0.06])
      }
    }
  }

  _charHorn(g, x, y, z, color = 0xe9d6a8, s = 1, rotZ = 0.25) {
    this._mascotPart(g, 'cone', color, [x, y, z], [0.09 * s, 0.2 * s, 0.09 * s], [0, 0, rotZ])
  }

  _charTail(g, color, y = 0.48, z = -0.38, s = 1) {
    this._mascotPart(g, 'cone', color, [0, y, z], [0.1 * s, 0.42 * s, 0.1 * s], [1.15, 0, 0])
  }

  _buildCharacter(id) {
    const g = new THREE.Group()
    g.scale.setScalar(0.82)
    g.position.y = 0.06

    if (id === 'grubA' || id === 'grubB') {
      const body = 0xf0c93a
      const belly = 0xf8efc9
      const green = 0x5f8f42
      this._charBody(g, { body, belly, headY: 1.24, bodyY: 0.7, bodyScale: [0.46, 0.5, 0.4], headScale: [0.49, 0.42, 0.42], bellyScale: [0.3, 0.36, 0.08], eyeY: 1.3, eyeZ: 0.37, eyeSize: 1.1 })
      // 奶蛙是梨形/水滴形，不是标准圆球
      this._mascotPart(g, 'sphere', body, [0, 0.47, 0.01], [0.43, 0.3, 0.37])
      this._charArms(g, body, 0x9b7b36, 'cheek')
      this._charCheeks(g, 0xf2b8a4, 1.15, 0.37, 0.3)
      this._charMouth(g, 1.17, 0.4, 0.15, 0x6b4a20)
      if (id === 'grubA') {
        this._mascotLimb(g, green, new THREE.Vector3(-0.12, 1.6, 0.02), new THREE.Vector3(-0.22, 1.82, 0.02), 0.035)
        this._mascotLimb(g, green, new THREE.Vector3(0.12, 1.6, 0.02), new THREE.Vector3(0.22, 1.82, 0.02), 0.035)
        this._mascotPart(g, 'sphere', green, [-0.22, 1.84, 0.02], [0.07, 0.07, 0.07])
        this._mascotPart(g, 'sphere', green, [0.22, 1.84, 0.02], [0.07, 0.07, 0.07])
      } else {
        // 奶蛙：梨形黄身体、绿眼睛、手贴嘴边，没有叶子/犄角。
        this._mascotPart(g, 'sphere', 0xf7e9b0, [0, 1.27, 0.4], [0.23, 0.13, 0.08])
        this._mascotPart(g, 'sphere', 0x4f8a43, [0, 1.34, 0.44], [0.035, 0.05, 0.025])
        this._mascotPart(g, 'sphere', 0xf2b6a3, [0, 1.21, 0.45], [0.055, 0.025, 0.025])
      }
      for (const side of [-1, 1]) {
        this._mascotPart(g, 'sphere', body, [side * 0.23, 0.1, 0.25], [0.11, 0.075, 0.16])
      }
      return g
    }

    if (id === 'dino') {
      const body = 0xf2a33c
      const belly = 0xf8e7b8
      const horn = 0xf0d9a6
      this._charBody(g, { body, belly, headY: 1.24, bodyY: 0.7, bodyScale: [0.46, 0.5, 0.4], headScale: [0.47, 0.42, 0.42], eyeY: 1.28, eyeZ: 0.36, eyeSize: 1.12, iris: 0x37834a })
      this._charArms(g, body, 0xd17a2c)
      this._charCheeks(g, 0xf5b38e, 1.13, 0.38, 0.3)
      // 奶龙的小角要露在头顶前侧，不能埋在头发里
      this._charHorn(g, -0.27, 1.57, 0.25, horn, 1.0, -0.28)
      this._charHorn(g, 0.27, 1.57, 0.25, horn, 1.0, 0.28)
      this._mascotPart(g, 'sphere', body, [0, 1.15, 0.35], [0.22, 0.13, 0.17])
      this._mascotPart(g, 'sphere', 0x5a2e20, [0, 1.12, 0.46], [0.13, 0.08, 0.045])
      this._mascotPart(g, 'sphere', 0xce5f55, [0, 1.08, 0.475], [0.07, 0.035, 0.025])
      this._charTail(g, body, 0.48, -0.38, 1.05)
      for (const side of [-1, 1]) {
        this._mascotPart(g, 'sphere', 0x8b6338, [side * 0.24, 0.08, 0.47], [0.1, 0.06, 0.15])
      }
      return g
    }

    if (id === 'cat') {
      const body = 0xf1c83c
      const belly = 0xf8edc0
      this._charBody(g, { body, belly, headY: 1.24, bodyY: 0.7, bodyScale: [0.42, 0.48, 0.37], headScale: [0.47, 0.42, 0.41], eyeY: 1.29, eyeZ: 0.36, eyeSize: 1.1 })
      this._charArms(g, body, 0x93713a)
      this._charHorn(g, -0.2, 1.55, 0.02, 0xe9d6a8, 0.75, -0.35)
      this._charHorn(g, 0.2, 1.55, 0.02, 0xe9d6a8, 0.75, 0.35)
      this._mascotPart(g, 'cone', body, [-0.29, 1.55, 0.01], [0.15, 0.22, 0.08], [0.1, 0, -0.3])
      this._mascotPart(g, 'cone', body, [0.29, 1.55, 0.01], [0.15, 0.22, 0.08], [0.1, 0, 0.3])
      this._charMouth(g, 1.14, 0.4, 0.12, 0x6b4a20)
      this._mascotPart(g, 'sphere', 0x8c6a34, [0, 1.07, 0.42], [0.05, 0.035, 0.03])
      this._charTail(g, body, 0.5, -0.38, 0.95)
      return g
    }

    if (id === 'capyA' || id === 'capyB') {
      const body = 0xe9c65a
      const belly = 0xf6e7b0
      const orange = 0xf08a2d
      const shorts = 0xe8752d
      this._charBody(g, { body, belly, headY: 1.22, bodyY: 0.68, bodyScale: [0.45, 0.48, 0.4], headScale: [0.51, 0.43, 0.43], bellyScale: [0.3, 0.32, 0.08], eyeY: 1.26, eyeZ: 0.37, eyeSize: 1.0, iris: 0x3475b5, eyeX: 0.17 })
      // 耳朵
      this._mascotPart(g, 'sphere', body, [-0.4, 1.5, 0.02], [0.1, 0.14, 0.08])
      this._mascotPart(g, 'sphere', body, [0.4, 1.5, 0.02], [0.1, 0.14, 0.08])
      // 大橘色口鼻
      this._mascotPart(g, 'sphere', orange, [0, 1.12, 0.4], [0.27, 0.17, 0.1])
      this._mascotPart(g, 'sphere', 0x8f4a25, [0, 1.15, 0.48], [0.1, 0.035, 0.025])
      this._charMouth(g, 1.03, 0.43, 0.12, 0x5c3a1f)
      this._charCheeks(g, 0xf0a58d, 1.02, 0.4, 0.32)
      // 头顶橘子
      this._mascotPart(g, 'sphere', orange, [0, 1.67, 0.02], [0.18, 0.15, 0.18])
      this._mascotPart(g, 'cone', 0x4f8f3c, [0.12, 1.79, 0.02], [0.08, 0.13, 0.03], [0, 0, 0.5])
      // 橙色短裤
      this._mascotPart(g, 'box', shorts, [0, 0.55, 0], [0.38, 0.18, 0.34])
      // 斜挎包
      const bagColor = id === 'capyA' ? 0x6b4a2d : 0x5f8f42
      this._mascotLimb(g, 0x6b4a2d, new THREE.Vector3(-0.32, 1.0, 0.06), new THREE.Vector3(0.33, 0.62, 0.14), 0.028)
      this._mascotPart(g, 'box', bagColor, [0.34, 0.62, 0.2], [0.16, 0.18, 0.1])
      this._charArms(g, body, 0x8f6a3c)
      return g
    }

    if (id === 'bullA' || id === 'bullB') {
      const body = id === 'bullA' ? 0xe3b54f : 0xe7be72
      const belly = 0xf2dfac
      const muzzle = id === 'bullA' ? 0xe9a6a0 : 0xdca58d
      this._charBody(g, { body, belly, headY: 1.24, bodyY: 0.7, bodyScale: [0.44, 0.49, 0.39], headScale: [0.5, 0.43, 0.43], eyeY: 1.3, eyeZ: 0.37, eyeSize: 0.95, eyeX: 0.18 })
      // 耳朵 + 牛角
      this._mascotPart(g, 'sphere', body, [-0.43, 1.46, 0.02], [0.12, 0.09, 0.08])
      this._mascotPart(g, 'sphere', body, [0.43, 1.46, 0.02], [0.12, 0.09, 0.08])
      this._mascotPart(g, 'cone', 0x6b402a, [-0.34, 1.63, 0.27], [0.1, 0.26, 0.1], [0.12, 0, -0.55])
      this._mascotPart(g, 'cone', 0x6b402a, [0.34, 1.63, 0.27], [0.1, 0.26, 0.1], [0.12, 0, 0.55])
      this._mascotPart(g, 'sphere', muzzle, [0, 1.1, 0.4], [0.28, 0.17, 0.1])
      this._mascotPart(g, 'sphere', 0xb76e62, [0, 1.12, 0.48], [0.09, 0.035, 0.025])
      // 困倦的上眼皮
      for (const side of [-1, 1]) {
        this._mascotPart(g, 'sphere', body, [side * 0.18, 1.32, 0.39], [0.12, 0.065, 0.04])
        this._mascotPart(g, 'box', 0x6b4a20, [side * 0.18, 1.36, 0.41], [0.16, 0.018, 0.018], [0, 0, side * 0.12])
      }
      this._charMouth(g, 1.02, 0.43, 0.13, 0x5b3b1e)
      this._charCheeks(g, 0xedaa9d, 1.05, 0.4, 0.31)
      this._charTail(g, body, 0.5, -0.38, 1.0)
      this._mascotPart(g, 'sphere', 0x6b4a2d, [0, 0.44, -0.58], [0.09, 0.08, 0.09])
      return g
    }

    // rooA / rooB：长耳朵袋鼠
    const body = id === 'rooA' ? 0xf2c53a : 0xf4d15b
    const belly = 0xf8edc4
    const earInner = 0xe8aa80
    this._charBody(g, { body, belly, headY: 1.23, bodyY: 0.69, bodyScale: [0.42, 0.48, 0.38], headScale: [0.45, 0.4, 0.4], eyeY: 1.28, eyeZ: 0.35, eyeSize: 1.0, eyeX: 0.15 })
    this._charArms(g, body, 0x9b7135)
    // 长耳朵
    for (const side of [-1, 1]) {
      this._mascotPart(g, 'sphere', body, [side * 0.22, 1.62, 0.0], [0.1, 0.3, 0.08], [0, 0, side * 0.18])
      this._mascotPart(g, 'sphere', earInner, [side * 0.22, 1.62, 0.06], [0.05, 0.19, 0.03], [0, 0, side * 0.18])
    }
    this._mascotPart(g, 'sphere', body, [0, 1.1, 0.37], [0.2, 0.12, 0.16])
    this._mascotPart(g, 'sphere', 0x6b3b22, [0, 1.12, 0.46], [0.075, 0.055, 0.04])
    this._charMouth(g, 1.03, 0.44, 0.12, 0x5b3b1e)
    this._charCheeks(g, 0xf0b088, 1.08, 0.39, 0.29)
    // 袋鼠大脚 + 尾巴
    for (const side of [-1, 1]) {
      this._mascotPart(g, 'sphere', body, [side * 0.25, 0.08, 0.47], [0.17, 0.07, 0.25])
    }
    this._mascotPart(g, 'cone', body, [0, 0.48, -0.42], [0.11, 0.5, 0.11], [1.05, 0, 0])
    return g
  }

  /** 简单椅子：坐面在 seatH，靠背朝 -Z，和人物朝向一起转 */
  _chair() {
    const g = new THREE.Group()
    const mat = new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.7, metalness: 0.45 })
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.56), mat)
    seat.position.set(0, this.seatH, 0.08)
    seat.castShadow = true
    g.add(seat)
    // 椅背放在 +Z 侧（+0.48留足安全间隙），让同学背靠椅背、面朝讲台黑板（-Z），转身也不穿椅背
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.07), mat)
    back.position.set(0, this.seatH + 0.36, 0.48)
    back.castShadow = true
    g.add(back)
    for (const [x, z] of [[-0.24, -0.12], [0.24, -0.12], [-0.24, 0.28], [0.24, 0.28]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, this.seatH, 0.055), mat)
      leg.position.set(x, this.seatH / 2, z)
      g.add(leg)
    }
    return g
  }

  /** 小课桌：放在同学身前讲台侧（-0.64留足防穿模间隙），与教室内其他桌椅保持同一朝向 */
  _desk() {
    const g = new THREE.Group()
    const wood = new THREE.MeshStandardMaterial({ color: 0xcbb999, roughness: 0.9 })
    const metal = new THREE.MeshStandardMaterial({ color: 0x62656a, roughness: 0.6, metalness: 0.4 })
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 0.56), wood)
    top.position.set(0, 0.74, -0.64)
    top.castShadow = true
    top.receiveShadow = true
    g.add(top)
    for (const x of [-0.48, 0.48]) {
      for (const z of [-0.84, -0.44]) {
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

  _mascotEye(parent, x, y, z, size = 1, irisColor = 0x4c8a45) {
    // 眼白 + 虹膜 + 黑瞳 + 高光，做出厚度，避免 2D 贴片感
    this._mascotPart(parent, 'sphere', 0xf8f1d6, [x, y, z], [0.115 * size, 0.125 * size, 0.06 * size])
    this._mascotPart(parent, 'sphere', irisColor, [x, y, z + 0.055 * size], [0.082 * size, 0.095 * size, 0.035 * size])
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

  async _loadWhale(cm = this.list.find((c) => c.kind === 'vrm')) {
    if (!cm) return
    if (this.whaleScene) {
      if (cm.object && cm.object.parent) cm.object.parent.remove(cm.object)
      cm.object = this.whaleScene
      cm.group.add(this.whaleScene)
      cm.vrm = this.whaleVrm
      return
    }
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
      this.whaleScene = vrm.scene
      this.whaleVrm = vrm
      // 加载期间玩家可能已经离开 01 班，此时只缓存，不把鲸鱼娘塞进别的教室。
      if (cm.kind === 'vrm') {
        cm.group.remove(cm.object)
        cm.object = vrm.scene
        cm.group.add(vrm.scene)
        cm.vrm = vrm
        this._seatVrm(vrm)
        this.vrmReady = true
      }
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
      cm.object.rotation.y = cm.baseRotY + (cm.faceOffset || 0)
      return
    }
    const dx = this.player.pos.x - cm.group.position.x
    const dz = this.player.pos.z - cm.group.position.z
    cm.object.rotation.y = Math.atan2(dx, dz) + (cm.faceOffset || 0)
  }

  _faceCamera(camera, dt = 0.016) {
    const k = 1 - Math.exp(-7 * dt)
    for (const cm of this.list) {
      if (!cm.object) continue
      if (typeof cm.baseRotY === 'number') {
        cm.object.rotation.y = cm.baseRotY + (cm.faceOffset || 0)
        continue
      }
      const dx = this.player.pos.x - cm.group.position.x
      const dz = this.player.pos.z - cm.group.position.z
      const distSq = dx * dx + dz * dz
      // 默认端正坐好面向黑板/讲台（Math.PI，即 -Z）；当玩家靠近（3.2m 内）或对话时自然转身面向玩家
      const target =
        this.talk === cm || distSq < 10.24
          ? Math.atan2(dx, dz) + (cm.faceOffset || 0)
          : Math.PI + (cm.faceOffset || 0)
      const diff = Math.atan2(Math.sin(target - cm.object.rotation.y), Math.cos(target - cm.object.rotation.y))
      cm.object.rotation.y += diff * k
    }
  }

  _startTalk(cm) {
    this.talk = cm
    this.talkTimer = 5
    this._facePlayer(cm)
    this.audio.select()
    const keys = cm.lines && cm.lines.length ? cm.lines : [cm.line]
    const key = keys[(cm.lineIndex || 0) % keys.length]
    cm.lineIndex = ((cm.lineIndex || 0) + 1) % keys.length
    const entry = this.lines[key]
    const textZh = entry?.zh || entry?.en || '……'
    this.ui.subtitle({ en: '', zh: `${cm.name}：${textZh}`, zhOnly: true }, 3.4)
    this._bubble(textZh)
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
    if (room) this._assignRoom(room)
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
    for (const cm of this.list) cm.group.visible = visible && Boolean(cm.activeSlot)

    if (visible) {
      // 鲸鱼娘的 VRM 需要每帧 update（spring bone / lookAt 用）
      for (const cm of this.list) {
        if (cm.activeSlot && cm.vrm) cm.vrm.update(dt)
      }
      // 轻微呼吸浮动（仅浮动角色本体，不让课桌椅子跟着上下飘）
      const t = performance.now() / 1000
      for (const cm of this.list) {
        if (cm.activeSlot && cm.object) cm.object.position.y = Math.sin(t * 1.6 + cm.pos[0]) * 0.01
      }
      this._faceCamera(camera, dt)
    }

    // 最近的同学（2.2m 内，且仅限当前教室激活席位）
    this.nearest = null
    if (visible && this.canTalk) {
      let best = null
      let bestD = 4.84
      for (const cm of this.list) {
        if (!cm.activeSlot || !cm.object) continue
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
