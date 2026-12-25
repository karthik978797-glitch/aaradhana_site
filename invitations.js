// The HTML grid is the source of the collection for both views.
(() => {
  const root = document.querySelector("#designs");
  const find = selector => root.querySelector(selector);
  const stage = find(".stellar-space");
  const layer = find(".card-layer");
  const canvas = find("canvas");
  const context = canvas.getContext("2d");
  const grid = find(".design-grid");
  const modal = find(".design-modal");
  const cover = modal.querySelector("img");
  const save = find(".design-actions [aria-pressed]");
  const download = find(".design-actions a");
  const current = find(".design-current");
  const rotation = find("#rotation");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const modes = [...root.querySelectorAll("[data-mode]")];
  const cards = [...grid.querySelectorAll("[data-design]")].map(button => ({
    button, id: button.dataset.design, title: button.textContent.trim(),
    src: button.querySelector("img").getAttribute("src")
  }));
  const originalCount=cards.length;
  const storageKey = "aaradhana.invitation-favourites";
  const saved = new Set();
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (Array.isArray(ids)) ids.forEach(id=>saved.add(id));
  } catch { /* Keep the selection in memory when storage is unavailable. */ }

  let mode = "orbit", selected, visible = false, paused = false;
  let position = 0, target = null, zoom = 0, drag = null, resumeAt = 0;
  let frame = 0, lastTime = 0, elapsed = 0, width = 0, height = 0;
  const activeCard = () => cards[(Math.round(position) % cards.length + cards.length) % cards.length];

  function updateSaved() {
    const savedCount=cards.filter(card=>saved.has(card.id)).length;
    find('[data-mode="saved"] span').textContent = "Saved (" + savedCount + ")";
    grid.querySelector("p").hidden = mode !== "saved" || savedCount > 0;
    cards.forEach(card => card.button.hidden = mode === "saved" && !saved.has(card.id));
    if (selected) save.setAttribute("aria-pressed", saved.has(selected.id));
  }

  function showCard(card) {
    selected = card;
    cover.src = card.src;
    cover.alt = card.title + " invitation cover";
    find("#design-name").textContent = card.title;
    find("#design-price").textContent=card.price;
    download.href = window.previewImages?.[card.src] || card.src;
    download.download = card.id + ".webp";
    updateSaved();
    modal.showModal();
    schedule();
  }

  save.onclick = () => {
    if (saved.has(selected.id)) saved.delete(selected.id);
    else saved.add(selected.id);
    try { localStorage.setItem(storageKey, JSON.stringify([...saved])); } catch {}
    updateSaved();
  };
  find(".design-actions .button-gold").onclick = () => {
    modal.close();
    window.dispatchEvent(new CustomEvent("invitation-choice", { detail: selected.title }));
  };
  find(".design-modal .dismiss").onclick = () => modal.close();
  modal.onclick = event => { if (event.target === modal) modal.close(); };
  modal.onclose = () => {
    cover.style.transform = "";
    resumeAt = performance.now() + 900;
    schedule();
  };
  cover.onpointermove = event => {
    if (reduced.matches || event.pointerType !== "mouse") return;
    const x = event.offsetX / cover.clientWidth - .5;
    const y = event.offsetY / cover.clientHeight - .5;
    cover.style.transform = "perspective(900px) rotateY(" + x * 14 + "deg) rotateX(" + y * -14 + "deg)";
  };
  cover.onpointerleave = () => cover.style.transform = "";
  current.onclick = () => showCard(activeCard());

  function setMode(value) {
    mode = value;
    const orbiting = mode === "orbit";
    stage.hidden = find(".design-navigation").hidden = !orbiting;
    grid.hidden = orbiting;
    find("#design-hint").textContent = orbiting
      ? "Drag to rotate the collection. Select a cover to see the details."
      : "Select a cover to download a sample or discuss a custom invitation.";
    modes.forEach(button => {
      button.hidden = reduced.matches && button.dataset.mode === "orbit";
      button.setAttribute("aria-pressed", button.dataset.mode === mode);
    });
    updateSaved();
    schedule();
  }
  modes.forEach(button => button.onclick = () => setMode(button.dataset.mode));
  function mount(card) {
    card.gridPrice=document.createElement("small");card.gridPrice.className="invitation-price";card.button.append(card.gridPrice);
    card.button.onclick = () => showCard(card);
    const holder = document.createElement("div");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "stellar-card";
    button.tabIndex = -1;
    const image = new Image();
    image.alt = "";
    image.draggable = false;
    image.loading = "lazy";
    image.src = card.src;
    const name = document.createElement("span");
    name.textContent = card.title;
    button.append(image, name);
    button.onclick = () => showCard(card);
    holder.append(button);
    holder.hidden = true;
    layer.append(holder);
    card.holder = holder;
    card.orbitPrice=document.createElement("small");card.orbitPrice.className="invitation-price";button.append(card.orbitPrice);
  }
  cards.forEach(mount);
  const currency=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:0,maximumFractionDigits:2});
  const decimalCurrency=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:2});
  function refreshCards() {
    const values=window.studioData.invitationEntries || {};
    const selectedId=selected?.id;
    for(const card of cards.splice(originalCount)) {card.button.remove();card.holder.remove();}
    for(const key of Object.keys(values).sort()) {
      if(!key.startsWith("invite_") || !key.endsWith("_name") || !values[key]) continue;
      const id=key.slice(7,-5),src=values["invite_"+id+"_image"];
      if(!Studio.valid("image",src)) continue;
      const button=document.createElement("button");button.type="button";button.dataset.design=id;
      const img=new Image();img.loading="lazy";img.alt="";img.src=src;
      button.append(img,document.createTextNode(values[key]));grid.append(button);
      const card={button,id,src,title:values[key]};cards.push(card);mount(card);
    }
    for(const card of cards) {
      card.title=[...card.button.childNodes].filter(node=>node.nodeType===3).map(node=>node.data).join("").trim();
      card.src=card.button.querySelector("img").getAttribute("src");
      const amount=values["price_"+card.id];
      card.price=amount && Studio.valid("price",amount)?(Number.isInteger(Number(amount))?currency:decimalCurrency).format(Number(amount)):"Price on request";
      card.gridPrice.textContent=card.orbitPrice.textContent=card.price;
      card.holder.querySelector("img").src=card.src;card.holder.querySelector("span").textContent=card.title;
    }
    if(modal.open) {
      const updated=cards.find(card=>card.id===selectedId);
      if(updated) showCard(updated);else modal.close();
    }
    updateSaved();
  }
  refreshCards();
  window.addEventListener("studio-change",({detail})=>{
    if(detail.includes("designs")) {refreshCards();schedule();}
  });

  // Draw a slowly turning wire globe behind the projected invitation covers.
  const tau = 2 * Math.PI;
  const stars = Array.from({ length: 270 }, () => [Math.random(), Math.random(), .4 + Math.random()]);
  function background() {
    if (!context) return;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#fff3da";
    for (const [x, y, r] of stars) {
      context.globalAlpha = .46 + Math.sin(elapsed * .8 + x * 90) * .28;
      context.beginPath();
      context.arc(x * width, y * height, r, 0, tau);
      context.fill();
    }
    context.globalAlpha = 1;
    context.save();
    context.translate(width / 2, height / 2);
    context.rotate(-.35);
    context.strokeStyle = "rgba(233,192,125,.15)";
    context.lineWidth = .8;
    context.beginPath();
    const radius = height * .73;
    let previous = [];
    for (let row = 0; row <= 18; row++) {
      const latitude = Math.PI * row / 18;
      const ring = radius * Math.sin(latitude);
      const y = radius * Math.cos(latitude);
      const points = [];
      for (let col = 0; col <= 36; col++) {
        const angle = tau * col / 36 + elapsed * .055;
        const x = ring * Math.sin(angle);
        const py = y * .94 + ring * Math.cos(angle) * .34;
        points.push([x, py]);
        context.moveTo(x, py);
        if (row) context.lineTo(...previous[col]);
        if (col) {
          context.lineTo(...points[col - 1]);
          context.lineTo(x, py);
        }
      }
      previous = points;
    }
    context.stroke();
    context.restore();
  }

  function render(now) {
    frame = 0;
    const dt = Math.min(.1, (now - lastTime) / 1000);
    lastTime = now;
    if (!paused) elapsed += dt;
    if (target !== null) {
      position += (target - position) * (1 - Math.exp(-10 * dt));
      if (Math.abs(target - position) < .002) {
        position = target;
        target = null;
      }
    } else if (!drag && !paused && now >= resumeAt) position += dt / 3.5;

    if (width !== stage.clientWidth || height !== stage.clientHeight) {
      width = stage.clientWidth;
      height = stage.clientHeight;
      const dpi = Math.min(devicePixelRatio, 1.5);
      canvas.width = width * dpi;
      canvas.height = height * dpi;
      context?.setTransform(dpi, 0, 0, dpi, 0, 0);
    }
    background();
    const focus = height / (2 * Math.tan(21 * Math.PI / 180));
    const distance = (width < 560 ? 18.5 : 17.6) - zoom;
    cards.forEach(({ holder }, i) => {
      const slots=Math.min(12,cards.length);
      const centre=((position%cards.length)+cards.length)%cards.length;
      const offset=((i-centre+cards.length*1.5)%cards.length)-cards.length/2;
      if(Math.abs(offset)>slots/2) {holder.hidden=true;return;}
      const theta=offset*tau/slots;
      const depth = Math.cos(theta);
      holder.hidden = depth < -.22;
      if (holder.hidden) return;
      const scale = focus / (distance - 5.4 * depth);
      const x = scale * 12.3 * Math.sin(theta);
      const y = -scale * (Math.sin(elapsed * .58 + i) * .13 + Math.sin(i * 2.3) * 1.12);
      const alpha = Math.min(1, (depth + .22) / .9);
      holder.style.opacity = alpha * alpha * (3 - 2 * alpha);
      holder.style.zIndex = Math.round(100 + depth * 100);
      holder.style.transform = "translate(-50%, -50%) translate3d(" + x + "px," + y + "px,0) scale(" + scale * .025 + ")";
      holder.firstChild.style.pointerEvents = depth > .15 ? "auto" : "none";
    });
    const label = activeCard().title + " \u00b7 " + activeCard().price + " ↗";
    if (current.textContent !== label) current.textContent = label;
    if (!paused || target !== null) frame = requestAnimationFrame(render);
  }

  function schedule() {
    if (!visible || mode !== "orbit" || document.hidden || modal.open) {
      cancelAnimationFrame(frame);
      frame = 0;
      drag = null;
    } else if (!frame) {
      lastTime = performance.now();
      frame = requestAnimationFrame(render);
    }
  }

  // Capture only horizontal drags so taps and vertical page scrolling still work.
  stage.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    target = null;
    drag = { id: event.pointerId, x: event.clientX, from: position, moved: false };
  };
  stage.onpointermove = event => {
    if (drag?.id !== event.pointerId) return;
    const delta = drag.x - event.clientX;
    if (!drag.moved) {
      if (Math.abs(delta) < 6) return;
      stage.setPointerCapture(event.pointerId);
      drag.moved = true;
    }
    position = drag.from + delta / Math.min(width / 3, 205);
    schedule();
  };
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    if (drag.moved) target = Math.round(position);
    drag = null;
    resumeAt = performance.now() + 1200;
    schedule();
  }
  stage.onpointerup = stage.onpointercancel = release;
  stage.onlostpointercapture = event => { if (event.target === stage) release(event); };
  stage.onpointerleave = event => { if (!drag?.moved) release(event); };

  function step(direction) {
    target = (target ?? Math.round(position)) + direction;
    resumeAt = performance.now() + 1800;
    schedule();
  }
  find(".previous").onclick = () => step(-1);
  find(".next").onclick = () => step(1);
  rotation.onclick = () => {
    paused = !paused;
    rotation.setAttribute("aria-label", paused ? "Resume rotation" : "Pause rotation");
    rotation.querySelector("use").setAttribute("href", paused ? "#play" : "#pause");
    current.setAttribute("aria-live", paused ? "polite" : "off");
    resumeAt = 0;
    schedule();
  };
  function changeZoom(amount) {
    zoom += amount;
    find("#zoom-in").disabled = zoom >= 2;
    find("#zoom-out").disabled = zoom <= -2;
    schedule();
  }
  find("#zoom-in").onclick = () => changeZoom(1);
  find("#zoom-out").onclick = () => changeZoom(-1);
  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("resize", schedule);
  reduced.addEventListener("change", () => setMode(mode === "saved" ? mode : reduced.matches ? "grid" : "orbit"));
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    }).observe(root);
  } else visible = true;
  setMode(reduced.matches ? "grid" : "orbit");
})();
