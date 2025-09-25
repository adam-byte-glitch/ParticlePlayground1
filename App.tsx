import { ParticleSystem } from "./components/ParticleSystem";
import React, { useMemo, useState, useEffect } from 'react';
import './styles/panel.css';

type Preset = 'Calm' | 'Cosmic' | 'Storm';

export default function App() {
  const [invertKey, setInvertKey] = useState(false);
  const [preset, setPreset] = useState<Preset>('Cosmic');
  const [text, setText] = useState<string>('');
  const [count, setCount] = useState<number>(3000);
  const [sizeScale, setSizeScale] = useState<number>(1.0);
  const [speed, setSpeed] = useState<number>(0.5);
  // Removed hue controls
  const [mouseForce, setMouseForce] = useState<number>(1.0);
  const [shockwavePower, setShockwavePower] = useState<number>(1.0);
  const [quality, setQuality] = useState<number>(1.0);
  const [svgText, setSvgText] = useState<string | undefined>(undefined);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'i') setInvertKey(v => !v);
      if (e.key.toLowerCase() === '1') setPreset('Calm');
      if (e.key.toLowerCase() === '2') setPreset('Cosmic');
      if (e.key.toLowerCase() === '3') setPreset('Storm');
    };
    window.addEventListener('keydown', onKey);
    // drag & drop for SVG
    const drop = document.getElementById('svg-drop');
    if (drop) {
      const onDragOver = (ev: DragEvent) => { ev.preventDefault(); drop.setAttribute('data-drag','1'); };
      const onDragLeave = () => drop.removeAttribute('data-drag');
      const onDrop = async (ev: DragEvent) => {
        ev.preventDefault();
        drop.removeAttribute('data-drag');
        const f = ev.dataTransfer?.files?.[0];
        const nameEl = document.getElementById('svg-name');
        if (!f) return;
        if (!f.type.includes('svg')) return;
        const t = await f.text();
        setSvgText(t);
        if (nameEl) nameEl.textContent = f.name;
      };
      drop.addEventListener('dragover', onDragOver as any);
      drop.addEventListener('dragleave', onDragLeave as any);
      drop.addEventListener('drop', onDrop as any);
      return () => {
        drop.removeEventListener('dragover', onDragOver as any);
        drop.removeEventListener('dragleave', onDragLeave as any);
        drop.removeEventListener('drop', onDrop as any);
      };
    }
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const options = useMemo(() => {
    const base = {
      particleCount: count,
      sizeScale,
      speed,
      hueBase: 0,
      hueRange: 1,
      mouseForce,
      shockwavePower,
      qualityScale: quality,
      shapeText: text || undefined,
      shapeSVG: svgText,
    };
    switch (preset) {
      case 'Calm':
        return { ...base, speed: 0.35, sizeScale: 0.9, hueRange: 0.6, mouseForce: 0.7 };
      case 'Storm':
        return { ...base, speed: 0.8, sizeScale: 1.2, hueRange: 1.0, mouseForce: 1.4, shockwavePower: 1.4 };
      case 'Cosmic':
      default:
        return { ...base };
    }
  }, [preset, count, sizeScale, speed, mouseForce, shockwavePower, quality, text]);
  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
      }}
    >
      <ParticleSystem className="w-full h-full" options={options} invertKeyPressed={invertKey} />
      <div className="panel">
        <div className="header">
          <div className="title">Controls</div>
          <div className="preset-group">
            <button className={`preset-btn ${preset==='Calm'?'active':''}`} onClick={()=>setPreset('Calm')}>Calm</button>
            <button className={`preset-btn ${preset==='Cosmic'?'active':''}`} onClick={()=>setPreset('Cosmic')}>Cosmic</button>
            <button className={`preset-btn ${preset==='Storm'?'active':''}`} onClick={()=>setPreset('Storm')}>Storm</button>
          </div>
        </div>

        <div className="row">
          <div className="label"><span>Text shape</span></div>
          <input className="text-input" value={text} onChange={(e)=>setText(e.target.value)} placeholder="Type text..." />
        </div>

        <div className="row">
          <div className="label"><span>SVG shape</span></div>
          <div className="file-upload" id="svg-drop">
            <button className="file-btn" onClick={()=>{
              const el = document.getElementById('svg-input') as HTMLInputElement | null;
              el?.click();
            }}>Choose SVG</button>
            <div className="file-name" id="svg-name">Drop or choose a file…</div>
            <input id="svg-input" className="file-input" type="file" accept="image/svg+xml" onChange={async (e)=>{
              const file = e.target.files?.[0];
              const nameEl = document.getElementById('svg-name');
              if (!file) { setSvgText(undefined); if (nameEl) nameEl.textContent = 'Drop or choose a file…'; return; }
              const txt = await file.text();
              setSvgText(txt);
              if (nameEl) nameEl.textContent = file.name;
            }} />
          </div>
        </div>

        <div className="row">
          <div className="label"><span>Particles</span><span className="value">{count}</span></div>
          <input className="range" type="range" min={500} max={10000} step={100} value={count} onChange={(e)=>setCount(parseInt(e.target.value))}/>
        </div>

        <div className="row">
          <div className="label"><span>Size</span><span className="value">{sizeScale.toFixed(2)}</span></div>
          <input className="range" type="range" min={0.5} max={2} step={0.05} value={sizeScale} onChange={(e)=>setSizeScale(parseFloat(e.target.value))}/>
        </div>

        <div className="row">
          <div className="label"><span>Speed</span><span className="value">{speed.toFixed(2)}</span></div>
          <input className="range" type="range" min={0.2} max={1.2} step={0.05} value={speed} onChange={(e)=>setSpeed(parseFloat(e.target.value))}/>
        </div>

        <div className="row">
          <div className="label"><span>Mouse Force</span><span className="value">{mouseForce.toFixed(2)}</span></div>
          <input className="range" type="range" min={0.3} max={2} step={0.05} value={mouseForce} onChange={(e)=>setMouseForce(parseFloat(e.target.value))}/>
        </div>

        <div className="row">
          <div className="label"><span>Shockwave</span><span className="value">{shockwavePower.toFixed(2)}</span></div>
          <input className="range" type="range" min={0.5} max={2} step={0.05} value={shockwavePower} onChange={(e)=>setShockwavePower(parseFloat(e.target.value))}/>
        </div>

        <div className="row">
          <div className="label"><span>Quality</span><span className="value">{quality.toFixed(2)}</span></div>
          <input className="range" type="range" min={0.5} max={1.5} step={0.05} value={quality} onChange={(e)=>setQuality(parseFloat(e.target.value))}/>
        </div>

        <div className="note">Shortcuts: [1]=Calm [2]=Cosmic [3]=Storm [I]=Invert</div>
      </div>
    </div>
  );
}