import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  FlipHorizontal2,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Share2,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import type { ProductDoc } from '../../../shared/types';
import { formatPKR, getColorHex, getDiscountedPrice } from '../../../shared/utils';
import { useStoreState } from '../../../store/useStoreState';
import { STORE_STRINGS } from '../../../shared/i18n/storeStrings';
import { LandmarkSmoother } from '../utils/oneEuroFilter';

interface VirtualTryOnModalProps {
  open: boolean;
  initialProduct: ProductDoc | null;
  tryOnProducts: ProductDoc[];
  onClose: () => void;
  onAddToCart: (product: ProductDoc, size?: string, color?: string) => void;
  onBuyNow: (product: ProductDoc, size?: string, color?: string) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

type TryOnMode = 'live' | 'ai';
type CameraState = 'prompt' | 'starting' | 'active' | 'denied';

const MEDIAPIPE_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export function VirtualTryOnModal({
  open,
  initialProduct,
  tryOnProducts,
  onClose,
  onAddToCart,
  onBuyNow,
  onNotify,
}: VirtualTryOnModalProps) {
  const { lang, trackEvent } = useStoreState();
  const t = STORE_STRINGS[lang].tryOn;

  const availableProducts = useMemo(() => {
    const list = tryOnProducts.filter((p) => Boolean(p.tryOnImage && p.tryOnImage.trim()));
    if (initialProduct && !list.some((p) => p.id === initialProduct.id) && initialProduct.tryOnImage) {
      return [initialProduct, ...list];
    }
    return list;
  }, [tryOnProducts, initialProduct]);

  const [selectedProduct, setSelectedProduct] = useState<ProductDoc | null>(initialProduct);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');

  const [mode, setMode] = useState<TryOnMode>('live');
  const [cameraState, setCameraState] = useState<CameraState>('prompt');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [modelLoading, setModelLoading] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const [bodyDetected, setBodyDetected] = useState(false);
  const [fps, setFps] = useState(0);

  // Manual fine-tuning sliders
  const [scaleAdjust, setScaleAdjust] = useState(1.0);
  const [offsetXAdjust, setOffsetXAdjust] = useState(0);
  const [offsetYAdjust, setOffsetYAdjust] = useState(0);
  const [showSliders, setShowSliders] = useState(false);

  // Capture photo state
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);

  // Phase 2 Realistic AI Mode state
  const [aiPersonDataUrl, setAiPersonDataUrl] = useState<string | null>(null);
  const [aiResultUrl, setAiResultUrl] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const garmentImgRef = useRef<HTMLImageElement | null>(null);
  const tintedGarmentCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const smootherRef = useRef(new LandmarkSmoother());
  const fpsWindowRef = useRef({ frames: 0, lastTs: performance.now() });

  // Refs read inside RAF loop so slider/garment changes update at full framerate without restarting camera
  const scaleRef = useRef(scaleAdjust);
  const offsetXRef = useRef(offsetXAdjust);
  const offsetYRef = useRef(offsetYAdjust);
  const productRef = useRef(selectedProduct);
  const facingRef = useRef(facingMode);

  useEffect(() => {
    scaleRef.current = scaleAdjust;
  }, [scaleAdjust]);
  useEffect(() => {
    offsetXRef.current = offsetXAdjust;
  }, [offsetXAdjust]);
  useEffect(() => {
    offsetYRef.current = offsetYAdjust;
  }, [offsetYAdjust]);
  useEffect(() => {
    productRef.current = selectedProduct;
  }, [selectedProduct]);
  useEffect(() => {
    facingRef.current = facingMode;
  }, [facingMode]);

  useEffect(() => {
    if (open) {
      const target = initialProduct || availableProducts[0] || null;
      setSelectedProduct(target);
      setSelectedSize(target?.sizes?.[0] || 'M');
      setSelectedColor(target?.colors?.[0] || '');
      setCapturedUrl(null);
      setAiResultUrl(null);
      setAiError(null);
      setScaleAdjust(1.0);
      setOffsetXAdjust(0);
      setOffsetYAdjust(0);
    }
  }, [open, initialProduct, availableProducts]);

  // Preload and optionally tint transparent garment PNG
  useEffect(() => {
    const src = selectedProduct?.tryOnImage;
    if (!src) {
      garmentImgRef.current = null;
      tintedGarmentCanvasRef.current = null;
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      garmentImgRef.current = img;

      // Build offscreen garment canvas with subtle swatch tint when user selects alternate color
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || 480;
      off.height = img.naturalHeight || 600;
      const ctx = off.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, off.width, off.height);
        const defaultColor = selectedProduct?.colors?.[0];
        if (selectedColor && defaultColor && selectedColor !== defaultColor) {
          ctx.save();
          ctx.globalCompositeOperation = 'source-atop';
          ctx.globalAlpha = 0.24;
          ctx.fillStyle = getColorHex(selectedColor);
          ctx.fillRect(0, 0, off.width, off.height);
          ctx.restore();
        }
        tintedGarmentCanvasRef.current = off;
      }
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [selectedProduct?.tryOnImage, selectedProduct?.colors, selectedColor]);

  const stopCameraAndLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    smootherRef.current.reset();
    setBodyDetected(false);
    setFps(0);
  }, []);

  useEffect(() => {
    if (!open || mode !== 'live') {
      stopCameraAndLoop();
    }
    return () => {
      if (!open) {
        stopCameraAndLoop();
      }
    };
  }, [open, mode, stopCameraAndLoop]);

  useEffect(() => {
    return () => {
      stopCameraAndLoop();
      if (landmarkerRef.current) {
        landmarkerRef.current.close();
        landmarkerRef.current = null;
      }
    };
  }, [stopCameraAndLoop]);

  const ensurePoseLandmarker = useCallback(async (runningMode: 'VIDEO' | 'IMAGE' = 'VIDEO') => {
    if (landmarkerRef.current) {
      await landmarkerRef.current.setOptions({ runningMode });
      return landmarkerRef.current;
    }
    setModelLoading(true);
    setModelError(null);
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
      let instance: PoseLandmarker;
      try {
        instance = await vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate: 'GPU',
          },
          runningMode,
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      } catch {
        instance = await vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate: 'CPU',
          },
          runningMode,
          numPoses: 1,
        });
      }
      landmarkerRef.current = instance;
      return instance;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load pose detection model.';
      setModelError(msg);
      throw error;
    } finally {
      setModelLoading(false);
    }
  }, []);

  const renderLoop = useCallback(() => {
    const video = videoRef.current;
    const canvas = overlayCanvasRef.current;
    const landmarker = landmarkerRef.current;

    if (!video || !canvas) return;

    if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(1, Math.round(rect.width * Math.min(window.devicePixelRatio || 1, 2)));
      const targetH = Math.max(1, Math.round(rect.height * Math.min(window.devicePixelRatio || 1, 2)));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const now = performance.now();
        fpsWindowRef.current.frames += 1;
        if (now - fpsWindowRef.current.lastTs >= 600) {
          const measured = Math.round(
            (fpsWindowRef.current.frames * 1000) / (now - fpsWindowRef.current.lastTs),
          );
          setFps(measured);
          fpsWindowRef.current.frames = 0;
          fpsWindowRef.current.lastTs = now;
        }

        if (landmarker) {
          try {
            const result = landmarker.detectForVideo(video, now);
            const lms = result.landmarks?.[0];
            const garmentDrawable = tintedGarmentCanvasRef.current || garmentImgRef.current;

            if (lms && lms.length >= 25 && garmentDrawable) {
              const mirrored = facingRef.current === 'user';
              const vw = video.videoWidth;
              const vh = video.videoHeight;
              const cw = canvas.width;
              const ch = canvas.height;
              const coverScale = Math.max(cw / vw, ch / vh);
              const drawnW = vw * coverScale;
              const drawnH = vh * coverScale;
              const offX = (cw - drawnW) / 2;
              const offY = (ch - drawnH) / 2;

              const toCanvas = (idx: number) => {
                const lm = lms[idx];
                const sm = smootherRef.current.smooth(String(idx), lm.x, lm.y, now);
                const nx = mirrored ? 1 - sm.x : sm.x;
                return {
                  x: offX + nx * drawnW,
                  y: offY + sm.y * drawnH,
                  vis: lm.visibility ?? 1,
                };
              };

              const sL = toCanvas(11);
              const sR = toCanvas(12);
              const hL = toCanvas(23);
              const hR = toCanvas(24);

              const upperVisible = sL.vis > 0.35 && sR.vis > 0.35;
              const tryOnType = productRef.current?.tryOnType || 'upper';

              if (upperVisible) {
                setBodyDetected(true);
                const shoulderCenter = { x: (sL.x + sR.x) / 2, y: (sL.y + sR.y) / 2 };
                const hipCenter = { x: (hL.x + hR.x) / 2, y: (hL.y + hR.y) / 2 };

                const leftShoulderPt = sL.x <= sR.x ? sL : sR;
                const rightShoulderPt = sL.x <= sR.x ? sR : sL;
                const shoulderTilt = Math.atan2(
                  rightShoulderPt.y - leftShoulderPt.y,
                  rightShoulderPt.x - leftShoulderPt.x,
                );

                const shoulderWidth = Math.hypot(sR.x - sL.x, sR.y - sL.y);
                const torsoHeight = Math.hypot(
                  hipCenter.x - shoulderCenter.x,
                  hipCenter.y - shoulderCenter.y,
                );

                const aspect =
                  (garmentDrawable.height || 600) / Math.max(1, garmentDrawable.width || 480);

                let drawW = shoulderWidth * 1.62 * scaleRef.current;
                let drawH = drawW * aspect;
                let centerX = shoulderCenter.x;
                let centerY = shoulderCenter.y;
                let angle = shoulderTilt;

                if (tryOnType === 'lower') {
                  const leftHipPt = hL.x <= hR.x ? hL : hR;
                  const rightHipPt = hL.x <= hR.x ? hR : hL;
                  const hipWidth = Math.hypot(hR.x - hL.x, hR.y - hL.y);
                  angle = Math.atan2(rightHipPt.y - leftHipPt.y, rightHipPt.x - leftHipPt.x);
                  drawW = Math.max(hipWidth * 1.65, shoulderWidth * 1.15) * scaleRef.current;
                  drawH = drawW * Math.max(aspect, 1.35);
                  centerX = hipCenter.x;
                  centerY = hipCenter.y + drawH * 0.36;
                } else if (tryOnType === 'full') {
                  drawW = shoulderWidth * 1.72 * scaleRef.current;
                  drawH = Math.max(torsoHeight * 2.25, drawW * aspect) * scaleRef.current;
                  centerX = shoulderCenter.x;
                  centerY = shoulderCenter.y + drawH * 0.4;
                } else {
                  drawH =
                    torsoHeight > 20
                      ? Math.max(torsoHeight * 1.36, drawW * aspect * 0.9) * scaleRef.current
                      : drawW * aspect;
                  centerX = (shoulderCenter.x * 2 + hipCenter.x) / 3;
                  centerY = shoulderCenter.y + drawH * 0.36;
                }

                centerX += offsetXRef.current * (cw * 0.0025);
                centerY += offsetYRef.current * (ch * 0.0025);

                ctx.save();
                ctx.translate(centerX, centerY);
                ctx.rotate(angle);
                ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
                ctx.shadowBlur = 18;
                ctx.shadowOffsetY = 6;
                ctx.drawImage(garmentDrawable, -drawW / 2, -drawH / 2, drawW, drawH);
                ctx.restore();
              } else {
                setBodyDetected(false);
              }
            } else {
              setBodyDetected(false);
            }
          } catch {
            // Skip frame on transient detection glitch
          }
        }
      }
    }

    rafRef.current = requestAnimationFrame(renderLoop);
  }, []);

  const startLiveCamera = useCallback(
    async (requestedFacing: 'user' | 'environment' = facingMode) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraState('denied');
        return;
      }

      stopCameraAndLoop();
      setCameraState('starting');

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: requestedFacing,
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        setCameraState('active');
        await ensurePoseLandmarker('VIDEO');
        rafRef.current = requestAnimationFrame(renderLoop);
      } catch {
        stopCameraAndLoop();
        setCameraState('denied');
      }
    },
    [facingMode, ensurePoseLandmarker, renderLoop, stopCameraAndLoop],
  );

  function handleFlipCamera() {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    if (cameraState === 'active') {
      startLiveCamera(next);
    }
  }

  function handleCaptureLook() {
    const video = videoRef.current;
    const overlay = overlayCanvasRef.current;
    if (!video || !overlay || video.videoWidth <= 0) return;

    const out = document.createElement('canvas');
    out.width = overlay.width || 1080;
    out.height = overlay.height || 1440;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const cw = out.width;
    const ch = out.height;
    const coverScale = Math.max(cw / vw, ch / vh);
    const drawnW = vw * coverScale;
    const drawnH = vh * coverScale;
    const offX = (cw - drawnW) / 2;
    const offY = (ch - drawnH) / 2;

    ctx.save();
    if (facingMode === 'user') {
      ctx.translate(cw, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, offX, offY, drawnW, drawnH);
    } else {
      ctx.drawImage(video, offX, offY, drawnW, drawnH);
    }
    ctx.restore();

    ctx.drawImage(overlay, 0, 0, cw, ch);

    const dataUrl = out.toDataURL('image/png');
    setCapturedUrl(dataUrl);
    if (selectedProduct) {
      trackEvent('try_on_captured', {
        productId: selectedProduct.id,
        mode: 'live',
      });
    }
  }

  async function handleShareOrDownload(imageUrl: string, shareOnly = false) {
    const fileName = `bazaarlink-tryon-${selectedProduct?.id || 'look'}.png`;
    if (shareOnly && navigator.share) {
      try {
        const blob = await (await fetch(imageUrl)).blob();
        const file = new File([blob], fileName, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            title: `${selectedProduct?.title || 'BazaarLink'} Virtual Try-On`,
            text: `Trying on ${selectedProduct?.title || 'this outfit'} on BazaarLink!`,
            files: [file],
          });
          return;
        }
      } catch {
        // Fallback to direct download below
      }
    }

    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    onNotify('success', 'Try-On snapshot saved!');
  }

  function handlePersonPhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          setAiPersonDataUrl(canvas.toDataURL('image/jpeg', 0.88));
          setAiResultUrl(null);
          setAiError(null);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function handleRunAiTryOn() {
    if (!aiPersonDataUrl || !selectedProduct?.tryOnImage) {
      onNotify('error', 'Upload your photo first to preview Photo Try-On.');
      return;
    }

    setAiLoading(true);
    setAiError(null);
    try {
      const personImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error('Could not load uploaded photo.'));
        im.src = aiPersonDataUrl;
      });

      const garmentDrawable =
        tintedGarmentCanvasRef.current ||
        garmentImgRef.current ||
        (await new Promise<HTMLImageElement>((resolve, reject) => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.onload = () => resolve(im);
          im.onerror = () => reject(new Error('Could not load garment overlay.'));
          im.src = selectedProduct.tryOnImage!;
        }));

      const canvas = document.createElement('canvas');
      canvas.width = personImg.naturalWidth || 720;
      canvas.height = personImg.naturalHeight || 960;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      ctx.drawImage(personImg, 0, 0, canvas.width, canvas.height);

      let lms: { x: number; y: number; visibility?: number }[] | undefined;
      try {
        const landmarker = await ensurePoseLandmarker('IMAGE');
        const res = landmarker.detect(personImg);
        lms = res.landmarks?.[0];
      } catch {
        lms = undefined;
      }

      const aspect =
        (garmentDrawable.height || 600) / Math.max(1, garmentDrawable.width || 480);
      const tryOnType = selectedProduct.tryOnType || 'upper';

      let drawW = canvas.width * 0.56 * scaleAdjust;
      let drawH = drawW * aspect;
      let centerX = canvas.width * 0.5;
      let centerY = canvas.height * (tryOnType === 'lower' ? 0.65 : 0.45);
      let angle = 0;

      if (lms && lms.length >= 25) {
        const sL = { x: lms[11].x * canvas.width, y: lms[11].y * canvas.height };
        const sR = { x: lms[12].x * canvas.width, y: lms[12].y * canvas.height };
        const hL = { x: lms[23].x * canvas.width, y: lms[23].y * canvas.height };
        const hR = { x: lms[24].x * canvas.width, y: lms[24].y * canvas.height };
        const shoulderCenter = { x: (sL.x + sR.x) / 2, y: (sL.y + sR.y) / 2 };
        const hipCenter = { x: (hL.x + hR.x) / 2, y: (hL.y + hR.y) / 2 };
        const leftShoulderPt = sL.x <= sR.x ? sL : sR;
        const rightShoulderPt = sL.x <= sR.x ? sR : sL;
        angle = Math.atan2(rightShoulderPt.y - leftShoulderPt.y, rightShoulderPt.x - leftShoulderPt.x);
        const shoulderWidth = Math.hypot(sR.x - sL.x, sR.y - sL.y);
        const torsoHeight = Math.hypot(hipCenter.x - shoulderCenter.x, hipCenter.y - shoulderCenter.y);

        if (tryOnType === 'lower') {
          const hipWidth = Math.hypot(hR.x - hL.x, hR.y - hL.y);
          drawW = Math.max(hipWidth * 1.65, shoulderWidth * 1.15) * scaleAdjust;
          drawH = drawW * Math.max(aspect, 1.35);
          centerX = hipCenter.x;
          centerY = hipCenter.y + drawH * 0.36;
        } else if (tryOnType === 'full') {
          drawW = shoulderWidth * 1.72 * scaleAdjust;
          drawH = Math.max(torsoHeight * 2.25, drawW * aspect) * scaleAdjust;
          centerX = shoulderCenter.x;
          centerY = shoulderCenter.y + drawH * 0.4;
        } else {
          drawW = shoulderWidth * 1.62 * scaleAdjust;
          drawH =
            torsoHeight > 20
              ? Math.max(torsoHeight * 1.36, drawW * aspect * 0.9) * scaleAdjust
              : drawW * aspect;
          centerX = (shoulderCenter.x * 2 + hipCenter.x) / 3;
          centerY = shoulderCenter.y + drawH * 0.36;
        }
      }

      centerX += offsetXAdjust * (canvas.width * 0.0025);
      centerY += offsetYAdjust * (canvas.height * 0.0025);

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(angle);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      ctx.drawImage(garmentDrawable, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      setAiResultUrl(canvas.toDataURL('image/png'));
      trackEvent('try_on_captured', {
        productId: selectedProduct.id,
        mode: 'photo',
      });
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Photo Try-On failed.');
    } finally {
      setAiLoading(false);
    }
  }

  if (!open || !selectedProduct) return null;

  const finalPrice = getDiscountedPrice(selectedProduct.price, selectedProduct.discount);

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950 text-white flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 h-14 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0">
            <Camera className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold truncate">{t.title}</h2>
            <p className="text-[11px] text-zinc-400 truncate">
              {selectedProduct.title} · {formatPKR(finalPrice)}
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="hidden sm:flex items-center rounded-xl bg-zinc-900 border border-zinc-800 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode('live')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
              mode === 'live' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            {t.liveMode}
          </button>
          <button
            type="button"
            onClick={() => setMode('ai')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
              mode === 'ai' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {t.aiMode}
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close virtual fitting room"
          className="w-10 h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Mobile Mode Switcher */}
      <div className="sm:hidden grid grid-cols-2 gap-1.5 px-4 py-2 bg-zinc-900 border-b border-zinc-800 text-xs font-semibold shrink-0">
        <button
          type="button"
          onClick={() => setMode('live')}
          className={`min-h-[38px] rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            mode === 'live' ? 'bg-emerald-600 text-white' : 'text-zinc-400 bg-zinc-950'
          }`}
        >
          <Video className="w-3.5 h-3.5" />
          {t.liveMode}
        </button>
        <button
          type="button"
          onClick={() => setMode('ai')}
          className={`min-h-[38px] rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            mode === 'ai' ? 'bg-emerald-600 text-white' : 'text-zinc-400 bg-zinc-950'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          {t.aiMode}
        </button>
      </div>

      {/* Main Try-On Stage + Side Controls */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Camera / AI Viewport */}
        <div className="lg:col-span-8 relative bg-zinc-900 flex items-center justify-center overflow-hidden min-h-[340px]">
          {mode === 'live' ? (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className={`absolute inset-0 w-full h-full object-cover ${
                  facingMode === 'user' ? 'scale-x-[-1]' : ''
                } ${cameraState === 'active' && !capturedUrl ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
              />
              <canvas
                ref={overlayCanvasRef}
                className={`absolute inset-0 w-full h-full pointer-events-none ${
                  cameraState === 'active' && !capturedUrl ? 'opacity-100' : 'opacity-0'
                }`}
              />

              {/* Captured Snapshot Preview */}
              {capturedUrl && (
                <div className="absolute inset-0 z-20 bg-zinc-950 flex flex-col items-center justify-center p-4 gap-4">
                  <img
                    src={capturedUrl}
                    alt="Captured Virtual Try-On look"
                    className="max-h-[72%] rounded-2xl border border-zinc-800 object-contain shadow-2xl"
                  />
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setCapturedUrl(null)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      {t.retake}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareOrDownload(capturedUrl, false)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      {t.download}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareOrDownload(capturedUrl, true)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-white text-zinc-950 text-xs font-bold cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      {t.share}
                    </button>
                  </div>
                </div>
              )}

              {/* Friendly Camera Permission Prompt */}
              {cameraState === 'prompt' && (
                <div className="z-10 max-w-md mx-auto p-6 sm:p-8 rounded-2xl bg-zinc-950/90 border border-zinc-800 text-center space-y-4 m-4">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
                    <Camera className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-bold text-white">{t.cameraPromptTitle}</h3>
                    <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">{t.cameraPromptBody}</p>
                  </div>
                  <p className="text-[11px] text-emerald-400 inline-flex items-center gap-1.5 bg-emerald-950/60 px-3 py-1.5 rounded-lg border border-emerald-800/60">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    {t.privacyNote}
                  </p>
                  <button
                    type="button"
                    onClick={() => startLiveCamera(facingMode)}
                    className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer transition-colors"
                  >
                    {t.allowCamera}
                  </button>
                </div>
              )}

              {cameraState === 'starting' && (
                <div className="z-10 flex flex-col items-center gap-3 text-zinc-300">
                  <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
                  <p className="text-sm font-medium">Starting camera &amp; fitting room...</p>
                </div>
              )}

              {cameraState === 'denied' && (
                <div className="z-10 max-w-md mx-auto p-6 rounded-2xl bg-zinc-950/95 border border-red-900/60 text-center space-y-4 m-4">
                  <p className="text-sm text-zinc-200 leading-relaxed">{t.cameraDenied}</p>
                  <div className="flex flex-wrap gap-2 justify-center">
                    <button
                      type="button"
                      onClick={() => startLiveCamera(facingMode)}
                      className="min-h-[42px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold cursor-pointer"
                    >
                      Retry Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('ai')}
                      className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold cursor-pointer"
                    >
                      Switch to {t.aiMode}
                    </button>
                  </div>
                </div>
              )}

              {/* Live HUD Overlay (Guidance, FPS, Camera Controls) */}
              {cameraState === 'active' && !capturedUrl && (
                <>
                  <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 z-10 pointer-events-none">
                    <div className="px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur-md text-[11px] font-medium text-zinc-100 max-w-md">
                      {modelLoading
                        ? 'Loading WebAssembly Pose Engine...'
                        : modelError
                          ? modelError
                          : !bodyDetected
                            ? t.noBodyDetected
                            : t.guidance}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-2 py-1 rounded-md bg-black/60 text-[10px] font-mono text-emerald-400 tabular-nums">
                        {fps} FPS
                      </span>
                      <button
                        type="button"
                        onClick={handleFlipCamera}
                        aria-label={t.flipCamera}
                        className="pointer-events-auto w-9 h-9 rounded-lg bg-black/65 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer"
                      >
                        <FlipHorizontal2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Bottom Camera Action Pill */}
                  <div className="absolute bottom-3 inset-x-3 flex items-center justify-center gap-3 z-10">
                    <button
                      type="button"
                      onClick={() => setShowSliders((s) => !s)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-black/65 hover:bg-black/85 backdrop-blur-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-4 h-4 text-emerald-400" />
                      Fit Adjust
                    </button>
                    <button
                      type="button"
                      onClick={handleCaptureLook}
                      className="min-h-[48px] px-5 rounded-full bg-white text-zinc-950 hover:bg-emerald-400 font-bold text-xs sm:text-sm inline-flex items-center gap-2 shadow-xl cursor-pointer transition-colors"
                    >
                      <Camera className="w-4 h-4" />
                      {t.capture}
                    </button>
                  </div>

                  {showSliders && (
                    <div className="absolute bottom-18 left-1/2 -translate-x-1/2 w-[90%] max-w-sm rounded-2xl bg-zinc-950/90 backdrop-blur-md border border-zinc-800 p-4 space-y-3 z-10 text-xs">
                      <div>
                        <div className="flex justify-between mb-1">
                          <span>{t.scale}</span>
                          <span className="tabular-nums text-emerald-400">{scaleAdjust.toFixed(2)}×</span>
                        </div>
                        <input
                          type="range"
                          min="0.65"
                          max="1.5"
                          step="0.02"
                          value={scaleAdjust}
                          onChange={(e) => setScaleAdjust(Number(e.target.value))}
                          className="w-full accent-emerald-500"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between mb-1">
                            <span>{t.offsetX}</span>
                            <span className="tabular-nums text-zinc-400">{offsetXAdjust}</span>
                          </div>
                          <input
                            type="range"
                            min="-80"
                            max="80"
                            step="2"
                            value={offsetXAdjust}
                            onChange={(e) => setOffsetXAdjust(Number(e.target.value))}
                            className="w-full accent-emerald-500"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between mb-1">
                            <span>{t.offsetY}</span>
                            <span className="tabular-nums text-zinc-400">{offsetYAdjust}</span>
                          </div>
                          <input
                            type="range"
                            min="-80"
                            max="80"
                            step="2"
                            value={offsetYAdjust}
                            onChange={(e) => setOffsetYAdjust(Number(e.target.value))}
                            className="w-full accent-emerald-500"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            /* Phase 2: Realistic AI Try-On Mode */
            <div className="w-full h-full overflow-y-auto p-4 sm:p-6 flex flex-col items-center justify-center gap-4">
              {aiResultUrl ? (
                <div className="w-full max-w-lg space-y-4 text-center">
                  <img
                    src={aiResultUrl}
                    alt="AI Realistic Try-On Result"
                    className="w-full max-h-[55vh] object-contain rounded-2xl border border-zinc-700 bg-zinc-950 shadow-2xl mx-auto"
                  />
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setAiResultUrl(null)}
                      className="min-h-[42px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      {t.retry}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareOrDownload(aiResultUrl, false)}
                      className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      {t.download}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareOrDownload(aiResultUrl, true)}
                      className="min-h-[42px] px-4 rounded-xl bg-white text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      {t.share}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-6 text-center space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-emerald-600/20 text-emerald-400 flex items-center justify-center mx-auto">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold">{t.aiMode}</h3>
                    <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                      Upload a clear front-facing photo to generate a realistic virtual fitting of{' '}
                      <strong className="text-white">{selectedProduct.title}</strong>.
                    </p>
                  </div>

                  {aiPersonDataUrl && (
                    <div className="relative w-40 h-52 mx-auto rounded-xl overflow-hidden border border-zinc-700">
                      <img
                        src={aiPersonDataUrl}
                        alt="Uploaded person preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  {aiError && (
                    <p className="text-xs text-red-300 bg-red-950/60 border border-red-900/70 rounded-xl p-3">
                      {aiError}
                    </p>
                  )}

                  <div className="flex flex-col gap-2.5">
                    <label className="min-h-[44px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
                      <Upload className="w-4 h-4 text-emerald-400" />
                      {aiPersonDataUrl ? 'Change Photo' : t.uploadPhoto}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePersonPhotoUpload}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={!aiPersonDataUrl || aiLoading}
                      onClick={handleRunAiTryOn}
                      className="min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {aiLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {t.generatingAi}
                        </>
                      ) : (
                        <>
                          <ImageIcon className="w-4 h-4" />
                          {t.generateAiTryOn}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Side Control Drawer (Switch Outfit / Size / Color / Cart) */}
        <div className="lg:col-span-4 bg-zinc-950 border-t lg:border-t-0 lg:border-l border-zinc-800 p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Privacy Badge */}
          <div className="rounded-xl bg-emerald-950/50 border border-emerald-800/60 px-3 py-2 flex items-center gap-2 text-[11px] text-emerald-300">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{mode === 'live' ? t.privacyNote : 'Photos are processed securely and never stored.'}</span>
          </div>

          {/* Switch Try-On Product without closing modal */}
          {availableProducts.length > 1 && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Switch Garment
              </p>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {availableProducts.map((item) => {
                  const active = item.id === selectedProduct.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedProduct(item);
                        setSelectedSize(item.sizes?.[0] || 'M');
                        setSelectedColor(item.colors?.[0] || '');
                        setAiResultUrl(null);
                      }}
                      className={`w-20 shrink-0 rounded-xl border p-1.5 text-left cursor-pointer transition-colors ${
                        active
                          ? 'border-emerald-500 bg-emerald-950/40'
                          : 'border-zinc-800 bg-zinc-900 hover:border-zinc-600'
                      }`}
                    >
                      <div className="w-full h-14 rounded-lg bg-zinc-800 flex items-center justify-center overflow-hidden">
                        <img
                          src={item.tryOnImage}
                          alt={item.title}
                          className="max-h-12 object-contain"
                        />
                      </div>
                      <p className="text-[10px] font-semibold text-zinc-200 truncate mt-1">
                        {item.title}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size Selector */}
          {(selectedProduct.sizes?.length ?? 0) > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Size</p>
              <div className="flex flex-wrap gap-1.5">
                {selectedProduct.sizes!.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(sz)}
                    className={`min-h-[38px] min-w-[42px] px-2.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      selectedSize === sz
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Color Selector */}
          {(selectedProduct.colors?.length ?? 0) > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Color: <span className="text-white">{selectedColor}</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {selectedProduct.colors!.map((clr) => (
                  <button
                    key={clr}
                    type="button"
                    onClick={() => setSelectedColor(clr)}
                    className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-medium border cursor-pointer ${
                      selectedColor === clr
                        ? 'border-emerald-500 bg-emerald-950/40 text-emerald-300'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-300'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/25"
                      style={{ backgroundColor: getColorHex(clr) }}
                    />
                    {clr}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Buy Actions */}
          <div className="pt-2 space-y-2 border-t border-zinc-800">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-zinc-400">Price</span>
              <span className="text-lg font-bold text-emerald-400 tabular-nums">
                {formatPKR(finalPrice)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={selectedProduct.stock <= 0}
                onClick={() =>
                  onAddToCart(selectedProduct, selectedSize || undefined, selectedColor || undefined)
                }
                className="min-h-[44px] rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                Add to Cart
              </button>
              <button
                type="button"
                disabled={selectedProduct.stock <= 0}
                onClick={() => {
                  onBuyNow(selectedProduct, selectedSize || undefined, selectedColor || undefined);
                  onClose();
                }}
                className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Buy Now
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
