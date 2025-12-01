// =====================================================
// Global Variables
// =====================================================
let w, h;
let song, fft, amp;

// Color palettes
let colors1 = ['#000807', '#a2a3bb', '#b3b7ee', '#fbf9ff', '#084b83']; // Dark & background colors
let colors2 = ['#f40076', '#35a7ff', '#ff7700', '#ed254e', '#f9dc5c']; // Accent & foreground colors

let objects = []; // Array to store Object2D instances

// =====================================================
// Preload audio
// =====================================================
function preload() {
  song = loadSound("music.mp3"); // Load music file
}

// =====================================================
// Setup canvas and initialize objects
// =====================================================
function setup() {
  createCanvas(w = windowWidth, h = windowHeight);
  textAlign(CENTER, CENTER);
  rectMode(CENTER);

  // Initialize FFT and amplitude analyzers
  fft = new p5.FFT(0.85, 1024);
  fft.setInput(song);

  amp = new p5.Amplitude();
  amp.setInput(song);

  // Create Object2D instances
  for (let i = 0; i < 1024; i++) {
    objects.push(new Object2D());
  }

  background(0); // Initial background
}

// =====================================================
// Main draw loop
// =====================================================
function draw() {
  let level = amp.getLevel(); // Current amplitude level
  let bgPulse = map(level, 0, 0.3, 255, 180);

  // Draw semi-transparent background for pulse effect
  noStroke();
  fill(0, bgPulse / 3);
  rect(w / 2, h / 2, w, h);

  // Initial touch prompt
  if (!song.isPlaying()) {
    fill(255);
    textSize(h / 5);
    text("touch to start", w / 2, h / 2);
    return;
  }

  let spectrum = fft.analyze(); // Frequency spectrum

  // -------------------------------------------------
  // Circular spectrum visualization
  // -------------------------------------------------
  let sum = new Array(14).fill(0);
  let totalPunch = 0;
  let sl = spectrum.length / 2;
  let progress = song.currentTime() / song.duration(); // 0~1
  let at = progress * TWO_PI - HALF_PI; // Current angle of circular timer

  // Calculate total punch for arc
  for (let i = 0; i < sl; i += 7) {
    let n = spectrum[i] / 255;
    sum[floor(i / sl * 14)] += n;
    totalPunch += n;
  }

  // Draw spectrum spikes along circular path
  for (let i = 0; i < sl; i += 7) {
    let a = i / sl * TWO_PI - HALF_PI; // Angle for each spike
    let x = cos(a) * h / 3 + w / 2;
    let y = sin(a) * h / 3 + h / 2;
    let n = spectrum[i] / 255;

    push();
    translate(x, y);

    stroke(colors1[(i / 7) % colors1.length]); // Base stroke color
    strokeWeight(1);

    // Fill spikes if they have been passed by circular timer
    if (a < at) {
      fill(colors2[(i / 7) % colors2.length]);
    } else {
      noFill();
    }

    rotate(a); // Rotate spike to align with circle
    circle(0, 0, pow(n, 2) * 40); // Spike size based on spectrum
    pop();
  }

  // -------------------------------------------------
  // Draw circular timer around center
  // -------------------------------------------------
  noFill();
  strokeWeight(3);
  stroke(255, 100);
  arc(w / 2, h / 2, h / 2, h / 2, at - totalPunch / 60, at);

  // -------------------------------------------------
  // Update, interact, and display Object2D instances
  // -------------------------------------------------
  for (let obj of objects) {
    obj.update(level);
    obj.mouseInteract();
    obj.show();
  }
}

// =====================================================
// Mouse pressed to start audio
// =====================================================
function mousePressed() {
  userStartAudio();
  if (!song.isPlaying()) song.play();
}

// =====================================================
// Handle window resize
// =====================================================
function windowResized() {
  resizeCanvas(w = windowWidth, h = windowHeight);
}

// =====================================================
// Recursive random function, biases toward smaller values
// =====================================================
function rarand(t) {
  let n = 1;
  while (t-- > 0) n = random(n);
  return n;
}

// =====================================================
// Object2D Class (lifecycle + audio reactive + mouse interactive)
// =====================================================
class Object2D {
  constructor() {
    this.respawn();
  }

  // ----------------------
  // Respawn / reset object
  // ----------------------
  respawn() {
    this.pos = createVector(random(-0.2, 1.2) * w, random(-0.2, 1.2) * h);
    this.ang = random(TAU);

    // Random colors
    let c1 = random(colors1);
    let c2 = random(colors2);
    this.col1 = color(c1);
    this.col2 = color(c2);
    this.col1.setAlpha(random(150, 250));

    // Random shape type
    this.rnd = int(random(5));

    // Stroke weight
    this.sw = h / 1800 * random(2);

    // Music reactive parameters
    this.scale = random(0.8, 1.5);
    this.rotSpeed = random(-0.01, 0.01);
    this.moveOffset = createVector(random(-0.3, 0.3), random(-0.3, 0.3));

    // Lifecycle parameters
    this.life = 1;
    this.lifeSpeed = random(0.001, 0.004);

    // Shape dimensions
    this.d = rarand(4) * h * 0.5;
    this.l = h * random(0.5, 2) * rarand(4);
    this.s = random(0.05, 0.15) * h * rarand(3);
    this.p = int(random(4));
  }

  // ----------------------
  // Update object (life + music reactive + movement)
  // ----------------------
  update(level) {
    // Reduce life
    this.life -= this.lifeSpeed;
    if (this.life <= 0) {
      this.respawn();
      return;
    }

    // Music beat scaling
    let beat = map(level, 0, 0.3, 0.95, 1.25);
    this.scale = lerp(this.scale, beat, 0.1);

    // Movement influenced by audio
    this.pos.x += this.moveOffset.x * level * 10;
    this.pos.y += this.moveOffset.y * level * 10;

    // Rotation
    this.ang += this.rotSpeed * map(level, 0, 0.3, 0.4, 2);
  }

  // ----------------------
  // Mouse attraction / repulsion
  // ----------------------
  mouseInteract() {
    let m = createVector(mouseX, mouseY);
    let dir = p5.Vector.sub(m, this.pos);
    let dist = dir.mag();

    let force = 0.0008; // default light attraction
    if (dist < 100) force = -0.015; // repulsion if too close
    if (mouseIsPressed) force *= 8; // increase force when mouse pressed

    dir.normalize().mult(force * dist);
    this.pos.add(dir);
  }

  // ----------------------
  // Display object
  // ----------------------
  show() {
    push();

    let alphaFade = map(this.life, 0, 1, 0, 255);

    translate(this.pos.x, this.pos.y);
    rotate(this.ang);
    scale(this.scale);

    // Default stroke for shape
    noFill();
    stroke(this.col1, alphaFade);
    strokeWeight(this.sw);

    // Draw one of 5 random shapes
    if (this.rnd === 0) {
      circle(0, 0, this.d);
    } else if (this.rnd === 1) {
      square(0, 0, this.d);
    } else if (this.rnd === 2) {
      line(this.l, 0, -this.l, 0);
    } else if (this.rnd === 3) {
      beginShape();
      vertex(-this.s / 2, -this.s / 2);
      vertex(this.s / 2, this.s / 2);
      vertex(this.s / 2, -this.s / 2);
      vertex(-this.s / 2, this.s / 2);
      endShape(CLOSE);
    } else if (this.rnd === 4) {
      this.col1.setAlpha(alphaFade);
      this.col2.setAlpha(alphaFade);

      noStroke();
      if (this.p === 0) {
        fill(this.col1);
        circle(0, 0, this.d);
        fill(this.col2);
        circle(0, 0, this.d * 0.5);
      } else if (this.p === 1) {
        fill(this.col1);
        circle(0, 0, this.d);
        fill(this.col2);
        circle(0, 0, this.d / 3);
      } else if (this.p === 2) {
        fill(this.col2);
        arc(this.d / 6, 0, this.d * 0.66, this.d * 0.66, 0, PI, CHORD);
        noFill();
        stroke(this.col1);
        arc(0, 0, this.d, this.d, 0, PI, CHORD);
      } else if (this.p === 3) {
        fill(this.col1);
        circle(0, 0, this.d);
        fill(this.col2);
        circle(0, 0, this.d / 3);
      }
    }

    pop();
  }
}
