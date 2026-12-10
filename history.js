'use strict';
const field=id=>document.getElementById(id);
let answers=[],urls=[];
const languageName=value=>value==='fil'?'Filipino':'English';
function renderHistory(){
  let showCues=false;try{showCues=JSON.parse(localStorage.getItem('jaja-practice-v1'))?.showKeywords===true;}catch{}
  const list=field('entries');list.replaceChildren();urls.forEach(url=>URL.revokeObjectURL(url));urls=[];
  const query=field('query').value.trim().toLocaleLowerCase();
  const items=answers.filter(a=>a.question.toLocaleLowerCase().includes(query)
    &&(!field('category').value||field('category').value===a.section)
    &&(!field('language').value||field('language').value===a.language)
    &&(!field('audioFilter').value||(field('audioFilter').value==='yes')===Boolean(a.blob)));
  field('summary').textContent=items.length?items.length+' answer'+(items.length===1?'':'s'):answers.length?'No answers match these filters.':'Your history starts when you finish your first answer.';
  const groups=new Map();
  for(const a of items){
    const date=new Date(a.date);
    const key={day:date.toLocaleDateString(undefined,{dateStyle:'long'}),language:languageName(a.language),section:a.section||'Uncategorized',none:''}[field('group').value];
    if(!groups.has(key)){const group=document.createElement('section');if(key){const h=document.createElement('h2');h.textContent=key;group.append(h);}list.append(group);groups.set(key,group);}
    const card=document.createElement('article'),q=document.createElement('h3'),meta=document.createElement('p');
    q.textContent=a.question;q.lang=a.language;meta.textContent=[date.toLocaleString(),languageName(a.language),a.section,a.blob?'Recorded':'Without recording'].filter(Boolean).join(' · ');
    card.append(meta,q);
    if(showCues){const cues=document.createElement('p');cues.textContent='Keywords · '+keywordsFor(a.question,a.language).join(' · ');card.append(cues);}
    if(a.blob){const url=URL.createObjectURL(a.blob);urls.push(url);const player=document.createElement('audio');player.src=url;player.controls=true;player.preload='none';card.append(player,downloadLink(a,url));}
    groups.get(key).append(card);
  }
}
async function loadHistory(){
  try{answers=(await accessClips('readonly',store=>store.getAll())).sort((a,b)=>b.date-a.date);}
  catch{field('summary').textContent='Browser storage is unavailable. Open this page in the browser you use for practice.';return;}
  const select=field('category'),previous=select.value;select.length=1;
  for(const name of [...new Set(answers.map(a=>a.section).filter(Boolean))].sort())select.add(new Option(name,name));
  select.value=previous;renderHistory();
}
for(const id of ['query','category','language','audioFilter','group'])field(id).addEventListener('input',renderHistory);
window.addEventListener('pageshow',loadHistory);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadHistory();});
