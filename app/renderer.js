const $ = id => document.getElementById(id);
const M = PaperModel;
DayloI18n.bind();
const tr=(key,values)=>DayloI18n.t(key,state?.lang||'zh',values);
const groupName=g=>g.id==='priority'?tr('优先事项'):g.id==='general'?tr('一般事项'):g.name;
const weekday=d=>d.toLocaleDateString(state.lang==='en'?'en-US':'zh-CN',{weekday:'short'});
const nativeBridge = window.desktop;
let state, date=M.today(), editing=null, saveQueue=Promise.resolve(), saveFailed=false;
let deletingGroup=null, draggedId=null, selectedColor=0, calendarYear, calendarMonth;
const colorNames=[
  ['默认','苔绿','赭红','靛蓝','暖棕'],['默认','森林绿','酒红','藏蓝','古铜'],
  ['默认','橄榄绿','印泥红','档案蓝','烟棕'],['默认','苔绿','砖红','深蓝','可可'],
  ['默认','松绿','暗红','墨蓝','咖啡'],['默认','深绿','莓红','紫灰','栗棕'],
  ['默认','橄榄绿','玫瑰红','鸢尾紫','焦糖棕']
];
const themes=[
  ['复古信笺','TO-DO LIST','DAILY NOTES'],
  ['墨绿手账','To Do List','DAILY TASK LIST'],
  ['拼贴档案','MY DAILY LIST','DAY / DATE'],
  ['橘红便签','TO-DO',''],
  ['蓝色打字机','Dear, today.','DAILY PAPER'],
  ['粉绿条纹','TO DO LIST',''],
  ['奶油粉字','DAILY LIST','']
];
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function button(text,label,action,cls=''){const b=el('button',cls,text);b.type='button';b.title=label;b.setAttribute('aria-label',label);b.onclick=action;return b;}
function data(){return M.day(state,date);}
function save(){
  const snapshot=JSON.parse(JSON.stringify(state));
  $('saveStatus').textContent=tr("保存中…");
  saveQueue=saveQueue.then(async()=>{
    try {if(nativeBridge)await nativeBridge.save(snapshot);else localStorage.setItem('daily-paper-preview',JSON.stringify(snapshot));saveFailed=false;$('saveStatus').textContent=tr("已保存");}
    catch(e){saveFailed=true;$('saveStatus').textContent=tr("保存失败，请保留窗口");console.error(e);}
  });
  return saveQueue;
}
function applyTheme(){
  const i=state.skin;document.body.dataset.skin=i;document.body.dataset.edge=state.edge;
  $('heading').textContent=themes[i][1];$('edition').textContent=themes[i][2];
  if(i===5){
    $('heading').replaceChildren(...Array.from(themes[i][1],char=>el('span','',char===' '?'\u00a0':char)));
  }
  $('pin').classList.toggle('active',state.topmost);$('pin').setAttribute('aria-pressed',String(state.topmost));
  $('language').textContent=state.lang==='en'?'中':'EN';
  $('language').title=state.lang==='en'?'Switch to Chinese':'Switch to English';$('language').setAttribute('aria-label',$('language').title);
  $('tab').title=tr('单击展开；拖动调整位置，松手吸附左、右或上侧');
  for(const b of $('hourChoices').children){b.title=state.lang==='en'?`${Number(b.textContent)} hours`:`${Number(b.textContent)}时`;b.setAttribute('aria-label',b.title);}
  for(const b of $('minuteChoices').children){b.title=state.lang==='en'?`${Number(b.textContent)} minutes`:`${Number(b.textContent)}分`;b.setAttribute('aria-label',b.title);}
  $('pin').title=state.topmost?tr("已置顶 · 点击取消"):tr("未置顶 · 点击开启");
  document.querySelector('.tab-arrow').textContent=state.edge==='top'?'⌄':state.edge==='left'?'›':'‹';
}
function render(){
  applyTheme();const d=data(), dt=new Date(date+'T12:00:00');
  $('date').textContent=date.replaceAll('-',' / ');$('year').textContent=dt.getFullYear();$('weekday').textContent=weekday(dt);
  $('subtitle').textContent=dt.toLocaleDateString('en-US',{month:'long'});
  const done=d.tasks.filter(t=>t.done).length;
  $('progress').textContent=d.tasks.length?tr('已完成 {done} / {total}',{done,total:d.tasks.length}):tr("尚无待办");
  $('tabCount').textContent=d.tasks.length-done;$('tabName').textContent=date===M.today()?tr("今日待办"):date.slice(5)+' 待办';
  $('empty').hidden=!!d.tasks.length;
  $('groups').replaceChildren();
  let ordinal=0;
  for(const g of M.visibleGroups(state,date)){
    const groupStart=ordinal;ordinal+=g.tasks.length;
    const section=el('section','task-group'+(g.id==='priority'?' priority':''));
    const head=button('',groupName(g),()=>{d.collapsed[g.id]=!d.collapsed[g.id];save();render();},'group-head');
    head.setAttribute('aria-expanded',String(!d.collapsed[g.id]));
    head.append(el('span','',groupName(g)),el('span','group-count',`${g.tasks.filter(t=>!t.done).length}  ${d.collapsed[g.id]?'+':'−'}`));section.append(head);
    if(!d.collapsed[g.id])g.tasks.forEach((t,index)=>{
      const row=el('div','task'+(t.done?' done':'')+(t.bold?' bold':''));
      row.dataset.taskId=t.id;
      const check=el('input','check');check.type='checkbox';check.checked=t.done;check.setAttribute('aria-label',tr("完成：")+t.text);
      check.onchange=()=>{t.done=check.checked;save();render();};
      const content=button('',tr("编辑：")+t.text,()=>openEditor(t),'task-content');
      const meta=el('span','task-meta');
      if(t.time)meta.append(el('time','',t.time));
      if(meta.childNodes.length)content.append(meta);
      const text=el('span','task-text',t.text);text.dataset.color=t.color||0;content.append(text);
      const number=String(groupStart+index+1);
      const grip=button('⋮⋮',tr("调整顺序：")+t.text,()=>{},'drag-handle');
      grip.title=tr("拖动调整顺序；聚焦后按 ↑ / ↓ 调整");grip.draggable=true;
      grip.ondragstart=e=>{draggedId=t.id;e.dataTransfer.setData('text/plain',t.id);e.dataTransfer.effectAllowed='move';row.classList.add('dragging');};
      grip.ondragend=()=>{draggedId=null;document.querySelectorAll('.dragging,.drop-before,.drop-after').forEach(n=>n.classList.remove('dragging','drop-before','drop-after'));};
      grip.onkeydown=e=>{
        if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();
        const target=g.tasks[index+(e.key==='ArrowUp'?-1:1)];
        if(target&&M.moveTask(d,t.id,target.id,e.key==='ArrowDown')){save();render();document.querySelector(`[data-task-id="${CSS.escape(t.id)}"] .drag-handle`).focus();}
      };
      row.ondragover=e=>{
        const source=d.tasks.find(item=>item.id===draggedId);
        if(!source||M.groupOf(source)!==g.id||draggedId===t.id)return;
        e.preventDefault();e.dataTransfer.dropEffect='move';
        const after=e.clientY>row.getBoundingClientRect().top+row.offsetHeight/2;
        document.querySelectorAll('.drop-before,.drop-after').forEach(n=>n.classList.remove('drop-before','drop-after'));
        row.classList.add(after?'drop-after':'drop-before');
        const bounds=$('scroll').getBoundingClientRect();
        if(e.clientY<bounds.top+35)$('scroll').scrollBy(0,-14);else if(e.clientY>bounds.bottom-35)$('scroll').scrollBy(0,14);
      };
      row.ondragleave=e=>{if(!row.contains(e.relatedTarget))row.classList.remove('drop-before','drop-after');};
      row.ondrop=e=>{
        e.preventDefault();const after=e.clientY>row.getBoundingClientRect().top+row.offsetHeight/2;
        if(M.moveTask(d,draggedId,t.id,after)){save();render();}draggedId=null;
      };
      row.append(el('span','row-number',state.skin===6?number:number.padStart(2,'0')),check,content,grip);section.append(row);
    });
    $('groups').append(section);
  }
  $('notes').value=d.notes;$('notes').hidden=!!d.collapsed.notes;
  $('notesToggle').setAttribute('aria-expanded',String(!d.collapsed.notes));$('notesChevron').textContent=d.collapsed.notes?'+':'−';
}
function changeDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return;date=value;render();}
function step(n){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);changeDate(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);}
function openEditor(task){
  editing=task?.id||null;$('editorTitle').textContent=task?tr("编辑事项"):tr("写下一件事");
  $('taskGroup').value=task?M.groupOf(task):'general';
  setupTaskGroups();
  $('taskText').value=task?.text||'';$('taskTime').value=task?.time||'';updateTimeLabel();
  $('taskBold').checked=!!task?.bold;
  selectedColor=task?.color||0;renderColors();
  $('deleteTask').hidden=!task;$('editor').showModal();$('taskText').focus();
}
function setupTaskGroups(){
  setupChoice('group',[{id:'priority',name:tr('优先事项')},{id:'general',name:tr('一般事项')},...state.groups],$('taskGroup').value,value=>{$('taskGroup').value=value;});
  $('groupOptions').append(button(tr("＋ 新建板块"),tr("新建板块"),()=>{
    $('groupChoice').open=false;$('quickGroupName').value='';$('quickGroupError').textContent='';$('newGroupDialog').showModal();$('quickGroupName').focus();
  },'create-group-option'));
}
function createGroup(name){
  name=name.trim();
  if(!name)return {error:tr("请输入板块名称")};
  if(['Priority','General','一般事项','优先事项',...state.groups.map(g=>g.name)].includes(name))return {error:tr("已有同名板块，请直接选择")};
  const group={id:crypto.randomUUID(),name};state.groups.push(group);return {group};
}
async function requestClose(){
  if($('exitDialog').open)return;
  if(document.body.classList.contains('folded'))await nativeBridge?.fold(false);
  if(!$('exitDialog').open)$('exitDialog').showModal();
}
function setupChoice(prefix,options,value,onChange){
  $(prefix+'Choice').open=false;$(prefix+'Label').textContent=options.find(o=>o.id===value)?.name||options[0].name;
  $(prefix+'Options').replaceChildren();
  for(const option of options){
    const b=button(option.name,option.name,()=>{
      onChange(option.id);$(prefix+'Label').textContent=option.name;$(prefix+'Choice').open=false;
      for(const sibling of $(prefix+'Options').children)sibling.setAttribute('aria-pressed',String(sibling===b));
      $(prefix+'Label').focus();
    });b.setAttribute('aria-pressed',String(option.id===value));$(prefix+'Options').append(b);
  }
}
function renderColors(){
  $('colorChoices').replaceChildren();
  colorNames[state.skin].forEach((name,i)=>{
    const b=button('',tr(name),()=>{selectedColor=i;renderColors();$('colorChoices').children[i].focus();},'color-swatch');
    b.dataset.color=i;b.setAttribute('aria-pressed',String(selectedColor===i));$('colorChoices').append(b);
  });
  $('colorName').textContent=tr(colorNames[state.skin][selectedColor]);$('taskText').dataset.color=selectedColor;
}
function updateTimeLabel(){$('timeChoice').textContent=$('taskTime').value||tr("不添加时间");}
function renderCalendar(){
  $('calendarMonth').textContent=new Date(calendarYear,calendarMonth,1,12).toLocaleDateString(state.lang==='en'?'en-US':'zh-CN',{year:'numeric',month:'long'});$('calendarDays').replaceChildren();
  for(const value of M.monthCells(calendarYear,calendarMonth)){
    if(!value){$('calendarDays').append(el('span'));continue;}
    const b=button(String(Number(value.slice(-2))),value,()=>{changeDate(value);$('dateDialog').close();},'calendar-day');
    b.dataset.date=value;b.classList.toggle('is-today',value===M.today());b.setAttribute('aria-pressed',String(value===date));
    b.onkeydown=e=>{
      const offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];if(!offset)return;e.preventDefault();
      const d=new Date(value+'T12:00:00');d.setDate(d.getDate()+offset);
      calendarYear=d.getFullYear();calendarMonth=d.getMonth();renderCalendar();
      $('calendarDays').querySelector(`[data-date="${calendarYear}-${String(calendarMonth+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}"]`).focus();
    };$('calendarDays').append(b);
  }
}
function shiftCalendar(months){const d=new Date(calendarYear,calendarMonth+months,1,12);calendarYear=d.getFullYear();calendarMonth=d.getMonth();renderCalendar();}
function updateClockChoices(){
  for(const b of $('hourChoices').children)b.setAttribute('aria-pressed',String(Number(b.textContent)===Number($('clockHour').value)));
  for(const b of $('minuteChoices').children)b.setAttribute('aria-pressed',String(Number(b.textContent)===Number($('clockMinute').value)));
  $('timeError').textContent='';
}
function manageGroups(){
  $('groupManager').replaceChildren();
  for(const name of ['优先事项','一般事项']){
    const row=el('div','system-group');row.append(el('span','',tr(name)),el('span','system-badge',tr("系统")));$('groupManager').append(row);
  }
  state.groups.forEach((g,i)=>{
    const row=el('div','manager-row');const name=el('input');name.value=g.name;name.maxLength=24;name.setAttribute('aria-label',tr("板块名称"));
    name.onchange=()=>{const value=name.value.trim();if(!value){name.value=g.name;return;}g.name=value;save();render();};
    const move=n=>{[state.groups[i],state.groups[i+n]]=[state.groups[i+n],state.groups[i]];save();manageGroups();render();};
    const up=button('↑',tr("上移板块"),()=>move(-1));up.disabled=i===0;
    const down=button('↓',tr("下移板块"),()=>move(1));down.disabled=i===state.groups.length-1;
    row.append(name,up,down,button('×',tr("删除板块"),()=>{
      deletingGroup=g.id;
      $('deleteGroupMessage').textContent=tr('删除板块确认',{name:g.name});
      $('deleteGroupDialog').showModal();
    }));$('groupManager').append(row);
  });
}
async function init(){
  state=nativeBridge?await nativeBridge.load():JSON.parse(localStorage.getItem('daily-paper-preview')||'null')||M.fresh();
  if(M.migrate(state))await save();
  const icons={pin:'M8 3h8l-1 6 4 4H5l4-4-1-6M12 13v8',skins:'M4 4h16v16H4zM12 4v16M4 12h8',settings:'M8 6h12M8 12h12M8 18h12M3 6h1M3 12h1M3 18h1',fold:'M17 4v16M4 12h10M10 8l4 4-4 4',min:'M5 12h14',close:'M6 6l12 12M18 6 6 18'};
  for(const [id,d] of Object.entries(icons)){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',d);svg.append(p);$(id).replaceChildren(svg);
  }
  DayloI18n.apply(state.lang||'zh');render();
  $('language').onclick=()=>{state.lang=state.lang==='en'?'zh':'en';DayloI18n.apply(state.lang);render();save();};
  $('add').onclick=()=>openEditor();$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);$('today').onclick=()=>changeDate(M.today());
  $('date').onclick=()=>{const d=new Date(date+'T12:00:00');calendarYear=d.getFullYear();calendarMonth=d.getMonth();renderCalendar();$('dateDialog').showModal();};
  $('calendarPrev').onclick=()=>shiftCalendar(-1);$('calendarNext').onclick=()=>shiftCalendar(1);
  $('calendarPrevYear').onclick=()=>shiftCalendar(-12);$('calendarNextYear').onclick=()=>shiftCalendar(12);
  $('calendarToday').onclick=()=>{changeDate(M.today());$('dateDialog').close();};
  for(let i=0;i<24;i++)$('hourChoices').append(button(String(i).padStart(2,'0'),state.lang==='en'?`${i} hours`:`${i}时`,()=>{$('clockHour').value=String(i).padStart(2,'0');updateClockChoices();}));
  for(const i of [0,15,30,45])$('minuteChoices').append(button(String(i).padStart(2,'0'),state.lang==='en'?`${i} minutes`:`${i}分`,()=>{$('clockMinute').value=String(i).padStart(2,'0');updateClockChoices();}));
  $('clockHour').oninput=updateClockChoices;$('clockMinute').oninput=updateClockChoices;
  $('timeChoice').onclick=()=>{const [hour,minute]=($('taskTime').value||'09:00').split(':');$('clockHour').value=hour;$('clockMinute').value=minute;updateClockChoices();$('timeDialog').showModal();};
  $('clearTime').onclick=()=>{$('taskTime').value='';updateTimeLabel();$('timeDialog').close();};
  const applyTime=()=>{
    const h=$('clockHour').value,m=$('clockMinute').value;
    if(!/^\d{1,2}$/.test(h)||!/^\d{1,2}$/.test(m)||Number(h)>23||Number(m)>59){$('timeError').textContent=tr("请输入 00–23 时、00–59 分");return;}
    $('taskTime').value=h.padStart(2,'0')+':'+m.padStart(2,'0');updateTimeLabel();$('timeDialog').close();
  };
  $('applyTime').onclick=applyTime;
  $('timeDialog').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();applyTime();}};
  $('notes').oninput=()=>{data().notes=$('notes').value;save();};
  $('notesToggle').onclick=()=>{data().collapsed.notes=!data().collapsed.notes;save();render();};
  $('pin').onclick=()=>{state.topmost=!state.topmost;applyTheme();save();};
  $('fold').onclick=async()=>{await saveQueue;nativeBridge?.fold(true);};
  let tabPointer=null;
  const tabPoint=e=>({x:Math.round(e.screenX),y:Math.round(e.screenY)});
  $('tab').title=tr("单击展开；拖动调整位置，松手吸附左、右或上侧");
  $('tab').onpointerdown=e=>{
    if(e.button!==0||!nativeBridge)return;
    tabPointer=e.pointerId;$('tab').setPointerCapture(e.pointerId);
    document.body.classList.add('tab-dragging');nativeBridge.startTabDrag(tabPoint(e));
  };
  $('tab').onpointermove=e=>{if(e.pointerId===tabPointer)nativeBridge.moveTab(tabPoint(e));};
  const finishTab=async(e,openOnClick)=>{
    if(e.pointerId!==tabPointer)return;tabPointer=null;
    if($('tab').hasPointerCapture(e.pointerId))$('tab').releasePointerCapture(e.pointerId);
    document.body.classList.remove('tab-dragging');
    const result=await nativeBridge.endTabDrag();
    if(result.moved){state.edge=result.edge;applyTheme();await save();}
    else if(openOnClick)nativeBridge.fold(false);
  };
  $('tab').onpointerup=e=>finishTab(e,true);$('tab').onpointercancel=e=>finishTab(e,false);
  $('tab').onlostpointercapture=e=>finishTab(e,false);
  $('tab').onclick=e=>{if(e.detail===0)nativeBridge?.fold(false);};
  nativeBridge?.onFold(v=>{document.body.classList.toggle('folded',v);$('tab').hidden=!v;applyTheme();});
  $('min').onclick=()=>nativeBridge?.minimize();$('close').onclick=requestClose;
  nativeBridge?.onRequestClose(requestClose);
  $('exitCancel').onclick=()=>$('exitDialog').close();
  $('exitConfirm').onclick=async()=>{
    $('exitConfirm').disabled=true;await saveQueue;
    if(!saveFailed)await nativeBridge?.close();
    $('exitConfirm').disabled=false;
  };
  $('quickGroupForm').onsubmit=e=>{
    e.preventDefault();const result=createGroup($('quickGroupName').value);
    if(result.error){$('quickGroupError').textContent=result.error;return;}
    $('taskGroup').value=result.group.id;setupTaskGroups();save();$('newGroupDialog').close();$('groupLabel').focus();
  };
  $('exportImage').onclick=()=>{$('imageDate').textContent=date;$('imageStatus').textContent='';$('imageDialog').showModal();};
  $('saveImage').onclick=async()=>{
    $('saveImage').disabled=true;$('imageStatus').textContent=tr("正在生成长图…");
    try {
      await saveQueue;
      if(saveFailed)throw Error(tr("待办尚未保存，请稍后重试"));
      const result=await nativeBridge.exportImage({date,lang:state.lang,skin:state.skin,title:themes[state.skin][1],edition:themes[state.skin][2],groups:M.visibleGroups(state,date).map(g=>({...g,name:groupName(g)})),notes:$('imageNotes').checked?data().notes:null});
      $('imageStatus').textContent=result.saved?tr("长图已保存"):tr("已取消保存");
    } catch(error){$('imageStatus').textContent=tr("导出失败：")+error.message;}
    finally{$('saveImage').disabled=false;}
  };
  $('taskForm').onsubmit=e=>{
    e.preventDefault();const text=$('taskText').value.trim();if(!text){$('taskText').setCustomValidity(tr("请输入待办内容"));$('taskText').reportValidity();return;}
    const values={text,time:$('taskTime').value,group:$('taskGroup').value,color:selectedColor};
    values.bold=$('taskBold').checked;
    if(editing){const task=data().tasks.find(t=>t.id===editing);Object.assign(task,values);delete task.priority;}else data().tasks.push({id:crypto.randomUUID(),done:false,...values});
    $('editor').close();save();render();
  };
  $('taskText').oninput=()=>$('taskText').setCustomValidity('');
  $('deleteTask').onclick=()=>{if(confirm(tr("删除这条待办事项？"))){data().tasks=data().tasks.filter(t=>t.id!==editing);$('editor').close();save();render();}};
  document.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  document.addEventListener('click',e=>{for(const id of ['groupChoice'])if(!$(id).contains(e.target))$(id).open=false;});
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    const openChoice=['groupChoice'].map(id=>$(id)).find(n=>n.open);
    if(openChoice){e.preventDefault();openChoice.open=false;openChoice.querySelector('summary').focus();}
  });
  $('skins').onclick=()=>{
    $('skinGrid').replaceChildren();themes.forEach((t,i)=>{
      const b=button('',DayloI18n.t(t[0],state.lang),()=>{state.skin=i;save();render();$('skinDialog').close();},'skin-choice'+(state.skin===i?' selected':''));
      const art=el('span','skin-art');art.setAttribute('aria-hidden','true');art.append(el('span','mini-lines'));b.dataset.preview=i;b.append(art,el('span','skin-name',`${i+1}. ${DayloI18n.t(t[0],state.lang)}`));b.setAttribute('aria-pressed',String(state.skin===i));$('skinGrid').append(b);
    });$('skinDialog').showModal();
  };
  $('deleteGroupConfirm').onclick=()=>{
    const index=state.groups.findIndex(g=>g.id===deletingGroup);
    if(index>=0){
      for(const day of Object.values(state.days))for(const task of day.tasks)if(task.group===deletingGroup)task.group='general';
      state.groups.splice(index,1);save();manageGroups();render();
    }
    deletingGroup=null;$('deleteGroupDialog').close();
  };
  $('settings').onclick=()=>{manageGroups();$('settingsDialog').showModal();};
  $('newGroup').onsubmit=e=>{e.preventDefault();const result=createGroup($('groupName').value);$('groupError').textContent=result.error||'';if(result.error)return;$('groupName').value='';save();manageGroups();render();};
  $('export').onclick=async()=>{await saveQueue;if(nativeBridge)await nativeBridge.export();};
  document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='n'&&!document.querySelector('dialog[open]')){e.preventDefault();openEditor();}});
  let lastToday=M.today();setInterval(()=>{const now=M.today();if(now!==lastToday){if(date===lastToday)changeDate(now);lastToday=now;}},10000);
}
init().catch(e=>{$('saveStatus').textContent=tr("加载失败，请重新启动");console.error(e);});
