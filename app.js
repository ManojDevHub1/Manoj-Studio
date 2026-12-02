(() => {
  'use strict';

  const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isFinePointer = () =>
    window.matchMedia('(pointer: fine)').matches;

  function initPreloader() {
    const preloader = document.getElementById('preloader');
    const finish = () => {
      document.body.classList.add('is-ready');
      if (preloader) preloader.setAttribute('aria-hidden', 'true');
    };

    if (prefersReducedMotion()) {
      finish();
      return;
    }

    window.setTimeout(finish, 600);
  }

  function initScrollProgress() {
    const bar = document.getElementById('scroll-progress');
    if (!bar) return;

    let ticking = false;
    const update = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      bar.style.transform = `scaleX(${ratio})`;
      ticking = false;
    };

    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }

  function initAmbientCanvas() {
    const canvas = document.getElementById('hero-canvas');
    const hero = document.getElementById('hero');
    if (!canvas || !hero) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let pointerX = 0.5;
    let pointerY = 0.35;
    let rafId = null;
    let isVisible = true;

    const nodes = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      r: (i % 3) + 1.1,
      phase: i * 0.7
    }));

    const resize = () => {
      const rect = hero.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawScene = (time) => {
      ctx.clearRect(0, 0, width, height);

      const cx = width * pointerX;
      const cy = height * pointerY;
      const spacing = 52;
      const offsetX = (pointerX - 0.5) * 20;
      const offsetY = (pointerY - 0.5) * 14;

      ctx.strokeStyle = 'rgba(244, 241, 234, 0.042)';
      ctx.lineWidth = 1;

      for (let x = (offsetX % spacing) - spacing; x < width + spacing; x += spacing) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      for (let y = (offsetY % spacing) - spacing; y < height + spacing; y += spacing) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * 0.44);
      glow.addColorStop(0, 'rgba(216, 255, 75, 0.14)');
      glow.addColorStop(1, 'rgba(216, 255, 75, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      const t = prefersReducedMotion() ? 0 : time * 0.0008;
      nodes.forEach((n) => {
        const nx = n.x * width + Math.sin(t + n.phase) * 10;
        const ny = n.y * height + Math.cos(t * 0.9 + n.phase) * 8;
        const dist = Math.hypot(nx - cx, ny - cy);
        const alpha = dist < 210 ? 0.55 - (dist / 210) * 0.35 : 0.14;
        ctx.fillStyle = dist < 210 ? `rgba(216, 255, 75, ${alpha})` : `rgba(244, 241, 234, ${alpha})`;
        ctx.beginPath();
        ctx.arc(nx, ny, n.r, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    const loop = (time) => {
      drawScene(time);
      if (isVisible && !prefersReducedMotion()) {
        rafId = window.requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    };

    const startLoop = () => {
      if (prefersReducedMotion()) {
        drawScene(0);
        return;
      }
      if (rafId === null && isVisible) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    hero.addEventListener('pointermove', (e) => {
      const rect = hero.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerX = (e.clientX - rect.left) / rect.width;
      pointerY = (e.clientY - rect.top) / rect.height;
      if (prefersReducedMotion()) drawScene(0);
    });

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible) {
          startLoop();
        } else if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      });
      observer.observe(hero);
    }

    window.addEventListener('resize', () => {
      resize();
      drawScene(0);
    });

    resize();
    startLoop();
  }

  function initCursorAndMagnetics() {
    if (!isFinePointer() || prefersReducedMotion()) return;

    const cursorWrap = document.getElementById('custom-cursor');
    const ring = cursorWrap?.querySelector('.cursor-ring');
    const dot = cursorWrap?.querySelector('.cursor-dot');

    if (cursorWrap && ring && dot) {
      document.body.classList.add('has-cursor');
      let targetX = -100;
      let targetY = -100;
      let ringX = -100;
      let ringY = -100;
      let activeRaf = null;

      const animateCursor = () => {
        ringX += (targetX - ringX) * 0.2;
        ringY += (targetY - ringY) * 0.2;
        const size = document.body.classList.contains('cursor-active') ? 22 : 14;
        ring.style.transform = `translate3d(${ringX - size}px, ${ringY - size}px, 0)`;
        dot.style.transform = `translate3d(${targetX - 2.5}px, ${targetY - 2.5}px, 0)`;

        if (Math.abs(targetX - ringX) > 0.2 || Math.abs(targetY - ringY) > 0.2) {
          activeRaf = window.requestAnimationFrame(animateCursor);
        } else {
          activeRaf = null;
        }
      };

      window.addEventListener(
        'pointermove',
        (e) => {
          targetX = e.clientX;
          targetY = e.clientY;
          if (activeRaf === null) {
            activeRaf = window.requestAnimationFrame(animateCursor);
          }
        },
        { passive: true }
      );

      document.querySelectorAll('a, button, [role="slider"]').forEach((el) => {
        el.addEventListener('pointerenter', () => document.body.classList.add('cursor-active'));
        el.addEventListener('pointerleave', () => document.body.classList.remove('cursor-active'));
      });
    }

    document.querySelectorAll('[data-magnetic]').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const rect = btn.getBoundingClientRect();
        const x = (e.clientX - rect.left - rect.width / 2) * 0.16;
        const y = (e.clientY - rect.top - rect.height / 2) * 0.16;
        btn.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });

    document.querySelectorAll('[data-spotlight]').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      });
    });
  }

  function initScrollReveals() {
    const items = document.querySelectorAll('[data-reveal]');
    if (!items.length) return;

    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );

    items.forEach((el) => observer.observe(el));
  }

  function initRedesignLab() {
    const stage = document.getElementById('split-stage');
    const afterLayer = document.getElementById('split-after');
    const handle = document.getElementById('split-handle');
    const readout = document.getElementById('lab-vibe-readout');
    const presetButtons = document.querySelectorAll('[data-split-preset]');
    const vibeButtons = document.querySelectorAll('[data-vibe-btn]');

    if (!stage || !afterLayer || !handle) return;

    let currentSplit = 50;
    let dragging = false;

    const setSplit = (percent) => {
      currentSplit = Math.min(95, Math.max(5, Math.round(percent)));
      stage.style.setProperty('--split', `${currentSplit}%`);
      handle.setAttribute('aria-valuenow', String(currentSplit));
    };

    const updateFromClientX = (clientX) => {
      const rect = stage.getBoundingClientRect();
      if (!rect.width) return;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      setSplit(pct);
      presetButtons.forEach((b) => b.classList.remove('is-active'));
    };

    stage.addEventListener('pointerdown', (e) => {
      dragging = true;
      if (stage.setPointerCapture) {
        try {
          stage.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer capture error
        }
      }
      updateFromClientX(e.clientX);
    });

    stage.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      updateFromClientX(e.clientX);
    });

    const stopDrag = () => {
      dragging = false;
    };
    stage.addEventListener('pointerup', stopDrag);
    stage.addEventListener('pointercancel', stopDrag);

    handle.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 15 : 5;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSplit(currentSplit - step);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSplit(currentSplit + step);
      }
    });

    presetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = Number(btn.getAttribute('data-split-preset'));
        if (Number.isFinite(target)) {
          setSplit(target);
          presetButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
        }
      });
    });

    const themeNames = {
      volt: 'THEME: OBSIDIAN VOLT',
      cream: 'THEME: EDITORIAL PAPER',
      solaris: 'THEME: SOLARIS COPPER'
    };

    vibeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const theme = btn.getAttribute('data-vibe-btn') || 'volt';
        afterLayer.setAttribute('data-lab-theme', theme);
        if (readout) {
          readout.textContent = themeNames[theme] || themeNames.volt;
        }
        vibeButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
      });
    });

    setSplit(50);
  }

  let audioCtx = null;
  function playTactileClick() {
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return;
      if (!audioCtx) audioCtx = new AudioContextCtor();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.045);

      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    } catch {
      // Ignore if audio context blocked
    }
  }

  function initBentoInteractions() {
    if (isFinePointer() && !prefersReducedMotion()) {
      document.querySelectorAll('[data-tilt-card]').forEach((card) => {
        card.addEventListener('pointermove', (e) => {
          const rect = card.getBoundingClientRect();
          const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -5;
          const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 5;
          card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
        });
        card.addEventListener('pointerleave', () => {
          card.style.transform = '';
        });
      });
    }

    const tactileStatus = document.getElementById('tactile-status');
    const leds = document.querySelectorAll('[data-led]');
    let ledIndex = 0;

    document.querySelectorAll('[data-keycap]').forEach((key) => {
      key.addEventListener('click', () => {
        const label = key.getAttribute('data-keycap') || 'KEY';
        key.classList.add('is-pressed');
        playTactileClick();
        window.setTimeout(() => key.classList.remove('is-pressed'), 150);

        if (leds.length) {
          leds.forEach((led, idx) => led.classList.toggle('is-lit', idx === ledIndex));
          ledIndex = (ledIndex + 1) % leds.length;
        }
        if (tactileStatus) {
          tactileStatus.textContent = `Switch actuated: ${label} · Tactile audio + LED pulse`;
        }
      });
    });

    const cycleBtn = document.getElementById('paysim-cycle-btn');
    const pills = document.querySelectorAll('[data-paysim-pill]');
    const amountEl = document.getElementById('paysim-amount');
    if (cycleBtn && pills.length) {
      const states = [
        { text: 'Settled', cls: 'state-settled' },
        { text: 'Verified', cls: 'state-verified' },
        { text: 'Pending', cls: 'state-pending' }
      ];
      const amounts = ['₹24,900.00', '₹48,250.00', '₹12,400.00'];
      let step = 0;

      cycleBtn.addEventListener('click', () => {
        step = (step + 1) % states.length;
        pills.forEach((pill, index) => {
          const next = states[(step + index) % states.length];
          pill.textContent = next.text;
          pill.className = `state-pill ${next.cls}`;
        });
        if (amountEl) {
          amountEl.textContent = amounts[step];
        }
      });
    }
  }

  function copyWithFallback(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(() => execCopy(text));
    }
    return execCopy(text);
  }

  function execCopy(text) {
    return new Promise((resolve, reject) => {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      if (ok) resolve();
      else reject(new Error('Copy failed'));
    });
  }

  function initContactActions() {
    const briefPreview = document.getElementById('brief-preview');
    const projectButtons = document.querySelectorAll('[data-project-type]');
    const copyBtn = document.getElementById('copy-email-btn');
    const toast = document.getElementById('toast-banner');

    let selectedType = 'Brand Website';
    let toastTimer = null;

    projectButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedType = btn.getAttribute('data-project-type') || 'Brand Website';
        if (briefPreview) {
          briefPreview.textContent = `Hi Manoj, I want to build an animated ${selectedType} for my business.`;
        }
        projectButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const email = 'techfuse.business@gmail.com';
        copyWithFallback(email).then(() => {
          if (!toast) return;
          toast.textContent = `Email copied: ${email}`;
          toast.classList.add('is-visible');
          window.clearTimeout(toastTimer);
          toastTimer = window.setTimeout(() => {
            toast.classList.remove('is-visible');
          }, 2600);
        });
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initPreloader();
    initScrollProgress();
    initAmbientCanvas();
    initCursorAndMagnetics();
    initScrollReveals();
    initRedesignLab();
    initBentoInteractions();
    initContactActions();
  });
})();
