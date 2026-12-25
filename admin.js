(() => {
  const $ = id => document.getElementById(id);
  const gate=$("gate"), workspace=$("workspace"), status=$("status");
  function request(url,options={}) {
    const timeout=url.includes("api.cloudinary.com")?120000:20000;
    return fetch(url,{...options,signal:AbortSignal.timeout(timeout)}).catch(error=>{
      if(error.name==="TimeoutError") throw Error("The request timed out. Check your connection and try again.");
      throw error;
    });
  }
  const authUrl="https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=AIzaSyDcwxXQEnEDEQwrvWlFYp8FyhqTOnpdVgE";
  let session, source, saved={}, drafts={}, section="home", category="Slides", busy=false;
  let fields=[], stopWatching, selectedSlide=0, draggedSection=null, draggedSlide=null;
  const make=(tag,text) => {
    const node=document.createElement(tag);
    if (text!==undefined) node.textContent=text;
    return node;
  };
  async function json(response) {
    const data=await response.json();
    if (!response.ok) throw Error(typeof data.error==="string"?data.error:data.error?.message || "Request failed.");
    return data;
  }
  function sectionValues() { return {...(saved[section] || {}),...(drafts[section] || {})}; }
  function teamFormChanged() {
    if(section!=="team" || !$("fields").querySelector(".add-member")) return false;
    try { return JSON.stringify(preparedMembers(collectMembersFromForm())) !== (saved.team?.members || "[]"); }
    catch { return true; }
  }
  function layoutValues() { return {...(saved.layout || {}),...(drafts.layout || {})}; }
  function hiddenSections() { return Studio.pageHidden(source, layoutValues().hidden ?? ""); }
  function layoutChanged() { return Object.keys(drafts.layout || {}).length>0; }
  function stageLayoutHidden(ids) {
    const draft=drafts.layout ||= {};
    const stored=saved.layout?.hidden ?? "";
    const next=[...new Set(ids.filter(id=>id && id!=="home"))].join(",");
    if (next===stored) delete draft.hidden; else draft.hidden=next;
    if (!Object.keys(draft).length) delete drafts.layout;
    status.textContent=layoutChanged() || Object.keys(drafts[section] || {}).length?"Unpublished changes in this section.":"Section matches the published version.";
    publishState();sendPreview("hidden");
  }
  function toggleSection(id,enabled) {
    if(!source || id==="home" || busy) return;
    const hidden=hiddenSections().filter(item=>item!==id);
    if(!enabled) hidden.push(id);
    stageLayoutHidden(hidden);
    render();
  }
  function sectionToggle(id) {
    const wrap=make("label");wrap.className="section-toggle";
    const input=make("input");input.type="checkbox";input.checked=!hiddenSections().includes(id);
    input.disabled=id==="home" || busy;
    input.onchange=()=>toggleSection(id,input.checked);
    wrap.append(input,make("span",id==="home"?"Always on":input.checked?"On":"Off"));
    wrap.title=id==="home"?"Homepage hero stays visible":(input.checked?"Turn this section off":"Turn this section on");
    return wrap;
  }
  function friendlyError(error) {
    const message=String(error?.message || error || "Something went wrong. Try again.");
    if(/INVALID_REFRESH_TOKEN|TOKEN_EXPIRED|USER_DISABLED|CREDENTIAL_TOO_OLD/i.test(message)) return "Your session expired. Sign in again, then publish.";
    if(/Permission denied|permission_denied/i.test(message)) return "Publishing was blocked. Sign in again and try.";
    if(/Failed to fetch|NetworkError|Load failed/i.test(message)) return "Could not reach the server. Check your connection and try again.";
    return message;
  }
  function showToast(message,type="success") {
    const stack=$("toast-stack");
    if(!stack || !message) return;
    const toast=make("div",message);
    toast.className="toast toast-"+type;
    toast.setAttribute("role",type==="error"?"alert":"status");
    stack.append(toast);
    setTimeout(()=>toast.classList.add("toast-out"),4600);
    setTimeout(()=>toast.remove(),5000);
  }
  function setAdminBusy(on,label="Publishing changes…") {
    const loader=$("admin-loader");
    if(loader) {
      loader.hidden=!on;
      $("admin-loader-text").textContent=label;
    }
    document.body.toggleAttribute("data-admin-busy",on);
  }
  function publishState() {
    const canPublish=Object.keys(drafts[section] || {}).length || teamFormChanged() || layoutChanged();
    $("publish").disabled=busy || !canPublish;
    $("publish").classList.toggle("is-busy",busy);
    if($("add-invitation")) $("add-invitation").disabled=busy;
    $("sections").inert=busy; $("tabs").inert=busy; $("fields").inert=busy;
    if($("section-toggle")) $("section-toggle").hidden=!(source && currentOrder().includes(section));
  }
  function stage(field,value) {
    const draft=drafts[section] ||= {};
    const stored=saved[section]?.[field.key] ?? field.value;
    const next=value;
    if (next===stored) delete draft[field.key]; else draft[field.key]=next;
    status.textContent=Object.keys(draft).length?"Unpublished changes in this section.":"Section matches the published version.";
    publishState();sendPreview(field.key);
  }
  function navigation() {
    const query=$("search").value.toLowerCase();
    $("sections").replaceChildren();
    const pageSections=currentOrder();
    const settings=Object.keys(Studio.names).filter(key=>!pageSections.includes(key));
    for (const [index,key] of [...pageSections,...settings].entries()) {
      const label=Studio.names[key];
      const number=index<pageSections.length?"Section "+(index+1):"";
      if (!(number+" "+label).toLowerCase().includes(query)) continue;
      if (!query && key===settings[0]) $("sections").append(make("p","Site settings"));
      const button=make("button");
      if(number) button.append(make("small",number));
      button.append(document.createTextNode(label));
      if(number && hiddenSections().includes(key)) button.append(make("em","Off"));
      button.setAttribute("aria-current",String(key===section));
      if(number) {
        button.draggable=true;
        button.ondragstart=event=>{draggedSection=key;event.dataTransfer.effectAllowed="move";event.dataTransfer.setData("text/plain",key);};
        button.ondragend=()=>{draggedSection=null;};
        button.ondragover=event=>{if(draggedSection)event.preventDefault();};
        button.ondrop=event=>{event.preventDefault();if(draggedSection) moveSection(draggedSection,key);draggedSection=null;};
      }
      button.onclick=()=>{section=key;category=key==="home"?"Slides":key==="team"?"Members":key==="designs"?"Invitations":"Content";render();};
      $("sections").append(button);
    }
  }
  function currentOrder() {
    return Studio.pageOrder(source,drafts.layout?.order ?? saved.layout?.order ?? "");
  }
  function moveSection(from,to) {
    if(from===to || busy) return;
    const ids=currentOrder(), oldIndex=ids.indexOf(from), newIndex=ids.indexOf(to);
    if(oldIndex<0 || newIndex<0) return;
    ids.splice(oldIndex,1);ids.splice(newIndex,0,from);
    section="layout";category="Layout";fields=Studio.fields(source,section,studioData);
    stage(fields[0],ids.join(","));render();
  }
  function orderControls() {
    const ids=currentOrder();
    const list=make("ol");list.className="order-list";
    ids.forEach((id,index)=>{
      const row=make("li");row.append(make("span",Studio.names[id]),sectionToggle(id));
      for(const [step,label] of [[-1,"Move up"],[1,"Move down"]]) {
        const button=make("button",step<0?"↑":"↓");
        button.setAttribute("aria-label",label+" / "+Studio.names[id]);
        button.disabled=!ids[index+step];button.onclick=()=>moveSection(id,ids[index+step]);row.append(button);
      }
      list.append(row);
    });
    return list;
  }
  function slideField(index,prop) {
    return fields.find(f=>f.slide===index && f.prop===prop);
  }
  function stageQuiet(field,value) {
    const draft=drafts[section] ||= {};
    const stored=saved[section]?.[field.key] ?? field.value;
    if (value===stored) delete draft[field.key]; else draft[field.key]=value;
  }
  function reorderSlides(from,to) {
    if(from===to || busy) return;
    const values=sectionValues(), count=Number(values.slide_count || 3);
    if(from<0 || to<0 || from>=count || to>=count) return;
    const props=["image","alt","intro","headline","emphasis","description"];
    const slides=[];
    for(let index=0;index<count;index++) {
      const slide={};
      for(const prop of props) {
        const field=slideField(index,prop);
        slide[prop]=values[field.key] ?? field.value;
      }
      slides.push(slide);
    }
    const firstCopy={intro:slides[0].intro,headline:slides[0].headline,emphasis:slides[0].emphasis,description:slides[0].description};
    const [moved]=slides.splice(from,1);
    slides.splice(to,0,moved);
    for(const prop of ["intro","headline","emphasis","description"]) {
      if(!String(slides[0][prop] || "").trim()) slides[0][prop]=firstCopy[prop];
    }
    for(let index=0;index<count;index++) {
      for(const prop of props) stageQuiet(slideField(index,prop),slides[index][prop]);
    }
    selectedSlide=to;
    status.textContent=Object.keys(drafts[section] || {}).length?"Unpublished changes in this section.":"Section matches the published version.";
    renderFields();publishState();sendPreview();
  }
  function slideControls(values) {
    const box=make("div");box.className="slide-editor";
    const countField=fields.find(f=>f.key==="slide_count"), count=Number(values.slide_count || 3);
    selectedSlide=Math.min(selectedSlide,count-1);
    const help=make("p","Photo 1 is the first image visitors see. Drag a photo, or use the buttons, to change the order.");
    help.className="slide-help";
    const options=make("div");options.className="slide-picker";
    for(let index=0;index<count;index++) {
      const photo=slideField(index,"image");
      const button=make("button");button.type="button";button.draggable=count>1;
      button.setAttribute("aria-pressed",String(index===selectedSlide));
      button.setAttribute("aria-label",(index===0?"First photo":"Photo "+(index+1))+". Drag to reorder.");
      const img=make("img");img.src=values[photo.key] || photo.value;img.alt="";
      button.append(img,make("span",index===0?"First":"Photo "+(index+1)));
      button.onclick=()=>{selectedSlide=index;renderFields();sendPreview();};
      button.ondragstart=event=>{draggedSlide=index;event.dataTransfer.effectAllowed="move";event.dataTransfer.setData("text/plain",String(index));button.classList.add("dragging");};
      button.ondragend=()=>{draggedSlide=null;button.classList.remove("dragging");};
      button.ondragover=event=>{if(draggedSlide!==null){event.preventDefault();button.classList.add("drop-target");}};
      button.ondragleave=()=>button.classList.remove("drop-target");
      button.ondrop=event=>{
        event.preventDefault();button.classList.remove("drop-target");
        const from=draggedSlide ?? Number(event.dataTransfer.getData("text/plain"));
        draggedSlide=null;reorderSlides(from,index);
      };
      options.append(button);
    }
    const actions=make("div");actions.className="slide-actions";
    const add=make("button","Add photo");add.disabled=count>=5;add.onclick=()=>{
      selectedSlide=count;stage(countField,String(count+1));renderFields();sendPreview();};
    actions.append(make("span",count+" of 5 photos"),add);
    if(count>1) {
      const remove=make("button","Hide last photo");
      remove.onclick=()=>{selectedSlide=Math.min(selectedSlide,count-2);stage(countField,String(count-1));renderFields();sendPreview();};
      actions.append(remove);
    }
    const reorder=make("div");reorder.className="slide-reorder";
    const left=make("button","Move left");left.type="button";left.disabled=selectedSlide===0;
    left.onclick=()=>reorderSlides(selectedSlide,selectedSlide-1);
    const first=make("button","Make first");first.type="button";first.disabled=selectedSlide===0;
    first.onclick=()=>reorderSlides(selectedSlide,0);
    const right=make("button","Move right");right.type="button";right.disabled=selectedSlide>=count-1;
    right.onclick=()=>reorderSlides(selectedSlide,selectedSlide+1);
    reorder.append(left,first,right);
    box.append(help,options,actions,reorder);
    for(const prop of ["image","alt","intro","headline","emphasis","description"]) {
      const field=fields.find(f=>f.slide===selectedSlide && f.prop===prop);
      const card=control(field,values);
      if(selectedSlide>0 && Studio.slideText[prop]) {
        const first=fields.find(f=>f.slide===0 && f.prop===prop);
        card.querySelector("input,textarea").placeholder=values[first.key] ?? first.value;
      }
      box.append(card);
    }
    return box;
  }
  async function upload(file) {
    if (!["image/jpeg","image/webp","image/png","image/avif","image/gif"].includes(file.type)) throw Error("Choose a JPG, PNG, WebP, AVIF or GIF image.");
    const data=new FormData();
    data.append("file",file); data.append("upload_preset","aaradhana_pic");
    const response=await request("https://api.cloudinary.com/v1_1/ata3jrnp/image/upload",{method:"POST",body:data});
    const image=await json(response);
    if (!image.secure_url?.startsWith("https://res.cloudinary.com/ata3jrnp/")) throw Error("Cloudinary did not return the image URL.");
    return image.secure_url;
  }
  function control(field,values) {
    const card=make("div");card.className="field";
    const head=make("div"); head.className="field-head";
    const label=make("label",field.label), reset=make("button","Use original");
    reset.className="reset";head.append(label,reset);card.append(head);
    const value=values[field.key] ?? field.value;
    const input=make(field.type==="font"?"select":field.type==="text" && field.value.length>85?"textarea":"input");
    input.id="field-"+field.key;label.htmlFor=input.id;
    if (field.type==="font") for (const font of Studio.fonts) input.append(new Option(font,font));
    if (field.type==="color") input.type="color";
    input.value=value || (field.type==="color"?"#ffffff":"");
    input.maxLength=8000;
    if(field.type==="price"){input.inputMode="decimal";input.placeholder="Price on request";}
    let thumbnail;
    if (field.type==="image") {
      thumbnail=make("img");thumbnail.alt="Current image";thumbnail.loading="lazy";
      if(value) thumbnail.src=value; else thumbnail.hidden=true;
      card.append(thumbnail);
    }
    input.oninput=()=>{
      stage(field,input.value);
      input.setCustomValidity(Studio.valid(field.type,input.value)?"":"Enter a valid website address or local asset path.");
      if (thumbnail && Studio.valid("image",input.value)) { thumbnail.src=input.value; thumbnail.hidden=false; }
      else if (thumbnail && !input.value) thumbnail.hidden=true;
    };
    reset.onclick=()=>{stage(field,field.value);renderFields();};
    if (field.type==="image" && field.slide!==undefined) {
      const advanced=make("details");advanced.append(make("summary","Image address"),input);card.append(advanced);
    } else card.append(input);
    if (field.type==="image") {
      const picker=make("input");picker.type="file";picker.accept="image/jpeg,image/webp,image/png,image/avif,image/gif";
      const fileLabel=make("label",field.slide!==undefined?"Choose a photo to upload":field.label==="Cover image"?"Choose a cover to upload":"Upload a replacement");fileLabel.className="upload-label";fileLabel.append(picker);card.append(fileLabel);
      picker.onchange=async()=>{
        if (!picker.files.length) return;
        card.classList.add("uploading");card.setAttribute("aria-busy","true");
        busy=true;publishState();status.textContent="Uploading to Cloudinary…";setAdminBusy(true,"Uploading photo…");
        try {
          const url=await upload(picker.files[0]);
          input.value=url;thumbnail.src=url;stage(field,url);
          status.textContent="Photo uploaded. Publish this section to sync the website.";
          showToast(status.textContent,"success");
        }
        catch(error){const message=friendlyError(error);status.textContent=message;showToast(message,"error");}
        finally { card.classList.remove("uploading");card.removeAttribute("aria-busy");busy=false;publishState();setAdminBusy(false); }
      };
    }
    return card;
  }
  function readMembers(raw) {
    try {
      const parsed=typeof raw==="string"?JSON.parse(raw || "[]"):raw;
      return Array.isArray(parsed)?parsed.map(member=>({name:String(member?.name||""),role:String(member?.role||""),image:String(member?.image||"")})):[];
    } catch { return []; }
  }
  function collectMembersFromForm() {
    const cards=[...$("fields").querySelectorAll(".member-card")];
    if(!cards.length) return readMembers(sectionValues().members);
    return cards.map(card=>{
      const name=card.querySelector('[data-member="name"]');
      const role=card.querySelector('[data-member="role"]');
      const image=card.querySelector('[data-member="image"]');
      return {name:name?.value||"",role:role?.value||"",image:(image?.value||"").trim()};
    });
  }
  function preparedMembers(list) {
    return list.map(member=>({name:member.name.trim(),role:member.role.trim(),image:member.image.trim()}))
      .filter(member=>member.name || member.role || member.image);
  }
  function memberControls(field,values) {
    const members=readMembers(values.members);
    const box=make("div");box.className="member-editor";
    const save=()=>stage(field,JSON.stringify(collectMembersFromForm()));
    if(!field) {
      box.append(make("p","Team member fields could not be loaded. Reload the editor and try again."));
      return box;
    }
    const intro=make("p","Add each person with a name, role and portrait. Publish this section to sync the website.");
    intro.className="member-help";box.append(intro);
    if(!members.length) {
      const empty=make("p","No team members yet. Add the first person to show this section on the website.");
      empty.className="member-empty";box.append(empty);
    }
    members.forEach((member,index)=>{
      const card=make("article");card.className="field member-card";
      const head=make("div");head.className="member-card-head";
      head.append(make("strong",member.name.trim() || "Member "+(index+1)));
      const moves=make("div");moves.className="member-moves";
      for(const [step,label] of [[-1,"Move up"],[1,"Move down"]]) {
        const button=make("button",step<0?"↑":"↓");
        button.type="button";button.setAttribute("aria-label",label+" / "+(member.name.trim() || "Member "+(index+1)));
        button.disabled=!members[index+step];
        button.onclick=()=>{
          const latest=collectMembersFromForm();
          const next=index+step;if(!latest[next]) return;
          [latest[index],latest[next]]=[latest[next],latest[index]];
          stage(field,JSON.stringify(latest));renderFields();
        };
        moves.append(button);
      }
      head.append(moves);card.append(head);
      for(const [key,label] of [["name","Name"],["role","Role"]]) {
        const wrap=make("label",label), input=make("input");
        input.value=member[key];input.maxLength=90;input.dataset.member=key;input.placeholder=key==="name"?"Full name":"Photographer, planner, editor…";
        input.oninput=()=>{member[key]=input.value;save();head.querySelector("strong").textContent=member.name.trim() || "Member "+(index+1);};
        wrap.append(input);card.append(wrap);
      }
      const image=make("img");image.alt="Member portrait";image.hidden=!member.image;
      if(member.image) image.src=member.image;
      const urlWrap=make("label","Image of the person"), url=make("input");
      url.value=member.image;url.dataset.member="image";url.placeholder="Upload a portrait or paste an image address";
      url.oninput=()=>{
        member.image=url.value.trim();
        url.setCustomValidity(!member.image || Studio.valid("image",member.image)?"":"Enter a valid image address.");
        if(Studio.valid("image",member.image)) {image.src=member.image;image.hidden=false;}
        else if(!member.image) image.hidden=true;
        save();
      };
      urlWrap.append(url);
      const label=make("label","Upload portrait"),picker=make("input");picker.type="file";picker.accept="image/jpeg,image/png,image/webp,image/avif,image/gif";
      picker.onchange=async()=>{
        if(!picker.files.length) return;
        busy=true;publishState();status.textContent="Uploading portrait...";setAdminBusy(true,"Uploading portrait…");
        try {
          const uploaded=await upload(picker.files[0]);
          const latest=collectMembersFromForm();
          if(latest[index]) latest[index].image=uploaded;
          stage(field,JSON.stringify(latest));
          renderFields();
          status.textContent="Portrait uploaded. Publish this section to sync the website.";
          showToast(status.textContent,"success");
        }
        catch(error){const message=friendlyError(error);status.textContent=message;showToast(message,"error");}
        finally{busy=false;publishState();setAdminBusy(false);}
      };
      const remove=make("button","Remove member");
      remove.type="button";
      remove.onclick=()=>{const latest=collectMembersFromForm();latest.splice(index,1);stage(field,JSON.stringify(latest));renderFields();};
      label.append(picker);card.append(image,urlWrap,label,remove);box.append(card);
    });
    const add=make("button","Add team member");
    add.type="button";add.className="primary add-member";
    add.onclick=()=>{const latest=collectMembersFromForm();latest.push({name:"",role:"",image:""});stage(field,JSON.stringify(latest));renderFields();$("fields").querySelector(".member-card:last-of-type input")?.focus();};
    box.append(add);return box;
  }
  function invitationPriceLabel(value) {
    return value && Studio.valid("price",value) ? "₹"+value : "Price on request";
  }
  function addInvitation() {
    if(busy) return;
    if(section!=="designs") {section="designs";}
    category="Invitations";
    const id=crypto.randomUUID();
    stage({key:"invite_"+id+"_name",value:""},"New invitation");
    render();
    const details=$("fields").querySelector('[data-invite="'+id+'"]');
    if(details) {
      details.open=true;
      details.scrollIntoView({block:"nearest",behavior:"smooth"});
      details.querySelector("input")?.focus();
      details.querySelector("input")?.select();
    }
  }
  function invitationControls(values) {
    const box=make("div");box.className="invitation-editor";
    const extra=(key,label,type="text")=>({key,label,type,value:""});
    const originals=[...source.querySelectorAll(".design-grid [data-design]")].map(button=>{
      const title=fields.find(f=>f.element===button && f.textNode);
      const image=fields.find(f=>f.element===button.querySelector("img") && f.type==="image");
      return {id:button.dataset.design,title,image,custom:false};
    });
    const custom=Object.keys(values).filter(k=>/^invite_[\w-]+_name$/.test(k) && values[k]!=null).reverse().map(key=>{
      const id=key.slice(7,-5);
      return {id,title:extra(key,"Design name"),image:extra("invite_"+id+"_image","Cover image","image"),custom:true};
    });
    const items=[...custom,...originals];
    const toolbar=make("div");toolbar.className="invitation-toolbar";
    const heading=make("div");
    heading.append(make("strong","Invitation designs"),make("span",items.length+" designs in the catalogue"));
    const add=make("button","Add invitation");add.type="button";add.className="primary add-invitation";
    add.onclick=addInvitation;toolbar.append(heading,add);box.append(toolbar);
    const help=make("p","Add a new cover, name and price, then save it to show the design on the website.");
    help.className="invitation-help";box.append(help);
    for(const item of items) {
      const name=values[item.title.key] || item.title.value || "New invitation";
      const src=values[item.image.key] || item.image.value || "";
      const price=values["price_"+item.id] || "";
      const details=make("details");
      details.className="invitation-row"+(item.custom?" is-custom":"");
      details.dataset.invite=item.id;
      const summary=make("summary");
      const thumb=make("img");thumb.alt="";thumb.className="invitation-thumb";
      if(src && Studio.valid("image",src)) thumb.src=src; else thumb.classList.add("is-empty");
      const meta=make("span");meta.className="invitation-meta";
      const titleText=make("span",name);titleText.className="invitation-name";
      const sub=make("small",invitationPriceLabel(price));sub.className="invitation-price-label";
      meta.append(titleText,sub);
      const info=make("small",item.custom && !Studio.valid("image",src)?"Cover image required":item.custom?"New design":"");
      info.className="invitation-status";
      summary.append(thumb,meta,info);details.append(summary);
      const keys=[item.title.key,item.image.key,"price_"+item.id];
      const title=control({...item.title,label:"Design name"},values);
      title.querySelector("input,textarea").addEventListener("input",e=>{
        titleText.textContent=e.target.value || "New invitation";
      });
      const cover=control({...item.image,label:"Cover image"},values);
      const priceField=control(extra("price_"+item.id,"Price in rupees","price"),values);
      priceField.querySelector("input").addEventListener("input",e=>{
        sub.textContent=invitationPriceLabel(e.target.value);
      });
      details.append(title,cover,priceField);
      const actions=make("div");actions.className="invitation-actions";
      const saveCard=make("button","Save invitation");saveCard.type="button";saveCard.className="primary";
      saveCard.onclick=()=>publishSection(keys);
      actions.append(saveCard);
      if(item.custom) {
        const remove=make("button","Remove invitation");remove.type="button";
        remove.onclick=()=>{for(const key of [item.title.key,item.image.key,"price_"+item.id]) stage({key,value:null},null);renderFields();};
        actions.append(remove);
      }
      details.append(actions);box.append(details);
    }
    const footer=make("button","Add invitation");footer.type="button";footer.className="primary add-invitation";
    footer.onclick=addInvitation;box.append(footer);
    return box;
  }
  function renderFields() {
    const visible=fields.filter(f=>f.group===category);
    const values=sectionValues();
    if(category==="Invitations") {
      const opened=[...$("fields").querySelectorAll("[data-invite][open]")].map(row=>row.dataset.invite);
      $("fields").replaceChildren(invitationControls(values));
      for(const row of $("fields").querySelectorAll("[data-invite]")) row.open=opened.includes(row.dataset.invite);
      publishState();return;
    }
    if(category==="Members") { $("fields").replaceChildren(memberControls(visible[0] || fields.find(f=>f.key==="members"),values));publishState();return; }
    if(category==="Slides" || category==="Layout") {
      $("fields").replaceChildren(category==="Slides"?slideControls(values):orderControls());publishState();return;
    }
    const accessibility=visible.filter(f=>f.label.startsWith("Accessible label"));
    $("fields").replaceChildren(...visible.filter(f=>!accessibility.includes(f)).map(f=>control(f,values)));
    if(accessibility.length) {
      const details=make("details");details.className="extra-fields";
      details.append(make("summary","Accessibility labels"),...accessibility.map(f=>control(f,values)));
      $("fields").append(details);
    }
    publishState();
  }
  function render() {
    fields=Studio.fields(source,section,window.studioData);
    const groups=["Members","Slides","Layout","Content","Media","Links","Appearance"].filter(g=>fields.some(f=>f.group===g));
    if(section==="designs") groups.unshift("Invitations");
    if (!groups.includes(category)) category=groups[0];
    $("section-name").textContent=Studio.names[section];navigation();$("tabs").replaceChildren();
    $("add-invitation").hidden=!(section==="designs" && category==="Invitations");
    const toggleHost=$("section-toggle");
    if(toggleHost) {
      toggleHost.replaceChildren();
      if(currentOrder().includes(section)) toggleHost.append(sectionToggle(section));
      toggleHost.hidden=!currentOrder().includes(section);
    }
    for (const group of groups) {
      const button=make("button",group);button.setAttribute("aria-pressed",String(group===category));
      button.onclick=()=>{category=group;render();};$("tabs").append(button);
    }
    status.textContent=Object.keys(drafts[section] || {}).length || layoutChanged()?"Unpublished changes in this section.":"";
    renderFields();sendPreview();
  }
  $("manage-order").onclick=()=>{if(!busy){section="layout";category="Layout";render();}};
  $("add-invitation").onclick=()=>addInvitation();
  $("search").oninput=navigation;
  if (location.protocol==="file:") {
    $("login-status").textContent="Open the editor through your website or local web server to sign in.";
    $("login").querySelector("button").disabled=true;
  }
  $("login").onsubmit=async event=>{
    event.preventDefault();
    const form=event.currentTarget;
    const message=$("login-status"), submit=form.querySelector("button");
    if (form.username.value.trim().toLowerCase()!=="admin") {message.textContent="Check your username and password.";return;}
    submit.disabled=true;submit.setAttribute("aria-busy","true");submit.textContent="Signing in…";message.textContent="";
    try {
      const response=await request(authUrl,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:Studio.account,password:form.password.value,returnSecureToken:true})});
      const data=await json(response);
      if (data.localId!==Studio.uid) throw Error("This account cannot edit the website.");
      const content=await request(Studio.database+".json",{cache:"no-store"}).then(json);
      const page=await request("index.html",{cache:"no-store"});
      if (!page.ok) throw Error("Unable to load the website template.");
      source=new DOMParser().parseFromString(await page.text(),"text/html");
      session={token:data.idToken,refresh:data.refreshToken,expires:Date.now()+Number(data.expiresIn)*1000};
      saved=content || {};drafts={};
      submit.textContent="Opening studio…";message.textContent="Syncing website sections…";
      await seedMissing();
      loadPreview();
      form.password.value="";gate.hidden=true;workspace.hidden=false;
      message.textContent="";render();
      stopWatching=Studio.watch(snapshot=>{
        if(!session || busy) return;
        let visibleChanged=false;
        for(const key of Object.keys(Studio.names)) {
          const remote=snapshot[key] || {};
          const current=saved[key] || {};
          // Keep the edit baseline for unsaved fields so publishing detects conflicts.
          const latest={...remote};
          for(const field of Object.keys(drafts[key] || {})) {
            if(Object.hasOwn(current,field)) latest[field]=current[field]; else delete latest[field];
          }
          if(key===section) visibleChanged=Object.keys({...current,...latest}).some(id=>current[id]!==latest[id]);
          saved[key]=latest;
        }
        if(visibleChanged) renderFields();
        navigation();
        sendPreview();
      });
    } catch(error) {
      message.textContent=/INVALID_(LOGIN_CREDENTIALS|PASSWORD)|EMAIL_NOT_FOUND/.test(error.message)?"Check your username and password.":friendlyError(error);
    } finally {submit.disabled=false;submit.removeAttribute("aria-busy");submit.textContent="Sign in";}
  };
  async function token() {
    if (Date.now()+60000<session.expires) return session.token;
    const url="https://securetoken.googleapis.com/v1/token?key="+authUrl.split("key=")[1];
    const data=await request(url,{method:"POST",body:new URLSearchParams({grant_type:"refresh_token",refresh_token:session.refresh})}).then(json);
    session={token:data.id_token,refresh:data.refresh_token,expires:Date.now()+Number(data.expires_in)*1000};
    return session.token;
  }
  function syncFormDrafts() {
    if(section==="team") {
      const field=fields.find(f=>f.key==="members");
      if(field && $("fields").querySelector(".member-card, .add-member")) stage(field,JSON.stringify(collectMembersFromForm()));
    }
    for(const input of $("fields").querySelectorAll("input[id^='field-'], textarea[id^='field-'], select[id^='field-']")) {
      const field=fields.find(f=>f.key===input.id.slice(6));
      if(!field) continue;
      const current=sectionValues()[field.key] ?? field.value;
      const next=field.type==="color" && !current && input.value==="#ffffff"?"":input.value;
      if(next!==current) stage(field,next);
    }
  }
  $("publish").onclick=()=>publishSection();
  async function publishLayoutDraft() {
    const edits={...(drafts.layout || {})};
    if(!Object.keys(edits).length) return;
    const url=Studio.database+"/layout.json?auth="+encodeURIComponent(await token());
    const latest=await request(url,{headers:{"X-Firebase-ETag":"true"},cache:"no-store"});
    const current=(await json(latest)) || {};
    const conflict=Object.keys(edits).some(key=>(current[key]??null)!==(saved.layout?.[key]??null) && (current[key]??null)!==edits[key]);
    if (conflict) {
      saved.layout=current;render();
      throw Error("Another editor changed the page layout. Review your draft before publishing over the newer values.");
    }
    const merged={...current,...edits};
    for (const key of Object.keys(merged)) if (merged[key]===null) delete merged[key];
    const write=await request(url,{method:"PUT",headers:{"Content-Type":"application/json","if-match":latest.headers.get("ETag")},body:JSON.stringify(Object.keys(merged).length?merged:null)});
    if (write.status===412) throw Error("The page layout changed during publishing. Try again to review the latest version.");
    await json(write);saved.layout=merged;delete drafts.layout;
  }
  async function publishSection(keys) {
    if(busy) return;
    try {
    syncFormDrafts();
    if(section==="team") {
      const formMembers=collectMembersFromForm();
      const missing=formMembers.findIndex(member=>(member.role.trim() || member.image.trim()) && !member.name.trim());
      if(missing>=0) {
        category="Members";render();
        const card=$("fields").querySelectorAll(".member-card")[missing];
        card?.querySelector('[data-member="name"]')?.focus();
        status.textContent="Add a name for "+(card?.querySelector("strong")?.textContent || "each team member")+" before publishing.";
        showToast(status.textContent,"error");
        return;
      }
      const members=preparedMembers(formMembers);
      if(members.some(member=>member.image && !Studio.valid("image",member.image))) {category="Members";render();status.textContent="Check the portrait address for each team member.";showToast(status.textContent,"error");return;}
      const packed=JSON.stringify(members);
      if(!Studio.valid("members",packed)) {category="Members";render();status.textContent="Team members could not be saved. Shorten the list or image addresses.";showToast(status.textContent,"error");return;}
      if((sectionValues().members ?? "[]")!==packed) stage(fields.find(f=>f.key==="members") || {key:"members",value:"[]"}, packed);
    }
    const pending=drafts[section] || {};
    const edits=Object.fromEntries(Object.entries(pending).filter(([key])=>!keys || keys.includes(key)));
    if(!Object.keys(edits).length && !(section!=="layout" && layoutChanged())) {status.textContent="Already saved.";showToast("Already saved.","success");return;}
    if(section==="designs") {
      const values=sectionValues();
      for(const [key,value] of Object.entries(values)) {
        if(keys && !keys.includes(key)) continue;
        if(key.startsWith("price_") && value && !Studio.valid("price",value)) {showInvitationError(key.slice(6),"Enter a rupee amount with up to two decimal places.");showToast("Enter a rupee amount with up to two decimal places.","error");return;}
        if(key.startsWith("invite_") && key.endsWith("_name") && value!=null &&
          (!value.trim() || !Studio.valid("image",values[key.slice(0,-5)+"_image"]))) {
          showInvitationError(key.slice(7,-5),"Add a design name and upload a cover image before saving.");showToast("Add a design name and upload a cover image before saving.","error");return;
        }
      }
    }
    for (const f of fields) {
      if (edits[f.key]!=null && edits[f.key]!==f.value && !Studio.valid(f.type,edits[f.key])) {
        category=f.group;render();status.textContent="Check the value for "+f.label+".";showToast(status.textContent,"error");document.getElementById("field-"+f.key)?.focus();return;
      }
    }
    busy=true;publishState();$("signout").disabled=true;$("publish").textContent="Publishing…";$("publish").setAttribute("aria-busy","true");status.textContent="Saving this section to Firebase…";setAdminBusy(true,"Publishing changes…");
    try {
      if(Object.keys(edits).length) {
        const url=Studio.database+"/"+section+".json?auth="+encodeURIComponent(await token());
        const latest=await request(url,{headers:{"X-Firebase-ETag":"true"},cache:"no-store"});
        const current=(await json(latest)) || {};
        const conflict=Object.keys(edits).some(key=>(current[key]??null)!==(saved[section]?.[key]??null) && (current[key]??null)!==edits[key]);
        if (conflict) {
          saved[section]=current;render();
          throw Error("Another editor changed this section. Review your draft before publishing over the newer values.");
        }
        const merged={...current,...edits};
        for (const key of Object.keys(merged)) if (merged[key]===null) delete merged[key];
        const write=await request(url,{method:"PUT",headers:{"Content-Type":"application/json","if-match":latest.headers.get("ETag")},body:JSON.stringify(Object.keys(merged).length?merged:null)});
        if (write.status===412) throw Error("The section changed during publishing. Try again to review the latest version.");
        await json(write);saved[section]=merged;
        for(const key of Object.keys(edits)) delete pending[key];
        if(!Object.keys(pending).length) delete drafts[section];
      }
      if(section!=="layout" && layoutChanged()) await publishLayoutDraft();
      render();
      const success=keys?"Invitation saved. The website is updating live.":"Published successfully. The website is updating live.";
      status.textContent=success;showToast(success,"success");
    } catch(error){
      const message=friendlyError(error) || "This section could not be published.";
      status.textContent=message;showToast(message,"error");
    }
    finally{busy=false;publishState();$("signout").disabled=false;setAdminBusy(false);
      $("publish").textContent="Publish section";$("publish").removeAttribute("aria-busy");$("publish").classList.remove("is-busy");}
    } catch(error) { const message=friendlyError(error) || "This section could not be published."; status.textContent=message; showToast(message,"error"); setAdminBusy(false); }
  };
  function showInvitationError(id,message) {
    category="Invitations";render();
    const row=$("fields").querySelector('[data-invite="'+CSS.escape(id)+'"]');
    if(row) {
      row.open=true;
      const notice=make("p",message);notice.className="invitation-error";notice.setAttribute("role","alert");row.append(notice);
      row.scrollIntoView({block:"center",behavior:"instant"});
    }
    status.textContent=message;
  }
  const panel=document.querySelector(".live-panel"),frame=panel.querySelector("iframe");
  let previewTimer;
  function previewState(state) {
    clearTimeout(previewTimer);
    const loading=state==="loading";
    frame.inert=state!=="ready";
    frame.setAttribute("aria-busy",String(loading));
    $("preview-mask").hidden=state==="ready";
    $("preview-mask").classList.toggle("failed",state==="error");
    $("retry-preview").hidden=state!=="error";
    $("preview-message").textContent=loading?"Preparing preview…":state==="error"?"Preview could not load.":"";
  }
  function loadPreview() {
    previewState("loading");
    frame.src="index.html?studio-preview#home";
    previewTimer=setTimeout(()=>previewState("error"),15000);
  }
  $("retry-preview").onclick=loadPreview;
  function sendPreview(field) {
    if(!session || !frame.contentWindow) return;
    const changes={...saved};
    for(const [key,edits] of Object.entries(drafts)) changes[key]={...saved[key],...edits};
    frame.contentWindow.postMessage({type:"studio-preview",section,changes,field,editLabels:$("edit-labels").checked,slide:section==="home" && category==="Slides"?selectedSlide:null},location.origin);
  }
  window.addEventListener("message",event=>{
    if(event.origin!==location.origin || event.source!==frame.contentWindow || !session) return;
    if(event.data?.type==="studio-text" && !busy) {
      const edit=event.data;
      if(!Object.hasOwn(Studio.names,edit.section)) return;
      const inventory=Studio.fields(source,edit.section,studioData);
      const field=inventory.find(f=>f.key===edit.key && f.type==="text");
      if(!field || !Studio.valid("text",edit.value)) return;
      section=edit.section;fields=inventory;category=field.group;
      if(field.slide!==undefined) selectedSlide=field.slide;
      stage(field,edit.value);render();
    }
    if(event.data?.type==="studio-ready") sendPreview();
    if(event.data?.type==="studio-rendered") previewState("ready");
    if(event.data?.type==="studio-error") previewState("error");
  });
  $("edit-labels").onchange=()=>sendPreview();
  $("expand").onclick=()=>{
    if(document.fullscreenElement) document.exitFullscreen();
    else panel.requestFullscreen();
  };
  document.addEventListener("fullscreenchange",()=>{$("expand").textContent=document.fullscreenElement?"Close":"Expand";});
  async function seedMissing() {
    const credential=await token();
    await Promise.all(Object.keys(Studio.names).map(async key=>{
      const defaults=Object.fromEntries(Studio.fields(source,key,studioData).map(f=>[f.key,f.value]));
      const complete=values=>Object.keys(defaults).every(k=>Object.hasOwn(values,k));
      if(complete(saved[key] || {})) return;
      const url=Studio.database+"/"+key+".json?auth="+encodeURIComponent(credential);
      for(let attempt=0;attempt<4;attempt++) {
        const response=await request(url,{headers:{"X-Firebase-ETag":"true"},cache:"no-store"});
        const existing=(await json(response)) || {};
        if(complete(existing)) {saved[key]=existing;return;}
        const merged={...defaults,...existing};
        const write=await request(url,{method:"PUT",headers:{"Content-Type":"application/json","if-match":response.headers.get("ETag")},body:JSON.stringify(merged)});
        if(write.status===412) continue;
        await json(write);saved[key]=merged;return;
      }
      throw Error("This section changed during setup. Sign in again to finish syncing.");
    }));
  }
  const dirty=()=>Object.values(drafts).some(edits=>Object.keys(edits).length);
  $("signout").onclick=()=>{
    if (busy || dirty() && !confirm("Discard unpublished changes and sign out?")) return;
    clearTimeout(previewTimer);stopWatching?.();frame.removeAttribute("src");session=null;drafts={};saved={};workspace.hidden=true;gate.hidden=false;$("login").username.focus();
  };
  window.addEventListener("beforeunload",event=>{if(dirty()){event.preventDefault();event.returnValue="";}});
})();
