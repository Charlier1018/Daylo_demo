const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let pw;try{pw=require('playwright');}catch{pw=require(path.resolve(path.dirname(process.execPath),'../node_modules/playwright'));}
const root=path.resolve(__dirname,'..'),base=path.join(root,'work','export-tests');fs.mkdirSync(base,{recursive:true});
const env={...process.env,PAPER_DATA_DIR:base};delete env.ELECTRON_RUN_AS_NODE;
(async()=>{const app=await pw._electron.launch({executablePath:path.join(root,'runtime','electron.exe'),args:[path.join(root,'app')],env});
try{
 const page=await app.firstWindow();await page.locator('#add').waitFor();
 const target=path.join(base,'ui-export.png');
 await app.evaluate(({dialog},file)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:file});},target);
 await page.locator('#exportImage').click();await page.locator('#imageNotes').uncheck();await page.locator('#saveImage').click();
 await page.waitForFunction(()=>document.getElementById('imageStatus').textContent!=='正在生成长图…');assert.equal(await page.locator('#imageStatus').innerText(),'长图已保存');assert.ok(fs.existsSync(target));
 await page.locator('#imageDialog [data-dismiss]').first().click();
 const titles=['TO-DO LIST','To Do List','MY DAILY LIST','TO-DO','Dear, today.','TO DO LIST','DAILY LIST'];
 for(let skin=0;skin<7;skin++){
  const tasks=Array.from({length:60},(_,i)=>({id:String(i),text:(i===59?'LAST-TASK ':'')+'第'+(i+1)+'件待办：保留完整的文字、颜色和完成状态。',done:i%3===0,bold:i%5===0,color:i%5,time:i%4===0?'09:30':''}));
  const payload={skin,lang:skin%2===0?'en':'zh',date:'2026-12-02',title:titles[skin],edition:'DAILY NOTES',groups:[{id:'general',name:skin%2===0?'General':'一般事项',tasks}],notes:skin%2===0?'NOTE-MARKER 最后一行备注\n第二行也应完整保留':null};
  const file=path.join(base,`skin-${skin+1}.png`);
  await app.evaluate(({dialog},file)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:file});},file);
  const result=await page.evaluate(payload=>window.desktop.exportImage(payload),payload);assert.equal(result.saved,true);
  const size=await app.evaluate(({nativeImage},file)=>nativeImage.createFromPath(file).getSize(),file);
  assert.equal(size.width,960);assert.ok(size.height>7000,'Full long image must exceed the desktop viewport');
  const content=await app.evaluate(async({BrowserWindow},{root,payload})=>{
    const w=new BrowserWindow({show:false,width:480,height:800,useContentSize:true,webPreferences:{sandbox:true,nodeIntegration:false,offscreen:true,backgroundThrottling:false}});
    try{await w.loadFile(root+'/app/export.html');w.webContents.debugger.attach('1.3');await w.webContents.debugger.sendCommand('Emulation.setDeviceMetricsOverride',{width:480,height:800,deviceScaleFactor:2,mobile:false});const height=await w.webContents.executeJavaScript(`window.renderExport(${JSON.stringify(payload)})`);
      return await w.webContents.executeJavaScript(`({height:${height},text:document.body.innerText,count:document.querySelectorAll('.task').length,notes:document.querySelectorAll('.notes').length,controls:document.querySelectorAll('button,textarea,input').length})`);
    }finally{w.destroy();}
  },{root,payload});
  assert.equal(content.count,60);assert.match(content.text,/LAST-TASK/);assert.equal(content.notes,payload.notes===null?0:1);assert.equal(content.controls,0);
  if(payload.lang==='en'){assert.match(content.text,/Done 20 \/ 60/);if(payload.notes!==null)assert.match(content.text,/Daily notes/);}
  if(payload.notes!==null)assert.match(content.text,/NOTE-MARKER/);else assert.doesNotMatch(content.text,/NOTE-MARKER/);
  assert.ok(Math.abs(size.height-content.height*2)<5,'Captured image must include the full rendered content');
 }
 await app.evaluate(({dialog})=>{dialog.showSaveDialog=async()=>({canceled:true});});
 assert.equal((await page.evaluate(()=>window.desktop.exportImage({date:'2026-12-02'}))).saved,false);
 console.log('PASS: image export UI, seven skins, 60-task full-length PNGs, optional notes, no controls, save cancellation.');
}finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
