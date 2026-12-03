const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let pw;try{pw=require('playwright');}catch{pw=require(path.resolve(path.dirname(process.execPath),'../node_modules/playwright'));}
const root=path.resolve(__dirname,'..'),base=path.join(root,'work','language-test');fs.mkdirSync(base,{recursive:true});
const M=require('../app/model');const s=M.fresh(),date=M.today();s.groups=[{id:'user',name:'学习原文'}];M.day(s,date).tasks=[{id:'one',text:'待办原文不变',group:'priority'}];M.day(s,date).notes='备注原文不变';fs.writeFileSync(path.join(base,'planner.json'),JSON.stringify(s));
const env={...process.env,PAPER_DATA_DIR:base};delete env.ELECTRON_RUN_AS_NODE;
const launch=()=>pw._electron.launch({executablePath:path.join(root,'runtime','electron.exe'),args:[path.join(root,'app')],env});
(async()=>{let app=await launch();try{
 const page=await app.firstWindow();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.locator('.task').waitFor();
 assert.equal(await page.title(),'Daylo');await page.locator('#language').click();
 assert.equal(await page.locator('html').getAttribute('lang'),'en');assert.equal(await page.locator('#add').innerText(),'＋ Add task');
 assert.equal(await page.locator('.task-text').innerText(),'待办原文不变');assert.equal(await page.locator('#notes').inputValue(),'备注原文不变');
 assert.match(await page.locator('.group-head').innerText(),/Priority/);
 await page.locator('#settings').click();assert.match(await page.locator('#settingsDialog').innerText(),/All sections/);
 assert.equal(await page.locator('.manager-row input').inputValue(),'学习原文');
 await page.locator('.manager-row').getByRole('button',{name:'Delete section',exact:true}).click();await page.locator('#deleteGroupDialog').waitFor({state:'visible'});assert.match(await page.locator('#deleteGroupMessage').innerText(),/No tasks will be deleted/);await page.locator('#deleteGroupDialog').getByRole('button',{name:'Cancel',exact:true}).click();
await page.screenshot({path:path.join(base,'english-sections.png')});
 await page.locator('#settingsDialog [data-dismiss]').click();await page.locator('#date').click();
 assert.match(await page.locator('#calendarMonth').innerText(),/[A-Za-z]/);assert.equal(await page.locator('.calendar-week span').first().innerText(),'Mon');await page.locator('#dateDialog [data-dismiss]').click();
 for(let i=0;i<7;i++){
  await page.locator('#skins').click();assert.equal(await page.locator('.skin-name').count(),7);assert.doesNotMatch(await page.locator('#skinGrid').innerText(),/[\u4e00-\u9fff]/);await page.locator(`[data-preview="${i}"]`).click();
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(360,500));
  await page.locator('#add').click();assert.equal(await page.locator('#editorTitle').innerText(),'Add a task');
  assert.doesNotMatch(await page.locator('#editor').innerText(),/[\u4e00-\u9fff]/);
  await page.locator('#groupLabel').click();assert.match(await page.locator('#groupOptions').innerText(),/Priority/);await page.locator('#groupLabel').click();
  await page.screenshot({path:path.join(base,`english-editor-${i}.png`)});
  await page.locator('#timeChoice').click();assert.match(await page.locator('#timeDialog').innerText(),/Set time/);await page.locator('#timeDialog [data-dismiss]').click();await page.locator('#editor [data-dismiss]').first().click();
 }
 await page.locator('#exportImage').click();assert.match(await page.locator('#imageDialog').innerText(),/Include daily notes/);await page.locator('#imageDialog [data-dismiss]').first().click();
 await page.locator('#close').click();assert.match(await page.locator('#exitDialog').innerText(),/Quit Daylo/);await page.locator('#exitCancel').click();
 await page.evaluate(()=>saveQueue);assert.deepEqual(errors,[]);
 await app.evaluate(({app})=>app.exit(0)).catch(()=>{});app=await launch();const p2=await app.firstWindow();await p2.locator('.task').waitFor();assert.equal(await p2.locator('html').getAttribute('lang'),'en');
 await p2.locator('#language').click();assert.equal(await p2.locator('#add').innerText(),'＋ 添加待办');await p2.evaluate(()=>saveQueue);
 const data=JSON.parse(fs.readFileSync(path.join(base,'planner.json')));assert.equal(data.lang,'zh');assert.equal(data.groups[0].name,'学习原文');assert.equal(data.days[date].notes,'备注原文不变');
 console.log('PASS: Daylo branding, bilingual dialogs and seven skins, language persistence, original user content preserved.');
}finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}})().catch(e=>{console.error(e);process.exitCode=1;});
