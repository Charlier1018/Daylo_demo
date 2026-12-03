(function (root) {
  const fresh = () => ({ version: 2, lang: 'zh', skin: 0, groups: [], days: {}, topmost: false, edge: 'right' });
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
  const day = (state, date) => state.days[date] ||= { tasks: [], notes: '', collapsed: {} };
  const groupOf = task => task.priority ? 'priority' : task.group || 'general';
  const visibleGroups = (state,date) => [{id:'priority',name:'优先事项'},...state.groups,{id:'general',name:'一般事项'}].map(g=>({...g,tasks:day(state,date).tasks.filter(t=>groupOf(t)===g.id)})).filter(g=>g.tasks.length);
  function migrate(state) {
    if(state.version>=2)return false;
    for(const d of Object.values(state.days)){
      d.tasks.sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned));
      for(const t of d.tasks){delete t.pinned;delete t.star;}
    }
    state.version=2;return true;
  }
  function moveTask(d,id,targetId,after=false){
    const task=d.tasks.find(t=>t.id===id),target=d.tasks.find(t=>t.id===targetId);
    if(!task||!target||id===targetId||groupOf(task)!==groupOf(target))return false;
    d.tasks.splice(d.tasks.indexOf(task),1);
    d.tasks.splice(d.tasks.indexOf(target)+(after?1:0),0,task);return true;
  }
  function monthCells(year,month){
    const first=new Date(year,month,1,12),count=new Date(year,month+1,0,12).getDate();
    return [...Array((first.getDay()+6)%7).fill(null),...Array.from({length:count},(_,i)=>`${year}-${String(month+1).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`)];
  }
  const api = { fresh, today, day, groupOf, visibleGroups, migrate, moveTask, monthCells };
  if(typeof module!=='undefined') module.exports=api; else root.PaperModel=api;
})(globalThis);
