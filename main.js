(function () {
  const PROFILE = "https://github.com/d-rich-cloud";
  const REPOS_URL = "https://api.github.com/users/d-rich-cloud/repos?per_page=100&sort=pushed";
  const LINE = "open d-rich-cloud";
  const GLYPHS = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ABCDEF$#<>/\\";
  const LANG_COLOR = {
    HTML: "#e34c26",
    CSS: "#563d7c",
    JavaScript: "#f1e05a",
    TypeScript: "#3178c6",
    Python: "#3572A5",
    Swift: "#F05138",
    Go: "#00add8",
    Rust: "#dea584",
    Shell: "#89e051",
  };

  const rain = document.getElementById("rain");
  const ctx = rain.getContext("2d", { alpha: false });
  const motionBtn = document.getElementById("motion");
  const cmd = document.getElementById("cmd");
  const reposEl = document.getElementById("repos");
  const statusEl = document.getElementById("repo-status");
  const train = document.getElementById("train");

  let generation = 0;
  let timers = [];
  let typeTimer = 0;
  let running = false;
  let raf = 0;
  let onTrainEnd = null;
  let columns = [];
  let width = 0;
  let height = 0;
  let fontSize = 16;
  let dpr = 1;
  let repoNote = "";

  function later(fn, ms) {
    const id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
    clearTimeout(typeTimer);
    if (onTrainEnd) {
      train.removeEventListener("transitionend", onTrainEnd);
      onTrainEnd = null;
    }
  }

  function setLabel(text) {
    motionBtn.textContent = text;
    motionBtn.setAttribute("aria-label", text === "Skip" ? "Skip the intro" : "Replay the intro");
  }

  function glyph() {
    return GLYPHS[(Math.random() * GLYPHS.length) | 0];
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, width < 700 ? 1.5 : 2);
    fontSize = width < 700 ? 14 : 16;
    rain.width = Math.floor(width * dpr);
    rain.height = Math.floor(height * dpr);
    const step = Math.max(12, Math.round(fontSize * 0.86));
    const count = Math.min(110, Math.ceil(width / step));
    const full = Math.ceil(height / fontSize);
    columns = [];
    for (let i = 0; i < count; i += 1) {
      const trail = Math.max(12, Math.ceil(full * (0.38 + Math.random() * 0.5)));
      const glyphs = [];
      for (let g = 0; g < trail; g += 1) glyphs.push(glyph());
      columns.push({
        x: i * step,
        y: Math.random() * height,
        speed: fontSize * (0.16 + Math.random() * 0.42),
        glyphs,
        next: Math.random() * 8,
      });
    }
  }

  function frame() {
    if (!running) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);
    ctx.font = fontSize + "px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "top";
    for (let c = 0; c < columns.length; c += 1) {
      const col = columns[c];
      col.y += col.speed;
      col.next -= 1;
      if (col.next <= 0) {
        col.glyphs.pop();
        col.glyphs.unshift(glyph());
        col.next = 2 + Math.random() * 6;
      }
      if (col.y > height + fontSize) col.y = -col.glyphs.length * fontSize;
      for (let i = 0; i < col.glyphs.length; i += 1) {
        const py = col.y - i * fontSize;
        if (py < -fontSize || py > height) continue;
        if (i === 0) ctx.fillStyle = "#f4fff6";
        else ctx.fillStyle = "rgba(57,255,122," + (1 - i / col.glyphs.length).toFixed(3) + ")";
        ctx.fillText(col.glyphs[i], col.x, py);
      }
    }
    raf = requestAnimationFrame(frame);
  }

  function startRain() {
    if (running) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }

  function stopRain() {
    running = false;
    cancelAnimationFrame(raf);
  }

  function typeLine(instant) {
    clearTimeout(typeTimer);
    if (instant) {
      cmd.textContent = LINE;
      return;
    }
    let i = 0;
    cmd.textContent = "";
    const step = () => {
      i += 1;
      cmd.textContent = LINE.slice(0, i);
      if (i < LINE.length) typeTimer = setTimeout(step, 24);
    };
    step();
  }

  function showRepos(list) {
    reposEl.replaceChildren();
    if (!list.length) {
      repoNote = "Repositories didn't load. The profile link is up.";
      statusEl.textContent = repoNote;
      return;
    }
    repoNote = "";
    statusEl.textContent = "";
    list.forEach((repo) => {
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.className = "repo";
      link.href = repo.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const name = document.createElement("strong");
      name.textContent = repo.name;
      link.appendChild(name);
      if (repo.description) {
        const about = document.createElement("p");
        about.textContent = repo.description;
        link.appendChild(about);
      }
      if (repo.language) {
        const lang = document.createElement("span");
        lang.className = "lang";
        const dot = document.createElement("i");
        dot.setAttribute("aria-hidden", "true");
        if (LANG_COLOR[repo.language]) dot.style.background = LANG_COLOR[repo.language];
        lang.append(dot, document.createTextNode(repo.language));
        link.appendChild(lang);
      }
      li.appendChild(link);
      reposEl.appendChild(li);
    });
  }

  function normalize(data) {
    if (!Array.isArray(data)) return [];
    return data
      .filter((repo) => {
        return (
          repo &&
          repo.fork === false &&
          repo.private !== true &&
          typeof repo.name === "string" &&
          typeof repo.html_url === "string" &&
          repo.html_url.indexOf(PROFILE + "/") === 0
        );
      })
      .sort((a, b) => {
        const pushed = String(b.pushed_at || "").localeCompare(String(a.pushed_at || ""));
        return pushed || a.name.localeCompare(b.name);
      })
      .slice(0, 4)
      .map((repo) => ({
        name: repo.name,
        description: typeof repo.description === "string" ? repo.description : "",
        language: typeof repo.language === "string" ? repo.language : "",
        url: repo.html_url,
      }));
  }

  function loadRepos() {
    const controller = new AbortController();
    const kill = setTimeout(() => controller.abort(), 8000);
    fetch(REPOS_URL, {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error("status " + response.status);
        return response.json();
      })
      .then((data) => {
        const list = normalize(data);
        if (!list.length) throw new Error("empty");
        showRepos(list);
      })
      .catch(() => showRepos([]))
      .finally(() => clearTimeout(kill));
  }

  function preload() {
    const images = Array.prototype.slice.call(document.querySelectorAll(".plate"));
    const decode = Promise.all(
      images.map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()))
    );
    const cap = new Promise((resolve) => setTimeout(resolve, 2500));
    return Promise.race([decode, cap]);
  }

  function armLight(gen) {
    if (gen !== generation || document.body.classList.contains("powered")) return;
    document.body.classList.add("powered");
    later(() => {
      if (gen !== generation) return;
      document.body.classList.add("ready", "done");
      setLabel("Replay");
      typeLine(false);
      later(stopRain, 700);
    }, 1080);
  }

  function play() {
    const gen = ++generation;
    clearTimers();
    stopRain();
    document.body.classList.add("instant");
    document.body.classList.remove("arrived", "powered", "ready", "done");
    cmd.textContent = "";
    void document.body.offsetWidth;
    document.body.classList.remove("instant");
    setLabel("Skip");
    resize();
    startRain();
    const ready = preload();
    later(() => {
      ready.then(() => {
        if (gen !== generation) return;
        document.body.classList.add("arrived");
        onTrainEnd = (event) => {
          if (event.propertyName !== "transform") return;
          train.removeEventListener("transitionend", onTrainEnd);
          onTrainEnd = null;
          armLight(gen);
        };
        train.addEventListener("transitionend", onTrainEnd);
        later(() => armLight(gen), 3300);
      });
    }, 1100);
  }

  function finish() {
    generation += 1;
    clearTimers();
    document.body.classList.add("instant");
    document.body.classList.add("arrived", "powered", "ready", "done");
    void document.body.offsetWidth;
    document.body.classList.remove("instant");
    setLabel("Replay");
    typeLine(true);
    stopRain();
    if (repoNote) statusEl.textContent = repoNote;
  }

  motionBtn.addEventListener("click", () => {
    if (document.body.classList.contains("ready")) {
      document.documentElement.classList.remove("reduce");
      play();
      return;
    }
    finish();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopRain();
    else if (!document.body.classList.contains("done") && !document.documentElement.classList.contains("reduce")) {
      startRain();
    }
  });

  window.addEventListener("resize", () => {
    if (!running) return;
    resize();
  });

  loadRepos();
  if (document.documentElement.classList.contains("reduce")) {
    document.body.classList.add("arrived", "powered", "ready", "done");
    setLabel("Replay");
    return;
  }
  play();
})();
