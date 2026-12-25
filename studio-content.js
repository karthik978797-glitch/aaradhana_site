/* Both the editor and the public page use this inventory of the original page. */
window.Studio = (() => {
  const database = "https://aaradhana-b8ce1-default-rtdb.firebaseio.com/siteContent";
  const account = "admin@aaradhanaevents.com";
  const uid = "8gqdoupAiGeHsaoazJcZOXADebi2";
  const names = {
    layout: "Page order", seo: "Search & sharing", "studio-intro": "Opening sequence", header: "Header & navigation",
    home: "Homepage hero", glass: "Glass gallery", services: "Services", designs: "Invitation catalogue",
    gallery: "Wedding gallery", instagram: "Instagram portfolio", photography: "Photography",
    film: "Wedding photo gallery", production: "Production equipment", venue: "Venue coverage", events: "Event planning",
    sessions: "Portrait sessions", frames: "Frame studio", albums: "Wedding albums", invitations: "Wedding invitations",
    about: "About the studio", collections: "Coverage options", faq: "Booking questions", contact: "Contact & enquiry",
    team: "Our team", viewer: "Photo viewer", footer: "Footer", whatsapp: "WhatsApp contact"
  };
  const fonts = ["Original", "Georgia", "Cormorant Garamond", "DM Sans", "Arial", "Verdana"];
  const types = {h1:"Headline",h2:"Section heading",h3:"Heading",p:"Paragraph",a:"Link label",button:"Button",em:"Emphasis",label:"Form label",li:"List item",option:"Option",summary:"Question"};
  function valid(type, value) {
    if (typeof value !== "string" || value.length > 8000) return false;
    if (type === "image" || type === "video") return /^(assets\/[\w/-]+\.[\w]+|https:\/\/[^\s\\]+)$/i.test(value);
    if (type === "members") {
      try {
        const members=JSON.parse(value);
        return Array.isArray(members) && members.every(m=>m && typeof m.name==="string" && typeof m.role==="string" && (m.image==="" || valid("image",m.image)));
      } catch {return false;}
    }
    if (type === "link") return /^(#[\w-]+|assets\/[\w/-]+\.pdf|https:\/\/[^\s\\]+|tel:\+?[\d ()-]+|mailto:[^\s]+)$/i.test(value);
    if (type === "color") return /^#[0-9a-f]{6}$/i.test(value);
    if (type === "price") return value==="" || /^\d{1,12}(?:\.\d{1,2})?$/.test(value);
    if (type === "count") return /^[1-5]$/.test(value);
    if (type === "font") return fonts.includes(value);
    return true;
  }
  function hash(s) {
    let h = 2166136261;
    for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return (h >>> 0).toString(36);
  }
  const slideText={
    intro:[".hero-kicker","Small heading"],
    headline:["#hero-title > span:first-child","Headline"],
    emphasis:["#hero-title em","Highlighted headline"],
    description:[".hero-copy > p:not(.eyebrow)","Description"]
  };
  function pageOrder(doc,value="") {
    const ids=Array.from(doc.querySelectorAll("main > section"),el=>el.id).filter(Boolean);
    const saved=[...new Set(String(value).split(",").map(id=>id.trim()).filter(id=>ids.includes(id)))];
    if (!saved.length) return ids;
    const result=[...saved];
    for (const id of ids) {
      if (result.includes(id)) continue;
      let insertAt=0;
      for (let i=ids.indexOf(id)-1;i>=0;i--) {
        const at=result.indexOf(ids[i]);
        if (at>=0) { insertAt=at+1; break; }
      }
      result.splice(insertAt,0,id);
    }
    return result;
  }
  function pageHidden(doc,value="") {
    const ids=Array.from(doc.querySelectorAll("main > section"),el=>el.id).filter(Boolean);
    return [...new Set(String(value).split(",").map(id=>id.trim()).filter(id=>ids.includes(id) && id!=="home"))];
  }
  function applySectionVisibility(doc,hiddenValue="") {
    const hidden=pageHidden(doc,hiddenValue);
    for (const section of doc.querySelectorAll("main > section")) {
      const off=hidden.includes(section.id);
      section.toggleAttribute("data-section-off", off);
      if (section.id==="team") section.hidden=off || !section.querySelector(".team-card");
      else section.hidden=off;
    }
    for (const link of doc.querySelectorAll('a[href^="#"]')) {
      const target=doc.getElementById(link.hash.slice(1));
      if (target?.matches("main > section")) link.hidden=target.hidden;
    }
  }
  function fields(doc, section, catalog) {
    if(section==="layout") {
      const main=doc.querySelector("main");
      return [
        {key:"order",group:"Layout",type:"text",label:"Page order",value:pageOrder(doc).join(","),element:main,
          apply:value=>{for(const id of pageOrder(doc,value)) main.append(doc.getElementById(id));}},
        {key:"hidden",group:"Layout",type:"text",label:"Hidden sections",value:"",element:main,
          apply:value=>applySectionVisibility(doc,value)}
      ];
    }
    const root = section === "seo" ? doc.head : doc.getElementById(section);
    const result = [], seen = new Map();
    let element=root;
    if (!root) return result;
    function add(key, group, label, type, value, apply) {
      const n = seen.get(key) || 0;
      seen.set(key, n + 1);
      result.push({key:n ? key + "_" + n : key, group, label, type, value, apply, element});
    }
    if (section === "seo") {
      const title = doc.querySelector("title"), description = doc.querySelector('meta[name="description"]');
      for (const [key, label, value, apply] of [
        ["title","Search title",title.textContent,v => {title.textContent=v; doc.querySelector('[property="og:title"]').content=v;}],
        ["description","Search description",description.content,v => {description.content=v; doc.querySelector('[property="og:description"]').content=v;}],
        ["image","Social sharing image",doc.querySelector('[property="og:image"]').content,v => {doc.querySelector('[property="og:image"]').content=new URL(v,doc.baseURI).href;}],
        ["alt","Social image description",doc.querySelector('[property="og:image:alt"]').content,v => {doc.querySelector('[property="og:image:alt"]').content=v;}]
      ]) add(key,key==="image"?"Media":"Content",label,key==="image"?"image":"text",value,apply);
      const schemaNode=doc.querySelector('script[type="application/ld+json"]');
      const business=JSON.parse(schemaNode.textContent);
      for (const [key,label,object] of [
        ["name","Business name",business], ["alternateName","Studio name",business],
        ["telephone","Business phone",business], ["areaServed","Service area",business],
        ["streetAddress","Studio street address",business.address], ["addressLocality","City",business.address],
        ["addressRegion","State",business.address], ["postalCode","Postcode",business.address]
      ]) {
        add("business_"+key,"Content",label,"text",object[key],v=>{
          object[key]=v; schemaNode.textContent=JSON.stringify(business);
        });
      }
      return result;
    }
    const generated = "#session-result, #event-panel h3, #event-panel .event-copy > p, #event-panel ul, #event-panel img, #sessions figure img, .hgg-still img, .album-view figure img, .team-grid";
    for (const el of [root,...root.querySelectorAll("*")]) {
      if (el.closest("svg, script, style, canvas," + generated)) continue;
      element=el;
      const tag = el.localName;
      for (const node of el.childNodes) {
        if (node.nodeType !== 3 || !node.data.trim()) continue;
        const original=node.data, value=original.trim();
        const titlePart=el.closest("h1,h2,h3");
        const label=el.classList.contains("eyebrow")?"Section introduction":titlePart?(tag==="em"?"Heading emphasis":types[titlePart.localName]):types[tag] || "Text";
        add("t_"+hash(tag+value),"Content",label,"text",value,v => {
          node.data = original.slice(0,original.indexOf(value)) + v + original.slice(original.indexOf(value)+value.length);
        });
        result.at(-1).textNode=node;
      }
      for (const attr of ["src","poster","data-intro-src","alt","href","aria-label","placeholder"]) {
        if (!el.hasAttribute(attr) || attr==="href" && tag!=="a") continue;
        const v=el.getAttribute(attr);
        if (attr==="src" && !["video","img"].includes(tag)) continue;
        const media=["src","poster","data-intro-src"].includes(attr);
        const type=media ? (tag==="video" && attr==="src"?"video":"image") : attr==="href"?"link":"text";
        const group=media || attr==="alt"?"Media":type==="link"?"Links":"Content";
        const hint=el.alt || el.getAttribute("aria-label") || el.textContent.trim().slice(0,44) || el.getAttribute("src")?.split("/").pop() || tag;
        const originalSet=el.getAttribute("srcset");
        add("a_"+hash(tag+attr+v),group,(media ? type==="video"?"Video":"Image" : attr==="alt"?"Image description":attr==="href"?"Destination":attr==="placeholder"?"Placeholder":"Accessible label")+" · "+hint,type,v,value => {
          el.setAttribute(attr,value);
          if (media && originalSet && value===v) el.setAttribute("srcset",originalSet);
          else if (media) el.removeAttribute("srcset");
        });
      }
    }
    // Generated galleries and tabs share their data with the interactive controls.
    function walk(obj, path) {
      for (const [key,value] of Object.entries(obj)) {
        const next=[...path,key];
        if (value && typeof value==="object") {walk(value,next);continue;}
        if (typeof value!=="string") continue;
        const image=value.startsWith("assets/");
        const label=next.map((part,index)=> /^\d+$/.test(part) ? (index===0?"Item ":"Field ")+(Number(part)+1) : part).join(" / ");
        add("item_"+next.join("_"),image?"Media":"Content",label,image?"image":"text",value,v=>{obj[key]=v;});
      }
    }
    element=root;
    if (section==="home") {
      const slides=catalog.heroSlides ||= Array.from({length:5},()=>({}));
      const images=[...root.querySelectorAll(".hero-image")];
      function assign(field,index,prop,label) {
        field.group="Slides";field.slide=index;field.prop=prop;field.label=label;
        const original=field.apply;
        slides[index][prop]=field.value;
        field.apply=v=>{original(v);slides[index][prop]=v;};
      }
      function extra(index,prop,label,type,value) {
        add("slide_"+(index+1)+"_"+prop,"Slides",label,type,value,()=>{});
        assign(result.at(-1),index,prop,label);
      }
      for(const field of result) {
        const index=images.indexOf(field.element);
        if(index>=0) assign(field,index,field.type==="image"?"image":"alt",field.type==="image"?"Photo":"Photo description");
        if(field.textNode) {
          for(const [prop,[selector,label]] of Object.entries(slideText)) {
            if(field.element.matches(selector)) assign(field,0,prop,label);
          }
        }
        if(field.element.closest(".thumbs") || field.element.closest(".hero-gallery > span")) field.group="Internal";
      }
      for(let index=1;index<5;index++) {
        if(index>=3) {
          extra(index,"image","Photo","image",index===3?"assets/instagram/bridal-jewellery.webp":"assets/haldi.webp");
          extra(index,"alt","Photo description","text",index===3?"Bridal jewellery detail":"A haldi celebration");
        }
        for(const [prop,[,label]] of Object.entries(slideText)) extra(index,prop,label,"text","");
      }
      catalog.heroCount="3";
      add("slide_count","Slides","Number of photos","count","3",v=>{catalog.heroCount=v;});
    }
    if(section==="team") {
      add("members","Members","Team members","members","[]",value=>{
        const grid=root.querySelector(".team-grid");
        let parsed=[];
        try { parsed=JSON.parse(value); } catch { parsed=[]; }
        const members=(Array.isArray(parsed)?parsed:[]).filter(m=>m && String(m.name||"").trim());
        grid.replaceChildren(...members.map(member=>{
          const card=doc.createElement("article");
          card.className="team-card";
          const nameText=String(member.name).trim();
          if(member.image) {
            const photo=doc.createElement("img");photo.src=member.image;photo.alt=nameText;photo.loading="lazy";card.append(photo);
          } else {
            const fallback=doc.createElement("div");
            fallback.className="team-photo-fallback";
            fallback.setAttribute("aria-hidden","true");
            fallback.textContent=nameText.charAt(0).toUpperCase();
            card.append(fallback);
          }
          const name=doc.createElement("h3");name.textContent=nameText;
          const role=doc.createElement("p");role.textContent=String(member.role||"").trim();
          card.append(name,role);return card;
        }));
        root.hidden=root.hasAttribute("data-section-off") || !members.length;
        const link=doc.querySelector('#navigation a[href="#team"]');
        if(link) link.hidden=root.hidden;
      });
    }
    if (catalog[section]) walk(catalog[section],[]);
    for (const [key,label,type,value] of [["background","Background colour","color",""],["foreground","Text colour","color",""],["accent","Accent colour","color",""],["font","Typeface","font","Original"]]) {
      add(key,"Appearance",label,type,value,v=>{
        const flag="studio"+key[0].toUpperCase()+key.slice(1);
        if (!v || key==="font" && v==="Original") {
          delete root.dataset[flag]; root.style.removeProperty("--studio-"+key); return;
        }
        root.dataset[flag]="";
        root.style.setProperty("--studio-"+key,v);
      });
    }
    return result;
  }
  // Bind once, before interactive scripts change the DOM or the original copy.
  function bind(doc,catalog) {
    const sections=Object.entries(names).map(([key])=>[key,fields(doc,key,catalog)]);
    const last=new Map();
    let lastInvitations="{}";
    function apply(snapshot) {
      const changed=[];
      for (const [section,items] of sections) {
        for (const field of items) {
          const id=section+"/"+field.key;
          const raw=snapshot?.[section]?.[field.key];
          const value=valid(field.type,raw)?raw:field.value;
          const previous=last.has(id)?last.get(id):field.value;
          if (value===previous && !(field.type==="members" && !last.has(id))) continue;
          field.apply(value); last.set(id,value);
          if (!changed.includes(section)) changed.push(section);
        }
      }
      const entries=Object.fromEntries(Object.entries(snapshot?.designs || {}).filter(([key])=>key.startsWith("invite_") || key.startsWith("price_")));
      const signature=JSON.stringify(entries);
      if(signature!==lastInvitations) {
        lastInvitations=signature;catalog.invitationEntries=entries;
        if(!changed.includes("designs")) changed.push("designs");
      }
      return changed;
    }
    const targets=new Map(sections.flatMap(([section,items])=>items.map(field=>[section+"/"+field.key,field.element])));
    const editable=new Map();
    for(const [section,items] of sections) for(const f of items) if(f.textNode) {
      if(!editable.has(f.element)) editable.set(f.element,[]);
      editable.get(f.element).push({section,key:f.key,node:f.textNode,prop:f.prop});
    }
    function textAt(el,node) {
      for(let target=el;target;target=target.parentElement) {
        const options=editable.get(target);
        if(options) return options.find(item=>item.node===node) || options[0];
      }
    }
    return {apply,textAt,target:(section,key)=>targets.get(section+"/"+key)};

  }
  function watch(onChange) {
    const stream=new EventSource(database+".json");
    let snapshot={};
    function assign(path,value) {
      const parts=path.split("/").filter(Boolean);
      if (!parts.length) { snapshot=value || {}; return; }
      let parent=snapshot;
      for (const key of parts.slice(0,-1)) parent=parent[key] ||= {};
      if (value===null) delete parent[parts.at(-1)]; else parent[parts.at(-1)]=value;
    }
    for (const type of ["put","patch"]) stream.addEventListener(type,event=>{
      const {path,data}=JSON.parse(event.data);
      if(type==="put") assign(path,data);
      else for(const [key,value] of Object.entries(data || {})) assign(path+"/"+key,value);
      onChange(snapshot);
    });
    return ()=>stream.close();
  }
  return {database,account,uid,names,fonts,pageOrder,pageHidden,applySectionVisibility,slideText,fields,valid,bind,watch};
})();
