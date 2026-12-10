'use strict';
let capture=null;

function recordingsDB(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('jaja-answers',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('clips',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function accessClips(mode,operation){
  const db=await recordingsDB();
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('clips',mode);
      const request=operation(tx.objectStore('clips'));
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close();}
}
function isRecording(){return !!capture;}
async function startCapture(metadata,stillWanted){
  if(!window.MediaRecorder||!navigator.mediaDevices?.getUserMedia)throw Error('Microphone unavailable');
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});
  const release=()=>stream.getTracks().forEach(track=>track.stop());
  if(!stillWanted()){release();return false;}
  try{
    const recorder=new MediaRecorder(stream),chunks=[];
    const started=Date.now();
    let resolveResult;
    const result=new Promise(resolve=>{resolveResult=resolve;});
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    recorder.onstop=async()=>{
      release();
      const clip={...metadata,id:crypto.randomUUID(),date:started};
      if(chunks.length)clip.blob=new Blob(chunks,{type:recorder.mimeType||chunks[0].type});
      const message=await persistAnswer(clip);
      resolveResult(chunks.length?message:'No audio was captured. '+message);
    };
    recorder.start(250);capture={recorder,result};return true;
  }catch(error){release();throw error;}
}
async function stopCapture(){
  if(!capture)return '';
  const {recorder,result}=capture;
  capture=null;if(recorder.state!=='inactive')recorder.stop();
  return result;
}

function downloadLink(clip,url){
  const link=document.createElement('a');
  const type=clip.blob.type,ext=type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm';
  link.href=url;link.textContent='Download audio';
  link.download='Jaja-'+new Date(clip.date).toISOString().slice(0,19).replace(/:/g,'-')+'-'+clip.question.replace(/[^\p{L}\p{N}]+/gu,'-').slice(0,50)+'.'+ext;
  return link;
}
async function persistAnswer(clip){
  try{await accessClips('readwrite',store=>store.put(clip));return 'Saved to Answer history.';}
  catch{
    if(!clip.blob)return 'Browser storage is unavailable. This answer could not be saved.';
    const link=downloadLink(clip,URL.createObjectURL(clip.blob));
    link.textContent='Download unsaved audio: '+clip.question;
    document.getElementById('rescue').append(link);
    return 'Browser storage is unavailable. Download your audio before leaving.';
  }
}
