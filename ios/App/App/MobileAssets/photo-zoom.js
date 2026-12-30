(() => {
  if (window.__nptZoom) return;
  window.__nptZoom = true;
  const bound = new WeakSet();
  function bindHeader(frame) {
    const selector = '.photo-full-caption, button[data-slot="dialog-close"], :scope > button:last-child:not(.photo-full-arrow)';
    let visible = true, hideTimer, tapTimer, start;
    const fingers = new Set();
    function display(show, auto = true) {
      clearTimeout(hideTimer);
      clearTimeout(tapTimer);
      tapTimer = null;
      visible = show;
      for (const item of frame.querySelectorAll(selector)) {
        item.style.transition = window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'none' : 'opacity 180ms ease';
        item.style.opacity = show ? '1' : '0';
        item.style.pointerEvents = show ? '' : 'none';
      }
      if (show && auto) hideTimer = setTimeout(() => display(false), 3000);
    }
    // Observe the whole viewer, including its margins. Leave controls and swipes alone.
    frame.addEventListener('pointerdown', e => {
      if (tapTimer && visible) display(true);
      clearTimeout(tapTimer);
      tapTimer = null;
      fingers.add(e.pointerId);
      start = null;
      if (e.target.closest('button, a, input')) {
        display(true);
        return;
      }
      if (fingers.size === 1) start = e;
    }, true);
    frame.addEventListener('pointermove', e => {
      if (start && Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY) >= 8) start = null;
    }, true);
    function end(e) {
      if (!fingers.delete(e.pointerId)) return;
      if (start && e.type === 'pointerup' && e.timeStamp-start.timeStamp < 300 &&
          Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY) < 8) {
        // Wait for the zoom double-tap window to close.
        if (visible) clearTimeout(hideTimer);
        tapTimer = setTimeout(() => display(!visible), 320);
      }
      start = null;
    }
    for (const type of ['pointerup','pointercancel']) frame.addEventListener(type,end,true);
    frame.addEventListener('click', e => {
      if (e.target === frame) e.stopPropagation();
    }, true);
    frame.addEventListener('keydown', () => display(true, false), true);
    display(true);
    return display;
  }
  function attach(stage) {
    if (bound.has(stage)) return;
    bound.add(stage);
    const header = bindHeader(stage.closest(".photo-full-view"));
    stage.style.touchAction = 'none';
    const points = new Map();
    let img, scale = 1, x = 0, y = 0, pinch, tap, previous;
    const active = () => stage.querySelector('.photo-full-slide:not([aria-hidden="true"]) img.photo-full-image');
    function draw() {
      const w = stage.clientWidth, h = stage.clientHeight;
      const fit = Math.min(w / img.naturalWidth, h / img.naturalHeight);
      const limit = (v, range) => Math.sign(v) * Math.min(Math.abs(v), Math.max(0, range / 2));
      x = limit(x, img.naturalWidth * fit * scale - w);
      y = limit(y, img.naturalHeight * fit * scale - h);
      img.style.transform = scale === 1 ? '' : 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
    }
    function reset() {
      if (img) img.style.transform = '';
      img = null;
      scale = 1; x = y = 0;
      tap = previous = pinch = null;
      points.clear();
    }
    const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
    function center() {
      const [a,b] = points.values();
      return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, d:Math.max(1,distance(a,b))};
    }
    function zoom(start, target, next) {
      scale = Math.min(5, Math.max(1, next));
      x = target.x - (start.x-start.tx)*scale/start.scale;
      y = target.y - (start.y-start.ty)*scale/start.scale;
      draw();
    }
    function pointer(e) {
      if (e.pointerType !== 'touch') return;
      const id = e.pointerId;
      if (e.type !== 'pointerdown' && !points.has(id)) return;
      const rect = stage.getBoundingClientRect();
      const p = {x:e.clientX-rect.left-rect.width/2, y:e.clientY-rect.top-rect.height/2};
      if (e.type === 'pointerdown') {
        const current = active();
        if (current !== img) reset();
        if (!current?.naturalWidth) return;
        img = current;
        points.set(id,p);
        stage.setPointerCapture(id);
        tap = points.size === 1 ? {...p,time:e.timeStamp} : null;
        if (points.size === 2) {
          previous = null;
          pinch = {...center(),tx:x,ty:y,scale};
        }
        // Let the gallery register both fingers to cancel its pending swipe.
        if (scale > 1) e.stopPropagation();
      } else if (e.type === 'pointermove') {
        const old = points.get(id);
        points.set(id,p);
        if (tap && distance(p,tap)>10) tap = previous = null;
        if (points.size === 1 && scale === 1) return;
        e.stopPropagation();
        if (points.size === 2 && pinch) {
          const mid = center();
          zoom(pinch,mid,pinch.scale*mid.d/pinch.d);
        } else if (points.size === 1) {
          x += p.x-old.x; y += p.y-old.y; draw();
        }
      } else {
        points.delete(id);
        if (e.type === 'pointerup' && tap && e.timeStamp-tap.time<300 && distance(p,tap)<10) {
          if (previous && e.timeStamp-previous.time<320 && distance(previous,p)<32) {
            header(false);
            zoom({...p,tx:x,ty:y,scale},p,scale>1?1:2.5);
            previous = null;
          } else previous = {...p,time:e.timeStamp};
        } else previous = null;
        tap = pinch = null;
        if (scale < 1.04 && scale !== 1) { scale=1; draw(); }
      }
    }
    for (const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])
      stage.addEventListener(type,pointer,true);
    new MutationObserver(() => { if (img && img !== active()) reset(); })
      .observe(stage,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-hidden']});
    new ResizeObserver(() => { if (img && scale > 1) draw(); }).observe(stage);
  }
  function scan() { document.querySelectorAll('.photo-full-view .photo-full-stage').forEach(attach); }
  scan();
  new MutationObserver(scan).observe(document.documentElement,{childList:true,subtree:true});
})();
