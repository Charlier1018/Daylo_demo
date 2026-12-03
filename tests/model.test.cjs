const {test}=require('node:test');
const assert=require('node:assert/strict');
const M=require('../app/model');
test('每日清单隔离，不顺延未完成事项',()=>{
 const s=M.fresh();M.day(s,'2026-12-02').tasks.push({id:'a',text:'学习',done:false});
 assert.deepEqual(M.day(s,'2026-12-03').tasks,[]);
 assert.equal(M.day(s,'2026-12-02').tasks.length,1);
});
test('优先事项居首、空板块隐藏、取消优先回原分区',()=>{
 const s=M.fresh();s.groups=[{id:'study',name:'学习'},{id:'empty',name:'空板块'}];
 const t={id:'a',text:'读书',group:'study',priority:true};M.day(s,'2026-12-02').tasks.push(t,{id:'b',text:'购物',group:'general'});
 assert.deepEqual(M.visibleGroups(s,'2026-12-02').map(g=>g.id),['priority','general']);
 t.priority=false;
 assert.deepEqual(M.visibleGroups(s,'2026-12-02').map(g=>g.id),['study','general']);
 assert.equal(s.groups.length,2);
});
test('旧版迁移保留显示顺序，删除僵硬的置顶和星标状态',()=>{
 const s=M.fresh();s.version=1;
 M.day(s,'2026-12-02').tasks=[{id:'a'},{id:'b',pinned:true,done:true},{id:'c',star:true}];
 assert.equal(M.migrate(s),true);
 assert.deepEqual(M.day(s,'2026-12-02').tasks.map(t=>t.id),['b','a','c']);
 assert.ok(M.day(s,'2026-12-02').tasks.every(t=>!('pinned' in t)&&!('star' in t)));
 assert.equal(M.migrate(s),false);
});
test('手动排序只移动当前板块内的事项，不丢失其他板块或颜色',()=>{
 const d={tasks:[{id:'a',group:'work'},{id:'b',group:'study'},{id:'c',group:'work',done:true,color:2},{id:'d',group:'work'}]};
 assert.equal(M.moveTask(d,'d','a'),true);
 assert.deepEqual(d.tasks.filter(t=>t.group==='work').map(t=>t.id),['d','a','c']);
 assert.equal(M.moveTask(d,'d','c',true),true);
 assert.deepEqual(d.tasks.filter(t=>t.group==='work').map(t=>t.id),['a','c','d']);
 assert.equal(M.moveTask(d,'d','b'),false);assert.equal(M.moveTask(d,'d','d'),false);
 assert.equal(d.tasks.length,4);assert.equal(d.tasks.find(t=>t.id==='c').color,2);
});
test('自定义日历按周一开始并覆盖闰年和跨年月份',()=>{
 assert.equal(M.monthCells(2024,1).filter(Boolean).length,29);
 assert.equal(M.monthCells(2025,1).filter(Boolean).length,28);
 assert.equal(M.monthCells(2026,11)[1],'2026-12-01');
 assert.equal(M.monthCells(2027,0)[4],'2027-01-01');
});
