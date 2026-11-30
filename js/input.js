// ===== INPUT.JS =====
class InputManager {
  constructor() {
    this.up = false;
    this.down = false;
    this.left = false;
    this.right = false;
    this.fire = false;

    this.mouseX = window.innerWidth * 0.6;
    this.mouseY = window.innerHeight * 0.5;
    this.mouseWorldX = 0;
    this.mouseWorldY = 0;
    this.aimAngle = 0;

    // One-frame action pulses
    this.weaponSlotJustPressed = null;
    this.reloadJustPressed = false;
    this.interactJustPressed = false;
    this.mapToggleJustPressed = false;
    this.medJustPressed = null;
    this.healBestJustPressed = false;
    this.grenadeCycleJustPressed = false;

    // Mobile joystick
    this.joyMoveX = 0;
    this.joyMoveY = 0;
    this.joyAimX = 0;
    this.joyAimY = 0;
    this.mobileFire = false;
    this.isMobile = false;

    this._leftJoy = { active: false, startX: 0, startY: 0, id: null };
    this._rightJoy = { active: false, startX: 0, startY: 0, id: null };
    this._initialized = false;
  }

  init(canvas, isMobile) {
    this._canvas = canvas;
    this.isMobile = isMobile;
    if (this._initialized) return;
    this._initialized = true;

    window.addEventListener('keydown', e => this._onKey(e, true));
    window.addEventListener('keyup', e => this._onKey(e, false));
    canvas.addEventListener('mousemove', e => this._onMouseMove(e));
    canvas.addEventListener('mousedown', e => { if (e.button === 0) this.fire = true; });
    window.addEventListener('mouseup', e => { if (e.button === 0) this.fire = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    this._initMobileJoystick();
  }

  setMobileMode(enabled) {
    this.isMobile = enabled;
    const mc = document.getElementById('mobile-controls');
    if (mc) mc.style.display = enabled ? 'block' : 'none';
    document.body.classList.toggle('mobile-active', enabled);
    if (!enabled) {
      this.joyMoveX = 0;
      this.joyMoveY = 0;
      this.joyAimX = 0;
      this.joyAimY = 0;
      this.mobileFire = false;
    }
  }

  _onKey(e, down) {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    switch (e.code) {
      case 'KeyW': case 'ArrowUp':    this.up    = down; break;
      case 'KeyS': case 'ArrowDown':  this.down  = down; break;
      case 'KeyA': case 'ArrowLeft':  this.left  = down; break;
      case 'KeyD': case 'ArrowRight': this.right = down; break;
      case 'KeyR': if (down) this.reloadJustPressed = true; break;
      case 'KeyF': if (down) this.interactJustPressed = true; break;
      case 'KeyM': if (down) this.mapToggleJustPressed = true; break;
      case 'KeyG': if (down) this.grenadeCycleJustPressed = true; break;
      case 'KeyH': if (down) this.healBestJustPressed = true; break;
      case 'Digit1': if (down) this.weaponSlotJustPressed = 0; break;
      case 'Digit2': if (down) this.weaponSlotJustPressed = 1; break;
      case 'Digit3': if (down) this.weaponSlotJustPressed = 2; break;
      case 'Digit4': if (down) this.weaponSlotJustPressed = 3; break;
      case 'Digit5': if (down) this.medJustPressed = 'bandage'; break;
      case 'Digit6': if (down) this.medJustPressed = 'medkit'; break;
      case 'Digit7': if (down) this.medJustPressed = 'soda'; break;
      case 'Space':  this.fire = down; break;
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
  }

  _onMouseMove(e) {
    const rect = this._canvas.getBoundingClientRect();
    this.mouseX = e.clientX - rect.left;
    this.mouseY = e.clientY - rect.top;
  }

  computeAimAngle(playerX, playerY) {
    if (this.isMobile && (Math.abs(this.joyAimX) > 0.08 || Math.abs(this.joyAimY) > 0.08)) {
      this.aimAngle = Math.atan2(this.joyAimY, this.joyAimX);
    } else if (this.isMobile && (Math.abs(this.joyMoveX) > 0.1 || Math.abs(this.joyMoveY) > 0.1)) {
      this.aimAngle = Math.atan2(this.joyMoveY, this.joyMoveX);
    } else if (!this.isMobile) {
      this.aimAngle = Math.atan2(this.mouseWorldY - playerY, this.mouseWorldX - playerX);
    }
    return this.aimAngle;
  }

  _initMobileJoystick() {
    const leftCanvas = document.getElementById('joystick-left');
    const rightCanvas = document.getElementById('joystick-right');
    if (!leftCanvas || !rightCanvas) return;

    const JOY_R = 58;
    leftCanvas.width = leftCanvas.height = JOY_R * 2;
    rightCanvas.width = rightCanvas.height = JOY_R * 2;
    this._drawJoy(leftCanvas, 0, 0, 'DI CHUYỂN');
    this._drawJoy(rightCanvas, 0, 0, 'NGẮM & BẮN');

    const bindJoy = (canvas, isLeft) => {
      canvas.addEventListener('touchstart', e => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          const rect = canvas.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          if (isLeft && !this._leftJoy.active) {
            this._leftJoy = { active: true, startX: cx, startY: cy, id: t.identifier };
          } else if (!isLeft && !this._rightJoy.active) {
            this._rightJoy = { active: true, startX: cx, startY: cy, id: t.identifier };
            this.mobileFire = true;
          }
        }
      }, { passive: false });
    };

    bindJoy(leftCanvas, true);
    bindJoy(rightCanvas, false);

    window.addEventListener('touchmove', e => {
      if (!this.isMobile) return;
      for (const t of e.changedTouches) {
        if (this._leftJoy.active && t.identifier === this._leftJoy.id) {
          e.preventDefault();
          const dx = t.clientX - this._leftJoy.startX;
          const dy = t.clientY - this._leftJoy.startY;
          const len = Math.hypot(dx, dy);
          const maxR = JOY_R * 0.72;
          const nx = len > maxR ? (dx / len) * maxR : dx;
          const ny = len > maxR ? (dy / len) * maxR : dy;
          this.joyMoveX = nx / maxR;
          this.joyMoveY = ny / maxR;
          this._drawJoy(leftCanvas, nx / JOY_R, ny / JOY_R, 'DI CHUYỂN');
        }
        if (this._rightJoy.active && t.identifier === this._rightJoy.id) {
          e.preventDefault();
          const dx = t.clientX - this._rightJoy.startX;
          const dy = t.clientY - this._rightJoy.startY;
          const len = Math.hypot(dx, dy);
          const maxR = JOY_R * 0.72;
          const nx = len > maxR ? (dx / len) * maxR : dx;
          const ny = len > maxR ? (dy / len) * maxR : dy;
          this.joyAimX = nx / maxR;
          this.joyAimY = ny / maxR;
          this.mobileFire = len > 12;
          this._drawJoy(rightCanvas, nx / JOY_R, ny / JOY_R, 'NGẮM & BẮN');
        }
      }
    }, { passive: false });

    const endTouch = e => {
      for (const t of e.changedTouches) {
        if (this._leftJoy.active && t.identifier === this._leftJoy.id) {
          this._leftJoy = { active: false, id: null, startX: 0, startY: 0 };
          this.joyMoveX = 0;
          this.joyMoveY = 0;
          this._drawJoy(leftCanvas, 0, 0, 'DI CHUYỂN');
        }
        if (this._rightJoy.active && t.identifier === this._rightJoy.id) {
          this._rightJoy = { active: false, id: null, startX: 0, startY: 0 };
          this.joyAimX = 0;
          this.joyAimY = 0;
          this.mobileFire = false;
          this._drawJoy(rightCanvas, 0, 0, 'NGẮM & BẮN');
        }
      }
    };
    window.addEventListener('touchend', endTouch);
    window.addEventListener('touchcancel', endTouch);
  }

  _drawJoy(canvas, nx, ny, label) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2, R = W / 2 - 4;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

    if (nx === 0 && ny === 0 && label) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.font = 'bold 9px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, cy + R - 10);
    }

    const tx = cx + nx * R * 0.65;
    const ty = cy + ny * R * 0.65;
    ctx.fillStyle = 'rgba(249,202,36,0.55)';
    ctx.beginPath(); ctx.arc(tx, ty, R * 0.36, 0, Math.PI * 2); ctx.fill();
  }

  endFrame() {
    this.weaponSlotJustPressed = null;
    this.reloadJustPressed = false;
    this.interactJustPressed = false;
    this.mapToggleJustPressed = false;
    this.medJustPressed = null;
    this.healBestJustPressed = false;
    this.grenadeCycleJustPressed = false;
  }
}
