// andyveloper Installer V2 — Scriptable Run Inline Script
// Parameter: Shortcut Input (text). Does not execute downloaded code.
const manifestURL="https://raw.githubusercontent.com/andyveloper97/sticky-note-widget/main/installer/manifest.json";
function fail(code){throw new Error(code);}
async function fetchText(url){
  const req=new Request(url); req.timeoutInterval=25;
  const text=await req.loadString();
  if(!req.response||req.response.statusCode!==200||typeof text!=="string"||!text.trim())fail("DOWNLOAD");
  return text;
}
async function install(){
  const id=typeof args.shortcutParameter==="string"?args.shortcutParameter.trim():"";
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))fail("INPUT");
  const m=JSON.parse(await fetchText(manifestURL+"?t="+Date.now()));
  if(!m||Array.isArray(m)||typeof m!=="object"||!Object.prototype.hasOwnProperty.call(m,id))fail("NOT_FOUND");
  const p=m[id];
  if(!p||typeof p.url!=="string"||!/^https:\/\/raw\.githubusercontent\.com\/andyveloper97\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.\/-]+\.js$/.test(p.url)||p.url.split("/").some(x=>x==="."||x===".."))fail("SOURCE");
  if(typeof p.filename!=="string"||!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.js$/.test(p.filename)||p.filename.includes(".."))fail("FILENAME");
  const code=await fetchText(p.url+"?t="+Date.now());
  if(code.length<20||/^\s*(?:<!doctype|<html|<\?xml)/i.test(code))fail("CONTENT");
  const fm=FileManager.iCloud(),dir=fm.documentsDirectory();
  if(!dir||!fm.fileExists(dir)||!fm.isDirectory(dir))fail("ICLOUD_FOLDER");
  const dest=fm.joinPath(dir,p.filename);
  const tmp=fm.joinPath(dir,".andy-"+Date.now()+"-"+Math.floor(Math.random()*1000000)+".tmp");
  try{
    fm.writeString(tmp,code);
    if(!fm.fileExists(tmp)||fm.readString(tmp)!==code)fail("WRITE");
    fm.move(tmp,dest);
    if(!fm.fileExists(dest))fail("WRITE");
    await fm.downloadFileFromiCloud(dest);
    if(fm.readString(dest)!==code)fail("VERIFY");
  }finally{try{if(fm.fileExists(tmp))fm.remove(tmp);}catch(_){}}
  return "ANDY_V2_OK:"+id;
}
let output;
try{output=await install();}
catch(e){
  const known=["INPUT","NOT_FOUND","SOURCE","FILENAME","DOWNLOAD","CONTENT","ICLOUD_FOLDER","WRITE","VERIFY"];
  output="ANDY_V2_ERROR:"+(known.includes(e.message)?e.message:"INSTALL");
}
Script.setShortcutOutput(output);
Script.complete();
