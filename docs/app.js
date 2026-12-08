/* Interactive controllers for Omni-H3-AV Architectural Editorial Project Page */
(() => {
  "use strict";

  const ARCHIVAL_FILMS = {
    dickson_1894: {
      title: "Dickson Experimental Sound Film (1894\u20131895)",
      tag: "Music Guard \u00b7 Wax Cylinder",
      lqVid: "media/videos/archival_dickson_1894_lq.mp4",
      oursVid: "media/videos/archival_dickson_1894_ours.mp4",
      lqAudio: "media/audio/dickson_1894_lq_full.m4a",
      note: "<strong>Music Guard &amp; PhaseLock stability:</strong> Keeps continuous solo violin harmonics intact while removing wax-cylinder hiss and impulsive thumps (de-popped Env. 0.997, 2 vs. 25 pops) and locking garment &amp; brass hues across chunks (0.80\u00d7 seam ratio).",
    },
    sweet_georgia_1925: {
      title: "Ben Bernie \u2014 Sweet Georgia Brown (1925)",
      tag: "Music Guard \u00b7 Phonofilm Jazz",
      lqVid: "media/videos/archival_sweet_georgia_1925_lq.mp4",
      oursVid: "media/videos/archival_sweet_georgia_1925_ours.mp4",
      lqAudio: "media/audio/sweet_georgia_1925_lq.m4a",
      note: "<strong>Scratch removal &amp; full-band jazz preservation:</strong> Erases pervasive vertical Phonofilm scratches while locking honey-oak floor and curtain hues across 9 chunks (0.65\u00d7 seam ratio, 0.006 color drift) and preserving live brass &amp; piano via Music Guard v2.4 (Env. 0.988, 0.0% clipping).",
    },
    lambchops_1929: {
      title: "Burns & Allen \u2014 Lambchops (1929)",
      tag: "Speech Route \u00b7 Pure Stage Dialogue",
      lqVid: "media/videos/archival_lambchops_1929_lq.mp4",
      oursVid: "media/videos/archival_lambchops_1929_ours.mp4",
      lqAudio: "media/audio/lambchops_1929_lq.m4a",
      note: "<strong>Pure dialogue clarity &amp; seam lock:</strong> Preserves dark velvet backdrops and facial texture with 0.52\u00d7 PhaseLock-NativeMask seam stability across multi-chunk panning while lifting clean stage dialogue OVRL from 2.69 to 3.16.",
    },
    great_gabbo_1929: {
      title: "The Great Gabbo (1929)",
      tag: "Speech Route \u00b7 Optical Talkie",
      lqVid: "media/videos/archival_great_gabbo_1929_lq.mp4",
      oursVid: "media/videos/archival_great_gabbo_1929_ours.mp4",
      lqAudio: "media/audio/great_gabbo_1929_lq.m4a",
      note: "<strong>Optical hiss cleanup &amp; nitrate restoration:</strong> Strips heavy broadband optical static from pure 1929 spoken dialogue (OVRL 1.26&rarr;2.52, +1.26 lift) while repairing scratches and locking costume/skin tones at 0.81\u00d7 seam ratio (vs. 17.25\u00d7 OmniVR).",
    },
    street_angel_1937: {
      title: "Street Angel (1937)",
      tag: "Music Guard \u00b7 Singing &amp; Erhu",
      lqVid: "media/videos/archival_street_angel_1937_lq.mp4",
      oursVid: "media/videos/archival_street_angel_1937_ours.mp4",
      lqAudio: "media/audio/street_angel_1937_lq_full.m4a",
      note: "<strong>Full vocal &amp; erhu preservation:</strong> Frozen AST music veto routes 1937 Chinese singing and erhu accompaniment to Music Guard (de-popped Env. 0.999, 0 pops) while recovering crisp checkered qipao weaves, birdcage bars, and CJK subtitles.",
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

  /* 2. Long-Horizon Streaming Panel Switcher (48s Reel / 4-Way Ablation / Color-GT-6 & 180s ShotMem) */
  function initStreamingSection() {
    const modeTabs = document.querySelectorAll("#streamModeTabs .seg-btn");
    const panels = {
      reel48: document.getElementById("panelReel48"),
      ablation4: document.getElementById("panelAblation4"),
      colorgtAudit: document.getElementById("panelColorgtAudit"),
    };
    const vid48 = document.getElementById("long48sVideo");
    const abVid = document.getElementById("ablationQuadVideo");

    modeTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        modeTabs.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const target = btn.dataset.panel;
        Object.entries(panels).forEach(([k, el]) => {
          if (el) el.style.display = k === target ? "block" : "none";
        });
        if (target !== "reel48") vid48.pause();
        if (target !== "ablation4") abVid.pause();
      });
    });

    const jumpBtns = document.querySelectorAll("#shotJumpBar .seg-btn");
    jumpBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        jumpBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        vid48.currentTime = Number(btn.dataset.sec || 0);
        vid48.play().catch(() => {});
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

    const auditImg = document.getElementById("streamAuditImg");
    const auditNote = document.getElementById("streamAuditNote");
    const modal = document.getElementById("imgModal");
    const modalImg = document.getElementById("modalImg");
    document.querySelectorAll("#streamAuditTabs .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#streamAuditTabs .seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        auditImg.src = btn.dataset.img;
        auditNote.innerHTML = btn.dataset.note;
      });
    });
    if (auditImg) {
      auditImg.addEventListener("click", () => {
        modalImg.src = auditImg.src;
        modal.classList.add("open");
      });
    }
  }

  /* 3. Modern Paired AV (8 Clips) & High-Res Image Sliders (18 Distinct Scenes) */
  const IMAGE_SCENES = [
    /* Holdout-57 Multilingual (6 — strictly unseen, 4-way LQ / OmniVR / Ours / GT) */
    {
      cat: "holdout57",
      label: "Culinary Bowls [ZH]",
      sub: "Holdout-57 \u00b7 ob_speech033",
      prefix: "media/images/sliders/ho57_033_kitchen_",
      lefts: [{ key: "lq", name: "Input LQ" }, { key: "omnivr", name: "OmniVR (22B)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }, { key: "gt", name: "Clean GT" }],
      note: "<strong>Crisp porcelain &amp; texture recovery (Holdout-57):</strong> OmniVR blurs culinary bowls under a heavy yellow wash (LPIPS 0.411, IQA 0.285), while Omni-H3-AV recovers crisp white porcelain bowls, dumplings, and food micro-texture matching Clean GT (LPIPS 0.405, IQA 0.678).",
    },
    {
      cat: "holdout57",
      label: "Anime & Subtitles [EN]",
      sub: "Holdout-57 \u00b7 ob_speech008",
      prefix: "media/images/sliders/ho57_008_anime_",
      lefts: [{ key: "lq", name: "Input LQ" }, { key: "omnivr", name: "OmniVR (22B)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }, { key: "gt", name: "Clean GT" }],
      note: "<strong>Clean-white &amp; contour guard (Holdout-57):</strong> OmniVR recolors white anime sleeves orange and softens edges (LPIPS 0.362, IQA 0.447), while Omni-H3-AV anchors neutral white sleeves and crisp cel contours matching Clean GT (LPIPS 0.354, IQA 0.597).",
    },
    {
      cat: "holdout57",
      label: "Wildlife Fur & CJK [ZH]",
      sub: "Holdout-57 \u00b7 ob_speech012",
      prefix: "media/images/sliders/ho57_012_wildlife_",
      lefts: [{ key: "lq", name: "Input LQ" }, { key: "omnivr", name: "OmniVR (22B)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }, { key: "gt", name: "Clean GT" }],
      note: "<strong>Faithful natural palette (Holdout-57):</strong> OmniVR hallucinates neon-orange fur and green moss (IQA 0.364), whereas Omni-H3-AV restores natural stone, gray-brown fur, and legible Chinese strokes (IQA 0.503).",
    },
    {
      cat: "holdout57",
      label: "Night Crowd & Hangul [KO]",
      sub: "Holdout-57 \u00b7 ob_speech034",
      prefix: "media/images/sliders/ho57_034_hangul_",
      lefts: [{ key: "lq", name: "Input LQ" }, { key: "omnivr", name: "OmniVR (22B)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }, { key: "gt", name: "Clean GT" }],
      note: "<strong>Unseen Korean typography (Holdout-57):</strong> Recovers clean Hangul strokes and natural street portrait lighting from heavy monochrome scratches and grain (LPIPS 0.318 vs. 0.673 LQ).",
    },
    {
      cat: "holdout57",
      label: "Acoustic Guitar [FR]",
      sub: "Holdout-57 \u00b7 ob_speech058",
      prefix: "media/images/sliders/ho57_058_guitar_",
      lefts: [{ key: "lq", name: "Input LQ" }, { key: "omnivr", name: "OmniVR (22B)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }, { key: "gt", name: "Clean GT" }],
      note: "<strong>Fine metallic geometry (Holdout-57):</strong> Removes vertical scratches right across the fretboard while restoring parallel steel strings and warm natural spruce without OmniVR's magenta shift (IQA 0.459 vs. 0.385).",
    },
    {
      cat: "holdout57",
      label: "Mosaic Cel Hands [EN]",
      sub: "Holdout-57 \u00b7 ob_speech046",
      prefix: "media/images/sliders/ho57_046_mosaic_",
      lefts: [{ key: "lq", name: "Input LQ" }, { key: "omnivr", name: "OmniVR (22B)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }, { key: "gt", name: "Clean GT" }],
      note: "<strong>Severe block-mosaic removal (Holdout-57):</strong> Cuts LPIPS by 66% over LQ and beats aligned OmniVR in both LPIPS and CLIP-IQA (0.247 vs. 0.262 LPIPS; 0.611 vs. 0.403 IQA), reconstructing clean anime cel linework.",
    },
    /* Multi-Degradation VSR & Weather (6 — all distinct source videos!) */
    {
      cat: "vsr",
      label: "Broadcast Rain & Haze",
      sub: "Normal-VSR-64 \u00b7 Weather",
      prefix: "media/images/sliders/vsr_rain_haze_",
      lefts: [{ key: "lq", name: "Input LQ (Rain)" }, { key: "s1", name: "Omni-H3-AV (Stage-1)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Default)" }],
      note: "<strong>Heavy rain &amp; broadcast logo recovery:</strong> Strips dense rain streaks and atmospheric haze while sharpening the broadcast logo and natural skin tones without synthetic ringing.",
    },
    {
      cat: "vsr",
      label: "Blind 4\u00d7 Optical SR",
      sub: "Normal-VSR-64 \u00b7 4\u00d7 Compound",
      prefix: "media/images/sliders/vsr_4x_sr_",
      lefts: [{ key: "lq", name: "Input LQ (4\u00d7)" }, { key: "s1", name: "Omni-H3-AV (Stage-1)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Default)" }],
      note: "<strong>Compound 4\u00d7 super-resolution:</strong> Recovers specular goggle reflections, crisp matte straps, and clean tabletop grain from severe 4\u00d7 downsampling and compression.",
    },
    {
      cat: "vsr",
      label: "Cinema Motion Blur",
      sub: "Normal-VSR-64 \u00b7 Motion Deblur",
      prefix: "media/images/sliders/vsr_motion_blur_",
      lefts: [{ key: "lq", name: "Input LQ (Blur)" }, { key: "s1", name: "Omni-H3-AV (Stage-1)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Default)" }],
      note: "<strong>Directional motion deblurring:</strong> Restores architectural window mullions and fine glass texture without overshoot halos along high-contrast edges.",
    },
    {
      cat: "vsr",
      label: "Freight Train Snow",
      sub: "Severe Weather \u00b7 Snow &amp; Haze",
      prefix: "media/images/sliders/vsr_snow_haze_",
      lefts: [{ key: "lq", name: "Input LQ (Snow)" }, { key: "s1", name: "Omni-H3-AV (Stage-1)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Default)" }],
      note: "<strong>Heavy snow &amp; haze clearance:</strong> Clears airborne snow clutter and veiling glare to reveal sharp railway cars, lettering, palm foliage, and rich sky contrast.",
    },
    {
      cat: "vsr",
      label: "Concert Exposure Cast",
      sub: "Severe Cast \u00b7 Stage Lighting",
      prefix: "media/images/sliders/vsr_concert_cast_",
      lefts: [{ key: "lq", name: "Input LQ (Cast)" }, { key: "s1", name: "Omni-H3-AV (Stage-1)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Default)" }],
      note: "<strong>Neutralizing severe color cast:</strong> Removes heavy magenta/washed stage haze while sharpening acoustic harp strings, performers, and stage contrast.",
    },
    {
      cat: "vsr",
      label: "Excavator & Foliage",
      sub: "Normal-VSR-64 \u00b7 Time-Varying 1\u00d7",
      prefix: "media/images/sliders/vsr_excavator_",
      lefts: [{ key: "lq", name: "Input LQ" }, { key: "s1", name: "Omni-H3-AV (Stage-1)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Default)" }],
      note: "<strong>Time-varying degradation restoration:</strong> Sharpens heavy machinery typography, tire tread, and dense foliage micro-texture under fluctuating blur and noise.",
    },
    /* Archival Cinema & Studio (6 — all distinct films/scenes, 4-5 baselines!) */
    {
      cat: "archival",
      label: "Street Angel (1937)",
      sub: "60 s Cinema \u00b7 Qipao &amp; Birdcage",
      prefix: "media/images/sliders/03_street_angel_1937_60s_f0550_",
      lefts: [
        { key: "lq", name: "Input LQ" },
        { key: "omnivr", name: "OmniVR" },
        { key: "seedvr2_7b_ddcolor", name: "SeedVR2 + DDColor" },
        { key: "infvsr", name: "InfVSR (B&W)" },
      ],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }],
      note: "<strong>1937 Chinese cinema (60 s reel):</strong> Restores sharp birdcage bars and checkered qipao pattern from severe optical glare where DDColor blotches orange and OmniVR smears blue.",
    },
    {
      cat: "archival",
      label: "Mumbai Street (1929)",
      sub: "60 s Street \u00b7 Crowd &amp; Watermark",
      prefix: "media/images/sliders/02_mumbai_1929_60s_f0180_",
      lefts: [
        { key: "lq", name: "Input LQ" },
        { key: "omnivr", name: "OmniVR" },
        { key: "seedvr2_7b_ddcolor", name: "SeedVR2 + DDColor" },
        { key: "infvsr", name: "InfVSR (B&W)" },
      ],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }],
      note: "<strong>1929 archival street reel (60 s):</strong> Preserves dense colonial facades, crisp crowd detail, and spotless neutral-white MIRC text where OmniVR bleeds neon magenta.",
    },
    {
      cat: "archival",
      label: "Finding His Voice (1929)",
      sub: "2D Ink Animation \u00b7 Cel Neutrality",
      prefix: "media/images/sliders/04_finding_his_voice_1929_f0084_",
      lefts: [
        { key: "lq", name: "Input LQ" },
        { key: "omnivr", name: "OmniVR" },
        { key: "seedvr2_7b_ddcolor", name: "SeedVR2 + DDColor" },
        { key: "infvsr", name: "InfVSR (B&W)" },
      ],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }],
      note: "<strong>2D animation clean-white test:</strong> DDColor floods the white animation paper green and OmniVR washes ink brown; Omni-H3-AV preserves spotless white paper and razor-sharp ink lines.",
    },
    {
      cat: "archival",
      label: "Great Gabbo (1929)",
      sub: "60 s Talkie \u00b7 Nitrate Scratches",
      prefix: "media/images/sliders/01_gabbo_1929_60s_f0930_",
      lefts: [
        { key: "lq", name: "Input LQ" },
        { key: "omnivr", name: "OmniVR" },
        { key: "seedvr2_7b_ddcolor", name: "SeedVR2 + DDColor" },
        { key: "infvsr", name: "InfVSR (B&W)" },
      ],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }],
      note: "<strong>Deep nitrate tear inpainting (60 s reel):</strong> Removes vertical scratches right through the actor's eye and bow tie where all monochrome VSR models leave the tear intact (IQA 0.629 vs. 0.391 OmniVR).",
    },
    {
      cat: "archival",
      label: "Gus Visser (1925)",
      sub: "Early Talkie \u00b7 Stage Portrait",
      prefix: "media/images/sliders/02_gus_visser_1925_f0120_",
      lefts: [
        { key: "lq", name: "Input LQ" },
        { key: "omnivr", name: "OmniVR" },
        { key: "seedvr2_7b_ddcolor", name: "SeedVR2 + DDColor" },
        { key: "infvsr", name: "InfVSR (B&W)" },
      ],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }],
      note: "<strong>Crisp early-talkie portrait:</strong> Keeps the black velvet backdrop pure black without DDColor's purple wash while recovering crisp suit weave and facial clarity (IQA 0.740).",
    },
    {
      cat: "archival",
      label: "Bilingual Studio [EN+ZH]",
      sub: "OmniVRBench \u00b7 ob_speech053",
      prefix: "media/images/sliders/ob_speech053_",
      lefts: [{ key: "lq", name: "Input LQ" }, { key: "omnivr", name: "OmniVR (22B)" }],
      rights: [{ key: "ours", name: "Omni-H3-AV (Ours)" }, { key: "gt", name: "Clean GT" }],
      note: "<strong>Studio lighting &amp; scratch removal:</strong> Eliminates deep archival scratches and matches Clean GT studio lighting where OmniVR overexposes background fabric (while OmniVR retains cleaner bottom-line CJK strokes on this clip).",
    },
  ];

  const MODERN_CLIPS = {
    "037": { hasLqAudio: true, note: "<strong>Clip 037 (Close-Up Spanish Speech &middot; Paired AV):</strong> Synchronized lip-accurate audiovisual restoration lifting visual sharpness and 32 kHz Spanish vocal naturalness (OVRL 1.19&rarr;3.02) while eliminating broadband static." },
    "013": { hasLqAudio: true, note: "<strong>Clip 013 (Holdout-57 Studio Chinese Dialogue &middot; Paired AV):</strong> Recovers fabric weave, natural studio white balance, and clean Mandarin speech formants (OVRL 1.09&rarr;2.90 vs. 2.32 OmniVR)." },
    "068": { hasLqAudio: true, note: "<strong>Clip 068 (Holdout-57 Indoor Chinese Speech &middot; Paired AV):</strong> Joint visual deblurring and acoustic denoising (OVRL 1.93&rarr;3.01) with zero phase collapse." },
    "041": { hasLqAudio: false, note: "<strong>Clip 041 (Kitten Fur &amp; Chinese Subtitles &middot; Visual A/B/C):</strong> Restores crisp two-line CJK strokes and fine fur micro-texture from heavy vertical scratches (shared restored 32 kHz audio across arms)." },
    "053": { hasLqAudio: false, note: "<strong>Clip 053 (Bilingual EN+CJK Studio Portrait &middot; Visual A/B/C):</strong> Removes deep scratches while matching Clean GT warm studio lighting where OmniVR overexposes background fabric (shared restored audio across arms)." },
    "026": { hasLqAudio: false, note: "<strong>Clip 026 (Daylight Foliage &amp; Motion Blur &middot; Visual A/B/C):</strong> Recovers crisp tree leaves and neutral daylight sky under heavy camera shake (sharpness 0.824 vs. 0.692 OmniVR; shared restored audio)." },
    "038": { hasLqAudio: false, note: "<strong>Clip 038 (Outdoor Speaker &amp; Dark Fabric &middot; Visual A/B/C):</strong> Anchors faithful dark clothing and grass where OmniVR hallucinates a bright red jacket (IQA 0.477 vs. 0.275; shared restored audio)." },
    "040": { hasLqAudio: false, note: "<strong>Clip 040 (Fine Repeating Stripes &middot; Visual A/B/C):</strong> Anti-clutter excess-gradient hinge prevents both blur and moir\u00e9 aliasing across dense striped patterns (IQA 0.518 vs. 0.432; shared restored audio)." },
  };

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
    const clipNoteEl = document.getElementById("modernClipNote");
    const abcMetaEl = document.getElementById("modernAbcMeta");

    let clip = "037", mode = "sbs", arm = "ours", sbsAudio = "ours";

    const updateSbsAudio = () => {
      const meta = MODERN_CLIPS[clip] || { hasLqAudio: false };
      audLqBtn.disabled = !meta.hasLqAudio;
      if (abcMetaEl) {
        abcMetaEl.textContent = meta.hasLqAudio
          ? "Paired AV \u00b7 Independent Audio Per Arm"
          : "Visual A/B/C \u00b7 Shared Restored Audio";
      }
      if (!meta.hasLqAudio && sbsAudio === "lq") sbsAudio = "ours";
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
      clipNoteEl.innerHTML = (MODERN_CLIPS[clip] || {}).note || "";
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
    audLqBtn.addEventListener("click", () => {
      if ((MODERN_CLIPS[clip] || {}).hasLqAudio) { sbsAudio = "lq"; updateSbsAudio(); }
    });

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

    /* Frame Slider Sub-panel with Category Filtering */
    const rail = document.getElementById("imgSceneRail");
    const leftTabs = document.getElementById("imgLeftTabs");
    const rightTabs = document.getElementById("imgRightTabs");
    const stage = document.getElementById("imgStage");
    const imgLeft = document.getElementById("imgLeft");
    const imgRight = document.getElementById("imgRight");
    const lblLeft = document.getElementById("imgLeftLabel");
    const lblRight = document.getElementById("imgRightLabel");
    const noteEl = document.getElementById("imgSceneNote");
    const counterEl = document.getElementById("imgSceneCounter");

    bindSplitSlider(stage, null);

    let activeCat = "all";
    let scene = IMAGE_SCENES[0];
    let leftOpt = scene.lefts[0];
    let rightOpt = scene.rights[0];

    const refreshImages = () => {
      imgLeft.src = `${scene.prefix}${leftOpt.key}.jpg`;
      imgRight.src = `${scene.prefix}${rightOpt.key}.jpg`;
      lblLeft.textContent = leftOpt.name;
      lblRight.textContent = rightOpt.name;
      noteEl.innerHTML = scene.note || "";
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

    const renderRail = () => {
      const list = activeCat === "all" ? IMAGE_SCENES : IMAGE_SCENES.filter((s) => s.cat === activeCat);
      counterEl.textContent = `${list.length} Distinct Scene${list.length > 1 ? "s" : ""}`;
      rail.innerHTML = `<div class="rail-title">Select Scene</div>`;
      if (!list.includes(scene)) {
        scene = list[0];
        leftOpt = scene.lefts[0];
        rightOpt = scene.rights[0];
      }
      list.forEach((sc) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "rail-btn" + (sc === scene ? " active" : "");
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
    };

    document.querySelectorAll("#imgCatTabs .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#imgCatTabs .seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeCat = btn.dataset.cat;
        renderRail();
      });
    });

    renderRail();
  }

  /* 4. 10-Track 32 kHz Audio Restoration Lab */
  const AUDIO_TRACKS = {
    dickson_1894: {
      title: "Dickson (1894) \u2014 Solo Violin",
      route: "Routed to Music Guard",
      note: "<strong>Why Music Guard matters:</strong> Specialist speech denoisers (Demucs, DeepFilterNet3, VoiceFixer) misclassify violin harmonics as noise (Env. \u2264 0.09). Our AST music veto routes Dickson directly to tonal-notch Wiener filtering + impulsive de-popping (2 vs. 25 pops, de-popped Env. 0.997).",
      systems: [
        { id: "ours", name: "Omni-H3-AV (Ours)", stat: "Env 0.997 \u00b7 2 Pops", ours: true },
        { id: "lq", name: "Input LQ", stat: "Wax Cylinder \u00b7 25 Pops", ours: false },
        { id: "omnivr", name: "OmniVR +HP200", stat: "Env 0.67 \u00b7 Smeared", ours: false },
        { id: "voicefixer", name: "VoiceFixer", stat: "Env \u22120.08 \u00b7 Erased", ours: false },
        { id: "deepfilternet3", name: "DeepFilterNet3", stat: "Env 0.09 \u00b7 Erased", ours: false },
        { id: "demucs", name: "Demucs-DNS64", stat: "Env \u22120.17 \u00b7 89 Pops", ours: false },
      ],
    },
    street_angel_1937: {
      title: "Street Angel (1937) \u2014 Singing &amp; Erhu",
      route: "Routed to Music Guard",
      note: "<strong>Zero pops &amp; full accompaniment:</strong> Preserves 1937 Chinese vocal singing and erhu accompaniment (Env. 0.999, 0 pops) where OmniVR introduces 8 pops and speech models strip accompaniment.",
      systems: [
        { id: "ours", name: "Omni-H3-AV (Ours)", stat: "Env 0.999 \u00b7 0 Pops", ours: true },
        { id: "lq", name: "Input LQ", stat: "Raw Optical \u00b7 0 Pops", ours: false },
        { id: "omnivr", name: "OmniVR +HP200", stat: "Env 0.53 \u00b7 8 Pops", ours: false },
        { id: "voicefixer", name: "VoiceFixer", stat: "Env 0.27 \u00b7 Erased", ours: false },
        { id: "deepfilternet3", name: "DeepFilterNet3", stat: "Env 0.05 \u00b7 Erased", ours: false },
        { id: "demucs", name: "Demucs-DNS64", stat: "Env 0.05 \u00b7 178 Pops", ours: false },
      ],
    },
    ho57_en_014: {
      title: "Holdout-57 Clip 014 \u2014 Pure English Speech",
      route: "Routed to Speech Branch (Holdout-57 EN)",
      note: "<strong>Phase-anchored speech clarity vs. OmniVR collapse:</strong> On unseen pure English dialogue with zero background music, Omni-H3-AV lifts DNSMOS OVRL from 2.16 to 3.15 (Audio-S1, +12.9 dB SI-SDR) and 2.77 (Default, +8.6 dB SI-SDR), whereas OmniVR (22B) collapses waveform phase to \u221210.3 dB SI-SDR.",
      systems: [
        { id: "ours", name: "Omni-H3-AV Default", stat: "OVRL 2.77 \u00b7 +8.6 dB SI-SDR", ours: true },
        { id: "s1", name: "Omni-H3-AV Audio-S1", stat: "OVRL 3.15 \u00b7 +12.9 dB SI-SDR", ours: false },
        { id: "omnivr", name: "OmniVR (22B)", stat: "OVRL 2.60 \u00b7 \u221210.3 dB Phase Drift", ours: false },
        { id: "gt", name: "Clean GT Reference", stat: "Original Uncorrupted Speech", ours: false },
        { id: "lq", name: "Input Degraded LQ", stat: "OVRL 2.16 \u00b7 +7.2 dB SI-SDR", ours: false },
      ],
    },
    ho57_ja_042: {
      title: "Holdout-57 Clip 042 \u2014 Unseen Japanese Speech",
      route: "Routed to Speech Branch (Zero-Shot JA)",
      note: "<strong>Zero-shot cross-lingual generalization:</strong> Although trained on ZH/EN/ES corpora, phase-anchored S1&rarr;S2 preserves clean Japanese syllabic cadence and silence floor without OmniVR's residual low-band buzz.",
      systems: [
        { id: "ours", name: "Omni-H3-AV Default", stat: "S1\u2192S2 \u00b7 Clean &amp; Natural", ours: true },
        { id: "s1", name: "Omni-H3-AV Audio-S1", stat: "BS-GridNet \u00b7 Verbatim", ours: false },
        { id: "omnivr", name: "OmniVR (22B)", stat: "Joint AV \u00b7 Phase Drift", ours: false },
        { id: "lq", name: "Input Degraded LQ", stat: "Heavy Broadband Noise", ours: false },
      ],
    },
    ho57_fr_058: {
      title: "Holdout-57 Clip 058 \u2014 Unseen French Speech",
      route: "Routed to Speech Branch (Zero-Shot FR)",
      note: "<strong>Unseen French speech restoration:</strong> Preserves crisp plosives and vocal timbre while suppressing background static on strictly held-out multilingual test audio.",
      systems: [
        { id: "ours", name: "Omni-H3-AV Default", stat: "S1\u2192S2 \u00b7 Balanced", ours: true },
        { id: "s1", name: "Omni-H3-AV Audio-S1", stat: "BS-GridNet \u00b7 Verbatim", ours: false },
        { id: "omnivr", name: "OmniVR (22B)", stat: "Joint AV Baseline", ours: false },
        { id: "lq", name: "Input Degraded LQ", stat: "Noisy Speech Input", ours: false },
      ],
    },
    ho57_de_009: {
      title: "Holdout-57 Clip 009 \u2014 Unseen German Speech",
      route: "Routed to Speech Branch (Zero-Shot DE)",
      note: "<strong>Unseen German speech restoration:</strong> Cleanly clears heavy static while keeping exact speaker prosody across both Audio-S1 (verbatim) and Default (naturalness) operating points.",
      systems: [
        { id: "ours", name: "Omni-H3-AV Default", stat: "S1\u2192S2 \u00b7 Balanced", ours: true },
        { id: "s1", name: "Omni-H3-AV Audio-S1", stat: "BS-GridNet \u00b7 Verbatim", ours: false },
        { id: "omnivr", name: "OmniVR (22B)", stat: "Joint AV Baseline", ours: false },
        { id: "lq", name: "Input Degraded LQ", stat: "Degraded Input", ours: false },
      ],
    },
    ho57_zh_033: {
      title: "Holdout-57 Clip 033 \u2014 Unseen Chinese Speech",
      route: "Routed to Speech Branch (Holdout-57 ZH)",
      note: "<strong>Unseen Mandarin culinary dialogue:</strong> Restores natural Mandarin tones and clean pauses alongside our visual texture and neutral porcelain recovery on the same clip.",
      systems: [
        { id: "ours", name: "Omni-H3-AV Default", stat: "S1\u2192S2 \u00b7 Clean Studio", ours: true },
        { id: "s1", name: "Omni-H3-AV Audio-S1", stat: "BS-GridNet \u00b7 Verbatim", ours: false },
        { id: "omnivr", name: "OmniVR (22B)", stat: "Joint AV Baseline", ours: false },
        { id: "lq", name: "Input Degraded LQ", stat: "Degraded Input", ours: false },
      ],
    },
    oos_fma_classical: {
      title: "OOS-FMA Classical Ambient (fma_000166_1)",
      route: "Routed to Music Guard (AudioSet-Disjoint)",
      note: "<strong>Unseen OOS music protection:</strong> Speech-only denoising collapses sustained orchestral chords, whereas Dual-Route Music Guard cuts pops 29&rarr;1 and lifts SI-SDR from +6.68 dB to +11.07 dB (0.995 de-popped Env.).",
      systems: [
        { id: "ours", name: "Omni-H3-AV Music Guard", stat: "+11.07 dB \u00b7 1 Pop \u00b7 0.995 Env", ours: true },
        { id: "gt", name: "Clean GT Reference", stat: "Original Uncorrupted Music", ours: false },
        { id: "s1", name: "Speech-Only Branch", stat: "Sustained Chords Collapsed", ours: false },
        { id: "lq", name: "Input Degraded LQ", stat: "+6.68 dB \u00b7 29 Pops", ours: false },
      ],
    },
    oos_fma_folk: {
      title: "OOS-FMA Folk Vocal &amp; Guitar (fma_000490_1)",
      route: "Routed to Music Guard (Mixed Vocal Music)",
      note: "<strong>Mixed vocal-music protection:</strong> Even with prominent male singing, the frozen AST music veto routes this unseen folk track to Music Guard, lifting SI-SDR from +10.48 dB to +12.31 dB without erasing guitar accompaniment.",
      systems: [
        { id: "ours", name: "Omni-H3-AV Music Guard", stat: "+12.31 dB \u00b7 Guitar Intact", ours: true },
        { id: "gt", name: "Clean GT Reference", stat: "Original Folk Recording", ours: false },
        { id: "s1", name: "Speech-Only Branch", stat: "Accompaniment Stripped", ours: false },
        { id: "lq", name: "Input Degraded LQ", stat: "+10.48 dB \u00b7 Hiss &amp; Crackle", ours: false },
      ],
    },
    stress_dynamic_30s: {
      title: "30-Second Dynamic Regime Switch (Speech \u2192 Music)",
      route: "4 s Sliding-Window Dual-Route Handoff",
      note: "<strong>Real-time dynamic regime switching:</strong> From 0&ndash;15 s (degraded speech) Dual-Route activates Speech denoising (OVRL 2.82, Env 0.939); at t = 15 s (music onset) it seamlessly switches to Music Guard (Env 0.901 vs. 0.716 Physics-Only), where Always Speech-Branch wipes out the music half.",
      systems: [
        { id: "ours", name: "Omni-H3-AV Dual-Route", stat: "0\u201315 s Speech \u2192 15\u201330 s Guard", ours: true },
        { id: "s1", name: "Always Speech-Branch", stat: "Erases Music After t = 15 s", ours: false },
        { id: "guard", name: "Always Music Guard", stat: "Preserves Music \u00b7 Mild Speech", ours: false },
        { id: "lq", name: "Input Degraded LQ", stat: "Heavy Hiss Throughout 30 s", ours: false },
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
        ctx.fillText("Press Play Track to audition 32 kHz audio and switch between systems seamlessly at the exact same timestamp.", 20, h / 2 + 4);
      }
      requestAnimationFrame(drawSpectrum);
    };

    const renderSystems = () => {
      const t = AUDIO_TRACKS[trackId];
      if (!t.systems.some((s) => s.id === sysId)) sysId = t.systems[0].id;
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
      sysId = "ours";
      audioEl.pause();
      playBtn.textContent = "Play Track";
      renderSystems();
      audioEl.src = `media/audio/${trackId}_${sysId}.m4a`;
      seek.value = "0";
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
