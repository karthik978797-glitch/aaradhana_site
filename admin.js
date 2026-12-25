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
  let fields=[], stopWatching, selectedSlide=0, draggedSection=null;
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
  function publishState() {
    $("publish").disabled=busy || !Object.keys(drafts[section] || {}).length;

    $("sections").inert=busy; $("tabs").inert=busy; $("fields").inert=busy;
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
      const row=make("li");row.append(make("span",Studio.names[id]));
      for(const [step,label] of [[-1,"Move up"],[1,"Move down"]]) {
        const button=make("button",step<0?"↑":"↓");
        button.setAttribute("aria-label",label+" / "+Studio.names[id]);
        button.disabled=!ids[index+step];button.onclick=()=>moveSection(id,ids[index+step]);row.append(button);
      }
      list.append(row);
    });
    return list;
  }
  function slideControls(values) {
    const box=make("div");box.className="slide-editor";
    const countField=fields.find(f=>f.key==="slide_count"), count=Number(values.slide_count || 3);
    selectedSlide=Math.min(selectedSlide,count-1);
    const options=make("div");options.className="slide-picker";
    for(let index=0;index<count;index++) {
      const photo=fields.find(f=>f.slide===index && f.prop==="image");
      const button=make("button");button.setAttribute("aria-pressed",String(index===selectedSlide));
      const img=make("img");img.src=values[photo.key] || photo.value;img.alt="";
      button.append(img,make("span","Photo "+(index+1)));
      button.onclick=()=>{selectedSlide=index;renderFields();sendPreview();};options.append(button);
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
    box.append(options,actions);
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
      thumbnail=make("img");thumbnail.alt="Current image";thumbnail.loading="lazy";if(value) thumbnail.src=value;card.append(thumbnail);
    }
    input.oninput=()=>{
      stage(field,input.value);
      input.setCustomValidity(Studio.valid(field.type,input.value)?"":"Enter a valid website address or local asset path.");
      if (thumbnail && Studio.valid("image",input.value)) thumbnail.src=input.value;
    };
    reset.onclick=()=>{stage(field,field.value);renderFields();};
    if (field.type==="image" && field.slide!==undefined) {
      const advanced=make("details");advanced.append(make("summary","Image address"),input);card.append(advanced);
    } else card.append(input);
    if (field.type==="image") {
      const picker=make("input");picker.type="file";picker.accept="image/jpeg,image/webp,image/png,image/avif,image/gif";
      const fileLabel=make("label",field.slide!==undefined?"Choose a photo to upload":"Upload a replacement");fileLabel.className="upload-label";fileLabel.append(picker);card.append(fileLabel);
      picker.onchange=async()=>{
        if (!picker.files.length) return;
        card.classList.add("uploading");card.setAttribute("aria-busy","true");
        busy=true;publishState();status.textContent="Uploading to Cloudinary…";
        try { const url=await upload(picker.files[0]);input.value=url;thumbnail.src=url;stage(field,url); }
        catch(error){status.textContent=error.message;}
        finally { card.classList.remove("uploading");card.removeAttribute("aria-busy");busy=false;publishState(); }
      };
    }
    return card;
  }
  function memberControls(field,values) {
    const members=JSON.parse(values.members || "[]");
    const box=make("div");
    const save=()=>stage(field,JSON.stringify(members));
    members.forEach((member,index)=>{
      const card=make("article");card.className="field";
      card.append(make("strong","Member "+(index+1)));
      for(const [key,label] of [["name","Name"],["role","Role"]]) {
        const wrap=make("label",label), input=make("input");
        input.value=member[key];input.oninput=()=>{member[key]=input.value;save();};wrap.append(input);card.append(wrap);
      }
      const image=make("img");image.alt="Member portrait";image.hidden=!member.image;
      if(member.image) image.src=member.image;
      const label=make("label","Upload portrait"),picker=make("input");picker.type="file";picker.accept="image/jpeg,image/png,image/webp,image/avif,image/gif";
      picker.onchange=async()=>{
        if(!picker.files.length) return;
        busy=true;publishState();status.textContent="Uploading portrait...";
        try {member.image=await upload(picker.files[0]);image.src=member.image;image.hidden=false;save();}
        catch(error){status.textContent=error.message;}
        finally{busy=false;publishState();}
      };
      const remove=make("button","Remove member");
      remove.onclick=()=>{members.splice(index,1);save();renderFields();};
      label.append(picker);card.append(image,label,remove);box.append(card);
    });
    const add=make("button","Add team member");
    add.onclick=()=>{members.push({name:"",role:"",image:""});save();renderFields();$("fields").querySelectorAll('input:not([type=file])')[members.length*2-2]?.focus();};
    box.append(add);return box;
  }
  function invitationControls(values) {
    const box=make("div"), add=make("button","Add invitation");
    box.className="invitation-editor";add.className="primary add-invitation";
    box.append(add);
    const extra=(key,label,type="text")=>({key,label,type,value:""});
    const originals=[...source.querySelectorAll(".design-grid [data-design]")];
    const items=originals.map(button=>{
      const title=fields.find(f=>f.element===button && f.textNode);
      const image=fields.find(f=>f.element===button.querySelector("img") && f.type==="image");
      return {id:button.dataset.design,title,image,custom:false};
    });
    for(const key of Object.keys(values).filter(k=>/^invite_[\w-]+_name$/.test(k) && values[k]!=null).sort()) {
      const id=key.slice(7,-5);
      items.push({id,title:extra(key,"Design name"),image:extra("invite_"+id+"_image","Cover image","image"),custom:true});
    }
    for(const item of items) {
      const details=make("details"),summary=make("summary",values[item.title.key] || item.title.value || "New invitation");
      details.className="extra-fields invitation-row";details.dataset.invite=item.id;details.append(summary);
      const keys=[item.title.key,item.image.key,"price_"+item.id];
      const info=make("small",item.custom && !Studio.valid("image",values[item.image.key])?"Cover image required":"");
      info.className="invitation-status";summary.append(info);
      const title=control({...item.title,label:"Design name"},values);
      title.querySelector("input,textarea").addEventListener("input",e=>{summary.textContent=e.target.value || "New invitation";});
      const price=control(extra("price_"+item.id,"Price in rupees","price"),values);
      details.append(title,control({...item.image,label:"Cover image"},values),price);
      const actions=make("div");actions.className="invitation-actions";
      const saveCard=make("button","Save invitation");saveCard.className="primary";
      saveCard.onclick=()=>publishSection(keys);
      actions.append(saveCard);
      if(item.custom) {
        const remove=make("button","Remove invitation");
        remove.onclick=()=>{for(const key of [item.title.key,item.image.key,"price_"+item.id]) stage({key,value:null},null);renderFields();};
        actions.append(remove);
      }
      details.append(actions);box.append(details);
    }
    add.onclick=()=>{
      const id=crypto.randomUUID();
      stage(extra("invite_"+id+"_name","Design name"),"New invitation");
      renderFields();
      const details=$("fields").querySelector('[data-invite="'+id+'"]');
      details.open=true;details.querySelector("input").select();
    };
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
    if(category==="Members") { $("fields").replaceChildren(memberControls(visible[0],values));publishState();return; }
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
    for (const group of groups) {
      const button=make("button",group);button.setAttribute("aria-pressed",String(group===category));
      button.onclick=()=>{category=group;render();};$("tabs").append(button);
    }
    status.textContent=Object.keys(drafts[section] || {}).length?"Unpublished changes in this section.":"";
    renderFields();sendPreview();
  }
  $("manage-order").onclick=()=>{if(!busy){section="layout";category="Layout";render();}};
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
      message.textContent=/INVALID_(LOGIN_CREDENTIALS|PASSWORD)|EMAIL_NOT_FOUND/.test(error.message)?"Check your username and password.":error.message;
    } finally {submit.disabled=false;submit.removeAttribute("aria-busy");submit.textContent="Sign in";}
  };
  async function token() {
    if (Date.now()+60000<session.expires) return session.token;
    const url="https://securetoken.googleapis.com/v1/token?key="+authUrl.split("key=")[1];
    const data=await request(url,{method:"POST",body:new URLSearchParams({grant_type:"refresh_token",refresh_token:session.refresh})}).then(json);
    session={token:data.id_token,refresh:data.refresh_token,expires:Date.now()+Number(data.expires_in)*1000};
    return session.token;
  }
  $("publish").onclick=()=>publishSection();
  async function publishSection(keys) {
    if(busy) return;
    const pending=drafts[section] || {};
    const edits=Object.fromEntries(Object.entries(pending).filter(([key])=>!keys || keys.includes(key)));
    if(!Object.keys(edits).length) {status.textContent="Already saved.";return;}
    if(section==="designs") {
      const values=sectionValues();
      for(const [key,value] of Object.entries(values)) {
        if(keys && !keys.includes(key)) continue;
        if(key.startsWith("price_") && value && !Studio.valid("price",value)) {showInvitationError(key.slice(6),"Enter a rupee amount with up to two decimal places.");return;}
        if(key.startsWith("invite_") && key.endsWith("_name") && value!=null &&
          (!value.trim() || !Studio.valid("image",values[key.slice(0,-5)+"_image"]))) {
          showInvitationError(key.slice(7,-5),"Add a design name and upload a cover image before saving.");return;
        }
      }
    }
    for (const f of fields) {
      if (edits[f.key]!=null && edits[f.key]!==f.value && !Studio.valid(f.type,edits[f.key])) {
        category=f.group;render();status.textContent="Check the value for "+f.label+".";document.getElementById("field-"+f.key)?.focus();return;
      }
    }
    busy=true;publishState();$("signout").disabled=true;$("publish").textContent="Publishing…";$("publish").setAttribute("aria-busy","true");status.textContent="Saving this section to Firebase…";
    try {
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
      render();status.textContent=keys?"Invitation saved. The website is updating live.":"Published. The website is updating live.";
    } catch(error){status.textContent=error.message;}
    finally{busy=false;publishState();$("signout").disabled=false;
      $("publish").textContent="Publish section";$("publish").removeAttribute("aria-busy");}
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
