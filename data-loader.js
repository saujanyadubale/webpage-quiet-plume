// Buffer the response before decoding: avoid coupling network and gzip backpressure.
export async function fetchBytes(url,{timeout=30000}={}) {
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try {
  const r=await fetch(url,{signal:controller.signal});
  if(!r.ok)throw new Error(`${url}: HTTP ${r.status}`);
  let bytes=new Uint8Array(await r.arrayBuffer());
  // Some hosts/browser caches already decode Content-Encoding: gzip.
  if(bytes[0]===31&&bytes[1]===139){
   if(typeof DecompressionStream==='undefined')throw new Error('This browser cannot decode compressed teaching data. Try a current browser.');
   const decoded=new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   bytes=new Uint8Array(await Promise.race([decoded,new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(new Error('Data decoding timed out. Reload to retry.')),{once:true}))]));
  }
  return bytes;
 } catch(e){throw new Error(e.name==='AbortError'?'Data loading timed out. Reload to retry.':e.message)} finally{clearTimeout(timer)}
}
export async function fetchJSON(url){return JSON.parse(new TextDecoder().decode(await fetchBytes(url)))}
export async function fetchArray(url,Type,expectedBytes){const b=await fetchBytes(url);if(b.byteLength!==expectedBytes)throw new Error(`${url}: expected ${expectedBytes} bytes, got ${b.byteLength}`);return new Type(b.buffer,b.byteOffset,b.byteLength/Type.BYTES_PER_ELEMENT)}
export function loadImage(url,{timeout=30000}={}){
 return new Promise((resolve,reject)=>{
  const image=new Image(),timer=setTimeout(()=>{image.src='';reject(new Error('Map loading timed out. Reload to retry.'))},timeout);
  image.onload=()=>{clearTimeout(timer);resolve(image)};
  image.onerror=()=>{clearTimeout(timer);reject(new Error('Map image could not load. Reload to retry.'))};
  image.src=url;
 });
}
