import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Eraser, PenTool, RotateCcw } from 'lucide-react';

interface Point {
  x: number;
  y: number;
  pressure: number;
}

interface Stroke {
  points: Point[];
  pointerType: string;
}

export interface SignaturePadHandle {
  clear: () => void;
  isEmpty: () => boolean;
  exportSignature: () => {
    dataUrl: string;
    inputMethod: 'pencil' | 'touch' | 'mouse' | 'mixed';
  } | null;
}

interface SignaturePadProps {
  onChange?: (hasInk: boolean) => void;
}

export const SignaturePad = forwardRef<SignaturePadHandle, SignaturePadProps>(
  function SignaturePad({ onChange }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const strokesRef = useRef<Stroke[]>([]);
    const activeStrokeRef = useRef<Stroke | null>(null);
    const activePointerIdRef = useRef<number | null>(null);

    const [strokeCount, setStrokeCount] = useState(0);
    const [pencilOnly, setPencilOnly] = useState(false);

    const redraw = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.scale(dpr, dpr);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0f172a';

      const allStrokes = activeStrokeRef.current
        ? [...strokesRef.current, activeStrokeRef.current]
        : strokesRef.current;

      for (const stroke of allStrokes) {
        const pts = stroke.points;
        if (pts.length === 0) continue;

        if (pts.length === 1) {
          const p = pts[0];
          const radius = Math.max(1.5, Math.min(4, 1.8 + p.pressure * 2.2));
          ctx.beginPath();
          ctx.fillStyle = '#0f172a';
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        for (let i = 1; i < pts.length; i++) {
          const prev = pts[i - 1];
          const curr = pts[i];
          const midX = (prev.x + curr.x) / 2;
          const midY = (prev.y + curr.y) / 2;
          const prevMidX = i === 1 ? prev.x : (pts[i - 2].x + prev.x) / 2;
          const prevMidY = i === 1 ? prev.y : (pts[i - 2].y + prev.y) / 2;

          const avgPressure = (prev.pressure + curr.pressure) / 2;
          const baseWidth = stroke.pointerType === 'pen' ? 2.0 : 2.6;
          ctx.lineWidth = Math.max(1.6, Math.min(5.5, baseWidth + avgPressure * 2.2));

          ctx.beginPath();
          ctx.moveTo(prevMidX, prevMidY);
          ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
          ctx.stroke();
        }
      }

      ctx.restore();
    }, []);

    const syncCanvasSize = useCallback(() => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        redraw();
      }
    }, [redraw]);

    useEffect(() => {
      syncCanvasSize();
      const observer = new ResizeObserver(() => syncCanvasSize());
      if (containerRef.current) observer.observe(containerRef.current);
      window.addEventListener('orientationchange', syncCanvasSize);
      return () => {
        observer.disconnect();
        window.removeEventListener('orientationchange', syncCanvasSize);
      };
    }, [syncCanvasSize]);

    const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
      const rect = e.currentTarget.getBoundingClientRect();
      const pressure =
        e.pointerType === 'pen' && e.pressure > 0
          ? e.pressure
          : e.pointerType === 'touch'
            ? 0.45
            : 0.5;
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        pressure,
      };
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (pencilOnly && e.pointerType !== 'pen') return;
      if (activePointerIdRef.current !== null) return;

      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      activePointerIdRef.current = e.pointerId;

      const pt = getCanvasPoint(e);
      activeStrokeRef.current = {
        points: [pt],
        pointerType: e.pointerType || 'touch',
      };
      redraw();
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (activePointerIdRef.current !== e.pointerId || !activeStrokeRef.current) return;
      e.preventDefault();

      // Use coalesced events on iPadOS Safari for ultra-smooth Apple Pencil curves
      const nativeEvt = e.nativeEvent as PointerEvent;
      const coalesced =
        typeof nativeEvt.getCoalescedEvents === 'function'
          ? nativeEvt.getCoalescedEvents()
          : [];

      const rect = e.currentTarget.getBoundingClientRect();
      if (coalesced.length > 0) {
        for (const ce of coalesced) {
          const pressure =
            ce.pointerType === 'pen' && ce.pressure > 0
              ? ce.pressure
              : ce.pointerType === 'touch'
                ? 0.45
                : 0.5;
          activeStrokeRef.current.points.push({
            x: ce.clientX - rect.left,
            y: ce.clientY - rect.top,
            pressure,
          });
        }
      } else {
        activeStrokeRef.current.points.push(getCanvasPoint(e));
      }

      redraw();
    };

    const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      if (activeStrokeRef.current) {
        strokesRef.current.push(activeStrokeRef.current);
        activeStrokeRef.current = null;
        const count = strokesRef.current.length;
        setStrokeCount(count);
        onChange?.(count > 0);
      }
      activePointerIdRef.current = null;
      redraw();
    };

    const handleClear = useCallback(() => {
      strokesRef.current = [];
      activeStrokeRef.current = null;
      activePointerIdRef.current = null;
      setStrokeCount(0);
      onChange?.(false);
      redraw();
    }, [onChange, redraw]);

    const handleUndo = useCallback(() => {
      if (strokesRef.current.length === 0) return;
      strokesRef.current.pop();
      const count = strokesRef.current.length;
      setStrokeCount(count);
      onChange?.(count > 0);
      redraw();
    }, [onChange, redraw]);

    useImperativeHandle(
      ref,
      () => ({
        clear: handleClear,
        isEmpty: () => strokesRef.current.length === 0,
        exportSignature: () => {
          const canvas = canvasRef.current;
          if (!canvas || strokesRef.current.length === 0) return null;

          const types = new Set(strokesRef.current.map((s) => s.pointerType));
          let inputMethod: 'pencil' | 'touch' | 'mouse' | 'mixed' = 'touch';
          if (types.size > 1) {
            inputMethod = 'mixed';
          } else if (types.has('pen')) {
            inputMethod = 'pencil';
          } else if (types.has('mouse')) {
            inputMethod = 'mouse';
          }

          return {
            dataUrl: canvas.toDataURL('image/png'),
            inputMethod,
          };
        },
      }),
      [handleClear]
    );

    return (
      <div className="sig-pad-wrapper">
        <div className="sig-pad-toolbar">
          <div className="sig-pad-hint">
            <PenTool size={16} />
            <span>
              {pencilOnly
                ? 'Apple Pencil only (palm rejection active)'
                : 'Sign below using finger or Apple Pencil'}
            </span>
          </div>

          <div className="sig-pad-actions">
            <button
              type="button"
              className={`btn-chip ${pencilOnly ? 'active' : ''}`}
              onClick={() => setPencilOnly((v) => !v)}
              title="Ignore finger touches while signing with Apple Pencil"
            >
              Pencil Only
            </button>
            <button
              type="button"
              className="btn-chip"
              onClick={handleUndo}
              disabled={strokeCount === 0}
            >
              <RotateCcw size={15} />
              Undo
            </button>
            <button
              type="button"
              className="btn-chip danger-ghost"
              onClick={handleClear}
              disabled={strokeCount === 0}
            >
              <Eraser size={15} />
              Clear
            </button>
          </div>
        </div>

        <div ref={containerRef} className="sig-canvas-container">
          {strokeCount === 0 && (
            <div className="sig-placeholder" aria-hidden="true">
              Sign here
            </div>
          )}
          <div className="sig-baseline" aria-hidden="true">
            <span className="sig-x">✕</span>
          </div>
          <canvas
            ref={canvasRef}
            className="sig-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
          />
        </div>
      </div>
    );
  }
);
