'use strict';
const el=id=>document.getElementById(id);
const synth=window.speechSynthesis;
const key='jaja-practice-v1';
let saved={};
try { saved=JSON.parse(localStorage.getItem(key)) || {}; } catch {}
const pools={},used={},categories={en:{},fil:{}};
const all='All sections';
let topic=Object.hasOwn(sections,saved.topic)?saved.topic:all;
for(const name of [all,...Object.keys(sections)]){el('topic').add(new Option(name,name));if(name!==all)el('bankTopic').add(new Option(name,name));}
el('topic').value=topic;
for(const [index,language] of ['en','fil'].entries()){
  const items=saved.pools?.[language];
  pools[language]=Array.isArray(items)?[...new Set(items.filter(x=>typeof x==='string'&&x.trim()))]:pairs.map(pair=>pair[index]);
  for(const [name,rows] of Object.entries(sections))for(const row of rows)categories[language][row[index]]=name;
  Object.assign(categories[language],saved.categories?.[language]);
  used[language]=new Set((Array.isArray(saved.used?.[language])?saved.used[language]:[]).filter(q=>pools[language].includes(q)));
}
let lang=saved.lang==='fil'?'fil':'en', mode=saved.mode==='listen'?'listen':'read';
let state='ready',deadline=0,interval,watchdog,generation=0,activeSlip='';
el('record').checked=saved.record===true;
el('record').onchange=save;
el('showKeywords').checked=saved.showKeywords===true;
el('showKeywords').onchange=()=>{save();paint();};
let cancelVoice=()=>{};
function stopVoice(){cancelVoice();cancelVoice=()=>{};}
function save(){
  try{localStorage.setItem(key,JSON.stringify({topic,categories,pools,used:{en:[...used.en],fil:[...used.fil]},lang,mode,showKeywords:el('showKeywords').checked,record:el('record').checked}));}
  catch{el('notice').textContent='Storage is unavailable. Changes last for this visit.';}
}
function sectionPool(){return pools[lang].filter(q=>topic===all||categories[lang][q]===topic);}
function remaining(){return sectionPool().filter(q=>!used[lang].has(q));}
function paint(){
  const count=remaining().length;
  el('remaining').textContent=count+' slip'+(count===1?'':'s')+' left';
  el('historyLink').target=state==='ready'?'_self':'_blank';
  const busy=state==='drawing'||state==='finishing'||state==='mic';
  el('draw').disabled=busy;
  el('bowl').disabled=state!=='ready';
  el('record').disabled=!['ready','prep'].includes(state);
  el('skip').disabled=el('stop').disabled=!['prep','answer','narrating','mic'].includes(state);
  el('refillPool').disabled=state==='finishing'||count===sectionPool().length;
  el('cues').hidden=!activeSlip||!el('showKeywords').checked;
  el('cues').textContent=activeSlip?'Keywords · '+keywordsFor(activeSlip,lang).join(' · '):'';
  el('playQuestion').hidden=state!=='prep';

  document.querySelector('.stage').classList.toggle('drawing',state==='drawing');
  for(const [id,current] of [['langs',lang],['modes',mode]]){
    for(const btn of el(id).children){btn.setAttribute('aria-pressed',btn.value===current);btn.disabled=state!=='ready';}
  }
  el('topic').disabled=state!=='ready';
  el('researchLinks').hidden=state!=='prep';
  el('card').hidden=['ready','drawing'].includes(state);
  const labels={ready:count?'Shake the bowl':sectionPool().length?'Refill & shake':'Add questions',drawing:'Drawing a slip…',narrating:'Skip narration',prep:'Start answer',mic:'Waiting for microphone…',answer:isRecording()?'Finish & save':'Finish answer',finishing:'Saving answer…'};
  el('draw').textContent=labels[state];
  const captions={ready:'Shake or tap for a question.',drawing:'Picking one question…',narrating:'Listen to your question.',prep:'Start when you’re ready, with or without audio.',mic:'Allow microphone access to record your answer.',answer:isRecording()?'Recording your answer…':'The floor is yours, Jaja.',finishing:'Saving your recording on this device.'};
  el('caption').textContent=captions[state];
}
function reset(){
  generation++;clearInterval(interval);clearTimeout(watchdog);stopVoice();state='ready';activeSlip='';paint();
}
function tick(){
  let seconds=Math.ceil((deadline-Date.now())/1000);
  if(seconds<=0&&state==='prep'){clearInterval(interval);el('phase').textContent='RESEARCH';el('time').textContent='Five minutes reached';el('caption').textContent='Keep researching or start your one-minute answer.';return;}
  if(seconds<=0){finish();return;}
  el('phase').textContent=state==='prep'?'RESEARCH':'ANSWER TIME';
  el('time').textContent='0'+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
function startClock(phase){
  clearTimeout(watchdog);state=phase;stopVoice();clearInterval(interval);
  deadline=Date.now()+(phase==='prep'?300000:60000);paint();tick();interval=setInterval(tick,150);
}
async function leave(action='stop'){
  if(state==='finishing')return;
  const wasAnswering=state==='answer';
  clearInterval(interval);clearTimeout(watchdog);generation++;state='finishing';stopVoice();paint();
  const message=isRecording()?await stopCapture():wasAnswering?await persistAnswer({id:crypto.randomUUID(),question:activeSlip,language:lang,section:categories[lang][activeSlip],date:deadline-60000}):'';
  if(action==='reset')for(const q of sectionPool())used[lang].delete(q);
  reset();save();
  el('notice').textContent=message||(action==='reset'?'The selected bowl has been refilled.':'');
  if(action==='skip')draw();
}
function finish(){return leave();}
el('skip').onclick=()=>leave('skip');
el('stop').onclick=()=>leave();
el('refillPool').onclick=()=>leave('reset');
async function beginAnswer(){
  if(state!=='prep')return;
  if(!el('record').checked){startClock('answer');return;}
  stopVoice();const id=generation;clearInterval(interval);state='mic';paint();
  try{
    const started=await startCapture({question:activeSlip,language:lang,section:categories[lang][activeSlip]},()=>id===generation&&state==='mic');
    if(started)startClock('answer');
  }catch{
    if(id!==generation)return;
    el('notice').textContent='Microphone access failed. Allow the microphone and retry, or turn off Record answers.';
    state='prep';paint();tick();if(deadline>Date.now())interval=setInterval(tick,150);
  }
};
function speakQuestion(onDone){
  stopVoice();
  let live=true,player,utterance,timeout;
  function cleanup(){
    live=false;clearTimeout(timeout);
    if(player){player.onended=player.onerror=null;player.pause();}
    if(utterance){utterance.onend=utterance.onerror=null;synth.cancel();}
  }
  cancelVoice=cleanup;
  function done(message=''){
    if(!live)return;
    cleanup();cancelVoice=()=>{};
    if(message)el('notice').textContent=message;
    onDone();
  }
  el('notice').textContent='';
  const column=lang==='en'?0:1;
  const index=pairs.findIndex(pair=>pair[column]===activeSlip);
  if(index>=0){
    player=new Audio('voice/'+lang+'-'+index+'.mp3');
    player.onended=()=>done();
    player.onerror=()=>done('Audio could not load. Tap Play question aloud to try again.');
    player.play().catch(()=>done('Tap Play question aloud to enable audio and check your media volume.'));
  }else if(synth&&window.SpeechSynthesisUtterance){
    utterance=new SpeechSynthesisUtterance(activeSlip);
    const voices=synth.getVoices(),match=voices.find(v=>(column?/^(fil|tl)\b/i:/^en\b/i).test(v.lang));
    if(voices.length&&!match){done('Install a matching speech voice on your device to hear this custom question.');return;}
    utterance.lang=match?.lang||(column?'fil-PH':'en-US');
    if(match)utterance.voice=match;
    utterance.rate=.9;utterance.onend=()=>done();
    utterance.onerror=()=>done('The device could not read this custom question. Check its speech voices or tap to retry.');
    synth.resume();synth.speak(utterance);
  }else{done('This browser needs a speech voice to read custom questions.');return;}
  timeout=setTimeout(()=>done('Playback timed out. Tap Play question aloud to retry.'),Math.max(30000,activeSlip.length*200));
}
el('playQuestion').onclick=()=>{if(state==='prep')speakQuestion(()=>{});};
function draw(){
  if(state!=='ready'||document.querySelector('dialog[open]'))return;
  if(!sectionPool().length){openBank();return;}
  let options=remaining();if(!options.length){for(const q of sectionPool())used[lang].delete(q);options=remaining();}
  activeSlip=options[Math.floor(Math.random()*options.length)];used[lang].add(activeSlip);save();
  el('searchLink').href='https://www.google.com/search?q='+encodeURIComponent(activeSlip);el('question').textContent=activeSlip;el('question').lang=lang;el('notice').textContent='';
  state='drawing';paint();
  const id=++generation;
  let voiceDone=mode!=='listen';
  if(!voiceDone)speakQuestion(()=>{voiceDone=true;if(id===generation&&state==='narrating')startClock('prep');});
  setTimeout(()=>{
    if(id!==generation)return;
    if(voiceDone){startClock('prep');return;}
    state='narrating';el('phase').textContent='YOUR QUESTION';el('time').textContent='';paint();
  },matchMedia('(prefers-reduced-motion: reduce)').matches?50:1400);
}
el('topic').onchange=()=>{topic=el('topic').value;reset();save();};
el('bowl').onclick=draw;
el('draw').onclick=()=>{if(state==='prep')beginAnswer();else if(state==='answer')finish();else if(state==='narrating')startClock('prep');else draw();};
el('langs').onclick=e=>{if(e.target.value){lang=e.target.value;reset();save();}};
el('modes').onclick=e=>{if(e.target.value){mode=e.target.value;paint();save();}};
el('shake').onchange=async e=>{
  if(!e.target.checked)return;
  try{if(!window.DeviceMotionEvent)throw Error();
    if(typeof DeviceMotionEvent.requestPermission==='function'&&await DeviceMotionEvent.requestPermission()!=='granted')throw Error();
    el('notice').textContent='Shake your phone once to draw when ready.';
  }catch{el('shake').checked=false;el('notice').textContent='Motion access is unavailable. Tap the bowl to draw.';}
};
let previous,lastShake=0;
window.addEventListener('devicemotion',e=>{
  if(!el('shake').checked||document.hidden)return;
  const a=e.accelerationIncludingGravity;if(!a||a.x==null)return;
  if(previous&&Math.hypot(a.x-previous.x,a.y-previous.y,a.z-previous.z)>16&&Date.now()-lastShake>1600){lastShake=Date.now();draw();}
  previous={x:a.x,y:a.y,z:a.z};
});
function renderList(){
 const language=el('pool').value, list=el('list');list.replaceChildren();
 pools[language].forEach((q,i)=>{
   if(categories[language][q]!==el('bankTopic').value)return;
   const row=document.createElement('div'),label=document.createElement('span'),edit=document.createElement('button');
   row.className='qrow';label.textContent=q;edit.textContent='Edit';
   edit.onclick=()=>{
     const field=document.createElement('textarea'),cancel=document.createElement('button');
     field.value=q;field.setAttribute('aria-label','Edit question');label.replaceWith(field);field.focus();edit.textContent='Save';cancel.textContent='Cancel';row.append(cancel);cancel.onclick=renderList;
     edit.onclick=()=>{const revised=field.value.trim();if(!revised||pools[language].some((v,j)=>j!==i&&v===revised)){el('feedback').textContent='Enter a unique question.';return;}
       categories[language][revised]=categories[language][q];pools[language][i]=revised;if(used[language].delete(q))used[language].add(revised);save();paint();renderList();el('feedback').textContent='Question saved.';};
   };row.append(label,edit);list.append(row);
 });
}
function openBank(){el('pool').value=lang;el('bankTopic').value=topic===all?Object.keys(sections)[0]:topic;el('feedback').textContent='';renderList();el('library').showModal();}
el('bankTopic').onchange=renderList;el('bank').onclick=openBank;el('studio').onclick=()=>el('draw').focus();el('close').onclick=()=>el('library').close();el('pool').onchange=()=>{el('feedback').textContent='';renderList();};
function append(lines,language,section=el('bankTopic').value){const list=pools[language],existing=new Set(list);let count=0;
 for(const line of lines){const q=line.trim();if(q&&!existing.has(q)){existing.add(q);list.push(q);categories[language][q]=section;count++;}}
 save();renderList();paint();el('feedback').textContent=count?count+' question'+(count===1?'':'s')+' added.':'Enter a new question. Blank lines and duplicates are skipped.';return count;
}
el('add').onclick=()=>{if(append([el('entry').value],el('pool').value))el('entry').value='';};
el('import').onclick=()=>el('file').click();el('file').onchange=async e=>{const file=e.target.files[0],language=el('pool').value,section=el('bankTopic').value;if(!file)return;try{append((await file.text()).split(/\r?\n/),language,section);}catch{el('feedback').textContent='This file could not be read.';}e.target.value='';};
synth?.getVoices();el('phase').setAttribute('role','status');paint();
