(() => {
  const field = document.querySelector('.field')
  const canvas = document.querySelector('#circuit')
  const address = document.querySelector('#address')
  const themeToggle = document.querySelector('#theme')
  const identity = document.querySelector('.identity')
  const lead = document.querySelector('.lead')
  const detail = document.querySelector('.detail')
  const initialHandoff = [lead.textContent, detail.textContent]
  const root = document.documentElement
  const { key: themeKey, system } = window.signalTheme
  let preference = window.signalTheme.preference
  let copying = false, addressHover = false, addressFocus = false
  let handoffTimer
  const ctx = canvas.getContext('2d', { alpha: false })
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const pointer = { x: 0, y: 0, active: false }
  let width = 0, height = 0, dpr = 1, network = [], wires = [], pads = []
  let geometry, frame = 0, last = 0, time = 0
  let scene, themeSweep
  const waves = []
  const waveLifetime = 1600
  // Complementary colors let the reveal recolor an already painted frame.
  const themes = {
    dark: { base: '#111111', rgb: '17,17,17', grid: '#303030', edge: '222,222,222', node: '235,235,235',
      bright: '#ffffff', glyph: '#ededed', halo: '235,235,235', pad: '#b5b5b5', padDim: '#717171' },
    light: { base: '#eeeeee', rgb: '238,238,238', grid: '#cfcfcf', edge: '33,33,33', node: '20,20,20',
      bright: '#000000', glyph: '#121212', halo: '20,20,20', pad: '#4a4a4a', padDim: '#8e8e8e' },
  }

  function finishThemeSweep() {
    if (!themeSweep) return
    themeSweep = undefined
    root.classList.remove('theme-sweeping')
  }

  function applyTheme(mode, sweep) {
    finishThemeSweep()
    themeSweep = sweep
    if (sweep) root.classList.add('theme-sweeping')
    root.dataset.theme = mode
    themeToggle.setAttribute('aria-pressed', String(mode === 'dark'))
    themeToggle.title = mode === 'dark' ? '切换浅色模式' : '切换深色模式'
    if (scene) {
      scene = createScene(themes[mode])
      render()
    }
  }

  function toggleTheme() {
    if (themeSweep) return
    const mode = root.dataset.theme === 'dark' ? 'light' : 'dark'
    preference = mode
    try { localStorage.setItem(themeKey, mode) } catch {}
    if (!scene || reduced.matches || document.hidden ||
        !CSS.supports('mask-image', 'radial-gradient(black, transparent)') ||
        !CSS.supports('background-clip', 'text')) {
      applyTheme(mode)
      return
    }

    const button = themeToggle.getBoundingClientRect()
    const x = button.left + button.width / 2, y = button.top + button.height / 2
    for (const element of [identity, lead, detail]) {
      const box = element.getBoundingClientRect()
      element.style.setProperty('--reveal-x', `${x - box.left}px`)
      element.style.setProperty('--reveal-y', `${y - box.top}px`)
    }
    const box = field.getBoundingClientRect()
    const localX = x - box.left, localY = y - box.top
    const end = Math.ceil(Math.hypot(Math.max(localX, width - localX), Math.max(localY, height - localY)))
    root.style.setProperty('--reveal-radius', '0px')
    applyTheme(mode, { x: localX, y: localY, end, start: performance.now(), previous: scene })
  }

  function showHandoff(title, subtitle) {
    if (lead.textContent === title && detail.textContent === subtitle) return
    for (const [line, text, delay] of [[lead, title, 0], [detail, subtitle, 140]]) {
      line.getAnimations().forEach(animation => animation.cancel())
      line.textContent = text
      if (reduced.matches) continue
      line.animate([
        { opacity: 0, transform: 'translateY(7px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: 860, delay, fill: 'backwards', easing: 'cubic-bezier(.33,.05,.27,1)' })
    }
  }

  async function copyAddress(event) {
    const box = field.getBoundingClientRect()
    const target = address.getBoundingClientRect()
    const x = event.detail ? event.clientX : target.left + target.width / 2
    const y = event.detail ? event.clientY : target.top + target.height / 2
    pulse(x - box.left, y - box.top)
    clearTimeout(handoffTimer)
    handoffTimer = setTimeout(() => {
      handoffTimer = undefined
      showHandoff(...initialHandoff)
    }, 10000)
    if (copying) return
    copying = true
    const url = address.dataset.siteUrl
    let copied = false
    try {
      await navigator.clipboard.writeText(url)
      copied = true
    } catch {
      const input = document.createElement('textarea')
      input.value = url
      input.readOnly = true
      input.style.cssText = 'position:fixed;inset:0 auto auto 0;opacity:0;pointer-events:none'
      document.body.append(input)
      input.select()
      input.setSelectionRange(0, url.length)
      try { copied = document.execCommand('copy') } catch {}
      input.remove()
      address.focus({ preventScroll: true })
    }
    if (handoffTimer === undefined) {
      copying = false
      return
    }
    if (copied) {
      showHandoff('已复制。接下来的路，让你的 AI 带你走。', '把网址粘贴到 AI 对话里，再输入你想问的问题。')
    } else {
      showHandoff('这次没能复制。', '可以再点一次，或把上方地址手动发给你的 AI。')
    }
    copying = false
  }

  themeToggle.disabled = address.disabled = false
  address.title = address.dataset.siteUrl
  themeToggle.addEventListener('click', toggleTheme)
  address.addEventListener('click', copyAddress)
  address.addEventListener('pointerenter', event => {
    addressHover = event.pointerType !== 'touch'
    if (reduced.matches) render()
  })
  address.addEventListener('pointerleave', () => {
    addressHover = false
    if (reduced.matches) render()
  })
  address.addEventListener('focus', () => {
    addressFocus = address.matches(':focus-visible')
    if (reduced.matches) render()
  })
  address.addEventListener('blur', () => {
    addressFocus = false
    if (reduced.matches) render()
  })
  system.addEventListener('change', () => {
    if (!preference) applyTheme(system.matches ? 'dark' : 'light')
  })
  window.addEventListener('storage', event => {
    if (event.key !== themeKey) return
    preference = ['dark', 'light'].includes(event.newValue) ? event.newValue : null
    applyTheme(preference || (system.matches ? 'dark' : 'light'))
  })
  applyTheme(root.dataset.theme)
  if (!ctx) return

  // Stroke glyphs use a shared baseline; every bend becomes a contact in the circuit.
  const alphabet = {
    a: ['4,7 4,3 3,2 1,2', '4,4 1,4 0,5 0,6 1,7 3,7 4,6'],
    b: ['0,0 0,7 3,7 4,6 4,3 3,2 1,2 0,3'],
    c: ['4,2 1,2 0,3 0,6 1,7 4,7'],
    d: ['4,0 4,7 1,7 0,6 0,3 1,2 3,2 4,3'],
    e: ['0,4.5 4,4.5 4,3 3,2 1,2 0,3 0,6 1,7 4,7'],
    i: ['1,2 2,2 2,7', '2,0'],
    l: ['1,0 2,0 2,6 3,7 4,7'],
    n: ['0,7 0,2 3,2 4,3 4,7'],
    o: ['1,2 3,2 4,3 4,6 3,7 1,7 0,6 0,3 1,2'],
    t: ['1,0 1,6 2,7 4,7', '0,2 4,2'],
    u: ['0,2 0,6 1,7 3,7 4,6', '4,2 4,7'],
    x: ['0,2 4,7', '4,2 0,7'],
    y: ['0,2 0,5.5 1,6.5 3,6.5 4,5.5', '4,2 4,8.5 2.5,10 0,10'],
    z: ['0,2 4,2 0,7 4,7'],
    '-': ['0,4.5 4,4.5'],
    '.': ['1,7'],
  }
  const letters = [...address.textContent].map(char => ({
    advance: char === '.' ? 3.7 : 5.7,
    strokes: alphabet[char].map(line => line.split(' ').map(point => point.split(',').map(Number))),
  }))
  const units = letters.reduce((sum, letter) => sum + letter.advance, 0) - 1.7
  const random = (a, b) => a + Math.random() * (b - a)
  const pi2 = 2 * Math.PI

  function pulse(x, y) {
    if (reduced.matches || document.hidden || !scene) return
    const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y))
    waves.push({ x, y, speed: Math.max(.55, reach / 1050), start: time })
    if (waves.length > 4) waves.shift()
  }

  function path(points, color, size) {
    ctx.beginPath()
    ctx.moveTo(points[0][0], points[0][1])
    for (const [x, y] of points.slice(1)) ctx.lineTo(x, y)
    ctx.strokeStyle = color
    ctx.lineWidth = size
    ctx.stroke()
  }

  function dot(x, y, radius, color) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, pi2)
    ctx.fillStyle = color
    ctx.fill()
  }

  function waveAt(x, y) {
    let value = 0
    for (const wave of waves) {
      const front = Math.hypot(x - wave.x, y - wave.y) - wave.radius
      const proximity = 1 - (front < 0 ? -front / 116 : front / 36)
      if (proximity > 0) value = Math.max(value, proximity * wave.strength)
    }
    return value
  }

  function drawWavefronts(palette) {
    for (const { x, y, radius, strength } of waves) {
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, pi2)
      ctx.lineWidth = 10
      ctx.strokeStyle = `rgba(${palette.halo},${.055 * strength})`
      ctx.stroke()
      ctx.lineWidth = 1.35
      ctx.strokeStyle = `rgba(${palette.halo},${.38 * strength})`
      ctx.stroke()
    }
  }

  function resize() {
    const box = field.getBoundingClientRect()
    const nextWidth = box.width
    const nextHeight = box.height
    const pixelRatio = Math.min(devicePixelRatio || 1, 2)
    const scale = Math.min((address.clientWidth - 12) / units, 8.9)
    const domainHeight = Math.ceil(10.6 * scale + 8)
    address.style.setProperty('--domain-height', `${domainHeight}px`)
    document.documentElement.classList.add('rendered')
    const title = address.getBoundingClientRect()
    geometry = {
      scale, left: title.left - box.left + (title.width - units * scale) / 2,
      top: title.top - box.top + (domainHeight - 10 * scale) / 2,
    }
    if (width === nextWidth && height === nextHeight && dpr === pixelRatio) {
      render()
      return
    }
    finishThemeSweep()
    width = nextWidth
    height = nextHeight
    dpr = pixelRatio
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.lineCap = ctx.lineJoin = 'round'
    const density = Math.min(275, Math.max(95, Math.floor(width * height / 4200)))
    const clusters = Array.from({ length: 11 }, (_, i) => [
      random(width * .08, width * .92), height * (.10 + i * .08),
    ])
    network = Array.from({ length: density }, (_, i) => {
      const cluster = clusters[i % clusters.length]
      const x = i % 3 ? random(20, width - 20) : Math.max(15, Math.min(width - 15, cluster[0] + random(-85, 85)))
      const y = i % 3 ? random(15, height - 15) : Math.max(15, Math.min(height - 15, cluster[1] + random(-65, 65)))
      return { x, y, vx: random(-.36, .36), vy: random(-.34, .34), light: i % 19 === 0, flare: 0 }
    })
    pads = network.filter(p => p.light)
    wires = pads.map((a, i) => {
      const b = pads[(i + 3) % pads.length]
      return { a, b, phase: random(0, 1), bend: random(-.10, .10) }
    })
    scene = createScene(themes[root.dataset.theme])
    render()
  }

  function createScene(palette) {
    const background = document.createElement('canvas')
    background.width = canvas.width
    background.height = canvas.height
    const bg = background.getContext('2d')
    bg.setTransform(dpr, 0, 0, dpr, 0, 0)
    bg.fillStyle = palette.base
    bg.fillRect(0, 0, width, height)
    bg.fillStyle = palette.grid
    const grid = width < 600 ? 24 : 29
    for (let x = (width % grid) / 2; x < width; x += grid) {
      for (let y = (height % grid) / 2; y < height; y += grid) bg.fillRect(x, y, 1, 1)
    }
    return { palette, background, addressShade: createAddressShade(palette) }
  }

  function createAddressShade(palette) {
    const addressShade = document.createElement('canvas')
    addressShade.width = 256
    addressShade.height = 96
    const shade = addressShade.getContext('2d')
    const { width: w, height: h } = addressShade
    const sides = shade.createLinearGradient(0, 0, w, 0)
    sides.addColorStop(0, `rgba(${palette.rgb},0)`)
    sides.addColorStop(.12, `rgba(${palette.rgb},.58)`)
    sides.addColorStop(.88, `rgba(${palette.rgb},.58)`)
    sides.addColorStop(1, `rgba(${palette.rgb},0)`)
    shade.fillStyle = sides
    shade.fillRect(0, 0, w, h)

    const edges = shade.createLinearGradient(0, 0, 0, h)
    edges.addColorStop(0, 'transparent')
    edges.addColorStop(.26, 'black')
    edges.addColorStop(.74, 'black')
    edges.addColorStop(1, 'transparent')
    shade.globalCompositeOperation = 'destination-in'
    shade.fillStyle = edges
    shade.fillRect(0, 0, w, h)
    return addressShade
  }

  function drawAddress(palette, addressShade) {
    const { scale, left, top } = geometry
    const span = units * scale
    const mid = top + scale * 4.8
    ctx.drawImage(addressShade, left - 30, top - 20, span + 60, scale * 10 + 40)
    let offset = 0
    letters.forEach((letter, index) => {
      const x = left + offset * scale
      const energized = Math.max(addressHover || addressFocus ? .55 : 0, waveAt(x, mid))
      const scan = reduced.matches ? 0 : Math.pow(Math.max(0, Math.cos(index * .37 - time * .0013)), 20)
      const weight = Math.max(1.35, scale * .225) + .32 * energized
      for (const stroke of letter.strokes) {
        const points = stroke.map(([a, b]) => [x + a * scale, top + b * scale])
        if (points.length > 1) {
          if (scan > .4 || energized > .22) {
            path(points, `rgba(${palette.halo},${.13 * scan + .16 * energized})`, weight + 5)
          }
          path(points, scan > .65 || energized > .4 ? palette.bright : palette.glyph, weight)
        }
        points.forEach(([a, b], node) => {
          if (points.length === 1 || node === 0 || node === points.length - 1 || scale > 5) {
            dot(a, b, weight * .67, palette.bright)
          }
        })
      }
      offset += letter.advance
    })
  }

  function render(dt = 0) {
    if (!scene) return
    const progress = themeSweep ? Math.min((performance.now() - themeSweep.start) / 720, 1) : 1
    if (progress === 1) finishThemeSweep()
    const { palette, background, addressShade } = themeSweep?.previous || scene
    time += dt
    while (waves.length && time - waves[0].start >= waveLifetime) waves.shift()
    for (const wave of waves) {
      const age = time - wave.start
      wave.radius = age * wave.speed
      wave.strength = (1 - age / waveLifetime) ** .65
    }
    ctx.drawImage(background, 0, 0, width, height)
    drawWavefronts(palette)
    const reach = width < 600 ? 73 : 113
    const drag = dt / 16.67
    const cells = new Map()
    const cols = Math.ceil(width / reach) + 1
    network.forEach((p, i) => {
      p.x += p.vx * drag
      p.y += p.vy * drag
      if (p.x < 8 || p.x > width - 8) { p.x = Math.max(8, Math.min(width - 8, p.x)); p.vx *= -1 }
      if (p.y < 8 || p.y > height - 8) { p.y = Math.max(8, Math.min(height - 8, p.y)); p.vy *= -1 }
      p.flare = Math.max(0, p.flare - dt / 450)
      if (drag && pointer.active) {
        const x = p.x - pointer.x, y = p.y - pointer.y, distance = Math.hypot(x, y)
        if (distance > 0 && distance < 95) {
          const force = (1 - distance / 95) * .09 * drag
          p.vx = Math.max(-.85, Math.min(.85, p.vx + x / distance * force))
          p.vy = Math.max(-.85, Math.min(.85, p.vy + y / distance * force))
        }
      }
      const cell = Math.floor(p.x / reach) + Math.floor(p.y / reach) * cols
      if (!cells.has(cell)) cells.set(cell, [])
      cells.get(cell).push(i)
    })

    for (const { a, b, bend, phase } of wires) {
      const dx = b.x - a.x, dy = b.y - a.y
      const bx = (a.x + b.x) / 2 - dy * bend, by = (a.y + b.y) / 2 + dx * bend
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.quadraticCurveTo(bx, by, b.x, b.y)
      const energy = waveAt((a.x + 2 * bx + b.x) / 4, (a.y + 2 * by + b.y) / 4)
      ctx.lineWidth = .72 + 1.1 * energy
      ctx.strokeStyle = `rgba(${palette.edge},${.13 + .55 * energy})`
      ctx.stroke()
      const t = (time / 2400 + phase) % 1
      const u = 1 - t
      dot(u * u * a.x + 2 * u * t * bx + t * t * b.x,
        u * u * a.y + 2 * u * t * by + t * t * b.y, 1.35, palette.pad)
    }

    network.forEach((a, i) => {
      const cx = Math.floor(a.x / reach), cy = Math.floor(a.y / reach)
      for (let gy = Math.max(0, cy - 1); gy <= cy + 1; gy++) {
        for (let gx = Math.max(0, cx - 1); gx <= Math.min(cols - 1, cx + 1); gx++) {
          const peers = cells.get(gx + gy * cols)
          if (!peers) continue
          for (const j of peers) {
            if (j <= i) continue
            const b = network[j]
            const dx = b.x - a.x, dy = b.y - a.y
            const d = Math.hypot(dx, dy)
            if (!d || d >= reach) continue
            // Equal-mass collision: swap the velocity projected onto the contact normal.
            if (drag && d < 6.5) {
              const nx = dx / d, ny = dy / d
              const impact = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
              if (impact > .04) {
                a.vx -= impact * nx; a.vy -= impact * ny
                b.vx += impact * nx; b.vy += impact * ny
                a.flare = b.flare = 1
              }
            }
            const energy = waveAt((a.x + b.x) * .5, (a.y + b.y) * .5)
            const alpha = (1 - d / reach) * (.19 + .78 * energy)
            if (alpha > .025) path([[a.x, a.y], [b.x, b.y]], `rgba(${palette.edge},${alpha})`, .8 + 1.15 * energy)
          }
        }
      }
      const energy = waveAt(a.x, a.y)
      const intensity = Math.max(a.flare, energy)
      if (a.light) {
        ctx.strokeStyle = intensity > .2 ? palette.pad : palette.padDim
        ctx.lineWidth = .8 + .9 * energy
        ctx.beginPath()
        ctx.arc(a.x, a.y, 3.3 + 1.6 * energy, 0, pi2)
        ctx.stroke()
      }
      dot(a.x, a.y, (a.light ? 1.5 : 1.05) + Math.max(1.5 * a.flare, 2.4 * energy),
        `rgba(${palette.node},${a.light ? .72 + .27 * intensity : .37 + Math.max(.27 * a.flare, .55 * energy)})`)
    })
    drawAddress(palette, addressShade)
    if (themeSweep) {
      const { x, y, end } = themeSweep
      const radius = end * (1 - (1 - progress) ** 3)
      root.style.setProperty('--reveal-radius', `${radius}px`)
      ctx.save()
      ctx.globalCompositeOperation = 'difference'
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, pi2)
      ctx.fill()
      ctx.restore()
    }
  }

  function animate(now) {
    if (reduced.matches) {
      updateMotion()
      return
    }
    render(last ? Math.min(now - last, 32) : 0)
    last = now
    frame = requestAnimationFrame(animate)
  }

  function updateMotion() {
    cancelAnimationFrame(frame)
    frame = last = 0
    if (reduced.matches) {
      finishThemeSweep()
      waves.length = 0
      for (const line of [lead, detail]) line.getAnimations().forEach(animation => animation.cancel())
      render()
    } else if (document.hidden) {
      finishThemeSweep()
      render()
    } else frame = requestAnimationFrame(animate)
  }

  field.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return
    const box = field.getBoundingClientRect()
    Object.assign(pointer, { x: event.clientX - box.left, y: event.clientY - box.top, active: true })
  })
  field.addEventListener('pointerleave', () => { pointer.active = false })
  field.addEventListener('pointerdown', event => {
    if (event.target.closest('button')) return
    const box = field.getBoundingClientRect()
    pulse(event.clientX - box.left, event.clientY - box.top)
  })
  document.addEventListener('keydown', event => {
    if (event.code !== 'Space' || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
        event.target.closest('button')) return
    if (document.documentElement.scrollHeight > innerHeight) return
    event.preventDefault()
    pulse(width / 2, height / 2)
  })
  reduced.addEventListener('change', updateMotion)
  document.addEventListener('visibilitychange', updateMotion)
  new ResizeObserver(resize).observe(field)
  resize()
  updateMotion()
})()
