const embers = document.querySelector("#studio-intro[open] .intro-embers");
if (embers) {
  const count = Math.min(95, Math.round(innerWidth / 12) + 24);
  const sparks = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const spark = document.createElement("i");
    const size = 1 + Math.random() ** 3 * 3;
    spark.style.left = Math.random() * 100 + "%";
    spark.style.top = 45 + Math.random() * 63 + "%";
    spark.style.width = size + "px";
    spark.style.setProperty("--rise", -(15 + Math.random() * 58) + "vh");
    spark.style.setProperty("--drift", (Math.random() - .5) * 26 + "vw");
    spark.style.animationDelay = (Math.random() * 1.8 - .85) + "s";
    sparks.append(spark);
  }
  embers.append(sparks);
}

const menu = document.querySelector(".menu");
const navigation = document.querySelector("#navigation");
const compactLayout = matchMedia("(max-width: 850px)");

function setMenu(open) {
  navigation.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") === "false"));
document.addEventListener("click", (event) => {
  if (navigation.classList.contains("open") && !menu.contains(event.target)) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menu.focus();
  }
});
compactLayout.addEventListener("change", () => setMenu(false));

const heroImages = [...document.querySelectorAll(".hero-image")];
const slideCaption = document.querySelector("#slide-caption");
const thumbnails = [...document.querySelectorAll(".thumbs button")];
let currentSlide = 0;

function changeSlide(direction) {
  heroImages[currentSlide].setAttribute("aria-hidden", "true");
  heroImages[currentSlide].classList.remove("is-current");
  currentSlide = (currentSlide + direction + heroImages.length) % heroImages.length;
  heroImages[currentSlide].classList.add("is-current");
  heroImages[currentSlide].setAttribute("aria-hidden", "false");
  slideCaption.textContent = "0" + (currentSlide + 1);
  thumbnails.forEach((button, i) => button.setAttribute("aria-pressed", String(i === currentSlide)));
  document.querySelector(".timeline").style.setProperty("--slide", (currentSlide + 1) / heroImages.length);
}

document.querySelector(".previous").addEventListener("click", () => changeSlide(-1));
document.querySelector(".next").addEventListener("click", () => changeSlide(1));

thumbnails.forEach((button, index) => button.addEventListener("click", () => changeSlide(index - currentSlide)));

const eventTypes = {
  wedding: {
    title: "Weddings & receptions",
    description: "Give each ceremony its own setting, then turn the mandap into a reception stage while guests move to dinner.",
    services: [
      "Mandap styling, floral backdrops and guest welcome displays",
      "Entrance lighting, couple slideshows and live camera feeds",
      "Sound, entertainment cues and on-the-day coordination"
    ],
    programme: ["Family welcome", "Wedding rituals", "Portraits & lunch", "Evening reception"],
    image: "led", alt: "Wedding reception stage with LED backdrop"
  },
  engagement: {
    title: "Engagements & pre-wedding shoots",
    description: "Pair a family ceremony with a relaxed outdoor shoot. Agree on a location and a portrait list before guests arrive.",
    services: [
      "Ring trays, floral styling and a personalised backdrop",
      "Close-up photography of the exchange and blessings",
      "Couple portraits and a save-the-date film"
    ],
    programme: ["Family introductions", "Ring exchange", "Group portraits", "Sunset shoot"],
    image: "hills", alt: "A couple posing in the hills at golden hour"
  },
  family: {
    title: "Birthdays & family milestones",
    description: "Plan a naming ceremony, first birthday or anniversary with time for grandparents, visiting relatives and a family portrait.",
    services: [
      "Themed welcome boards and table displays",
      "A family slideshow with messages from loved ones",
      "Portraits, keepsake prints and return gifts"
    ],
    programme: ["Guest portraits", "Family film", "Cake & speeches", "Dinner together"],
    image: "frames", alt: "Framed family portraits and wedding photographs"
  },
  corporate: {
    title: "Corporate events & launches",
    description: "Build the programme around your speakers, brand and audience, from arrival to closing remarks.",
    services: [
      "LED walls for brand visuals, presentations and product reveals",
      "Microphones, PA and audio support for panels and speakers",
      "Stage cues, media playback and event photography or video"
    ],
    programme: ["Registration", "Keynote address", "Product reveal", "Networking"],
    image: "corporate", alt: "Conference stage with a wide LED screen"
  },
  social: {
    title: "Social & cultural events",
    description: "Bring school annual days, music nights, dance recitals and community festivals to the stage.",
    services: [
      "Themed décor, photo backdrops, signage and lighting",
      "Stage, sound and playback for performances or presentations",
      "Guest coordination, portraits and film coverage"
    ],
    programme: ["Sound check", "Welcome address", "Performances", "Awards & finale"],
    image: "concert", alt: "Concert audience under colourful stage lights"
  }
};

const eventControls = document.querySelector(".event-tabs");
const eventPanel = document.querySelector("#event-panel");
const eventTitle = eventPanel.querySelector("h3");
let currentEvent = "wedding";

function renderList(list, entries) {
  list.replaceChildren(...entries.map(text => {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }));
}

const programme = document.querySelector("#programme-list");
renderList(programme, eventTypes[currentEvent].programme);

eventControls.addEventListener("click", (event) => {
  const trigger = event.target.closest("button[data-event]");
  if (!trigger || trigger.dataset.event === currentEvent) return;

  eventControls.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
  trigger.setAttribute("aria-pressed", "true");
  currentEvent = trigger.dataset.event;
  const selectedEvent = eventTypes[currentEvent];
  eventTitle.textContent = selectedEvent.title;
  eventPanel.querySelector(".event-copy > p").textContent = selectedEvent.description;
  const image = eventPanel.querySelector("img");
  image.src = "assets/" + selectedEvent.image + ".webp";
  image.alt = selectedEvent.alt;
  renderList(eventPanel.querySelector("ul"), selectedEvent.services);
  renderList(programme, selectedEvent.programme);
  eventPanel.classList.remove("changed");
  requestAnimationFrame(() => requestAnimationFrame(() => eventPanel.classList.add("changed")));
});

const frameSection = document.querySelector("#frames");
const framePreview = document.querySelector("#frame-preview");
const previewLabel = document.querySelector("#preview-label");

function updateFrame() {
  const size = frameSection.querySelector('[name="frame-size"]:checked');
  const finish = frameSection.querySelector('[name="frame-finish"]:checked');
  const width = Number(size.dataset.width);
  const height = Number(size.dataset.height);
  const displayHeight = 126 + height * 5.4;
  const displayWidth = displayHeight * width / height;

  framePreview.style.setProperty("--frame-width", `min(${displayWidth}px, ${displayWidth / 4}cqw)`);
  framePreview.style.setProperty("--frame-height", `min(${displayHeight}px, ${displayHeight / 4}cqw)`);
  framePreview.dataset.finish = finish.value;
  previewLabel.textContent = size.nextElementSibling.textContent + " in · " + finish.nextElementSibling.textContent.trim();
}

frameSection.addEventListener("change", updateFrame);
updateFrame();

const form = document.querySelector("#inquiry");
const serviceChoice = form.elements.namedItem("service");
const enquiryContext = document.querySelector("#enquiry-context");
let enquiryDetail = "";

function setEnquiryDetail(value) {
  enquiryDetail = value;
  enquiryContext.textContent = value;
  enquiryContext.hidden = !value;
}

document.querySelectorAll("[data-enquiry]").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    serviceChoice.value = link.dataset.enquiry;
    bundle.hidden = true;
    if (link.id === "frame-enquiry") {
      setEnquiryDetail("Frame selection: " + previewLabel.textContent);
    } else if (link.dataset.enquiry === "portraits") {
      const session = document.querySelector('.session-choices [aria-pressed="true"]');
      setEnquiryDetail("Session: " + session.textContent);
    } else if (eventPanel.contains(link)) {
      setEnquiryDetail("Event type: " + eventTitle.textContent);
    } else {
      setEnquiryDetail("");
    }
  });
});

const bundle = form.querySelector(".bundle");
window.addEventListener("invitation-choice", event => {
  serviceChoice.value = "invitations";
  bundle.hidden = true;
  setEnquiryDetail("Invitation design: " + event.detail);
  requestAnimationFrame(() => {
    location.hash = "contact";
    form.elements.namedItem("name").focus({ preventScroll: true });
  });
});
serviceChoice.addEventListener("change", () => {
  bundle.hidden = serviceChoice.value !== "multiple";
  setEnquiryDetail("");
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const fields = new FormData(form);
  const lines = [
    "Hello Aaradhana, I’d like to enquire about your services.",
    "Name: " + fields.get("name").trim(),
    "Service: " + serviceChoice.selectedOptions[0].textContent
  ];
  if (fields.get("date")) lines.push("Event date: " + fields.get("date"));
  if (fields.get("venue").trim()) lines.push("Venue: " + fields.get("venue").trim());
  if (fields.get("guests")) lines.push("Expected guests: " + fields.get("guests"));
  if (enquiryDetail) lines.push(enquiryDetail);
  const selected = [...bundle.querySelectorAll(":checked")].map(input => input.value);
  if (serviceChoice.value === "multiple" && selected.length) lines.push(selected.join(", "));
  if (fields.get("details").trim()) lines.push("Details: " + fields.get("details").trim());
  window.location.assign("https://wa.me/916385273364?text=" + encodeURIComponent(lines.join("\n")));
});


const upload = document.querySelector("#photo-file");
const resetPhoto = document.querySelector("#reset-photo");
const previewPhoto = framePreview.querySelector("img");
const fileNote = document.querySelector("#file-note");
const defaultNote = fileNote.textContent;
const defaultPhoto = previewPhoto.src;
let localPhoto;

upload.addEventListener("change", async () => {
  const file = upload.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  const candidate = new Image();
  candidate.src = url;
  try {
    await candidate.decode();
    if (upload.files[0] !== file) {
      URL.revokeObjectURL(url);
      return;
    }
    if (localPhoto) URL.revokeObjectURL(localPhoto);
    localPhoto = url;
    previewPhoto.src = url;
    framePreview.classList.add("custom");
    resetPhoto.hidden = false;
    fileNote.textContent = defaultNote;
  } catch {
    URL.revokeObjectURL(url);
    if (upload.files[0] === file) fileNote.textContent = "Choose a readable JPG, PNG or WebP image.";
  }
});

resetPhoto.addEventListener("click", () => {
  previewPhoto.src = defaultPhoto;
  framePreview.classList.remove("custom");
  upload.value = "";
  URL.revokeObjectURL(localPhoto);
  localPhoto = null;
  resetPhoto.hidden = true;
  fileNote.textContent = defaultNote;
});

const reel = document.querySelector("#reel");
const movie = reel.querySelector("video");
function playReel() {
  reel.showModal();
  movie.play().catch(() => { movie.controls = true; });
}
document.querySelector(".watch").addEventListener("click", playReel);
document.querySelector("#screening").addEventListener("click", playReel);
reel.addEventListener("close", () => {
  movie.pause();
  movie.currentTime = 0;
});

const gallery = document.querySelector(".gallery");
const track = gallery.querySelector(".gallery-track");
const prints = [...track.querySelectorAll(".print")];
const viewer = document.querySelector("#viewer");
let activePrint = 0;

function viewPrint(index) {
  activePrint = (index + prints.length) % prints.length;
  const item = prints[activePrint];
  const original = item.querySelector("img");
  const image = viewer.querySelector("img");
  image.src = original.src;
  image.alt = original.alt;
  viewer.querySelector("span").textContent = item.querySelector("span").textContent;
  if (!viewer.open) viewer.showModal();
}

prints.forEach((button, index) => button.addEventListener("click", () => viewPrint(index)));
viewer.querySelector(".previous").addEventListener("click", () => viewPrint(activePrint - 1));
viewer.querySelector(".next").addEventListener("click", () => viewPrint(activePrint + 1));
viewer.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") viewPrint(activePrint - 1);
  if (event.key === "ArrowRight") viewPrint(activePrint + 1);
});
document.querySelectorAll("#reel, #viewer").forEach(dialog => {
  dialog.querySelector(".close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
});

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const header = document.querySelector(".site-header");
const progressBar = document.querySelector(".page-progress");
const hero = document.querySelector(".hero");
const serviceGrid = document.querySelector(".service-grid");
const parallaxScenes = [...document.querySelectorAll("[data-parallax]")];
const chapters = [...document.querySelectorAll(".equipment-chapters article")];
const chapterImages = [...document.querySelectorAll(".equipment-images img")];
const menuLinks = [...navigation.querySelectorAll("a")].map(link => ({
  link, section: document.querySelector(link.hash)
}));
let currentLink;
let scrollFrame;
let distance = 0;

function clamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

function measureGallery() {
  const pin = !reducedMotion.matches && !compactLayout.matches && innerHeight >= 680;
  gallery.classList.toggle("scrolling", pin);
  distance = pin ? Math.max(0, track.offsetWidth - gallery.clientWidth) : 0;
  gallery.style.setProperty("--distance", distance + "px");
  if (pin) track.parentElement.scrollLeft = 0;
  queueScrollUpdate();
}

// Tabbing through a pinned strip should bring each focused print into view.
track.addEventListener("focusin", event => {
  if (!distance || !event.target.matches(":focus-visible")) return;
  const offset = event.target.offsetLeft - prints[0].offsetLeft;
  window.scrollTo({ top: gallery.offsetTop + clamp(offset, 0, distance), behavior: "instant" });
});

function updateGallery() {
  if (!distance) return;
  const scroll = clamp(-gallery.getBoundingClientRect().top, 0, distance);
  const progress = scroll / distance;
  gallery.style.setProperty("--pan", -scroll + "px");
  gallery.style.setProperty("--read", (scroll + gallery.clientWidth) / track.offsetWidth);
  gallery.style.setProperty("--drift", (progress - .5) * 10 + "%");
}

function updateChapters() {
  if (compactLayout.matches) return;
  chapters.forEach((chapter, index) => {
    const top = chapter.getBoundingClientRect().top / innerHeight;
    const reveal = reducedMotion.matches ? Number(top < .5) : clamp((.73 - top) / .46);
    const image = chapterImages[index];
    image.style.setProperty("--cut", (1 - reveal) * 100 + "%");
    image.style.setProperty("--scale", 1 + clamp(top + .24) * .1);
  });
}

// Measure progress relative to the centre of the viewport for each layer.
function scenePosition(element) {
  const rect = element.getBoundingClientRect();
  return clamp((innerHeight - rect.top) / (innerHeight + rect.height)) * 2 - 1;
}

function updateLayers() {
  const shift = clamp(window.scrollY, 0, hero.offsetHeight);
  hero.style.setProperty("--hero-shift", shift * .35 + "px");
  hero.style.setProperty("--copy-shift", shift * .12 + "px");
  serviceGrid.style.setProperty("--offset", -scenePosition(serviceGrid) * 72 + "px");
  eventPanel.style.setProperty("--event-pan", scenePosition(eventPanel) * 7 + "%");
  framePreview.style.setProperty("--tilt", Math.min(0, scenePosition(frameSection) + .16) * 11 + "deg");
  parallaxScenes.forEach(scene => {
    const position = scenePosition(scene);
    const wide = scene.classList.contains("aerial");
    const travel = scene.clientHeight * (wide ? .21 : .12);
    scene.style.setProperty("--parallax-y", position * travel + "px");
    if (wide) scene.style.setProperty("--float", -position * 46 + "px");
  });
}

function updateScroll() {
  scrollFrame = undefined;
  const range = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const active = menuLinks.filter(({section}) => section.getBoundingClientRect().top < innerHeight * .36).pop()?.link;
  if (active !== currentLink) {
    currentLink?.removeAttribute("aria-current");
    active?.setAttribute("aria-current", "location");
    currentLink = active;
  }
  header.classList.toggle("solid", scrollY > 48);
  progressBar.style.setProperty("--progress", clamp(scrollY / range));
  scrubFilm();
  updateGallery();
  updateChapters();
  if (!reducedMotion.matches) updateLayers();
}

function queueScrollUpdate() {
  if (scrollFrame === undefined) scrollFrame = requestAnimationFrame(updateScroll);
}

window.addEventListener("scroll", queueScrollUpdate, { passive: true });
window.addEventListener("resize", measureGallery);
window.addEventListener("load", measureGallery);
reducedMotion.addEventListener("change", measureGallery);
measureGallery();

if ("IntersectionObserver" in window && !reducedMotion.matches) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({target, isIntersecting}) => {
      if (!isIntersecting) return;
      target.classList.add("revealed");
      observer.unobserve(target);
    });
  }, { threshold: .06 });
  document.documentElement.classList.add("motion");
  document.querySelectorAll("[data-reveal]").forEach(element => observer.observe(element));
}


// Load the 3D gallery only as the visitor approaches it.
const glass = document.querySelector("#glass");
// A browser opened directly from disk needs data URLs for WebGL and downloads.
const previewReady = location.protocol === "file:" ? loadScript("assets/local-preview.js") : Promise.resolve();

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
}
const film = document.querySelector("#film");
const filmVideo = film.querySelector("video");
const filmCaption = film.querySelector("#scene-label");
const cinematic = matchMedia("(min-width: 851px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)");
let filmNearby = false;

function prepareFilm() {
  if (filmNearby && cinematic.matches && !filmVideo.src) {
    filmVideo.src = movie.getAttribute("src");
    filmVideo.preload = "auto";
    filmVideo.load();
  }
  queueScrollUpdate();
}

function loadFeature(target) {
  if (target === glass) {
    Promise.allSettled([previewReady, loadScript("vendor/three.min.js")])
      .then(() => loadScript("glass-gallery.js"));
  } else {
    filmNearby = true;
    prepareFilm();
  }
}

if ("IntersectionObserver" in window) {
  const nearby = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      nearby.unobserve(entry.target);
      loadFeature(entry.target);
    }
  }, { rootMargin: "650px" });
  nearby.observe(glass);
  nearby.observe(film);
} else {
  loadFeature(glass);
  loadFeature(film);
}

// Only one seek can be in flight. When it finishes, seek to the newest scroll position.
const scenes = [
  [0, "A morning in the hills"],
  [2.75, "Bridal preparations"],
  [5.25, "A shower of petals"],
  [7.75, "The ceremony"],
  [10.25, "Just married"],
  [12.75, "The venue at dusk"],
  [15.25, "The reception"],
  [17.75, "The first dance"],
  [20.25, "A moment together"]
];

function scrubFilm() {
  if (!cinematic.matches || !filmNearby || filmVideo.error || filmVideo.readyState < 1) return;
  const bounds = film.getBoundingClientRect();
  if (bounds.bottom < 0 || bounds.top > innerHeight) return;
  const progress = clamp(-bounds.top / Math.max(1, bounds.height - innerHeight));
  const seconds = progress * (filmVideo.duration - .05);
  film.style.setProperty("--played", progress);
  if (!filmVideo.seeking && Math.abs(filmVideo.currentTime - seconds) > .055) {
    filmVideo.currentTime = seconds;
  }
  const scene = scenes.findLast(([time]) => seconds >= time);
  if (scene && filmCaption.textContent !== scene[1]) filmCaption.textContent = scene[1];
}

filmVideo.addEventListener("loadedmetadata", queueScrollUpdate);
filmVideo.addEventListener("seeked", queueScrollUpdate);
filmVideo.addEventListener("error", () => film.classList.add("poster-only"));
cinematic.addEventListener("change", prepareFilm);

const sessionOptions = document.querySelector(".session-choices");
const sessionResult = document.querySelector("#session-result");
const sessionPhoto = document.querySelector(".sessions img");
const sessions = [
  {
    file: "family",
    alt: sessionPhoto.alt,
    copy: sessionResult.firstElementChild.textContent,
    tip: sessionResult.lastElementChild.textContent
  },
  {
    file: "birthday",
    alt: "Peach balloon arch and birthday cake in a garden",
    copy: "Begin with a portrait before guests arrive, then capture the cake, family blessings and first birthday hugs. Match the backdrop to a favourite colour or theme.",
    tip: "Plan portraits around your child’s usual nap time."
  },
  {
    file: "portrait",
    alt: "A woman in teal photographed in warm side light",
    copy: "Create a personal portfolio, update a professional headshot or celebrate a milestone. Try a classic studio portrait alongside a relaxed editorial look.",
    tip: "Bring a second outfit and a reference for the lighting you like."
  }
];

[...sessionOptions.children].forEach((button, index) => {
  button.addEventListener("click", () => {
    const choice = sessions[index];
    sessionOptions.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
    button.setAttribute("aria-pressed", "true");
    sessionPhoto.src = "assets/" + choice.file + ".webp";
    sessionPhoto.alt = choice.alt;
    sessionResult.firstElementChild.textContent = choice.copy;
    sessionResult.lastElementChild.textContent = choice.tip;
    if (!reducedMotion.matches) sessionPhoto.animate([{opacity: .2}, {opacity: 1}], {duration: 460});
  });
});

const spreads = [
  ["The linen album", "album"],
  ["Getting ready", "photography", "haldi"],
  ["Exchanging vows", "ritual", "wedding-hero"],
  ["Evening celebrations", "led", "dance"]
];
const book = document.querySelector(".album-view");
const pages = book.querySelector("figure");
let spread = 0;
function turnPage(step) {
  spread = (spread + step + spreads.length) % spreads.length;
  const [title, ...files] = spreads[spread];
  const photos = files.map(file => {
    const image = new Image();
    image.src = "assets/" + file + ".webp";
    image.alt = title;
    return image;
  });
  pages.classList.toggle("spread", photos.length > 1);
  pages.replaceChildren(...photos);
  book.querySelector("[aria-live]").textContent = title;
  if (!reducedMotion.matches) {
    const leaf = step > 0 ? pages.lastChild : pages.firstChild;
    leaf.style.transformOrigin = step > 0 ? "left" : "right";
    leaf.animate([{ transform: "rotateY(" + (-72 * step) + "deg)", opacity: .3 },
      { transform: "rotateY(0)", opacity: 1 }], { duration: 620, easing: "cubic-bezier(.22,.68,.23,1)" });
  }
}
book.querySelector(".next").addEventListener("click", () => turnPage(1));
book.querySelector(".previous").addEventListener("click", () => turnPage(-1));

document.querySelectorAll("[data-plan]").forEach(link => {
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const keys = link.dataset.plan.split(" ");
    serviceChoice.value = keys.length > 1 ? "multiple" : keys[0];
    bundle.hidden = keys.length === 1;
    for (const option of bundle.querySelectorAll("input")) {
      option.checked = keys.includes(option.dataset.key);
    }
    setEnquiryDetail("Coverage: " + link.closest("article").querySelector("h3").textContent);
  });
});

