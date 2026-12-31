// Draws Fede full page, and the :bruv: emoji, as coloured terminal characters.
// Each character cell takes the average colour of the picture under it; the
// glyph gets denser as that colour gets brighter.
(function () {
  "use strict";

  var RAMP = " .,:;-=+*oaO0#%@";
  var SPARKS = ["*", "+", "x", "o"];
  var BG = [11, 12, 13];
  var params = new URLSearchParams(location.search);
  var still = params.has("static") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still) document.documentElement.classList.add("term-static");

  function load(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = reject;
      img.src = src;
    });
  }

  function pixels(img) {
    var c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    var x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    return { w: c.width, h: c.height, data: x.getImageData(0, 0, c.width, c.height).data };
  }

  // Outside the picture, coordinates bounce inside a thin band of plain paper
  // at its nearest edge, which carries the paper on to the page edges.
  function fold(v, size) {
    if (v >= 0 && v < size) return v;
    var band = Math.max(2, (size * 0.08) | 0), period = 2 * (band - 1);
    var d = (v < 0 ? -v : v - size + 1) % period;
    var m = d < band ? d : period - d;
    return v < 0 ? m : size - 1 - m;
  }

  // Average colour of a box in the picture.
  function sample(px, x0, y0, x1, y1) {
    var r = 0, g = 0, b = 0, n = 0;
    var stepX = Math.max(1, (x1 - x0) / 3), stepY = Math.max(1, (y1 - y0) / 3);
    for (var y = y0; y < y1; y += stepY) {
      var yy = fold(y | 0, px.h);
      for (var x = x0; x < x1; x += stepX) {
        var xx = fold(x | 0, px.w);
        var i = (yy * px.w + xx) * 4;
        r += px.data[i]; g += px.data[i + 1]; b += px.data[i + 2]; n++;
      }
    }
    return [r / n, g / n, b / n];
  }

  function tone(c, hold) {
    return Math.min(255, (255 * Math.pow(c / 255, 0.5) * hold + 12) | 0);
  }

  function cell(ctx, grid, col, row, rgb, glyphOverride, colourOverride) {
    var x = col * grid.cw, y = row * grid.ch;
    var lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
    var k = 0.62;
    ctx.fillStyle = "rgb(" + ((BG[0] + rgb[0] * k) | 0) + "," + ((BG[1] + rgb[1] * k) | 0) + "," + ((BG[2] + rgb[2] * k) | 0) + ")";
    ctx.fillRect(x, y, grid.cw + 0.5, grid.ch + 0.5);
    // Lift the dark end so black fur still prints, and hold the paper back a little.
    var glyph = glyphOverride || RAMP[Math.min(RAMP.length - 1, (Math.pow(lum, 0.55) * RAMP.length) | 0)];
    if (glyph === " ") return;
    var hold = 1;
    ctx.fillStyle = colourOverride || "rgb(" + tone(rgb[0], hold) + "," + tone(rgb[1], hold) + "," + tone(rgb[2], hold) + ")";
    ctx.fillText(glyph, x, y + grid.ch * 0.5);
  }

  function setup(canvas, cssW, cssH, fontPx) {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = fontPx + "px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "middle";
    var cw = ctx.measureText("M").width;
    var ch = Math.round(fontPx * 1.25);
    return { ctx: ctx, cw: cw, ch: ch, cols: Math.ceil(cssW / cw), rows: Math.ceil(cssH / ch), w: cssW, h: cssH };
  }

  // Fede: the picture is fitted to the page height and centred. Wide pages
  // continue the paper to both sides; narrow ones crop the sides.
  function fede(canvas, px, animate) {
    var w = window.innerWidth, h = window.innerHeight;
    var grid = setup(canvas, w, h, w < 520 ? 7.5 : 9);
    var ctx = grid.ctx;
    ctx.fillStyle = "rgb(" + BG.join(",") + ")";
    ctx.fillRect(0, 0, w, h);
    var scale = px.h / h;
    var offset = (px.w - w * scale) / 2;
    var colours = [];
    for (var row = 0; row < grid.rows; row++) {
      var line = [];
      for (var col = 0; col < grid.cols; col++) {
        var x0 = offset + col * grid.cw * scale, y0 = row * grid.ch * scale;
        line.push(sample(px, x0, y0, x0 + grid.cw * scale, y0 + grid.ch * scale));
      }
      colours.push(line);
    }
    function drawRow(r) {
      for (var c = 0; c < grid.cols; c++) cell(ctx, grid, c, r, colours[r][c]);
    }
    var token = (canvas._token = (canvas._token || 0) + 1);
    function sparkle() {
      if (canvas._token !== token) return;
      for (var i = 0; i < 5; i++) {
        (function () {
          var r = (Math.random() * grid.rows) | 0, c = (Math.random() * grid.cols) | 0;
          var rgb = colours[r][c];
          if (rgb[0] + rgb[1] + rgb[2] < 300) return; // keep Fede himself calm
          cell(ctx, grid, c, r, rgb, SPARKS[(Math.random() * SPARKS.length) | 0], Math.random() < 0.5 ? "#fff8e1" : "#f2c14e");
          setTimeout(function () { if (canvas._token === token) cell(ctx, grid, c, r, rgb); }, 500 + Math.random() * 500);
        })();
      }
      setTimeout(sparkle, 140);
    }
    if (!animate) {
      for (var r = 0; r < grid.rows; r++) drawRow(r);
      if (!still) sparkle();
      return;
    }
    var next = 0, start = performance.now(), duration = 1300;
    (function frame(now) {
      if (canvas._token !== token) return;
      var upTo = Math.min(grid.rows, Math.ceil(((now - start) / duration) * grid.rows));
      for (; next < upTo; next++) drawRow(next);
      if (next < grid.rows) requestAnimationFrame(frame);
      else sparkle();
    })(start);
  }

  function bruv(canvas, px) {
    var grid = setup(canvas, 192, 192, 5);
    var sx = px.w / 192, sy = px.h / 192;
    for (var row = 0; row < grid.rows; row++) {
      for (var col = 0; col < grid.cols; col++) {
        var x0 = col * grid.cw * sx, y0 = row * grid.ch * sy;
        cell(grid.ctx, grid, col, row, sample(px, x0, y0, x0 + grid.cw * sx, y0 + grid.ch * sy));
      }
    }
  }

  var fedeCanvas = document.getElementById("fede");
  var bruvCanvas = document.getElementById("bruv");

  load("/2027/fede.webp").then(function (img) {
    var px = pixels(img);
    fede(fedeCanvas, px, !still);
    var timer;
    window.addEventListener("resize", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { fede(fedeCanvas, px, false); }, 150);
    });
  });

  load("/2027/bruv.png").then(function (img) { bruv(bruvCanvas, pixels(img)); });
})();
