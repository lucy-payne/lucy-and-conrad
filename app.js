import { API_BASE } from "./config.js";
import { CHUNK_SIZE, MAX_FILES, validateFile, mediaType } from "./upload-rules.mjs";
import "./navigation.js";

const byId=id=>document.getElementById(id);
const ui={input:byId("file-input"),choose:byId("choose-files"),selection:byId("selection"),list:byId("file-list"),guest:byId("guest-name"),upload:byId("upload-button"),status:byId("upload-status"),notice:byId("notice"),success:byId("success"),form:byId("upload-form"),refresh:byId("refresh-album")};
let event=new URL(location.href).searchParams.get("event")||"";
let accessExpiresAt=0,accessRequest=null;
let items=[],busy=false,config=null,configFailed=false;
const rows=new Map();
const size=bytes=>bytes<1048576?`${Math.ceil(bytes/1024)} KB`:`${(bytes/1048576).toFixed(1)} MB`;
function notice(message="") {ui.notice.textContent=message;ui.notice.hidden=!message;}

async function api(path,options={}) {
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);
  try {
    const response=await fetch(new URL(path,API_BASE),{...options,credentials:"omit",signal:controller.signal});
    let body;try{body=await response.json();}catch{throw new Error("We couldn’t reach the album. Please try again.");}
    if(!response.ok)throw new Error(body.error||"Please try again.");
    return body;
  } finally {clearTimeout(timeout);}
}

async function ensureGuestAccess() {
  if(event&&(!accessExpiresAt||accessExpiresAt>Date.now()+60000))return event;
  if(!accessRequest)accessRequest=api("guest/session",{method:"POST"}).then(result=>{
    if(typeof result.pass!=="string"||!result.pass||!Number.isSafeInteger(result.expiresAt)||result.expiresAt<=Date.now())throw new Error("Could not prepare uploads. Select Check again to retry.");
    event=result.pass;accessExpiresAt=result.expiresAt;return event;
  }).finally(()=>{accessRequest=null;});
  return accessRequest;
}

function updateControls() {
  const done=items.filter(item=>item.status==="done").length;
  const finished=items.length>0&&done===items.length;
  ui.form.hidden=finished;ui.success.hidden=!finished;
  byId("card-title").textContent=finished?"Upload complete":"Upload photos and videos";
  byId("card-description").hidden=finished;
  byId("card-description").textContent=finished?"Your files have been saved.":"Choose your files, then select Upload. Keep this page open until the upload is complete.";
  byId("success-count").textContent=`${done} ${done===1?"file":"files"} uploaded.`;
  ui.choose.disabled=busy;ui.input.disabled=busy;ui.guest.disabled=busy;
  ui.upload.disabled=busy||!items.length||!config?.open||!config?.connected||!event;
  const failed=items.some(item=>item.status==="error");
  ui.upload.textContent=busy?"Uploading…":failed?"Retry unfinished uploads":items.length?`Upload ${items.length} ${items.length===1?"file":"files"}`:"Upload";
  ui.selection.hidden=!items.length;
  byId("selection-count").textContent=`${items.length} ${items.length===1?"file":"files"} selected`;
  byId("selection-size").textContent=size(items.reduce((total,item)=>total+item.file.size,0));
  byId("drop-title").textContent=items.length?"Add more files":"Choose photos and videos";
  ui.refresh.hidden=!configFailed||busy;
  ui.status.hidden=!busy&&!!config?.connected&&!!config?.open&&!!event&&!configFailed;
  if(busy)ui.status.textContent=`${done} of ${items.length} files uploaded.`;
  else if(configFailed)ui.status.textContent="Could not prepare uploads. Select Check again to retry.";
  else if(!config)ui.status.textContent="Checking upload availability…";
  else if(!config.connected||!config.open)ui.status.textContent="Uploads are currently closed. Please try again later.";
  else if(!event)ui.status.textContent="Preparing upload access…";
  else ui.status.textContent="Keep this page open until the upload is complete.";
  for(const item of items)renderItem(item);
}

function renderItem(item) {
  let row=rows.get(item.id);
  if(!row) {
    row=document.createElement("li");row.className="file-item";
    row.innerHTML=`<div class="file-preview"><span>${mediaType(item.file.name,item.file.type)?.startsWith("image/")?"Photo":"Video"}</span></div><div class="file-detail"><strong></strong><span></span><div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" hidden><div></div></div><p class="file-error" hidden></p></div><button type="button" class="remove-button">Remove</button>`;
    row.querySelector("strong").textContent=item.file.name;
    row.querySelector("strong").title=item.file.name;
    if(mediaType(item.file.name,item.file.type)?.startsWith("image/")) {
      const image=document.createElement("img");image.src=item.preview;image.alt="";image.addEventListener("error",()=>image.remove(),{once:true});row.querySelector(".file-preview").append(image);
    }
    const remove=row.querySelector("button");remove.setAttribute("aria-label",`Remove ${item.file.name}`);
    remove.addEventListener("click",()=>{if(busy)return;items=items.filter(value=>value.id!==item.id);URL.revokeObjectURL(item.preview);row.remove();rows.delete(item.id);updateControls();});
    row.querySelector(".progress-track").setAttribute("aria-label",`Uploading ${item.file.name}`);
    rows.set(item.id,row);ui.list.append(row);
  }
  const detail=row.querySelector(".file-detail");
  detail.querySelector("span").textContent=item.status==="done"?"Uploaded":item.status==="uploading"?`Uploading · ${item.progress}%`:size(item.file.size);
  const track=row.querySelector(".progress-track");track.hidden=item.status!=="uploading";track.setAttribute("aria-valuenow",String(item.progress));track.firstElementChild.style.width=`${item.progress}%`;
  const error=row.querySelector(".file-error");error.hidden=!item.error;error.textContent=item.error||"";
  row.querySelector("button").hidden=busy||item.status==="done";
}

function addFiles(files) {
  if(busy)return;
  const errors=[];
  for(const file of Array.from(files)) {
    const invalid=validateFile({name:file.name,size:file.size,type:file.type});
    if(invalid){errors.push(`${file.name}: ${invalid}`);continue;}
    if(items.some(item=>item.file.name===file.name&&item.file.size===file.size&&item.file.lastModified===file.lastModified))continue;
    if(items.length>=MAX_FILES){errors.push("You can select up to 100 files at a time.");break;}
    items.push({id:crypto.randomUUID(),file,preview:URL.createObjectURL(file),status:"ready",progress:0,offset:0,session:null});
  }
  ui.input.value="";notice(errors.slice(0,3).join(" "));updateControls();
}

function sendChunk(item,offset) {
  return new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();xhr.open("POST",new URL("upload/chunk",API_BASE));xhr.timeout=180000;
    xhr.setRequestHeader("Content-Type","application/octet-stream");xhr.setRequestHeader("x-wedding-event",event);xhr.setRequestHeader("x-upload-session",item.session);xhr.setRequestHeader("x-upload-offset",String(offset));
    xhr.upload.onprogress=e=>{item.progress=Math.min(99,Math.round((offset+e.loaded)/item.file.size*100));renderItem(item);};
    xhr.onerror=()=>reject(new Error("Connection interrupted. Tap Retry when you’re back online."));
    xhr.ontimeout=()=>reject(new Error("This upload timed out. Check your connection and tap Retry."));
    xhr.onload=()=>{try{const result=JSON.parse(xhr.responseText);if(xhr.status>=200&&xhr.status<300)resolve(result);else reject(new Error(result.error||"Upload interrupted. Please retry."));}catch{reject(new Error("Upload interrupted. Please retry."));}};
    xhr.send(item.file.slice(offset,Math.min(item.file.size,offset+CHUNK_SIZE)));
  });
}

async function uploadAll() {
  if(busy||!config?.connected||!config?.open)return;
  busy=true;notice();updateControls();let wake;
  try {
    try{wake=await navigator.wakeLock?.request("screen");}catch{}
    for(const item of items) {
      if(item.status==="done")continue;
      item.status="uploading";item.error="";renderItem(item);
      try {
        await ensureGuestAccess();
        if(!item.session) {
          const result=await api("upload/start",{method:"POST",headers:{"Content-Type":"application/json","x-wedding-event":event},body:JSON.stringify({name:item.file.name,size:item.file.size,type:item.file.type,guest:ui.guest.value,batch:item.id,index:0})});item.session=result.session;
        } else {
          const status=await api("upload/status",{method:"POST",headers:{"x-wedding-event":event,"x-upload-session":item.session}});item.offset=status.offset;
          if(status.done){item.status="done";item.progress=100;updateControls();continue;}
        }
        let finished=false;
        while(item.offset<item.file.size) {
          await ensureGuestAccess();
          const previous=item.offset,result=await sendChunk(item,previous);
          if(!result.done&&result.offset<=previous)throw new Error("The upload paused. Tap Retry to continue.");
          item.offset=result.offset;item.progress=Math.min(99,Math.round(item.offset/item.file.size*100));renderItem(item);
          if(result.done){finished=true;break;}
        }
        if(!finished)throw new Error("Upload confirmation is pending. Tap Retry to check it.");
        item.status="done";item.progress=100;
      } catch(error){item.status="error";item.error=error instanceof Error?error.message:"Please retry your upload.";}
      updateControls();
    }
  } finally {try{await wake?.release();}catch{}busy=false;updateControls();}
}

async function loadConfig() {
  if(busy)return;
  configFailed=false;ui.refresh.disabled=true;updateControls();
  try {
    config=await api("config");
    if(config.open&&config.connected)await ensureGuestAccess();
    const title=config.title.replace(/\bwedding\b/gi,"Wedding");byId("wedding-title").textContent=title;document.title=`${title} · Photos and videos`;
    byId("wedding-date").textContent=config.date?new Date(`${config.date}T12:00:00`).toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"}):"";
  } catch {config=null;configFailed=true;}
  finally {ui.refresh.disabled=false;updateControls();}
}

ui.choose.addEventListener("click",()=>ui.input.click());
ui.input.addEventListener("change",()=>addFiles(ui.input.files));
ui.choose.addEventListener("dragover",e=>{e.preventDefault();if(!busy)ui.choose.classList.add("dragging");});
ui.choose.addEventListener("dragleave",()=>ui.choose.classList.remove("dragging"));
ui.choose.addEventListener("drop",e=>{e.preventDefault();ui.choose.classList.remove("dragging");addFiles(e.dataTransfer.files);});
ui.upload.addEventListener("click",uploadAll);
ui.refresh.addEventListener("click",loadConfig);
byId("share-more").addEventListener("click",()=>{for(const item of items)URL.revokeObjectURL(item.preview);items=[];rows.clear();ui.list.replaceChildren();notice();updateControls();});
window.addEventListener("beforeunload",e=>{if(busy){e.preventDefault();e.returnValue="";}});
window.addEventListener("pagehide",()=>{for(const item of items)URL.revokeObjectURL(item.preview);});
window.addEventListener("pageshow",e=>{if(e.persisted){for(const item of items){item.preview=URL.createObjectURL(item.file);const image=rows.get(item.id)?.querySelector("img");if(image)image.src=item.preview;}}});
window.addEventListener("online",()=>{if(!busy)loadConfig();});
loadConfig();
