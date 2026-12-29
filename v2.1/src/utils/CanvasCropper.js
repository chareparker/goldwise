// Canvas 图片剪裁器类
// 替代 Cropper.js，使用原生 Canvas API 实现

export class CanvasCropper {
  constructor(canvas) {
    this.canvas = canvas
    this.ctx = this.canvas.getContext('2d')

    // 容器尺寸
    this.containerWidth = 0
    this.containerHeight = 0

    // 图片数据
    this.image = null
    this.imageWidth = 0
    this.imageHeight = 0

    // 变换状态
    this.scale = 1
    this.offsetX = 0
    this.offsetY = 0

    // 剪裁框
    this.cropBox = {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      minSize: 50
    }

    // 交互状态
    this.isDragging = false
    this.isResizing = false
    this.dragStart = { x: 0, y: 0 }
    this.resizeEdge = null // 'n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'

    // 边框拖拽检测宽度
    this.edgeWidth = 20

    this.init()
  }

  init() {
    this.bindEvents()
  }

  setupCanvas() {
    const wrapper = this.canvas.parentElement
    const rect = wrapper.getBoundingClientRect()
    const size = Math.min(rect.width, rect.height)

    this.containerWidth = size
    this.containerHeight = size

    this.canvas.width = size
    this.canvas.height = size

    if (this.cropBox.width === 0 || this.cropBox.height === 0) {
      this.cropBox.x = 0
      this.cropBox.y = 0
      this.cropBox.width = size
      this.cropBox.height = size
    }
  }

  loadImage(src) {
    return new Promise((resolve, reject) => {
      this.image = new Image()
      this.image.onload = () => {
        this.imageWidth = this.image.width
        this.imageHeight = this.image.height
        this.setupCanvas()
        this.resetTransform()
        this.draw()
        resolve()
      }
      this.image.onerror = (err) => {
        reject(err)
      }
      this.image.src = src
    })
  }

  resetTransform() {
    if (!this.image) return

    const scaleX = this.containerWidth / this.imageWidth
    const scaleY = this.containerHeight / this.imageHeight
    this.scale = Math.min(scaleX, scaleY)

    const scaledWidth = this.imageWidth * this.scale
    const scaledHeight = this.imageHeight * this.scale
    this.offsetX = (this.containerWidth - scaledWidth) / 2
    this.offsetY = (this.containerHeight - scaledHeight) / 2
  }

  draw() {
    if (!this.image) return

    this.ctx.fillStyle = '#fff'
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)

    this.ctx.save()
    this.ctx.translate(this.offsetX, this.offsetY)
    this.ctx.scale(this.scale, this.scale)
    this.ctx.drawImage(this.image, 0, 0)
    this.ctx.restore()

    this.drawMask()
    this.drawCropBox()
  }

  drawMask() {
    const { x, y, width, height } = this.cropBox

    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'

    this.ctx.fillRect(0, 0, this.canvas.width, y)
    this.ctx.fillRect(0, y + height, this.canvas.width, this.canvas.height - y - height)
    this.ctx.fillRect(0, y, x, height)
    this.ctx.fillRect(x + width, y, this.canvas.width - x - width, height)
  }

  drawCropBox() {
    const { x, y, width, height } = this.cropBox

    const thinLineWidth = 3
    this.ctx.strokeStyle = '#FFC107'
    this.ctx.lineWidth = thinLineWidth
    this.ctx.strokeRect(x + thinLineWidth/2, y + thinLineWidth/2, width - thinLineWidth, height - thinLineWidth)

    const thickLineWidth = 4
    const cornerSize = 15
    this.ctx.lineWidth = thickLineWidth

    const offset = thinLineWidth

    this.drawCorner(x + offset, y + offset, cornerSize, 'nw')
    this.drawCorner(x + width - offset, y + offset, cornerSize, 'ne')
    this.drawCorner(x + offset, y + height - offset, cornerSize, 'sw')
    this.drawCorner(x + width - offset, y + height - offset, cornerSize, 'se')
  }

  drawCorner(cx, cy, size, position) {
    this.ctx.beginPath()
    this.ctx.strokeStyle = '#FFC107'

    switch(position) {
      case 'nw':
        this.ctx.moveTo(cx, cy + size)
        this.ctx.lineTo(cx, cy)
        this.ctx.lineTo(cx + size, cy)
        break
      case 'ne':
        this.ctx.moveTo(cx - size, cy)
        this.ctx.lineTo(cx, cy)
        this.ctx.lineTo(cx, cy + size)
        break
      case 'sw':
        this.ctx.moveTo(cx, cy - size)
        this.ctx.lineTo(cx, cy)
        this.ctx.lineTo(cx + size, cy)
        break
      case 'se':
        this.ctx.moveTo(cx - size, cy)
        this.ctx.lineTo(cx, cy)
        this.ctx.lineTo(cx, cy - size)
        break
    }

    this.ctx.stroke()
  }

  getPointerPos(e) {
    const rect = this.canvas.getBoundingClientRect()
    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY
    const x = clientX - rect.left
    const y = clientY - rect.top
    return { x, y }
  }

  hitTest(x, y) {
    const { x: cx, y: cy, width, height } = this.cropBox
    const edge = this.edgeWidth

    const insideBox = x >= cx && x <= cx + width && y >= cy && y <= cy + height
    if (!insideBox) return null

    const onLeft = Math.abs(x - cx) < edge
    const onRight = Math.abs(x - (cx + width)) < edge
    const onTop = Math.abs(y - cy) < edge
    const onBottom = Math.abs(y - (cy + height)) < edge

    if (onTop && onLeft) return { type: 'resize', edge: 'nw' }
    if (onTop && onRight) return { type: 'resize', edge: 'ne' }
    if (onBottom && onLeft) return { type: 'resize', edge: 'sw' }
    if (onBottom && onRight) return { type: 'resize', edge: 'se' }

    if (onTop) return { type: 'resize', edge: 'n' }
    if (onBottom) return { type: 'resize', edge: 's' }
    if (onLeft) return { type: 'resize', edge: 'w' }
    if (onRight) return { type: 'resize', edge: 'e' }

    return { type: 'drag' }
  }

  bindEvents() {
    this._boundHandleStart = this.handleStart.bind(this)
    this._boundHandleMove = this.handleMove.bind(this)
    this._boundHandleEnd = this.handleEnd.bind(this)
    this._boundHandleWheel = this.handleWheel.bind(this)

    this.canvas.addEventListener('mousedown', this._boundHandleStart)
    this.canvas.addEventListener('mousemove', this._boundHandleMove)
    this.canvas.addEventListener('mouseup', this._boundHandleEnd)
    this.canvas.addEventListener('mouseleave', this._boundHandleEnd)

    this.canvas.addEventListener('touchstart', this._boundHandleStart, { passive: false })
    this.canvas.addEventListener('touchmove', this._boundHandleMove, { passive: false })
    this.canvas.addEventListener('touchend', this._boundHandleEnd)

    this.canvas.addEventListener('wheel', this._boundHandleWheel, { passive: false })
  }

  handleStart(e) {
    e.preventDefault()
    const pos = this.getPointerPos(e)
    const hit = this.hitTest(pos.x, pos.y)

    if (hit) {
      this.dragStart = pos

      if (hit.type === 'drag') {
        this.isDragging = true
        this.canvas.style.cursor = 'grabbing'
      } else if (hit.type === 'resize') {
        this.isResizing = true
        this.resizeEdge = hit.edge
        this.canvas.style.cursor = this.getResizeCursor(hit.edge)
      }
    }
  }

  handleMove(e) {
    e.preventDefault()
    const pos = this.getPointerPos(e)

    if (this.isDragging) {
      const dx = pos.x - this.dragStart.x
      const dy = pos.y - this.dragStart.y

      this.cropBox.x += dx
      this.cropBox.y += dy

      this.cropBox.x = Math.max(0, Math.min(this.cropBox.x, this.canvas.width - this.cropBox.width))
      this.cropBox.y = Math.max(0, Math.min(this.cropBox.y, this.canvas.height - this.cropBox.height))

      this.dragStart = pos
      this.draw()
    } else if (this.isResizing) {
      this.resizeCropBox(pos)
      this.dragStart = pos
      this.draw()
    } else {
      const hit = this.hitTest(pos.x, pos.y)
      if (hit) {
        this.canvas.style.cursor = hit.type === 'drag' ? 'grab' : this.getResizeCursor(hit.edge)
      } else {
        this.canvas.style.cursor = 'default'
      }
    }
  }

  handleEnd(e) {
    this.isDragging = false
    this.isResizing = false
    this.resizeEdge = null
    this.canvas.style.cursor = 'default'
  }

  handleWheel(e) {
    e.preventDefault()
    const pos = this.getPointerPos(e)
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1

    const newScale = this.scale * zoomFactor
    if (newScale < 0.1 || newScale > 5) return

    this.offsetX = pos.x - (pos.x - this.offsetX) * zoomFactor
    this.offsetY = pos.y - (pos.y - this.offsetY) * zoomFactor
    this.scale = newScale

    this.draw()
  }

  resizeCropBox(pos) {
    const { x, y, width, height } = this.cropBox
    const minSize = this.cropBox.minSize
    let newSize

    switch(this.resizeEdge) {
      case 'e':
      case 'w':
        newSize = Math.max(minSize, this.resizeEdge === 'e' ? pos.x - x : x + width - pos.x)
        this.cropBox.width = newSize
        this.cropBox.height = newSize
        if (this.resizeEdge === 'w') {
          this.cropBox.x = x + width - newSize
        }
        break
      case 's':
      case 'n':
        newSize = Math.max(minSize, this.resizeEdge === 's' ? pos.y - y : y + height - pos.y)
        this.cropBox.width = newSize
        this.cropBox.height = newSize
        if (this.resizeEdge === 'n') {
          this.cropBox.y = y + height - newSize
        }
        break
      case 'se':
        newSize = Math.max(minSize, Math.min(pos.x - x, pos.y - y))
        this.cropBox.width = newSize
        this.cropBox.height = newSize
        break
      case 'sw':
        newSize = Math.max(minSize, Math.min(x + width - pos.x, pos.y - y))
        this.cropBox.x = x + width - newSize
        this.cropBox.width = newSize
        this.cropBox.height = newSize
        break
      case 'ne':
        newSize = Math.max(minSize, Math.min(pos.x - x, y + height - pos.y))
        this.cropBox.y = y + height - newSize
        this.cropBox.width = newSize
        this.cropBox.height = newSize
        break
      case 'nw':
        newSize = Math.max(minSize, Math.min(x + width - pos.x, y + height - pos.y))
        this.cropBox.x = x + width - newSize
        this.cropBox.y = y + height - newSize
        this.cropBox.width = newSize
        this.cropBox.height = newSize
        break
    }

    const maxSize = Math.min(this.canvas.width - this.cropBox.x, this.canvas.height - this.cropBox.y)
    if (this.cropBox.width > maxSize) {
      this.cropBox.width = maxSize
      this.cropBox.height = maxSize
    }
  }

  getResizeCursor(edge) {
    const cursors = {
      'n': 'ns-resize', 's': 'ns-resize',
      'e': 'ew-resize', 'w': 'ew-resize',
      'ne': 'nesw-resize', 'sw': 'nesw-resize',
      'nw': 'nwse-resize', 'se': 'nwse-resize'
    }
    return cursors[edge] || 'default'
  }

  crop(outputSize = 200) {
    if (!this.image) return null

    const tempCanvas = document.createElement('canvas')
    const tempCtx = tempCanvas.getContext('2d')

    tempCanvas.width = outputSize
    tempCanvas.height = outputSize

    // 保持透明背景，不填充白色

    const relativeX = this.cropBox.x - this.offsetX
    const relativeY = this.cropBox.y - this.offsetY
    const sourceX = relativeX / this.scale
    const sourceY = relativeY / this.scale
    const sourceWidth = this.cropBox.width / this.scale
    const sourceHeight = this.cropBox.height / this.scale

    const visibleSourceX = Math.max(0, sourceX)
    const visibleSourceY = Math.max(0, sourceY)
    const visibleSourceRight = Math.min(this.imageWidth, sourceX + sourceWidth)
    const visibleSourceBottom = Math.min(this.imageHeight, sourceY + sourceHeight)
    const visibleWidth = Math.max(0, visibleSourceRight - visibleSourceX)
    const visibleHeight = Math.max(0, visibleSourceBottom - visibleSourceY)

    if (visibleWidth > 0 && visibleHeight > 0) {
      const destX = (visibleSourceX - sourceX) / sourceWidth * outputSize
      const destY = (visibleSourceY - sourceY) / sourceHeight * outputSize
      const destWidth = visibleWidth / sourceWidth * outputSize
      const destHeight = visibleHeight / sourceHeight * outputSize

      tempCtx.drawImage(
        this.image,
        visibleSourceX, visibleSourceY, visibleWidth, visibleHeight,
        destX, destY, destWidth, destHeight
      )
    }

    return tempCanvas.toDataURL('image/png')
  }

  reset() {
    this.resetTransform()
    this.cropBox.x = 0
    this.cropBox.y = 0
    this.cropBox.width = this.containerWidth
    this.cropBox.height = this.containerHeight
    this.draw()
  }

  destroy() {
    if (this._boundHandleStart) {
      this.canvas.removeEventListener('mousedown', this._boundHandleStart)
      this.canvas.removeEventListener('mousemove', this._boundHandleMove)
      this.canvas.removeEventListener('mouseup', this._boundHandleEnd)
      this.canvas.removeEventListener('mouseleave', this._boundHandleEnd)
      this.canvas.removeEventListener('touchstart', this._boundHandleStart)
      this.canvas.removeEventListener('touchmove', this._boundHandleMove)
      this.canvas.removeEventListener('touchend', this._boundHandleEnd)
      this.canvas.removeEventListener('wheel', this._boundHandleWheel)
      this._boundHandleStart = null
      this._boundHandleMove = null
      this._boundHandleEnd = null
      this._boundHandleWheel = null
    }
  }
}

export default CanvasCropper
