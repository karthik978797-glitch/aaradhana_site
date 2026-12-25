(async () => {
  const cacheKey = "aaradhana.published.1";
  let changes = {};
  const preview = window.parent !== window && location.search === "?studio-preview";
  const bindings=Studio.bind(document,window.studioData);
  function update(snapshot) {
    const sections=bindings.apply(snapshot);
    if(sections.length) window.dispatchEvent(new CustomEvent("studio-change",{detail:sections}));
  }
  if (preview) {
    let ready;
    const initial=new Promise(resolve=>{ready=resolve;});
    window.addEventListener("message",event=>{
      if(event.origin!==location.origin || event.source!==parent || event.data?.type!=="studio-preview") return;
      document.body.toggleAttribute("data-edit-labels",Boolean(event.data.editLabels));
      update(event.data.changes);
      const section=event.data.section;
      if(section!==document.body.dataset.previewSection) {
        document.body.dataset.previewSection=section;
        const target=document.getElementById(section);
        document.querySelectorAll("dialog[open]").forEach(dialog=>dialog.close());
        if(target?.tagName==="DIALOG") {
          if(section==="studio-intro") {
            const logo=target.querySelector("img");logo.src=logo.dataset.introSrc;
            target.classList.add("title-loaded");
          }
          target.showModal();
        } else {
          document.querySelectorAll("main > section").forEach(item=>item.removeAttribute("data-preview-visible"));
          const previewTarget=target || document.getElementById("home");
          previewTarget?.setAttribute("data-preview-visible","");
          history.replaceState(null,"","#"+(previewTarget?.id || "home"));
          previewTarget.scrollIntoView({behavior:"instant"});
        }
      }
      if(Number.isInteger(event.data.slide)) {
        document.querySelector(".hero-media").dataset.active=String(event.data.slide);
        window.dispatchEvent(new CustomEvent("studio-slide",{detail:event.data.slide}));
      }
      const field=event.data.field;
      if(field) {
        const node=field==="members"?document.querySelector("#team .team-grid article, #team .team-grid, #team"):bindings.target(section,field);
        const target=document.getElementById(section);
        if(node && node!==target && node.getClientRects().length && !node.closest("dialog:not([open])")) {
          const rect=node.getBoundingClientRect();
          if(rect.bottom<50 || rect.top>innerHeight-25) node.scrollIntoView({block:"center",behavior:"instant"});
        }
        if(field.startsWith("item_")) window.dispatchEvent(new CustomEvent("studio-focus",{detail:{section,field}}));
      }
      ready();
    });
    enableTextEditor(bindings);
    // Keep the draft in the editor when a preview control points off site.
    document.addEventListener("click",event=>{
      const link=event.target.closest("a[href]");
      if(link && !link.getAttribute("href").startsWith("#")) event.preventDefault();
    });
    document.addEventListener("submit",event=>{if(!event.target.closest(".preview-text-editor")){event.preventDefault();event.stopImmediatePropagation();}},true);
    parent.postMessage({type:"studio-ready"},location.origin);
    await initial;
  } else if (location.protocol!=="file:") {
    try {changes=JSON.parse(localStorage.getItem(cacheKey)) || {};} catch {}
    update(changes);
    let ready;
    const initial=new Promise(resolve=>{ready=resolve;});
    const stop=Studio.watch(snapshot=>{
      update(snapshot);
      try {localStorage.setItem(cacheKey,JSON.stringify(snapshot));} catch {}
      ready();
    });
    window.addEventListener("pagehide",event=>{if(!event.persisted) stop();});
    await Promise.race([initial,new Promise(resolve=>setTimeout(resolve,1600))]);
  }
  const first = studioData.glass[0];
  const still=document.querySelector(".hgg-still img");
  still.src=first.src; still.alt=first.alt;
  document.querySelector(".hgg-controls [aria-live]").textContent=first.alt;
  const album=document.querySelector(".album-view");
  album.querySelector("figure img").src=studioData.albums[0][1];
  album.querySelector("[aria-live]").textContent=studioData.albums[0][0];
  const scripts=preview?["site.js","invitations.js"]:["intro.js","site.js","invitations.js"];
  try {
    await Promise.all(scripts.map(src=>new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src=src; script.async=false; script.onload=resolve; script.onerror=reject;
      document.head.append(script);
    })));
    if (preview) requestAnimationFrame(()=>{
      const target=document.getElementById(document.body.dataset.previewSection);
      if(target && target.tagName!=="DIALOG") target.scrollIntoView({behavior:"instant"});
      parent.postMessage({type:"studio-rendered"},location.origin);
    });
  } catch {
    if (preview) parent.postMessage({type:"studio-error"},location.origin);
  } finally {
    document.documentElement.classList.remove("site-loading");
  }
})();

function enableTextEditor(bindings) {
  const dialog=document.createElement("dialog");
  dialog.className="preview-text-editor";
  const form=document.createElement("form");
  const label=document.createElement("label");label.textContent="Edit preview text";
  const input=document.createElement("textarea");input.maxLength=8000;label.append(input);
  const actions=document.createElement("div");
  const cancel=document.createElement("button");cancel.type="button";cancel.textContent="Cancel";cancel.onclick=()=>dialog.close();
  const apply=document.createElement("button");apply.textContent="Apply to draft";
  actions.append(cancel,apply);form.append(label,actions);dialog.append(form);document.body.append(dialog);
  let active;
  function locate(event) {
    const el=event.target;
    if(!(el instanceof Element) || el.closest(".preview-text-editor, input,textarea,select,svg")) return;
    const pos=document.caretPositionFromPoint?.(event.clientX,event.clientY);
    const node=pos?.offsetNode || document.caretRangeFromPoint?.(event.clientX,event.clientY)?.startContainer;
    const bound=bindings.textAt(el,node);
    if(bound) {
      const slide=Number(document.querySelector(".hero-media").dataset.active);
      return {section:bound.section,key:bound.prop && slide>0?"slide_"+(slide+1)+"_"+bound.prop:bound.key,value:bound.node.data.trim()};
    }
    const eventType=document.querySelector(".event-tabs [aria-pressed=true]")?.dataset.event;
    const session=[...document.querySelectorAll(".session-choices button")].findIndex(b=>b.getAttribute("aria-pressed")==="true");
    let key,section;
    if(el.closest("#event-panel, #programme-list")) {
      section="events";
      if(el.matches("h3")) key="title";
      if(el.matches(".event-copy > p")) key="description";
      if(el.matches("li")) key=(el.closest("#programme-list")?"programme":"services")+"_"+[...el.parentElement.children].indexOf(el);
      if(key) key="item_"+eventType+"_"+key;
    } else if(el.matches("#session-result p")) {
      section="sessions";key="item_"+session+"_"+(el===el.parentElement.firstElementChild?"copy":"tip");
    }
    if(key) return {key,section,value:el.textContent.trim()};
  }
  function open(event) {
    if(dialog.open) return;
    const target=locate(event);
    if(!target) return;
    event.preventDefault();active=target;
    input.value=target.value;dialog.showModal();input.focus();input.select();
  }
  form.onsubmit=event=>{
    event.preventDefault();
    parent.postMessage({type:"studio-text",...active,value:input.value},location.origin);dialog.close();
  };
  document.addEventListener("click",event=>{
    if(!document.body.hasAttribute("data-edit-labels") || !event.target.closest("button,a,summary,label") || !locate(event)) return;
    event.preventDefault();event.stopImmediatePropagation();
  },true);
  document.addEventListener("dblclick",open);
  let tap;
  document.addEventListener("pointerup",event=>{
    if(event.pointerType!=="touch") return;
    if(tap && tap.el===event.target && performance.now()-tap.time<420){open(event);tap=null;}
    else tap={el:event.target,time:performance.now()};
  });
}
