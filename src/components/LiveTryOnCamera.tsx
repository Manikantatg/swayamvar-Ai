import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, FlipHorizontal2, Loader2, ScanFace } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { tryOnImage } from '@/lib/images';
import { garmentPlacement } from '@/lib/live-pose';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';

/** Live overlay is local and approximate; a raw frame, never the overlay, goes to Google. */
export function LiveTryOnCamera({ imageKey, onCapture }: { imageKey: string | undefined; onCapture: (photo: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const garment = useRef<HTMLCanvasElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState('Camera is off');
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [aligned, setAligned] = useState(false);
  const [overlay, setOverlay] = useState(true);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const showOverlay = useRef(true);
  useEffect(() => { showOverlay.current = overlay; }, [overlay]);
  useEffect(() => {
    let alive = true;
    garment.current = null;
    if (!imageKey || imageKey === 'accessories') return;
    const im = new Image();
    im.onload = () => {
      if (!alive) return;
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const g = c.getContext('2d'); if (!g) return;
      g.drawImage(im, 0, 0);
      const data = g.getImageData(0, 0, c.width, c.height);
      // Remove the pale flat-lay background only; retain embroidered fabric.
      const seen = new Uint8Array(c.width * c.height), stack: number[] = [];
      const add = (n: number) => { if (n < 0 || n >= seen.length || seen[n]) return; seen[n] = 1;
        const j = n * 4; if (Math.min(data.data[j] ?? 0, data.data[j+1] ?? 0, data.data[j+2] ?? 0) > 228) { stack.push(n); data.data[j+3] = 0; } };
      for (let x = 0; x < c.width; x++) { add(x); add((c.height-1)*c.width+x); }
      for (let y = 0; y < c.height; y++) { add(y*c.width); add(y*c.width+c.width-1); }
      while (stack.length) { const n = stack.pop(); if (n === undefined) break;
        if (n % c.width) add(n-1); if (n % c.width < c.width-1) add(n+1); add(n-c.width); add(n+c.width); }
      g.putImageData(data, 0, 0); garment.current = c;
    };
    im.src = tryOnImage(imageKey);
    return () => { alive = false; };
  }, [imageKey]);

  useEffect(() => {
    if (!started) return;
    let disposed = false, frame = 0, model: PoseLandmarker | undefined;
    setError(''); setReady(false); setAligned(false); setStatus('Connecting camera…');
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera is unavailable here. Upload a photo instead.');
        const media = await navigator.mediaDevices.getUserMedia({video: {facingMode: facing, width: {ideal: 720}, height: {ideal: 960}}, audio: false});
        if (disposed) { media.getTracks().forEach(t => t.stop()); return; }
        stream.current = media;
        const v = video.current; if (!v) return;
        v.srcObject = media; await v.play(); setReady(true); setStatus('Loading body tracking…');
        const {FilesetResolver, PoseLandmarker} = await import('@mediapipe/tasks-vision');
        const files = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm');
        model = await PoseLandmarker.createFromOptions(files, {baseOptions: {modelAssetPath: '/models/pose_landmarker_lite.task'}, runningMode: 'VIDEO', numPoses: 1});
        if (disposed) { model.close(); return; }
        let last = -1, previous = 0, wasAligned = false;
        const draw = (now: number) => {
          if (disposed) return;
          frame = requestAnimationFrame(draw);
          const c = canvas.current, ctx = c?.getContext('2d');
          if (!c || !ctx || !model || v.readyState < 2 || now-previous < 80 || v.currentTime === last) return;
          last = v.currentTime; previous = now; c.width = v.videoWidth; c.height = v.videoHeight;
          ctx.clearRect(0, 0, c.width, c.height);
          const pose = model.detectForVideo(v, now).landmarks[0];
          const p = pose ? garmentPlacement(pose, c.width, c.height) : null;
          if (!!p !== wasAligned) { wasAligned = !!p; setAligned(!!p); }
          setStatus(p ? 'Body aligned' : 'Step back · shoulders and hips in frame');
          if (p && garment.current && showOverlay.current) {
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
            ctx.drawImage(garment.current, -p.width/2, 0, p.width, p.height); ctx.restore();
          }
        };
        frame = requestAnimationFrame(draw);
      } catch (e) {
        if (disposed) return;
        const name = e instanceof Error ? e.name : '';
        setError(name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access or upload a photo.' : name === 'NotFoundError' ? 'No camera found. Upload a photo instead.' : 'Live tracking is unavailable. You can still capture a photo or upload one.');
      }
    };
    void start();
    return () => { disposed = true; cancelAnimationFrame(frame); model?.close(); stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; };
  }, [started, facing]);

  const capture = () => {
    const v = video.current; if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas'); const scale = Math.min(1, 1024/Math.max(v.videoWidth,v.videoHeight));
    c.width = Math.round(v.videoWidth*scale); c.height = Math.round(v.videoHeight*scale);
    const g = c.getContext('2d'); if (!g) return;
    g.drawImage(v, 0, 0, c.width, c.height); onCapture(c.toDataURL('image/jpeg', .9)); setStarted(false);
  };
  return <div className="space-y-3">
    <div className="relative aspect-[3/4] overflow-hidden bg-ink text-ink-foreground">
      <video ref={video} muted playsInline className={`absolute inset-0 h-full w-full object-contain ${facing === 'user' ? '-scale-x-100' : ''}`} />
      <canvas ref={canvas} className={`pointer-events-none absolute inset-0 h-full w-full object-contain ${facing === 'user' ? '-scale-x-100' : ''}`} />
      {started && <div className={`pointer-events-none absolute inset-x-[18%] top-[12%] bottom-[8%] rounded-t-[45%] border-2 border-dashed ${aligned ? 'border-gold' : 'border-ink-foreground/40'}`} />}
      {!started ? <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
        <Camera className="h-8 w-8 text-gold" /><p className="font-display text-2xl">Your private fitting room</p>
        <Button onClick={() => setStarted(true)} className="bg-gold text-gold-foreground hover:bg-gold/90"><Camera /> Turn on camera</Button>
      </div> : <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-ink/80 p-3 text-xs">
        <span role="status" className="flex items-center gap-2"><ScanFace className="h-4 w-4 shrink-0 text-gold" />{status}</span>
        <Button variant="ghost" size="icon" title="Stop camera" aria-label="Stop camera" onClick={() => setStarted(false)}><CameraOff /></Button>
      </div>}
    </div>
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    {started && <div className="flex items-center gap-2">
      <Button className="flex-1" disabled={!ready} onClick={capture}>{ready ? <Camera /> : <Loader2 className="animate-spin" />} Capture photo</Button>
      <Button variant="outline" size="icon" title="Switch camera" aria-label="Switch camera" onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')}><FlipHorizontal2 /></Button>
    </div>}
    <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={overlay} onChange={e => setOverlay(e.target.checked)} /> Live garment overlay</label>
    <p className="text-xs text-muted-foreground">Approximate main garment preview; accessories appear in the final AI image. Camera stays on your device until you capture and generate.</p>
  </div>;
}