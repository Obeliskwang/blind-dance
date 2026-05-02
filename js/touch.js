window.TouchInput = (function () {
  function create() {
    return {
      startX: 0,
      startY: 0,
      endX: 0,
      endY: 0,
      hasSwipe: false,
      swipeDir: null,
    };
  }

  // function attach(el, input) {
  //   function onTouchStart(e) {
  //     if (!e.changedTouches || e.changedTouches.length === 0) return;

  //     const t = e.changedTouches[0];

  //     // --- 逻辑转换补丁 ---
  //     if (window.innerHeight > window.innerWidth) {
  //       // 竖屏旋转模式：原始 Y 变成逻辑 X，原始 X 变成逻辑 Y 的反向
  //       input.startX = t.clientY;
  //       input.startY = window.innerWidth - t.clientX;
  //     } else {
  //       input.startX = t.clientX;
  //       input.startY = t.clientY;
  //     }
  //     // ------------------

  //     input.hasSwipe = false;
  //     input.swipeDir = null;

  //     if (e.cancelable) e.preventDefault(); 
  //   }

  //   function onTouchEnd(e) {
  //     if (!e.changedTouches || e.changedTouches.length === 0) return;

  //     const t = e.changedTouches[0];
  //     let endX, endY;

  //     // --- 逻辑转换补丁 ---
  //     if (window.innerHeight > window.innerWidth) {
  //       endX = t.clientY;
  //       endY = window.innerWidth - t.clientX;
  //     } else {
  //       endX = t.clientX;
  //       endY = t.clientY;
  //     }
  //     // ------------------

  //     const dx = endX - input.startX;
  //     const dy = endY - input.startY;
  //     const adx = Math.abs(dx);
  //     const ady = Math.abs(dy);

  //     if (adx < CONFIG.SWIPE_THRESHOLD_PX && ady < CONFIG.SWIPE_THRESHOLD_PX) {
  //       input.hasSwipe = false;
  //       input.swipeDir = null;
  //     } else {
  //       if (adx >= ady) {
  //         input.swipeDir = dx > 0 ? "right" : "left";
  //       } else {
  //         input.swipeDir = dy > 0 ? "down" : "up";
  //       }
  //       input.hasSwipe = true;
  //     }

  //     if (e.cancelable) e.preventDefault();
  //   }

  function attach(el, input) {

    function onTouchStart(e) {

      if (!e.changedTouches || e.changedTouches.length === 0) {

        return;

      }

      const t = e.changedTouches[0];

      input.startX = t.clientX;

      input.startY = t.clientY;

      input.hasSwipe = false;

      input.swipeDir = null;

      e.preventDefault();

    }



    function onTouchEnd(e) {

      if (!e.changedTouches || e.changedTouches.length === 0) {

        return;

      }

      const t = e.changedTouches[0];

      input.endX = t.clientX;

      input.endY = t.clientY;

      const dx = input.endX - input.startX;

      const dy = input.endY - input.startY;

      const adx = Math.abs(dx);

      const ady = Math.abs(dy);

      if (adx < CONFIG.SWIPE_THRESHOLD_PX && ady < CONFIG.SWIPE_THRESHOLD_PX) {

        input.hasSwipe = false;

        input.swipeDir = null;

        e.preventDefault();

        return;

      }

      if (adx >= ady) {

        input.swipeDir = dx > 0 ? "right" : "left";

      } else {

        input.swipeDir = dy > 0 ? "down" : "up";

      }

      input.hasSwipe = true;

      e.preventDefault();

    }
    function onTouchMove(e) {
      e.preventDefault();
    }

    el.addEventListener("touchstart", onTouchStart, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: false });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
  }

  function consumeSwipe(input) {
    if (!input.hasSwipe) {
      return null;
    }
    input.hasSwipe = false;
    const dir = input.swipeDir;
    input.swipeDir = null;
    return dir;
  }

  return {
    create,
    attach,
    consumeSwipe,
  };
})();

