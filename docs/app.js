/* Interactive controllers for Omni-H3-AV Architectural Editorial Project Page */
(() => {
  "use strict";

  const ARCHIVAL_FILMS = {
    dickson_1894: {
      title: "Dickson Experimental Sound Film (1894\u20131895)",
      tag: "Music Guard \u00b7 Wax Cylinder",
      lqVid: "media/videos/archival_dickson_1894_lq.mp4",
      oursVid: "media/videos/archival_dickson_1894_ours.mp4",
      lqAudio: "media/audio/dickson_1894_lq.m4a",
      note: "<strong>Music Guard preservation:</strong> Keeps continuous solo violin harmonics intact (de-popped Env. 0.996, 2 vs. 25 pops) while removing wax-cylinder hiss and chunk boundary hue jumps (0.80\u00d7 seam ratio).",
    },
    gus_visser_1925: {
      title: "Gus Visser and His Singing Duck (1925)",
      tag: "Speech Route \u00b7 Early Optical Talkie",
      lqVid: "media/videos/archival_gus_visser_1925_lq.mp4",
      oursVid: "media/videos/archival_gus_visser_1925_ours.mp4",
      lqAudio: "media/audio/gus_visser_1925_lq.m4a",
      note: "<strong>Speech route clarity:</strong> Elevates archival dialogue DNSMOS OVRL from 1.66 to 3.01 (\u221265 dB pause floor) while unit-guidance daylight visual priors restore stage detail without sepia bleed.",
    },
    lambchops_1929: {
      title: "Burns & Allen \u2014 Lambchops (1929)",
      tag: "Speech Route \u00b7 Stage Dialogue",
      lqVid: "media/videos/archival_lambchops_1929_lq.mp4",
      oursVid: "media/videos/archival_lambchops_1929_ours.mp4",
      lqAudio: null,
      note: "<strong>Anti-clutter smoothness &amp; seam lock:</strong> Preserves dark velvet backdrops and facial texture with 0.52\u00d7 PhaseLock-NativeMask seam stability across multi-chunk panning.",
    },
    alice_1903: {
      title: "Alice in Wonderland (1903, Silent)",
      tag: "Silent Nitrate \u00b7 Scratch &amp; Flicker Repair",
      lqVid: "media/videos/archival_alice_1903_lq.mp4",
      oursVid: "media/videos/archival_alice_1903_ours.mp4",
      lqAudio: null,
      note: "<strong>Flicker-immune scene-cut detection:</strong> 7-frame temporal medians reject brief nitrate flashes while repairing emulsion tears, scratches, and gate instability.",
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
    stageEl.addEventListener("pointermove", (e) => { if (dragging) setSplit(e.clientX); });
    stageEl.addEventListener("pointerup", () => { dragging = false; });
    stageEl.addEventListener("pointercancel", () => { dragging = false; });
    if (resetBtn) {
      resetBtn.addEventListener("click", () => stageEl.style.setProperty("--split", "50%"));
    }
  }

  /* 0. Hero Ambient Background Toggle */
  function initHeroMotion() {
    const vid = document.getElementById("heroAmbientVid");
    const btn = document.getElementById("heroPauseBtn");
    if (!vid || !btn) return;
    btn.addEventListener("click", () => {
      if (vid.paused) {
        vid.play().catch(() => {});
        btn.textContent = "Pause";
      } else {
        vid.pause();
        btn.textContent = "Play";
      }
    });
  }

  /* 1. Archival Split-Slider Showcase */
  function initArchivalShowcase() {
    const stage = document.getElementById("archivalStage");
    const vidLq = document.getElementById("archivalLqVid");
    const vidOurs = document.getElementById("archivalOursVid");
    const audLq = document.getElementById("archivalLqAudio");
    const playBtn = document.getElementById("archivalPlayBtn");
    const seek = document.getElementById("archivalSeek");
    const timeEl = document.getElementById("archivalTime");
    const btnOurs = document.getElementById("archivalAudOurs");
    const btnLq = document.getElementById("archivalAudLq");
    const titleEl = document.getElementById("archivalTitle");
    const tagEl = document.getElementById("archivalTag");
    const noteEl = document.getElementById("archivalNote");
    const railBtns = document.querySelectorAll("#archivalFilmRail .rail-btn");

    bindSplitSlider(stage, document.getElementById("archivalResetSplit"));

    let activeFilm = "dickson_1894";
    let audioSource = "ours";
    let isSeeking = false;

    const updateAudioRouting = () => {
      const film = ARCHIVAL_FILMS[activeFilm];
      const hasLq = Boolean(film.lqAudio);
      btnLq.disabled = !hasLq;
      if (!hasLq && audioSource === "lq") audioSource = "ours";
      btnOurs.classList.toggle("active", audioSource === "ours");
      btnLq.classList.toggle("active", audioSource === "lq");

      if (audioSource === "lq" && hasLq) {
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
      if (spec.lqAudio) audLq.src = spec.lqAudio;
      else audLq.removeAttribute("src");

      titleEl.textContent = spec.title;
      tagEl.textContent = spec.tag;
      noteEl.innerHTML = spec.note;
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

    railBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        railBtns.forEach((b) => b.classList.remove("active"));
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

    btnOurs.addEventListener("click", () => { audioSource = "ours"; updateAudioRouting(); });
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
      if (audioSource === "lq" && ARCHIVAL_FILMS[activeFilm].lqAudio) audLq.currentTime = t;
      isSeeking = false;
    });

    setInterval(() => {
      const dur = vidOurs.duration || 0;
      const cur = vidOurs.currentTime || 0;
      if (!vidOurs.paused && Math.abs(vidLq.currentTime - cur) > 0.08) vidLq.currentTime = cur;
      if (!vidOurs.paused && audioSource === "lq" && audLq.src && !audLq.paused && Math.abs(audLq.currentTime - cur) > 0.12) {
        audLq.currentTime = cur;
      }
      if (!isSeeking && dur > 0) seek.value = String(Math.round((cur / dur) * 1000));
      timeEl.textContent = `${cur.toFixed(1)}s / ${dur.toFixed(1)}s`;
    }, 120);

    loadFilm("dickson_1894");
  }

  /* 2. Long-Horizon Streaming Panel Switcher */
  function initStreamingSection() {
    const modeTabs = document.querySelectorAll("#streamModeTabs .seg-btn");
    const panel60 = document.getElementById("panelReel60");
    const panelAb = document.getElementById("panelAblation4");
    const vid60 = document.getElementById("long60sVideo");
    const abVid = document.getElementById("ablationQuadVideo");

    modeTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        modeTabs.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const is60 = btn.dataset.panel === "reel60";
        panel60.style.display = is60 ? "block" : "none";
        panelAb.style.display = is60 ? "none" : "block";
        if (is60) abVid.pause();
        else vid60.pause();
      });
    });

    const jumpBtns = document.querySelectorAll("#shotJumpBar .seg-btn");
    jumpBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        jumpBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        vid60.currentTime = Number(btn.dataset.sec || 0);
        vid60.play().catch(() => {});
      });
    });

    const abTabs = document.querySelectorAll("#ablationVideoTabs .seg-btn");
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

  /* 3. Modern Paired AV & High-Res Image Sliders */
  const IMAGE_SCENES = [
    {
      label: "Great Gabbo (1929)",
      sub: "Nitrate Scratches",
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
      label: "Great Gabbo (1929)",
      sub: "Stage & Costume",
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
      label: "Gus Visser (1925)",
      sub: "Portrait Fidelity",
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
      label: "Daylight Portrait",
      sub: "Foliage & Neutral Skin",
      prefix: "media/images/sliders/ob_speech070_",
      lefts: [{ key: "lq", name: "Input LQ" }, { key: "omnivr", name: "OmniVR (22B)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }, { key: "gt", name: "Clean GT" }],
    },
    {
      label: "Bilingual Subtitles",
      sub: "EN + CJK Typography",
      prefix: "media/images/sliders/ob_speech053_",
      lefts: [{ key: "lq", name: "Input LQ" }, { key: "omnivr", name: "OmniVR (22B)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }, { key: "gt", name: "Clean GT" }],
    },
    {
      label: "Wildlife Fur & CJK",
      sub: "Micro-Texture",
      prefix: "media/images/sliders/ob_speech041_",
      lefts: [{ key: "lq", name: "Input LQ" }, { key: "omnivr", name: "OmniVR (22B)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }, { key: "gt", name: "Clean GT" }],
    },
    {
      label: "Studio Neutral White",
      sub: "White-Balance Guard",
      prefix: "media/images/sliders/ob_speech026_",
      lefts: [{ key: "lq", name: "Input LQ" }, { key: "omnivr", name: "OmniVR (22B)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }, { key: "gt", name: "Clean GT" }],
    },
  ];

  function initModernAndSliders() {
    const mainTabs = document.querySelectorAll("#modernMainTabs .seg-btn");
    const avPanel = document.getElementById("modernAvPanel");
    const slPanel = document.getElementById("frameSliderPanel");
    const sbsLq = document.getElementById("modernSbsLq");
    const sbsOurs = document.getElementById("modernSbsOurs");
    const singleVid = document.getElementById("modernSingleVid");

    mainTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        mainTabs.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const isAv = btn.dataset.panel === "modernAvPanel";
        avPanel.style.display = isAv ? "block" : "none";
        slPanel.style.display = isAv ? "none" : "block";
        if (!isAv) { sbsLq.pause(); sbsOurs.pause(); singleVid.pause(); }
      });
    });

    const sbsWrap = document.getElementById("modernSbsWrap");
    const abcWrap = document.getElementById("modernAbcWrap");
    const sbsControls = document.getElementById("modernSbsControls");
    const playBtn = document.getElementById("modernPlayBtn");
    const seek = document.getElementById("modernSeek");
    const timeEl = document.getElementById("modernTime");
    const audOursBtn = document.getElementById("modernAudOurs");
    const audLqBtn = document.getElementById("modernAudLq");

    let clip = "037", mode = "sbs", arm = "ours", sbsAudio = "ours";

    const updateSbsAudio = () => {
      sbsLq.muted = sbsAudio !== "lq";
      sbsOurs.muted = sbsAudio !== "ours";
      audOursBtn.classList.toggle("active", sbsAudio === "ours");
      audLqBtn.classList.toggle("active", sbsAudio === "lq");
    };

    const loadClip = () => {
      sbsLq.pause(); sbsOurs.pause(); singleVid.pause();
      playBtn.textContent = "Play";
      sbsLq.src = `media/videos/modern_${clip}_lq.mp4`;
      sbsOurs.src = `media/videos/modern_${clip}_ours.mp4`;
      singleVid.src = `media/videos/modern_${clip}_${arm}.mp4`;
      updateSbsAudio();
    };

    document.querySelectorAll("#modernClipTabs .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#modernClipTabs .seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        clip = btn.dataset.clip;
        loadClip();
      });
    });

    document.querySelectorAll("#modernModeTabs .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#modernModeTabs .seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        mode = btn.dataset.mode;
        sbsWrap.style.display = mode === "sbs" ? "grid" : "none";
        sbsControls.style.display = mode === "sbs" ? "flex" : "none";
        abcWrap.style.display = mode === "abc" ? "block" : "none";
        sbsLq.pause(); sbsOurs.pause(); singleVid.pause();
        playBtn.textContent = "Play";
      });
    });

    document.querySelectorAll("#modernArmBtns .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#modernArmBtns .seg-btn").forEach((b) => b.classList.remove("active"));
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
        sbsLq.pause(); sbsOurs.pause();
        playBtn.textContent = "Play";
      }
    });

    audOursBtn.addEventListener("click", () => { sbsAudio = "ours"; updateSbsAudio(); });
    audLqBtn.addEventListener("click", () => { sbsAudio = "lq"; updateSbsAudio(); });

    seek.addEventListener("change", () => {
      const dur = sbsOurs.duration || 2.75;
      const t = (Number(seek.value) / 1000) * dur;
      sbsLq.currentTime = t; sbsOurs.currentTime = t;
    });

    setInterval(() => {
      if (mode !== "sbs") return;
      const dur = sbsOurs.duration || 0;
      const cur = sbsOurs.currentTime || 0;
      if (!sbsOurs.paused && Math.abs(sbsLq.currentTime - cur) > 0.07) sbsLq.currentTime = cur;
      if (dur > 0) seek.value = String(Math.round((cur / dur) * 1000));
      timeEl.textContent = `${cur.toFixed(1)}s / ${dur.toFixed(1)}s`;
    }, 120);

    loadClip();

    /* Frame Slider Sub-panel */
    const rail = document.getElementById("imgSceneRail");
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
        b.type = "button";
        b.className = "seg-btn" + (opt.key === leftOpt.key ? " active" : "");
        b.textContent = `Left: ${opt.name}`;
        b.addEventListener("click", () => { leftOpt = opt; renderArms(); refreshImages(); });
        leftTabs.appendChild(b);
      });
      rightTabs.innerHTML = "";
      scene.rights.forEach((opt) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "seg-btn" + (opt.key === rightOpt.key ? " active" : "");
        b.textContent = `Right: ${opt.name}`;
        b.addEventListener("click", () => { rightOpt = opt; renderArms(); refreshImages(); });
        rightTabs.appendChild(b);
      });
    };

    IMAGE_SCENES.forEach((sc, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "rail-btn" + (idx === 0 ? " active" : "");
      b.innerHTML = `${sc.label}<small>${sc.sub}</small>`;
      b.addEventListener("click", () => {
        rail.querySelectorAll(".rail-btn").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        scene = sc;
        leftOpt = sc.lefts[0];
        rightOpt = sc.rights[0];
        renderArms();
        refreshImages();
      });
      rail.appendChild(b);
    });

    renderArms();
    refreshImages();
  }

  /* 4. 6-System 32 kHz Audio Lab */
  const AUDIO_TRACKS = {
    dickson_1894: {
      title: "Dickson (1894) \u2014 Solo Violin",
      route: "Routed to Music Guard",
      note: "<strong>Why Music Guard matters:</strong> Specialist speech denoisers (Demucs, DeepFilterNet3, VoiceFixer) misclassify violin harmonics as noise (Env. \u2264 0.09). Our AST music veto routes Dickson directly to tonal-notch Wiener filtering + de-popping (Env. 0.996).",
      systems: [
        { id: "ours", name: "Omni-H3-AV (Ours)", stat: "Music Guard \u00b7 Env 0.996", ours: true },
        { id: "lq", name: "Input LQ", stat: "Raw Wax Cylinder", ours: false },
        { id: "omnivr", name: "OmniVR +HP200", stat: "Env 0.67 \u00b7 Smeared", ours: false },
        { id: "voicefixer", name: "VoiceFixer", stat: "Env \u22120.08 \u00b7 Erased", ours: false },
        { id: "deepfilternet3", name: "DeepFilterNet3", stat: "Env 0.09 \u00b7 Erased", ours: false },
        { id: "demucs", name: "Demucs-DNS64", stat: "Env \u22120.17 \u00b7 89 Pops", ours: false },
      ],
    },
    gus_visser_1925: {
      title: "Gus Visser (1925) \u2014 Early Talkie",
      route: "Routed to Speech Branch",
      note: "<strong>Two-stage speech restoration:</strong> BS-GridNet removes broadband optical hiss while anchoring vocal formants, and partial-noise Audio DiT lifts DNSMOS OVRL from 1.66 to 3.01.",
      systems: [
        { id: "ours", name: "Omni-H3-AV (Ours)", stat: "Speech Route \u00b7 OVRL 3.01", ours: true },
        { id: "lq", name: "Input LQ", stat: "Raw Optical \u00b7 OVRL 1.66", ours: false },
        { id: "omnivr", name: "OmniVR +HP200", stat: "OVRL 2.00 \u00b7 Residual Hiss", ours: false },
        { id: "voicefixer", name: "VoiceFixer", stat: "OVRL 2.60 \u00b7 Resynthesized", ours: false },
        { id: "deepfilternet3", name: "DeepFilterNet3", stat: "OVRL 2.24 \u00b7 Partial Hiss", ours: false },
        { id: "demucs", name: "Demucs-DNS64", stat: "OVRL 1.95 \u00b7 Low Rumble", ours: false },
      ],
    },
    street_angel_1937: {
      title: "Street Angel (1937) \u2014 Singing &amp; Erhu",
      route: "Routed to Music Guard",
      note: "<strong>Zero pops &amp; full accompaniment:</strong> Preserves 1937 Chinese vocal singing and erhu accompaniment (Env. 0.999, 0 pops) where OmniVR introduces 21 pops and speech models strip accompaniment.",
      systems: [
        { id: "ours", name: "Omni-H3-AV (Ours)", stat: "Env 0.999 \u00b7 0 Pops", ours: true },
        { id: "lq", name: "Input LQ", stat: "Raw Optical \u00b7 0 Pops", ours: false },
        { id: "omnivr", name: "OmniVR +HP200", stat: "Env 0.53 \u00b7 21 Pops", ours: false },
        { id: "voicefixer", name: "VoiceFixer", stat: "Env 0.27 \u00b7 Erased", ours: false },
        { id: "deepfilternet3", name: "DeepFilterNet3", stat: "Env 0.05 \u00b7 Erased", ours: false },
        { id: "demucs", name: "Demucs-DNS64", stat: "Env 0.05 \u00b7 178 Pops", ours: false },
      ],
    },
  };

  function initAudioLab() {
    const audioEl = document.getElementById("audPlayer");
    const sysGrid = document.getElementById("audioSysGrid");
    const playBtn = document.getElementById("audPlayBtn");
    const seek = document.getElementById("audSeek");
    const timeEl = document.getElementById("audTime");
    const titleEl = document.getElementById("audTrackTitle");
    const routeEl = document.getElementById("audTrackRoute");
    const noteEl = document.getElementById("audTrackNote");
    const canvas = document.getElementById("audioSpecCanvas");
    const ctx = canvas.getContext("2d");

    let trackId = "dickson_1894";
    let sysId = "ours";
    let audioCtx = null, analyser = null, freqData = null;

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
      const w = canvas.width, h = canvas.height;
      ctx.fillStyle = "#101010";
      ctx.fillRect(0, 0, w, h);

      const bars = 64;
      const bw = w / bars;
      if (analyser && freqData && !audioEl.paused) {
        analyser.getByteFrequencyData(freqData);
        for (let i = 0; i < bars; i++) {
          const v = freqData[i] / 255;
          const bh = Math.max(3, v * (h - 22));
          ctx.fillStyle = sysId === "ours" ? "#f5f2eb" : "#8f8f8f";
          ctx.fillRect(i * bw + 2, h - bh, bw - 4, bh);
        }
      } else {
        ctx.fillStyle = "rgba(235, 235, 235, 0.84)";
        ctx.font = "13px Inter, -apple-system, sans-serif";
        ctx.fillText("Press Play Track to audition 32 kHz audio and switch between all six systems seamlessly at the same timestamp.", 20, h / 2 + 4);
      }
      requestAnimationFrame(drawSpectrum);
    };

    const renderSystems = () => {
      const t = AUDIO_TRACKS[trackId];
      titleEl.innerHTML = t.title;
      routeEl.textContent = t.route;
      noteEl.innerHTML = t.note;
      sysGrid.innerHTML = "";
      t.systems.forEach((sys) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sys-card" + (sys.ours ? " ours" : "") + (sys.id === sysId ? " active" : "");
        btn.innerHTML = `<div class="sys-name">${sys.name}</div><div class="sys-stat">${sys.stat}</div>`;
        btn.addEventListener("click", () => {
          const curT = audioEl.currentTime || 0;
          const wasPlaying = !audioEl.paused;
          sysId = sys.id;
          renderSystems();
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
      renderSystems();
    };

    document.querySelectorAll("#audioTrackRail .rail-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#audioTrackRail .rail-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        loadTrack(btn.dataset.track);
      });
    });

    playBtn.addEventListener("click", () => {
      ensureAnalyser();
      if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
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

    audioEl.addEventListener("ended", () => { playBtn.textContent = "Play Track"; });

    setInterval(() => {
      const dur = audioEl.duration || 0;
      const cur = audioEl.currentTime || 0;
      if (dur > 0) seek.value = String(Math.round((cur / dur) * 1000));
      timeEl.textContent = `${cur.toFixed(1)}s / ${dur.toFixed(1)}s`;
    }, 120);

    loadTrack("dickson_1894");
    requestAnimationFrame(drawSpectrum);
  }

  /* 5. Architecture Tabs, Lightbox & BibTeX Copy */
  function initArchitectureAndBib() {
    const archImg = document.getElementById("archImg");
    const archTabs = document.querySelectorAll("#archTabs .seg-btn");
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
        copyBtn.textContent = "Copied";
        setTimeout(() => { copyBtn.textContent = "Copy"; }, 1800);
      }).catch(() => {});
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initHeroMotion();
    initArchivalShowcase();
    initStreamingSection();
    initModernAndSliders();
    initAudioLab();
    initArchitectureAndBib();
  });
})();
