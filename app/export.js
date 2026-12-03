const $=id=>document.getElementById(id);
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
window.renderExport=async payload=>{
  document.body.dataset.skin=payload.skin;document.documentElement.lang=payload.lang==='en'?'en':'zh-CN';
  const t=(key,values)=>DayloI18n.t(key,payload.lang,values);
  const d=new Date(payload.date+'T12:00:00');
  $('heading').textContent=payload.title;$('edition').textContent=payload.edition;$('year').textContent=d.getFullYear();
  $('subtitle').textContent=d.toLocaleDateString('en-US',{month:'long'});
  $('dateText').textContent=payload.date.replaceAll('-',' / ')+'  '+d.toLocaleDateString(payload.lang==='en'?'en-US':'zh-CN',{weekday:'short'});
  if(payload.skin===5)$('heading').replaceChildren(...Array.from(payload.title,c=>node('span','',c===' '?'\u00a0':c)));
  let ordinal=0,total=0,done=0;
  for(const group of payload.groups){
    const section=node('section','task-group'+(group.id==='priority'?' priority':''));
    const head=node('div','group-head');head.append(node('span','',group.name),node('span','group-count',String(group.tasks.filter(t=>!t.done).length)));section.append(head);
    for(const task of group.tasks){
      ordinal++;total++;if(task.done)done++;
      const row=node('div','task'+(task.done?' done':'')+(task.bold?' bold':''));
      const number=String(ordinal);row.append(node('span','row-number',payload.skin===6?number:number.padStart(2,'0')),node('span','check export-check'+(task.done?' done':'')));
      const content=node('div','task-content');
      if(task.time){const meta=node('span','task-meta');meta.append(node('time','',task.time));content.append(meta);}
      const text=node('span','task-text',task.text);text.dataset.color=task.color||0;content.append(text);row.append(content);section.append(row);
    }
    $('groups').append(section);
  }
  if(!total)$('groups').append(node('div','export-empty',t('今日尚无待办')));
  if(payload.notes!==null){const notes=node('section','notes');notes.append(node('div','export-note-title',t('每日备注')),node('div','export-note-text',payload.notes));$('scroll').append(notes);}
  $('progress').textContent=t('已完成 {done} / {total}',{done,total});
  await document.fonts.ready;await Promise.all(Array.from(document.images,img=>img.decode()));
  return Math.ceil($('paper').getBoundingClientRect().height);
};
