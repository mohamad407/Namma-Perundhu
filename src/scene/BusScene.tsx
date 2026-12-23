import { useEffect, useRef, useState } from 'react';
import { startScene } from './scene';

/** 3D street behind every page. If WebGL fails, the plain green background remains. */
export default function BusScene() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof startScene> | null>(null);
  const [night, setNight] = useState(false);

  useEffect(() => {
    try {
      scene.current = startScene(canvas.current!);
    } catch (e) {
      console.error(e);
    }
    return () => scene.current?.stop();
  }, []);
  useEffect(() => scene.current?.setNight(night), [night]);

  return (
    <>
      <canvas ref={canvas} aria-hidden="true" className="fixed inset-0 -z-10" />
      <button type="button" aria-pressed={night} onClick={() => setNight((n) => !n)} className="mode glass">
        {night ? '☀' : '☾'}<span className="sr-only">Night view</span>
      </button>
    </>
  );
}
