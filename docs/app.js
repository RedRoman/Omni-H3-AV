/* Interactive controls for Omni-H3-AV Project Page */
(() => {
  "use strict";

  const ARCHIVAL_FILMS = {
    dickson_1894: {
      lqVid: "media/videos/archival_dickson_1894_lq.mp4",
      oursVid: "media/videos/archival_dickson_1894_ours.mp4",
      lqAudio: "media/audio/dickson_1894_lq.m4a",
      note: "Dickson Experimental Sound Film (1894-1895): Music Guard preserves continuous solo violin harmonics (de-popped Env. 0.996) while removing wax-cylinder hiss and chunk color jumps (0.80x).",
    },
    gus_visser_1925: {
      lqVid: "media/videos/archival_gus_visser_1925_lq.mp4",
      oursVid: "media/videos/archival_gus_visser_1925_ours.mp4",
      lqAudio: "media/audio/gus_visser_1925_lq.m4a",
      note: "Gus Visser and His Singing Duck (1925): Speech route lifts DNSMOS OVRL from 1.66 to 3.01 (-65 dB floor) while daylight-neutral visual priors anchor stage realism.",
    },
    lambchops_1929: {
      lqVid: "media/videos/archival_lambchops_1929_lq.mp4",
      oursVid: "media/videos/archival_lambchops_1929_ours.mp4",
      lqAudio: null,
      note: "Burns & Allen - Lambchops (1929): Smooth-region anti-clutter preserves dark velvet drapery and facial nuance with 0.52x PhaseLock-NativeMask seam stability.",
    },
    alice_1903: {
      lqVid: "media/videos/archival_alice_1903_lq.mp4",
      oursVid: "media/videos/archival_alice_1903_ours.mp4",
      lqAudio: null,
      note: "Alice in Wonderland (1903, Silent): Flicker-immune 7-frame median cut detection ignores brief nitrate flashes while repairing heavy gate weave and tears.",
    },
  };

  function bindSplitSlider(stageEl, resetBtn) {
    let dragging = false;
    const setSplit = (clientX) => {
      const rect = stageEl.getBoundingClientRect();
      const pct = Math.min(97, Math.max(3, ((clientX - rect.left) / Math.max(rect.width, 1)) * 100));
      stageEl.style.setProperty("--split", pct.toFixed(2) + "%");
    };
    stageEl.addEventListener("pointerdown", (e) => {
      dragging = true;
      stageEl.setPointerCapture(e.pointerId);
      setSplit(e.clientX);
    });
    stageEl.addEventListener("pointermove", (e) => {
      if (dragging) setSplit(e.clientX);
    });
    stageEl.addEventListener("pointerup", () => { dragging = false; });
    stageEl.addEventListener("pointercancel", () => { dragging = false; });
    if (resetBtn) {
      resetBtn.addEventListener("click", () => stageEl.style.setProperty("--split", "50%"));
    }
  }

  /* ----------------------------------------------------------------------
     1. Archival Split-Slider Video Player
     ---------------------------------------------------------------------- */
  function initArchivalPlayer() {
    const stage = document.getElementById("archivalStage");
    const vidLq = document.getElementById("archivalLqVid");
    const vidOurs = document.getElementById("archivalOursVid");
    const audLq = document.getElementById("archivalLqAudio");
    const playBtn = document.getElementById("archivalPlayBtn");
    const seek = document.getElementById("archivalSeek");
    const timeEl = document.getElementById("archivalTime");
    const btnOurs = document.getElementById("archivalAudOurs");
    const btnLq = document.getElementById("archivalAudLq");
    const noteEl = document.getElementById("archivalNote");
    const tabs = document.querySelectorAll("#archivalFilmTabs .tab-btn");

    bindSplitSlider(stage, document.getElementById("archivalResetSplit"));

    let activeFilm = "dickson_1894";
    let audioSource = "ours";
    let isSeeking = false;

    const updateAudioRouting = () => {
      const film = ARCHIVAL_FILMS[activeFilm];
      const hasLqAud = Boolean(film.lqAudio);
      btnLq.disabled = !hasLqAud;
      btnLq.style.opacity = hasLqAud ? "1" : "0.45";
      if (!hasLqAud && audioSource === "lq") {
        audioSource = "ours";
      }
      btnOurs.classList.toggle("active", audioSource === "ours");
      btnLq.classList.toggle("active", audioSource === "lq");

      if (audioSource === "lq" && hasLqAud) {
        vidOurs.muted = true;
        audLq.muted = false;
        if (!vidOurs.paused) {
          audLq.currentTime = Math.min(vidOurs.currentTime, Math.max(0, (audLq.duration || 12) - 0.05));
          audLq.play().catch(() => {});
        }
      } else {
        audLq.pause();
        audLq.muted = true;
        vidOurs.muted = false;
      }
    };

    const loadFilm = (filmId) => {
      activeFilm = filmId;
      const spec = ARCHIVAL_FILMS[filmId];
      const wasPlaying = !vidOurs.paused;
      vidLq.pause();
      vidOurs.pause();
      audLq.pause();

      vidLq.src = spec.lqVid;
      vidOurs.src = spec.oursVid;
      if (spec.lqAudio) {
        audLq.src = spec.lqAudio;
      } else {
        audLq.removeAttribute("src");
      }
      noteEl.textContent = spec.note;
      seek.value = "0";
      playBtn.textContent = "Play";
      updateAudioRouting();
      if (wasPlaying) {
        Promise.all([vidLq.play().catch(() => {}), vidOurs.play().catch(() => {})]).then(() => {
          playBtn.textContent = "Pause";
          updateAudioRouting();
        });
      }
    };

    tabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        tabs.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        loadFilm(btn.dataset.film);
      });
    });

    playBtn.addEventListener("click", () => {
      if (vidOurs.paused) {
        vidLq.currentTime = vidOurs.currentTime;
        vidOurs.play().catch(() => {});
        vidLq.play().catch(() => {});
        if (audioSource === "lq" && ARCHIVAL_FILMS[activeFilm].lqAudio) {
          audLq.currentTime = vidOurs.currentTime;
          audLq.play().catch(() => {});
        }
        playBtn.textContent = "Pause";
      } else {
        vidOurs.pause();
        vidLq.pause();
        audLq.pause();
        playBtn.textContent = "Play";
      }
    });

    btnOurs.addEventListener("click", () => {
      audioSource = "ours";
      updateAudioRouting();
    });
    btnLq.addEventListener("click", () => {
      if (ARCHIVAL_FILMS[activeFilm].lqAudio) {
        audioSource = "lq";
        updateAudioRouting();
      }
    });

    seek.addEventListener("input", () => { isSeeking = true; });
    seek.addEventListener("change", () => {
      const dur = vidOurs.duration || 1;
      const t = (Number(seek.value) / 1000) * dur;
      vidOurs.currentTime = t;
      vidLq.currentTime = t;
      if (audioSource === "lq" && ARCHIVAL_FILMS[activeFilm].lqAudio) {
        audLq.currentTime = t;
      }
      isSeeking = false;
    });

    setInterval(() => {
      const dur = vidOurs.duration || 0;
      const cur = vidOurs.currentTime || 0;
      if (!vidOurs.paused && Math.abs(vidLq.currentTime - cur) > 0.08) {
        vidLq.currentTime = cur;
      }
      if (!vidOurs.paused && audioSource === "lq" && audLq.src && !audLq.paused && Math.abs(audLq.currentTime - cur) > 0.12) {
        audLq.currentTime = cur;
      }
      if (!isSeeking && dur > 0) {
        seek.value = String(Math.round((cur / dur) * 1000));
      }
      timeEl.textContent = `${cur.toFixed(1)}s / ${dur.toFixed(1)}s`;
    }, 120);

    loadFilm("dickson_1894");
  }

  /* ----------------------------------------------------------------------
     2. Long-Horizon 60s Jump Bar + 4-Way Ablation Tabs
     ---------------------------------------------------------------------- */
  function initLongHorizon() {
    const vid60 = document.getElementById("long60sVideo");
    const jumpBtns = document.querySelectorAll("#shotJumpBar .tab-btn");
    jumpBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        jumpBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        vid60.currentTime = Number(btn.dataset.sec || 0);
        vid60.play().catch(() => {});
      });
    });

    const abVid = document.getElementById("ablationQuadVideo");
    const abTabs = document.querySelectorAll("#ablationVideoTabs .tab-btn");
    abTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        abTabs.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const wasPlaying = !abVid.paused;
        abVid.src = btn.dataset.src;
        if (wasPlaying) abVid.play().catch(() => {});
      });
    });
  }

  /* ----------------------------------------------------------------------
     3. Modern Paired Multilingual AV Switcher / SBS
     ---------------------------------------------------------------------- */
  function initModernAv() {
    const sbsLq = document.getElementById("modernSbsLq");
    const sbsOurs = document.getElementById("modernSbsOurs");
    const singleVid = document.getElementById("modernSingleVid");
    const sbsWrap = document.getElementById("modernSbsWrap");
    const abcWrap = document.getElementById("modernAbcWrap");
    const sbsControls = document.getElementById("modernSbsControls");
    const playBtn = document.getElementById("modernPlayBtn");
    const seek = document.getElementById("modernSeek");
    const timeEl = document.getElementById("modernTime");
    const audOursBtn = document.getElementById("modernAudOurs");
    const audLqBtn = document.getElementById("modernAudLq");

    let clip = "037";
    let mode = "sbs";
    let arm = "ours";
    let sbsAudio = "ours";

    const updateSbsAudio = () => {
      sbsLq.muted = sbsAudio !== "lq";
      sbsOurs.muted = sbsAudio !== "ours";
      audOursBtn.classList.toggle("active", sbsAudio === "ours");
      audLqBtn.classList.toggle("active", sbsAudio === "lq");
    };

    const loadClip = () => {
      sbsLq.pause();
      sbsOurs.pause();
      singleVid.pause();
      playBtn.textContent = "Play";
      sbsLq.src = `media/videos/modern_${clip}_lq.mp4`;
      sbsOurs.src = `media/videos/modern_${clip}_ours.mp4`;
      singleVid.src = `media/videos/modern_${clip}_${arm}.mp4`;
      updateSbsAudio();
    };

    document.querySelectorAll("#modernClipTabs .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#modernClipTabs .tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        clip = btn.dataset.clip;
        loadClip();
      });
    });

    document.querySelectorAll("#modernModeTabs .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#modernModeTabs .tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        mode = btn.dataset.mode;
        sbsWrap.style.display = mode === "sbs" ? "grid" : "none";
        sbsControls.style.display = mode === "sbs" ? "flex" : "none";
        abcWrap.style.display = mode === "abc" ? "block" : "none";
        sbsLq.pause();
        sbsOurs.pause();
        singleVid.pause();
        playBtn.textContent = "Play";
      });
    });

    document.querySelectorAll("#modernArmBtns .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#modernArmBtns .tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const curT = singleVid.currentTime || 0;
        const wasPlaying = !singleVid.paused;
        arm = btn.dataset.arm;
        singleVid.src = `media/videos/modern_${clip}_${arm}.mp4`;
        singleVid.addEventListener("loadedmetadata", () => {
          singleVid.currentTime = Math.min(curT, Math.max(0, (singleVid.duration || 2.7) - 0.05));
          if (wasPlaying) singleVid.play().catch(() => {});
        }, { once: true });
      });
    });

    playBtn.addEventListener("click", () => {
      if (sbsOurs.paused) {
        sbsLq.currentTime = sbsOurs.currentTime;
        sbsLq.play().catch(() => {});
        sbsOurs.play().catch(() => {});
        playBtn.textContent = "Pause";
      } else {
        sbsLq.pause();
        sbsOurs.pause();
        playBtn.textContent = "Play";
      }
    });

    audOursBtn.addEventListener("click", () => { sbsAudio = "ours"; updateSbsAudio(); });
    audLqBtn.addEventListener("click", () => { sbsAudio = "lq"; updateSbsAudio(); });

    seek.addEventListener("change", () => {
      const dur = sbsOurs.duration || 2.75;
      const t = (Number(seek.value) / 1000) * dur;
      sbsLq.currentTime = t;
      sbsOurs.currentTime = t;
    });

    setInterval(() => {
      if (mode !== "sbs") return;
      const dur = sbsOurs.duration || 0;
      const cur = sbsOurs.currentTime || 0;
      if (!sbsOurs.paused && Math.abs(sbsLq.currentTime - cur) > 0.07) {
        sbsLq.currentTime = cur;
      }
      if (dur > 0) seek.value = String(Math.round((cur / dur) * 1000));
      timeEl.textContent = `${cur.toFixed(1)}s / ${dur.toFixed(1)}s`;
    }, 120);

    loadClip();
  }

  /* ----------------------------------------------------------------------
     4. 6-System Audio Restoration Lab + Web Audio Spectrum Visualizer
     ---------------------------------------------------------------------- */
  const AUDIO_TRACKS = {
    dickson_1894: [
      { id: "ours", name: "Omni-H3-AV (Ours)", stat: "Music Guard | Env 0.996 (Intact)", ours: true },
      { id: "lq", name: "Input LQ", stat: "Raw Wax Cylinder Baseline", ours: false },
      { id: "omnivr", name: "OmniVR +HP200", stat: "Env 0.67 (High-band smeared)", ours: false },
      { id: "voicefixer", name: "VoiceFixer", stat: "Env -0.08 (Violin erased)", ours: false },
      { id: "deepfilternet3", name: "DeepFilterNet3", stat: "Env 0.09 (Violin erased)", ours: false },
      { id: "demucs", name: "Demucs-DNS64", stat: "Env -0.17 (89 Pops / Erased)", ours: false },
    ],
    gus_visser_1925: [
      { id: "ours", name: "Omni-H3-AV (Ours)", stat: "Speech Route | OVRL 3.01 (Best)", ours: true },
      { id: "lq", name: "Input LQ", stat: "Raw Optical | OVRL 1.66", ours: false },
      { id: "omnivr", name: "OmniVR +HP200", stat: "OVRL 2.00 | Broadband Residual", ours: false },
      { id: "voicefixer", name: "VoiceFixer", stat: "OVRL 2.60 | Resynthesized", ours: false },
      { id: "deepfilternet3", name: "DeepFilterNet3", stat: "OVRL 2.24 | Partial Hiss", ours: false },
      { id: "demucs", name: "Demucs-DNS64", stat: "OVRL 1.95 | Residual Rumble", ours: false },
    ],
    street_angel_1937: [
      { id: "ours", name: "Omni-H3-AV (Ours)", stat: "Music Guard | Env 0.999 | 0 Pops", ours: true },
      { id: "lq", name: "Input LQ", stat: "Raw Optical | 0 Pops", ours: false },
      { id: "omnivr", name: "OmniVR +HP200", stat: "Env 0.53 | 21 Impulsive Pops", ours: false },
      { id: "voicefixer", name: "VoiceFixer", stat: "Env 0.27 (Singing erased)", ours: false },
      { id: "deepfilternet3", name: "DeepFilterNet3", stat: "Env 0.05 (Orch. erased)", ours: false },
      { id: "demucs", name: "Demucs-DNS64", stat: "Env 0.05 (178 Pops / Erased)", ours: false },
    ],
  };

  function initAudioLab() {
    const audioEl = document.getElementById("audPlayer");
    const sysGrid = document.getElementById("audioSysGrid");
    const playBtn = document.getElementById("audPlayBtn");
    const seek = document.getElementById("audSeek");
    const timeEl = document.getElementById("audTime");
    const canvas = document.getElementById("audioSpecCanvas");
    const ctx = canvas.getContext("2d");

    let trackId = "dickson_1894";
    let sysId = "ours";
    let audioCtx = null;
    let analyser = null;
    let freqData = null;

    const ensureAnalyser = () => {
      if (audioCtx) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
        const src = audioCtx.createMediaElementSource(audioEl);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        analyser.connect(audioCtx.destination);
        freqData = new Uint8Array(analyser.frequencyBinCount);
      } catch (_) {
        analyser = null;
      }
    };

    const drawSpectrum = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, w, h);

      const bars = 64;
      const bw = w / bars;
      if (analyser && freqData && !audioEl.paused) {
        analyser.getByteFrequencyData(freqData);
        for (let i = 0; i < bars; i++) {
          const v = freqData[i] / 255;
          const bh = Math.max(4, v * (h - 20));
          ctx.fillStyle = sysId === "ours" ? "#34d399" : "#60a5fa";
          ctx.fillRect(i * bw + 2, h - bh, bw - 4, bh);
        }
      } else {
        ctx.fillStyle = "rgba(226, 232, 240, 0.88)";
        ctx.font = "13px -apple-system, sans-serif";
        ctx.fillText("Click Play Track to stream live 32 kHz audio and real-time spectrum bins (switch systems seamlessly)", 22, h / 2 + 4);
      }
      requestAnimationFrame(drawSpectrum);
    };

    const renderSysCards = () => {
      sysGrid.innerHTML = "";
      AUDIO_TRACKS[trackId].forEach((sys) => {
        const btn = document.createElement("button");
        btn.className = "audio-sys-card" + (sys.ours ? " ours" : "") + (sys.id === sysId ? " active" : "");
        btn.innerHTML = `<div class="sys-name">${sys.name}</div><div class="sys-stat">${sys.stat}</div>`;
        btn.addEventListener("click", () => {
          const curT = audioEl.currentTime || 0;
          const wasPlaying = !audioEl.paused;
          sysId = sys.id;
          renderSysCards();
          audioEl.src = `media/audio/${trackId}_${sysId}.m4a`;
          audioEl.addEventListener("loadedmetadata", () => {
            audioEl.currentTime = Math.min(curT, Math.max(0, (audioEl.duration || 12) - 0.05));
            if (wasPlaying) audioEl.play().catch(() => {});
          }, { once: true });
        });
        sysGrid.appendChild(btn);
      });
    };

    const loadTrack = (newTrack) => {
      trackId = newTrack;
      audioEl.pause();
      playBtn.textContent = "Play Track";
      audioEl.src = `media/audio/${trackId}_${sysId}.m4a`;
      seek.value = "0";
      renderSysCards();
    };

    document.querySelectorAll("#audioTrackTabs .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#audioTrackTabs .tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        loadTrack(btn.dataset.track);
      });
    });

    playBtn.addEventListener("click", () => {
      ensureAnalyser();
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      if (audioEl.paused) {
        audioEl.play().catch(() => {});
        playBtn.textContent = "Pause Track";
      } else {
        audioEl.pause();
        playBtn.textContent = "Play Track";
      }
    });

    seek.addEventListener("change", () => {
      const dur = audioEl.duration || 12;
      audioEl.currentTime = (Number(seek.value) / 1000) * dur;
    });

    audioEl.addEventListener("ended", () => {
      playBtn.textContent = "Play Track";
    });

    setInterval(() => {
      const dur = audioEl.duration || 0;
      const cur = audioEl.currentTime || 0;
      if (dur > 0) seek.value = String(Math.round((cur / dur) * 1000));
      timeEl.textContent = `${cur.toFixed(1)}s / ${dur.toFixed(1)}s`;
    }, 120);

    loadTrack("dickson_1894");
    requestAnimationFrame(drawSpectrum);
  }

  /* ----------------------------------------------------------------------
     5. High-Resolution Image Comparison Sliders
     ---------------------------------------------------------------------- */
  const IMAGE_SCENES = [
    {
      id: "gabbo_930",
      label: "Great Gabbo (1929) Scratches",
      prefix: "media/images/sliders/01_gabbo_1929_60s_f0930_",
      lefts: [
        { key: "lq", name: "Input LQ" },
        { key: "omnivr", name: "OmniVR" },
        { key: "seedvr2_7b_ddcolor", name: "SeedVR2 + DDColor" },
        { key: "infvsr", name: "InfVSR (B&W)" },
      ],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }],
    },
    {
      id: "gabbo_1260",
      label: "Great Gabbo (1929) Stage",
      prefix: "media/images/sliders/01_gabbo_1929_60s_f1260_",
      lefts: [
        { key: "lq", name: "Input LQ" },
        { key: "omnivr", name: "OmniVR" },
        { key: "seedvr2_7b_ddcolor", name: "SeedVR2 + DDColor" },
        { key: "infvsr", name: "InfVSR (B&W)" },
      ],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }],
    },
    {
      id: "gus_120",
      label: "Gus Visser (1925) Portrait",
      prefix: "media/images/sliders/02_gus_visser_1925_f0120_",
      lefts: [
        { key: "lq", name: "Input LQ" },
        { key: "omnivr", name: "OmniVR" },
        { key: "seedvr2_7b_ddcolor", name: "SeedVR2 + DDColor" },
        { key: "infvsr", name: "InfVSR (B&W)" },
      ],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }],
    },
    {
      id: "ob_070",
      label: "Daylight Portrait & Foliage",
      prefix: "media/images/sliders/ob_speech070_",
      lefts: [
        { key: "lq", name: "Input LQ" },
        { key: "omnivr", name: "OmniVR (22B)" },
      ],
      rights: [
        { key: "ours", name: "Omni-H3-AV (Ours)" },
        { key: "gt", name: "Clean GT" },
      ],
    },
    {
      id: "ob_053",
      label: "Bilingual EN+CJK Subtitles",
      prefix: "media/images/sliders/ob_speech053_",
      lefts: [
        { key: "lq", name: "Input LQ" },
        { key: "omnivr", name: "OmniVR (22B)" },
      ],
      rights: [
        { key: "ours", name: "Omni-H3-AV (Ours)" },
        { key: "gt", name: "Clean GT" },
      ],
    },
    {
      id: "ob_041",
      label: "Wildlife Fur & CJK",
      prefix: "media/images/sliders/ob_speech041_",
      lefts: [
        { key: "lq", name: "Input LQ" },
        { key: "omnivr", name: "OmniVR (22B)" },
      ],
      rights: [
        { key: "ours", name: "Omni-H3-AV (Ours)" },
        { key: "gt", name: "Clean GT" },
      ],
    },
    {
      id: "ob_026",
      label: "Studio Neutral White",
      prefix: "media/images/sliders/ob_speech026_",
      lefts: [
        { key: "lq", name: "Input LQ" },
        { key: "omnivr", name: "OmniVR (22B)" },
      ],
      rights: [
        { key: "ours", name: "Omni-H3-AV (Ours)" },
        { key: "gt", name: "Clean GT" },
      ],
    },
  ];

  function initImageSliders() {
    const sceneTabs = document.getElementById("imgSceneTabs");
    const leftTabs = document.getElementById("imgLeftTabs");
    const rightTabs = document.getElementById("imgRightTabs");
    const stage = document.getElementById("imgStage");
    const imgLeft = document.getElementById("imgLeft");
    const imgRight = document.getElementById("imgRight");
    const lblLeft = document.getElementById("imgLeftLabel");
    const lblRight = document.getElementById("imgRightLabel");

    bindSplitSlider(stage, null);

    let scene = IMAGE_SCENES[0];
    let leftOpt = scene.lefts[0];
    let rightOpt = scene.rights[0];

    const refreshImages = () => {
      imgLeft.src = `${scene.prefix}${leftOpt.key}.jpg`;
      imgRight.src = `${scene.prefix}${rightOpt.key}.jpg`;
      lblLeft.textContent = leftOpt.name;
      lblRight.textContent = rightOpt.name;
    };

    const renderArms = () => {
      leftTabs.innerHTML = "";
      scene.lefts.forEach((opt) => {
        const b = document.createElement("button");
        b.className = "tab-btn" + (opt.key === leftOpt.key ? " active" : "");
        b.textContent = `Left: ${opt.name}`;
        b.addEventListener("click", () => {
          leftOpt = opt;
          renderArms();
          refreshImages();
        });
        leftTabs.appendChild(b);
      });

      rightTabs.innerHTML = "";
      scene.rights.forEach((opt) => {
        const b = document.createElement("button");
        b.className = "tab-btn ours" + (opt.key === rightOpt.key ? " active" : "");
        b.textContent = `Right: ${opt.name}`;
        b.addEventListener("click", () => {
          rightOpt = opt;
          renderArms();
          refreshImages();
        });
        rightTabs.appendChild(b);
      });
    };

    IMAGE_SCENES.forEach((sc, idx) => {
      const b = document.createElement("button");
      b.className = "tab-btn" + (idx === 0 ? " active" : "");
      b.textContent = sc.label;
      b.addEventListener("click", () => {
        sceneTabs.querySelectorAll(".tab-btn").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        scene = sc;
        leftOpt = sc.lefts[0];
        rightOpt = sc.rights[0];
        renderArms();
        refreshImages();
      });
      sceneTabs.appendChild(b);
    });

    renderArms();
    refreshImages();
  }

  /* ----------------------------------------------------------------------
     6. Architecture Tabs, Lightbox & BibTeX Copy
     ---------------------------------------------------------------------- */
  function initArchitectureAndMisc() {
    const archImg = document.getElementById("archImg");
    const archTabs = document.querySelectorAll("#archTabs .tab-btn");
    archTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        archTabs.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        archImg.src = btn.dataset.img;
      });
    });

    const modal = document.getElementById("imgModal");
    const modalImg = document.getElementById("modalImg");
    archImg.addEventListener("click", () => {
      modalImg.src = archImg.src;
      modal.classList.add("open");
    });
    modal.addEventListener("click", () => modal.classList.remove("open"));

    const copyBtn = document.getElementById("copyBibBtn");
    const bibText = document.getElementById("bibText");
    copyBtn.addEventListener("click", () => {
      navigator.clipboard.writeText(bibText.textContent).then(() => {
        copyBtn.textContent = "Copied!";
        setTimeout(() => { copyBtn.textContent = "Copy BibTeX"; }, 1800);
      }).catch(() => {});
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initArchivalPlayer();
    initLongHorizon();
    initModernAv();
    initAudioLab();
    initImageSliders();
    initArchitectureAndMisc();
  });
})();
