// andyveloper Installer V2 — paste into Scriptable Run Inline Script.
// Parameter: original Shortcut Input (text). Never execute downloaded code.
const MANIFEST="https://raw.githubusercontent.com/andyveloper97/sticky-note-widget/main/installer/manifest.json";
const CODES=["INPUT","NOT_FOUND","MANIFEST","SOURCE","FILENAME","DOWNLOAD","CONTENT","ICLOUD_FOLDER","WRITE","VERIFY","INSTALL"];
function fail(code){throw Error(code);}
async function fetchText(url){
  try{
    const req=new Request(url);req.timeoutInterval=25;
    const text=await req.loadString();
    if(req.response?.statusCode!==200||typeof text!=="string"||!text.trim())fail("DOWNLOAD");
    return text;
  }catch(_){fail("DOWNLOAD");}
}
function selectDirectory(){
  // Scriptable's own iCloud container, not a creator-specific Files bookmark.
  // Prefer iCloud; do not silently fall back after a write error in iCloud.
  for(const kind of ["iCloud","local"]){
    try{
      const fm=FileManager[kind](),dir=fm.documentsDirectory();
      if(dir&&fm.fileExists(dir)&&fm.isDirectory(dir))return {fm,dir,kind};
    }catch(_){}
  }
  fail("ICLOUD_FOLDER");
}
async function readExact(fm,path,kind){
  if(kind==="iCloud")await fm.downloadFileFromiCloud(path);
  return fm.readString(path);
}
async function install(){
  let input=args.shortcutParameter;
  if(Array.isArray(input)&&input.length===1)input=input[0];
  const id=typeof input==="string"?input.trim():"";
  if(id.length>100||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))fail("INPUT");
  let m;const raw=await fetchText(MANIFEST+"?t="+Date.now());
  try{m=JSON.parse(raw);}catch(_){fail("MANIFEST");}
  if(!m||Array.isArray(m)||typeof m!=="object")fail("MANIFEST");
  if(!Object.prototype.hasOwnProperty.call(m,id))fail("NOT_FOUND");
  const p=m[id];
  if(!p||typeof p.url!=="string"||!/^https:\/\/raw\.githubusercontent\.com\/andyveloper97\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.\/-]+\.js$/.test(p.url)||p.url.split("/").some(x=>x==="."||x===".."))fail("SOURCE");
  if(typeof p.filename!=="string"||!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.js$/.test(p.filename)||p.filename.includes(".."))fail("FILENAME");
  const code=await fetchText(p.url+"?t="+Date.now());
  if(code.length<20||/^\s*(?:<!doctype|<html|<\?xml)/i.test(code))fail("CONTENT");
  const {fm,dir,kind}=selectDirectory(),dest=fm.joinPath(dir,p.filename);
  const tmp=fm.joinPath(dir,".andy-install-"+Date.now()+"-"+Math.floor(Math.random()*1000000)+".tmp");
  try{
    // Safe retry: do not rewrite an already identical script.
    if(fm.fileExists(dest)){
      try{if(await readExact(fm,dest,kind)===code)return "ANDY_V2_OK:"+id;}catch(_){}
    }
    try{
      fm.writeString(tmp,code);
      if(!fm.fileExists(tmp)||fm.readString(tmp)!==code)fail("WRITE");
      fm.move(tmp,dest);
      if(!fm.fileExists(dest))fail("WRITE");
    }catch(_){fail("WRITE");}
    try{if(await readExact(fm,dest,kind)!==code)fail("VERIFY");}catch(_){fail("VERIFY");}
    return "ANDY_V2_OK:"+id;
  }finally{try{if(fm.fileExists(tmp))fm.remove(tmp);}catch(_){}}
}
let output;
try{output=await install();}
catch(e){output="ANDY_V2_ERROR:"+(CODES.includes(e.message)?e.message:"INSTALL");}
Script.setShortcutOutput(output);
Script.complete();
