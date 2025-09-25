import React, { useRef, useEffect, useCallback, useMemo } from 'react';

type ParticleOptions = {
  particleCount: number;
  sizeScale: number;
  speed: number;
  hueBase: number;
  hueRange: number;
  mouseForce: number;
  shockwavePower: number;
  qualityScale: number;
  shapeText?: string;
  shapeSVG?: string;
  audioLevel?: number;
};

// Vertex shader source
const vertexShaderSource = `
precision mediump float;

attribute vec2 a_position;
attribute vec2 a_initialPos;
attribute float a_size;
attribute float a_phase;

uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
uniform float u_mousePressed;
uniform float u_shockwave;
uniform vec2 u_shockwaveCenter;
uniform float u_speed;
uniform float u_mouseForceMul;
uniform float u_shockwavePower;
uniform float u_sizeScale;

varying float v_size;
varying float v_phase;
varying vec2 v_pos;

float noise(vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
}

float smoothNoise(vec2 st) {
    vec2 i = floor(st);
    vec2 f = fract(st);
    
    float a = noise(i);
    float b = noise(i + vec2(1.0, 0.0));
    float c = noise(i + vec2(0.0, 1.0));
    float d = noise(i + vec2(1.0, 1.0));
    
    vec2 u = f * f * (3.0 - 2.0 * f);
    
    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

void main() {
    // Scale normalized positions (0-1) to actual screen coordinates
    vec2 pos = a_initialPos * u_resolution;
    
    // Organic motion with multiple layers of noise
    float time = u_time * u_speed;
    vec2 noiseInput = pos * 0.003 + time * 0.1;
    
    float noiseX = smoothNoise(noiseInput) * 2.0 - 1.0;
    float noiseY = smoothNoise(noiseInput + vec2(100.0, 0.0)) * 2.0 - 1.0;
    
    // Additional wave motion
    float waveX = sin(pos.y * 0.002 + time) * 15.0;
    float waveY = cos(pos.x * 0.003 + time * 0.8) * 10.0;
    
    pos += vec2(noiseX * 20.0 + waveX, noiseY * 15.0 + waveY);
    
    // Gentle pull toward center
    vec2 center = u_resolution * 0.5;
    vec2 toCenter = center - pos;
    float centerDist = length(toCenter);
    pos += normalize(toCenter) * sin(time + a_phase) * 2.0;
    
    // Mouse interaction
    vec2 mousePos = u_mouse;
    vec2 toMouse = pos - mousePos;
    float mouseDist = length(toMouse);
    
    if (mouseDist < 150.0 && mouseDist > 0.0) {
        // Repulsion/attraction based on mouse state
        float force = u_mousePressed > 0.5 ? -1.0 : 1.0;
        float strength = (150.0 - mouseDist) / 150.0;
        strength = strength * strength * 30.0 * u_mouseForceMul;
        pos += normalize(toMouse) * strength * force;
    }
    
    // Shockwave effect
    if (u_shockwave > 0.0) {
        vec2 toShock = pos - u_shockwaveCenter;
        float shockDist = length(toShock);
        float shockRadius = u_shockwave * 300.0;
        
        if (shockDist < shockRadius && shockDist > 0.0) {
            float shockStrength = (shockRadius - shockDist) / shockRadius;
            shockStrength = shockStrength * shockStrength * 50.0 * u_shockwavePower;
            pos += normalize(toShock) * shockStrength;
        }
    }
    
    // Convert to clip space
    vec2 clipSpace = ((pos / u_resolution) * 2.0 - 1.0) * vec2(1, -1);
    
    gl_Position = vec4(clipSpace, 0.0, 1.0);
    gl_PointSize = a_size * (1.0 + sin(u_time * 2.0 + a_phase) * 0.3) * u_sizeScale;
    
    v_size = a_size;
    v_phase = a_phase;
    v_pos = pos;
}
`;

// Fragment shader source
const fragmentShaderSource = `
precision mediump float;

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_hueBase;
uniform float u_hueRange;
uniform float u_audioLevel;

varying float v_size;
varying float v_phase;
varying vec2 v_pos;

vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
    vec2 coord = gl_PointCoord - vec2(0.5);
    float dist = length(coord);
    
    if (dist > 0.5) {
        discard;
    }
    
    // Soft circular gradient
    float alpha = 1.0 - smoothstep(0.0, 0.5, dist);
    alpha = alpha * alpha * 0.8;
    
    // Color cycling based on position and time
    float hue = fract(u_hueBase + (v_phase + u_time * 0.1 + v_pos.x * 0.001 + v_pos.y * 0.0008) * u_hueRange);
    vec3 color1 = hsv2rgb(vec3(hue * 0.3 + 0.5, 0.8, 1.0)); // Cyan to magenta range
    vec3 color2 = hsv2rgb(vec3(hue * 0.3 + 0.8, 0.9, 1.0)); // Violet range
    
    // Mix colors based on pulsing
    float pulse = sin(u_time * 3.0 + v_phase) * 0.5 + 0.5;
    vec3 finalColor = mix(color1, color2, pulse);
    
    // Add some sparkle
    float sparkle = sin(u_time * 8.0 + v_phase * 10.0) * 0.5 + 0.5;
    finalColor += vec3(sparkle * 0.3);
    
    // Bloom effect - brighter center
    float bloom = 1.0 - smoothstep(0.0, 0.3, dist);
    finalColor += vec3(bloom * 0.4);
    
    float boost = 1.0 + u_audioLevel * 0.5;
    gl_FragColor = vec4(finalColor * boost, alpha);
}
`;

interface ParticleSystemProps {
  className?: string;
  options?: Partial<ParticleOptions>;
  invertKeyPressed?: boolean;
}

export const ParticleSystem: React.FC<ParticleSystemProps> = ({ className, options, invertKeyPressed }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<WebGLRenderingContext | null>(null);
  const programRef = useRef<WebGLProgram | null>(null);
  const animationRef = useRef<number | null>(null);
  const mouseRef = useRef({ x: 0, y: 0, pressed: false });
  const shockwaveRef = useRef({ active: false, center: { x: 0, y: 0 }, time: 0 });
  const firstFrameRef = useRef(false);
  const particleCountRef = useRef<number>(3000);
  const shapePositionsRef = useRef<number[] | null>(null);
  const [maskVersion, setMaskVersion] = React.useState(0);

  const opts: ParticleOptions = useMemo(() => ({
    particleCount: 3000,
    sizeScale: 1.0,
    speed: 0.5,
    hueBase: 0.0,
    hueRange: 1.0,
    mouseForce: 1.0,
    shockwavePower: 1.0,
    qualityScale: 1.0,
    shapeText: undefined,
    audioLevel: 0.0,
    ...(options || {})
  }), [options]);

  const createShader = useCallback((gl: WebGLRenderingContext, type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compilation error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    
    return shader;
  }, []);

  const createProgram = useCallback((gl: WebGLRenderingContext) => {
    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);
    
    if (!vertexShader || !fragmentShader) return null;
    
    const program = gl.createProgram();
    if (!program) return null;
    
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Program linking error:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return null;
    }
    
    return program;
  }, [createShader]);

  const generateTextPositions = useCallback((text: string, count: number): number[] => {
    const w = 512;
    const h = 256;
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const ctx = off.getContext('2d');
    if (!ctx) return [];
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = Math.floor(h * 0.6);
    ctx.font = `${fontSize}px sans-serif`;
    ctx.fillText(text, w / 2, h / 2);
    const img = ctx.getImageData(0, 0, w, h).data;
    const points: [number, number][] = [];
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const i = (y * w + x) * 4;
        if (img[i + 3] > 20) points.push([x / w, y / h]);
      }
    }
    const out: number[] = [];
    if (points.length === 0) return out;
    const step = Math.max(1, Math.floor(points.length / count));
    for (let i = 0; i < points.length && out.length / 2 < count; i += step) {
      out.push(points[i][0], points[i][1]);
    }
    while (out.length / 2 < count) {
      out.push(Math.random(), Math.random());
    }
    return out;
  }, []);

  const generateSVGPositions = useCallback(async (svgText: string, count: number): Promise<number[]> => {
    const w = 512, h = 512;
    const blob = new Blob([svgText], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      const loaded: Promise<void> = new Promise((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = reject;
      });
      img.src = url;
      await loaded;
      const off = document.createElement('canvas');
      off.width = w; off.height = h;
      const ctx = off.getContext('2d');
      if (!ctx) return [];
      ctx.clearRect(0, 0, w, h);
      // center-fit contain
      const scale = Math.min(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (w - dw) / 2;
      const dy = (h - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
      const data = ctx.getImageData(0, 0, w, h).data;
      const pts: [number, number][] = [];
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const i = (y * w + x) * 4;
          // consider non-transparent pixels as shape
          if (data[i + 3] > 16) pts.push([x / w, y / h]);
        }
      }
      const out: number[] = [];
      if (pts.length === 0) return out;
      const step = Math.max(1, Math.floor(pts.length / count));
      for (let i = 0; i < pts.length && out.length / 2 < count; i += step) {
        out.push(pts[i][0], pts[i][1]);
      }
      while (out.length / 2 < count) { out.push(Math.random(), Math.random()); }
      return out;
    } finally {
      URL.revokeObjectURL(url);
    }
  }, []);

  const initWebGL = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return false;

    const gl = canvas.getContext('webgl', { 
      alpha: true, 
      premultipliedAlpha: false,
      antialias: true 
    });
    if (!gl) {
      return false;
    }

    glRef.current = gl;
    console.log('[ParticleSystem] WebGL context created');

    const program = createProgram(gl);
    if (!program) {
      return false;
    }
    
    programRef.current = program;
    gl.useProgram(program);

    // Set initial canvas size
    const rect = canvas.getBoundingClientRect();
    const quality = (options && options.qualityScale) ? options.qualityScale : 1.0;
    canvas.width = Math.max(1, Math.floor(rect.width * window.devicePixelRatio * quality));
    canvas.height = Math.max(1, Math.floor(rect.height * window.devicePixelRatio * quality));

    // If SVG mask requested but not ready, prepare it asynchronously and bail out this frame
    const desiredCount = (options && options.particleCount !== undefined) ? Math.floor(options.particleCount!) : 3000;
    if (options && options.shapeSVG && !shapePositionsRef.current) {
      generateSVGPositions(options.shapeSVG, Math.max(100, desiredCount)).then((arr) => {
        shapePositionsRef.current = arr;
        setMaskVersion(v => v + 1);
      });
      return false;
    }

    // Create particle data with normalized positions (0-1)
    const count = Math.max(100, desiredCount);
    particleCountRef.current = count;
    const positions: number[] = [];
    const initialPositions: number[] = [];
    const sizes: number[] = [];
    const phases: number[] = [];

    let initialFromText: number[] | null = null;
    if (options && options.shapeText && options.shapeText.trim().length > 0) {
      initialFromText = generateTextPositions(options.shapeText.trim(), count);
    }
    if (!initialFromText && shapePositionsRef.current && shapePositionsRef.current.length >= count * 2) {
      initialFromText = shapePositionsRef.current;
    }

    for (let i = 0; i < count; i++) {
      const x = Math.random();
      const y = Math.random();
      positions.push(x, y);
      if (initialFromText && i * 2 + 1 < initialFromText.length) {
        initialPositions.push(initialFromText[i * 2], initialFromText[i * 2 + 1]);
      } else {
        initialPositions.push(x, y);
      }
      sizes.push(Math.random() * 8 + 2);
      phases.push(Math.random() * Math.PI * 2);
    }

    // Create buffers
    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

    const initialPosBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, initialPosBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(initialPositions), gl.STATIC_DRAW);

    const sizeBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, sizeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sizes), gl.STATIC_DRAW);

    const phaseBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, phaseBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(phases), gl.STATIC_DRAW);

    // Get attribute locations
    const positionLocation = gl.getAttribLocation(program, 'a_position');
    const initialPosLocation = gl.getAttribLocation(program, 'a_initialPos');
    const sizeLocation = gl.getAttribLocation(program, 'a_size');
    const phaseLocation = gl.getAttribLocation(program, 'a_phase');

    console.log('[ParticleSystem] attribs', {
      positionLocation,
      initialPosLocation,
      sizeLocation,
      phaseLocation,
      counts: {
        positions: positions.length,
        initialPositions: initialPositions.length,
        sizes: sizes.length,
        phases: phases.length,
      }
    });

    // Setup attributes
    if (positionLocation >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
      gl.enableVertexAttribArray(positionLocation);
      gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
    }

    if (initialPosLocation >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, initialPosBuffer);
      gl.enableVertexAttribArray(initialPosLocation);
      gl.vertexAttribPointer(initialPosLocation, 2, gl.FLOAT, false, 0, 0);
    }

    if (sizeLocation >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, sizeBuffer);
      gl.enableVertexAttribArray(sizeLocation);
      gl.vertexAttribPointer(sizeLocation, 1, gl.FLOAT, false, 0, 0);
    }

    if (phaseLocation >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, phaseBuffer);
      gl.enableVertexAttribArray(phaseLocation);
      gl.vertexAttribPointer(phaseLocation, 1, gl.FLOAT, false, 0, 0);
    }

    // Setup blending
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

    console.log('[ParticleSystem] init complete', { width: canvas.width, height: canvas.height, dpr: window.devicePixelRatio });
    return true;
  }, [createProgram, options, maskVersion, generateSVGPositions]);

  const render = useCallback((time: number) => {
    const gl = glRef.current;
    const program = programRef.current;
    const canvas = canvasRef.current;
    
    if (!gl || !program || !canvas) return;

    // Update canvas size
    const rect = canvas.getBoundingClientRect();
    const quality = (options && options.qualityScale) ? options.qualityScale : 1.0;
    canvas.width = Math.max(1, Math.floor(rect.width * window.devicePixelRatio * quality));
    canvas.height = Math.max(1, Math.floor(rect.height * window.devicePixelRatio * quality));
    gl.viewport(0, 0, canvas.width, canvas.height);

    // Clear with gradient background
    gl.clearColor(0.059, 0.047, 0.161, 1.0); // Base cosmic color
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Update uniforms (guard against null locations)
    const timeLocation = gl.getUniformLocation(program, 'u_time');
    const resolutionLocation = gl.getUniformLocation(program, 'u_resolution');
    const mouseLocation = gl.getUniformLocation(program, 'u_mouse');
    const mousePressedLocation = gl.getUniformLocation(program, 'u_mousePressed');
    const shockwaveLocation = gl.getUniformLocation(program, 'u_shockwave');
    const shockwaveCenterLocation = gl.getUniformLocation(program, 'u_shockwaveCenter');
    const speedLocation = gl.getUniformLocation(program, 'u_speed');
    const mouseForceMulLocation = gl.getUniformLocation(program, 'u_mouseForceMul');
    const shockwavePowerLocation = gl.getUniformLocation(program, 'u_shockwavePower');
    const sizeScaleLocation = gl.getUniformLocation(program, 'u_sizeScale');
    const hueBaseLocation = gl.getUniformLocation(program, 'u_hueBase');
    const hueRangeLocation = gl.getUniformLocation(program, 'u_hueRange');
    const audioLevelLocation = gl.getUniformLocation(program, 'u_audioLevel');

    if (timeLocation) gl.uniform1f(timeLocation, time * 0.001);
    if (resolutionLocation) gl.uniform2f(resolutionLocation, canvas.width, canvas.height);
    if (mouseLocation) gl.uniform2f(mouseLocation, mouseRef.current.x * canvas.width, mouseRef.current.y * canvas.height);
    const invert = !!invertKeyPressed;
    const pressed = mouseRef.current.pressed ? 1 : 0;
    const effectivePressed = (pressed ^ (invert ? 1 : 0)) ? 1.0 : 0.0;
    if (mousePressedLocation) gl.uniform1f(mousePressedLocation, effectivePressed);
    if (speedLocation) gl.uniform1f(speedLocation, options?.speed ?? 0.5);
    if (mouseForceMulLocation) gl.uniform1f(mouseForceMulLocation, options?.mouseForce ?? 1.0);
    if (shockwavePowerLocation) gl.uniform1f(shockwavePowerLocation, options?.shockwavePower ?? 1.0);
    if (sizeScaleLocation) gl.uniform1f(sizeScaleLocation, options?.sizeScale ?? 1.0);
    if (hueBaseLocation) gl.uniform1f(hueBaseLocation, options?.hueBase ?? 0.0);
    if (hueRangeLocation) gl.uniform1f(hueRangeLocation, options?.hueRange ?? 1.0);
    if (audioLevelLocation) gl.uniform1f(audioLevelLocation, options?.audioLevel ?? 0.0);

    // Update shockwave
    if (shockwaveRef.current.active) {
      const elapsed = time - shockwaveRef.current.time;
      const progress = elapsed / 2000; // 2 second duration
      
      if (progress >= 1.0) {
        shockwaveRef.current.active = false;
        if (shockwaveLocation) gl.uniform1f(shockwaveLocation, 0.0);
      } else {
        if (shockwaveLocation) gl.uniform1f(shockwaveLocation, progress);
        if (shockwaveCenterLocation) {
          gl.uniform2f(
            shockwaveCenterLocation,
            shockwaveRef.current.center.x * canvas.width,
            shockwaveRef.current.center.y * canvas.height
          );
        }
      }
    } else {
      if (shockwaveLocation) gl.uniform1f(shockwaveLocation, 0.0);
    }

    // Draw particles
    const errBefore = gl.getError();
    if (errBefore !== gl.NO_ERROR) {
      console.warn('[ParticleSystem] WebGL error before draw', errBefore);
    }
    gl.drawArrays(gl.POINTS, 0, particleCountRef.current);
    const errAfter = gl.getError();
    if (errAfter !== gl.NO_ERROR) {
      console.warn('[ParticleSystem] WebGL error after draw', errAfter);
    }

    if (!firstFrameRef.current) {
      firstFrameRef.current = true;
    }

    animationRef.current = requestAnimationFrame(render);
  }, []);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    // Normalize mouse coordinates to 0-1 range, then scale by resolution
    mouseRef.current.x = (e.clientX - rect.left) / rect.width;
    mouseRef.current.y = (e.clientY - rect.top) / rect.height;
  }, []);

  const handleMouseDown = useCallback((e: MouseEvent) => {
    mouseRef.current.pressed = true;
  }, []);

  const handleMouseUp = useCallback((e: MouseEvent) => {
    mouseRef.current.pressed = false;
  }, []);

  const handleClick = useCallback((e: MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    shockwaveRef.current = {
      active: true,
      center: {
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height
      },
      time: performance.now()
    };
  }, []);

  const handleTouchStart = useCallback((e: TouchEvent) => {
    e.preventDefault();
    const touch = e.touches[0];
    const canvas = canvasRef.current;
    if (!canvas || !touch) return;

    const rect = canvas.getBoundingClientRect();
    mouseRef.current.x = (touch.clientX - rect.left) / rect.width;
    mouseRef.current.y = (touch.clientY - rect.top) / rect.height;
    mouseRef.current.pressed = true;
  }, []);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    e.preventDefault();
    const touch = e.touches[0];
    const canvas = canvasRef.current;
    if (!canvas || !touch) return;

    const rect = canvas.getBoundingClientRect();
    mouseRef.current.x = (touch.clientX - rect.left) / rect.width;
    mouseRef.current.y = (touch.clientY - rect.top) / rect.height;
  }, []);

  const handleTouchEnd = useCallback((e: TouchEvent) => {
    e.preventDefault();
    mouseRef.current.pressed = false;
    
    // Trigger shockwave on touch end
    if (mouseRef.current.x !== undefined && mouseRef.current.y !== undefined) {
      shockwaveRef.current = {
        active: true,
        center: {
          x: mouseRef.current.x,
          y: mouseRef.current.y
        },
        time: performance.now()
      };
    }
  }, []);

  useEffect(() => {
    if (initWebGL()) {
      animationRef.current = requestAnimationFrame(render);
    }

    // Add event listeners
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('click', handleClick);
    window.addEventListener('touchstart', handleTouchStart, { passive: false });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd, { passive: false });

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('click', handleClick);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [initWebGL, render, handleMouseMove, handleMouseDown, handleMouseUp, handleClick, handleTouchStart, handleTouchMove, handleTouchEnd]);

  return (
    <div className={className || ''} style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          background: 'linear-gradient(135deg, #0F0C29 0%, #302B63 50%, #24243E 100%)',
          cursor: 'none'
        }}
      />
    </div>
  );
};