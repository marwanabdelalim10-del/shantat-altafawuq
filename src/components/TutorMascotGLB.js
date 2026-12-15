import React, { useEffect, useRef, useState } from 'react';
import { View, Platform } from 'react-native';

const MODEL_VIEWER_CDN =
  'https://ajax.googleapis.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js';
const DEFAULT_GLB_PATH = '/models/mascot.glb';

let modelViewerScriptPromise = null;
function ensureModelViewerLoaded() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return Promise.resolve(false);
  if (typeof window !== 'undefined' && window.customElements?.get('model-viewer')) {
    return Promise.resolve(true);
  }
  if (!modelViewerScriptPromise) {
    modelViewerScriptPromise = new Promise((resolve) => {
      const existing = document.getElementById('shantat-model-viewer-js');
      if (existing) {
        resolve(true);
        return;
      }
      const s = document.createElement('script');
      s.id = 'shantat-model-viewer-js';
      s.type = 'module';
      s.src = MODEL_VIEWER_CDN;
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }
  return modelViewerScriptPromise;
}

function pickAnimationName(available = [], state = 'idle') {
  if (!Array.isArray(available) || available.length === 0) return undefined;
  const lower = available.map((n) => ({ raw: n, l: String(n).toLowerCase() }));
  const findAny = (keys) => {
    for (const k of keys) {
      const hit = lower.find((x) => x.l.includes(k));
      if (hit) return hit.raw;
    }
    return null;
  };
  if (state === 'talking') {
    return findAny(['talk', 'speak', 'chat', 'explain', 'wave', 'idle']) || available[0];
  }
  if (state === 'celebrating') {
    return findAny(['celebrat', 'cheer', 'jump', 'victory', 'dance', 'wave']) || available[0];
  }
  if (state === 'thinking') {
    return findAny(['think', 'look', 'idle', 'breath']) || available[0];
  }
  return findAny(['idle', 'breath', 'stand', 'wave']) || available[0];
}

// Real 360-degree interactive WebGL .glb Mascot Viewer (powered by Google <model-viewer>)
// Automatically detects /models/mascot.glb; if not present yet, calls onMissing() for seamless fallback.
export default function TutorMascotGLB({
  src = DEFAULT_GLB_PATH,
  state = 'idle',
  width = 180,
  height = 196,
  onReady,
  onMissing,
}) {
  const viewerRef = useRef(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [glbAvailable, setGlbAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof fetch === 'undefined') {
      if (onMissing) onMissing();
      return;
    }
    let alive = true;
    fetch(src, { method: 'HEAD' })
      .then((res) => {
        const ct = String(res.headers?.get('content-type') || '').toLowerCase();
        // Ensure we got an actual binary/glb file and not an SPA HTML 404 fallback
        const valid = res.ok && !ct.includes('text/html');
        if (!alive) return;
        if (valid) {
          ensureModelViewerLoaded().then((ok) => {
            if (!alive) return;
            if (ok) {
              setScriptReady(true);
              setGlbAvailable(true);
              if (onReady) onReady();
            } else if (onMissing) {
              onMissing();
            }
          });
        } else if (onMissing) {
          onMissing();
        }
      })
      .catch(() => {
        if (alive && onMissing) onMissing();
      });
    return () => {
      alive = false;
    };
  }, [src]);

  useEffect(() => {
    const el = viewerRef.current;
    if (!el || !glbAvailable) return;

    const applyClip = () => {
      const clips = el.availableAnimations || [];
      const chosen = pickAnimationName(clips, state);
      if (chosen) {
        el.animationName = chosen;
        el.animationCrossfadeDuration = 300;
        if (typeof el.play === 'function') el.play();
      }
    };

    applyClip();
    el.addEventListener('load', applyClip);
    return () => el.removeEventListener('load', applyClip);
  }, [state, glbAvailable]);

  if (Platform.OS !== 'web' || !scriptReady || !glbAvailable) {
    return null;
  }

  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      {React.createElement('model-viewer', {
        ref: viewerRef,
        src,
        alt: 'بروفيسور شنطة — مجسم 3D تفاعلي',
        'camera-controls': true,
        'disable-zoom': true,
        autoplay: true,
        'shadow-intensity': '0.9',
        'shadow-softness': '0.8',
        exposure: '1.08',
        'environment-image': 'neutral',
        'interaction-prompt': 'none',
        'camera-orbit': '0deg 80deg 105%',
        style: {
          width: `${width}px`,
          height: `${height}px`,
          backgroundColor: 'transparent',
          outline: 'none',
        },
      })}
    </View>
  );
}
