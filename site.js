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
const pricingToggle = navigation.querySelector(".nav-pricing-toggle");
const pricingMenu = navigation.querySelector("#pricing-menu");
function setPricing(open) {
  if (!pricingToggle || !pricingMenu) return;
  pricingToggle.setAttribute("aria-expanded", String(open));
  pricingMenu.hidden = !open;
}
pricingToggle?.addEventListener("click", event => {
  event.stopPropagation();
  setPricing(pricingToggle.getAttribute("aria-expanded") !== "true");
});
document.addEventListener("click", (event) => {
  if (navigation.classList.contains("open") && !menu.contains(event.target) && !navigation.contains(event.target)) setMenu(false);
  if (pricingMenu && !pricingMenu.hidden && !event.target.closest(".nav-pricing")) setPricing(false);
  if (event.target.closest("#navigation a")) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (pricingMenu && !pricingMenu.hidden) {
    setPricing(false);
    pricingToggle.focus();
    return;
  }
  if (menu.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menu.focus();
  }
});
compactLayout.addEventListener("change", () => { setMenu(false); setPricing(false); });

const slideMedia=document.querySelector(".hero-media");
const slideThumbs=document.querySelector(".thumbs");
const slideCaption=document.querySelector("#slide-caption");
let currentSlide=0;
function showSlide(index=currentSlide) {
  const count=Number(studioData.heroCount) || 3;
  currentSlide=Math.max(0,Math.min(count-1,index));
  const slides=studioData.heroSlides;
  for(let i=0;i<5;i++) {
    let photo=slideMedia.children[i], thumb=slideThumbs.children[i];
    if(i>=count && !photo) continue;
    if(!photo) {
      photo=document.createElement("img");photo.className="hero-image";slideMedia.append(photo);
      thumb=document.createElement("button");thumb.type="button";thumb.append(new Image());slideThumbs.append(thumb);
    }
    photo.hidden=thumb.hidden=i>=count;
    if(photo.hidden) continue;
    const slide=slides[i], selected=i===currentSlide;
    if(photo.getAttribute("src")!==slide.image) photo.src=slide.image;
    photo.alt=slide.alt;
    if(thumb.firstElementChild.getAttribute("src")!==slide.image) thumb.firstElementChild.src=slide.image;
    thumb.firstElementChild.alt="";
    thumb.setAttribute("aria-label",slide.alt || "Photo "+(i+1));
    thumb.setAttribute("aria-pressed",String(selected));
    photo.classList.toggle("is-current",selected);photo.setAttribute("aria-hidden",String(!selected));
  }
  for(const [prop,[selector]] of Object.entries(Studio.slideText)) {
    const node=document.querySelector(selector).firstChild;
    node.data=slides[currentSlide][prop] || slides[0][prop];
  }
  slideMedia.dataset.active=String(currentSlide);
  slideCaption.textContent=String(currentSlide+1).padStart(2,"0");
  slideCaption.parentElement.lastElementChild.textContent=String(count).padStart(2,"0");
  document.querySelector(".timeline").style.setProperty("--slide",(currentSlide+1)/count);
}
function changeSlide(direction) {
  const count=Number(studioData.heroCount);
  showSlide((currentSlide+direction+count)%count);
}
document.querySelector(".hero-gallery .previous").onclick=()=>changeSlide(-1);
document.querySelector(".hero-gallery .next").onclick=()=>changeSlide(1);
slideThumbs.onclick=event=>{
  const thumb=event.target.closest("button");
  if(thumb) showSlide([...slideThumbs.children].indexOf(thumb));
};
showSlide(Number(slideMedia.dataset.active) || 0);
window.addEventListener("studio-change",({detail})=>{if(detail.includes("home")) showSlide();});
window.addEventListener("studio-slide",({detail})=>showSlide(detail));

const eventTypes = window.studioData.events;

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
renderEvent();

eventControls.addEventListener("click", (event) => {
  const trigger = event.target.closest("button[data-event]");
  if (!trigger || trigger.dataset.event === currentEvent) return;

  eventControls.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
  trigger.setAttribute("aria-pressed", "true");
  currentEvent = trigger.dataset.event;
  renderEvent();
});

function renderEvent() {
  const selectedEvent = eventTypes[currentEvent];
  eventTitle.textContent = selectedEvent.title;
  eventPanel.querySelector(".event-copy > p").textContent = selectedEvent.description;
  const image = eventPanel.querySelector("img");
  image.src = selectedEvent.image;
  image.alt = selectedEvent.alt;
  renderList(eventPanel.querySelector("ul"), selectedEvent.services);
  renderList(programme, selectedEvent.programme);
  eventPanel.classList.remove("changed");
  requestAnimationFrame(() => requestAnimationFrame(() => eventPanel.classList.add("changed")));
}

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
  const destination = new URL(document.getElementById("whatsapp").href);
  destination.searchParams.set("text", lines.join("\n"));
  window.location.assign(destination.href);
});


const upload = document.querySelector("#photo-file");
const resetPhoto = document.querySelector("#reset-photo");
const previewPhoto = framePreview.querySelector("img");
const fileNote = document.querySelector("#file-note");
const defaultNote = fileNote.textContent;
let defaultPhoto = previewPhoto.src;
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
document.querySelectorAll("#viewer").forEach(dialog => {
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
  link, section: document.getElementById(link.hash.slice(1))
})).filter(item => item.section);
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
  const shift = clamp(window.scrollY-hero.offsetTop, 0, hero.offsetHeight);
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
  let active, nearest=-Infinity;
  for(const {link,section} of menuLinks) {
    if (section.hidden || link.hidden) continue;
    const top=section.getBoundingClientRect().top;
    if(top<innerHeight*.36 && top>nearest) {active=link;nearest=top;}
  }
  if (active !== currentLink) {
    currentLink?.removeAttribute("aria-current");
    active?.setAttribute("aria-current", "location");
    currentLink = active;
  }
  header.classList.toggle("solid", scrollY > 48);
  progressBar.style.setProperty("--progress", clamp(scrollY / range));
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
function loadGlass() {
  Promise.allSettled([previewReady, loadScript("vendor/three.min.js")])
    .then(() => loadScript("glass-gallery.js"));
}

if ("IntersectionObserver" in window) {
  const nearby = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      nearby.unobserve(entry.target);
      loadGlass();
    }
  }, { rootMargin: "650px" });
  nearby.observe(glass);
} else {
  loadGlass();
}

const sessionOptions = document.querySelector(".session-choices");
const sessionResult = document.querySelector("#session-result");
const sessionPhoto = document.querySelector(".sessions img");
const sessions = window.studioData.sessions;

sessionPhoto.src = sessions[0].file;
sessionPhoto.alt = sessions[0].alt;
sessionResult.firstElementChild.textContent = sessions[0].copy;
sessionResult.lastElementChild.textContent = sessions[0].tip;

[...sessionOptions.children].forEach((button, index) => {
  button.addEventListener("click", () => {
    const choice = sessions[index];
    sessionOptions.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
    button.setAttribute("aria-pressed", "true");
    sessionPhoto.src = choice.file;
    sessionPhoto.alt = choice.alt;
    sessionResult.firstElementChild.textContent = choice.copy;
    sessionResult.lastElementChild.textContent = choice.tip;
    if (!reducedMotion.matches) sessionPhoto.animate([{opacity: .2}, {opacity: 1}], {duration: 460});
  });
});

const spreads = window.studioData.albums;
const book = document.querySelector(".album-view");
const pages = book.querySelector("figure");
let spread = 0;
function turnPage(step) {
  spread = (spread + step + spreads.length) % spreads.length;
  const [title, ...files] = spreads[spread];
  const photos = files.map(file => {
    const image = new Image();
    image.src = file;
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


function syncTeamNav() {
  const team=document.getElementById("team");
  const link=navigation.querySelector('a[href="#team"]');
  if (link) link.hidden=Boolean(team?.hidden);
}
function syncSectionNav() {
  for (const link of document.querySelectorAll('a[href^="#"]')) {
    const target=document.getElementById(link.hash.slice(1));
    if (target?.matches("main > section")) link.hidden=target.hidden;
  }
  syncTeamNav();
}
syncSectionNav();

const teamSection=document.getElementById("team");
const teamMarquee=teamSection?.querySelector(".team-marquee");
const teamViewport=teamSection?.querySelector(".team-viewport");
const teamGrid=teamSection?.querySelector(".team-grid");
const teamPause=teamSection?.querySelector(".team-pause");
let teamOffset=0, teamLoop=0, teamPaused=false, teamHover=false, teamDrag=null, teamFrame=0, teamStamp=0;

function teamCards() {
  return [...(teamGrid?.querySelectorAll(".team-card:not([data-clone])") || [])];
}
function measureTeamLoop() {
  const cards=[...teamGrid.children];
  const originals=teamCards().length;
  if (!originals || cards.length<=originals) { teamLoop=0; return; }
  teamLoop=cards[originals].offsetLeft-cards[0].offsetLeft;
}
function renderTeamOffset() {
  if (!teamGrid) return;
  if (teamLoop) {
    teamOffset=((teamOffset%teamLoop)+teamLoop)%teamLoop;
    teamGrid.style.transform=`translate3d(${-teamOffset}px,0,0)`;
  } else teamGrid.style.transform="";
}
function stopTeamMarquee() {
  cancelAnimationFrame(teamFrame);
  teamFrame=0;
  teamStamp=0;
}
function tickTeamMarquee(stamp) {
  if (!teamFrame) return;
  const delta=teamStamp?Math.min(40,stamp-teamStamp):16;
  teamStamp=stamp;
  if (!teamPaused && !teamHover && !teamDrag && teamLoop) {
    teamOffset+=delta*0.045;
    renderTeamOffset();
  }
  teamFrame=requestAnimationFrame(tickTeamMarquee);
}
function startTeamMarquee() {
  if (reducedMotion.matches || !teamLoop || teamFrame) return;
  teamFrame=requestAnimationFrame(tickTeamMarquee);
}
function setupTeamMarquee() {
  if (!teamGrid || !teamViewport || !teamMarquee) return;
  stopTeamMarquee();
  teamGrid.querySelectorAll("[data-clone]").forEach(node=>node.remove());
  teamGrid.style.transform="";
  teamOffset=0;
  const originals=teamCards();
  const reduce=reducedMotion.matches;
  teamMarquee.classList.toggle("is-static", reduce);
  if (!originals.length) { teamLoop=0; return; }
  if (!reduce) {
    let guard=0;
    while (teamGrid.scrollWidth < teamViewport.clientWidth + 80 && guard<10) {
      for (const card of originals) {
        const clone=card.cloneNode(true);
        clone.dataset.clone="";
        clone.setAttribute("aria-hidden","true");
        teamGrid.append(clone);
      }
      guard++;
    }
    for (const card of [...teamGrid.children]) {
      const clone=card.cloneNode(true);
      clone.dataset.clone="";
      clone.setAttribute("aria-hidden","true");
      teamGrid.append(clone);
    }
  }
  measureTeamLoop();
  renderTeamOffset();
  startTeamMarquee();
}
function nudgeTeam(direction) {
  const card=teamCards()[0];
  if (!card) return;
  const step=card.getBoundingClientRect().width + 24;
  if (reducedMotion.matches || teamMarquee.classList.contains("is-static")) {
    teamViewport.scrollBy({left:direction*step,behavior:"smooth"});
    return;
  }
  teamOffset+=direction*step;
  renderTeamOffset();
}
if (teamMarquee) {
  teamPause?.addEventListener("click",()=>{
    teamPaused=!teamPaused;
    teamPause.textContent=teamPaused?"Play motion":"Pause motion";
  });
  teamMarquee.querySelector(".previous")?.addEventListener("click",()=>nudgeTeam(-1));
  teamMarquee.querySelector(".next")?.addEventListener("click",()=>nudgeTeam(1));
  teamMarquee.addEventListener("pointerenter",()=>{teamHover=true;});
  teamMarquee.addEventListener("pointerleave",()=>{teamHover=false;teamDrag=null;teamViewport.classList.remove("is-dragging");});
  teamViewport.addEventListener("pointerdown",event=>{
    if (reducedMotion.matches || event.button) return;
    teamDrag={x:event.clientX,offset:teamOffset};
    teamViewport.classList.add("is-dragging");
    teamViewport.setPointerCapture(event.pointerId);
  });
  teamViewport.addEventListener("pointermove",event=>{
    if (!teamDrag) return;
    teamOffset=teamDrag.offset-(event.clientX-teamDrag.x);
    renderTeamOffset();
  });
  const endDrag=()=>{teamDrag=null;teamViewport.classList.remove("is-dragging");};
  teamViewport.addEventListener("pointerup",endDrag);
  teamViewport.addEventListener("pointercancel",endDrag);
  reducedMotion.addEventListener("change",setupTeamMarquee);
  window.addEventListener("resize",()=>{
    measureTeamLoop();
    renderTeamOffset();
  });
  setupTeamMarquee();
}

window.addEventListener("studio-change", ({detail}) => {
  if (detail.includes("team") || detail.includes("header") || detail.includes("layout")) syncSectionNav();
  if (detail.includes("team")) setupTeamMarquee();
  if (detail.includes("layout")) measureGallery();
  if (detail.includes("events")) renderEvent();
  if (detail.includes("sessions")) sessionOptions.querySelector('[aria-pressed="true"]').click();
  if (detail.includes("albums")) turnPage(0);
  if (detail.includes("frames")) {
    if (!framePreview.classList.contains("custom")) defaultPhoto=previewPhoto.src;
    updateFrame();
  }
  if (detail.includes("gallery") && viewer.open) viewPrint(activePrint);
});

window.addEventListener("studio-focus",({detail:{section,field}})=>{
  const item=field.split("_")[1];
  if(section==="events") eventControls.querySelector('[data-event="'+CSS.escape(item)+'"]')?.click();
  if(section==="sessions") sessionOptions.children[Number(item)]?.click();
  if(section==="albums" && Number(item)!==spread) turnPage(Number(item)-spread);
});
