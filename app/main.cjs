const { app, BrowserWindow, ipcMain, screen, dialog } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const Model = require('./model');
if(process.platform==='win32')app.setAppUserModelId('Daylo.Desktop');
const base = process.env.PAPER_DATA_DIR || path.resolve(__dirname, '../data');
const file = path.join(base, 'planner.json');
// Keep automated checks isolated from the user's running window and profile.
if (process.env.PAPER_DATA_DIR) app.setPath('userData', path.join(base, 'electron-profile'));
let win, state, collapsed = false, expandedBounds, tabDrag=null, tabDock=null, quitting=false;
const tabSize=edge=>edge==='top'?{width:200,height:48}:{width:48,height:200};
const clamp=(value,min,max)=>Math.max(min,Math.min(value,Math.max(min,max)));
function writeState(next) {
  fs.mkdirSync(base,{recursive:true});
  const tmp=file+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify(next,null,2),'utf8');
  if(fs.existsSync(file)) fs.copyFileSync(file,file+'.bak');
  fs.renameSync(tmp,file);
  state=next;
}
function load() {
  if(!fs.existsSync(file)) return Model.fresh();
  try { const s=JSON.parse(fs.readFileSync(file,'utf8')); if(!s.days||!Array.isArray(s.groups)) throw Error('Invalid data'); return {...Model.fresh(),...s}; }
  catch(error) {
    dialog.showErrorBox('无法读取待办数据','原数据已保留。请检查 data/planner.json 或 planner.json.bak 后重新启动。\n'+error.message);
    app.exit(1); return null;
  }
}
function fold(value) {
  if(collapsed===value)return;
  tabDrag=null;
  const display=screen.getDisplayMatching(win.getBounds()),area=display.workArea;
  if(value) {
    expandedBounds=win.getBounds(); collapsed=true;
    win.setMinimumSize(44,44); win.setResizable(false);
    const y=tabDock?.displayId===display.id?tabDock.y:expandedBounds.y;
    const x=tabDock?.displayId===display.id?tabDock.x:expandedBounds.x,size=tabSize(state.edge);
    win.setBounds({x:state.edge==='top'?clamp(x,area.x,area.x+area.width-size.width):state.edge==='left'?area.x:area.x+area.width-size.width,y:state.edge==='top'?area.y:clamp(y,area.y,area.y+area.height-size.height),...size});
  } else {
    collapsed=false; win.setResizable(true);
    const b=expandedBounds||{width:440,height:760,y:area.y+32};
    const y=tabDock?.displayId===display.id?tabDock.y:b.y;
    const x=tabDock?.displayId===display.id?tabDock.x:b.x;
    win.setBounds({width:Math.min(b.width,area.width),height:Math.min(b.height,area.height),x:state.edge==='top'?clamp(x,area.x,area.x+area.width-b.width):state.edge==='left'?area.x:area.x+area.width-Math.min(b.width,area.width),y:state.edge==='top'?area.y:clamp(y,area.y,area.y+area.height-b.height)});
    win.setMinimumSize(360,480);
  }
  win.webContents.send('folded',collapsed);
}
function moveTab(point){
  if(!collapsed||!tabDrag)return;
  const dx=point.x-tabDrag.start.x,dy=point.y-tabDrag.start.y;
  if(!tabDrag.moved&&Math.hypot(dx,dy)<6)return;
  tabDrag.moved=true;tabDrag.point=point;
  const area=screen.getDisplayNearestPoint(point).workArea,b=win.getBounds();
  // Passing the fixed size avoids accumulating Windows DPI rounding on each move.
  win.setBounds({x:Math.round(clamp(tabDrag.bounds.x+dx,area.x,area.x+area.width-b.width)),y:Math.round(clamp(tabDrag.bounds.y+dy,area.y,area.y+area.height-b.height)),...tabSize(state.edge)});
}
function endTabDrag(){
  const drag=tabDrag;tabDrag=null;
  if(!collapsed||!drag?.moved)return {moved:false,edge:state.edge};
  const display=screen.getDisplayNearestPoint(drag.point),area=display.workArea,b=win.getBounds();
  const leftDistance=Math.abs(drag.point.x-area.x),rightDistance=Math.abs(area.x+area.width-drag.point.x);
  const edge=Math.abs(drag.point.y-area.y)<Math.min(leftDistance,rightDistance)?'top':leftDistance<rightDistance?'left':'right';
  const size=tabSize(edge);
  const x=edge==='top'?Math.round(clamp(drag.point.x-size.width/2,area.x,area.x+area.width-size.width)):edge==='left'?area.x:area.x+area.width-size.width;
  const y=edge==='top'?area.y:clamp(b.y,area.y,area.y+area.height-size.height);
  win.setBounds({x,y,...size});
  tabDock={displayId:display.id,x,y};state.edge=edge;
  return {moved:true,edge};
}
if(!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance',()=>{ if(win){win.show();win.focus();} });
  app.whenReady().then(()=>{
    state=load(); if(!state)return;
    const area=screen.getPrimaryDisplay().workArea;
    win=new BrowserWindow({title:'Daylo',icon:path.join(__dirname,'assets/daylo.ico'),width:440,height:Math.min(800,area.height-32),x:area.x+area.width-456,y:area.y+16,minWidth:360,minHeight:480,frame:false,backgroundColor:'#e7e0c8',show:false,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
    win.setAlwaysOnTop(state.topmost);
    win.setMenu(null);
    win.on('close',event=>{if(!quitting){event.preventDefault();win.webContents.send('request-close');}});
    win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    win.webContents.on('will-navigate',e=>e.preventDefault());
    win.loadFile(path.join(__dirname,'index.html'));
    win.once('ready-to-show',()=>win.show());
    ipcMain.handle('load',()=>state);
    ipcMain.handle('save',(_,next)=>{writeState(next);win.setAlwaysOnTop(Boolean(state.topmost));return true;});
    ipcMain.handle('fold',(_,value)=>fold(value));
    ipcMain.on('tab-drag-start',(_,point)=>{if(collapsed)tabDrag={start:point,bounds:win.getBounds(),moved:false};});
    ipcMain.on('tab-drag-move',(_,point)=>moveTab(point));
    ipcMain.handle('tab-drag-end',()=>endTabDrag());
    ipcMain.handle('minimize',()=>win.minimize());
    ipcMain.handle('close',()=>{quitting=true;win.close();});
    ipcMain.handle('export-image',async(_,payload)=>{
      const result=await dialog.showSaveDialog(win,{defaultPath:`Daylo-${payload.date}.png`,filters:[{name:payload.lang==='en'?'PNG image':'PNG 图片',extensions:['png']}]});
      if(result.canceled)return {saved:false};
      const imageWindow=new BrowserWindow({show:false,width:480,height:800,useContentSize:true,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true}});
      try {
        await imageWindow.loadFile(path.join(__dirname,'export.html'));
        const debug=imageWindow.webContents.debugger;debug.attach('1.3');
        await debug.sendCommand('Emulation.setDeviceMetricsOverride',{width:480,height:800,deviceScaleFactor:2,mobile:false});
        const height=await imageWindow.webContents.executeJavaScript(`window.renderExport(${JSON.stringify(payload)})`);
        const image=await debug.sendCommand('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,fromSurface:true,clip:{x:0,y:0,width:480,height,scale:1}});
        fs.writeFileSync(result.filePath,Buffer.from(image.data,'base64'));
        return {saved:true};
      } finally {imageWindow.destroy();}
    });
    ipcMain.handle('export',async()=>{
      const result=await dialog.showSaveDialog(win,{defaultPath:'Daylo-backup.json',filters:[{name:'JSON',extensions:['json']}]});
      if(!result.canceled)fs.writeFileSync(result.filePath,JSON.stringify(state,null,2),'utf8');
      return !result.canceled;
    });
  });
  app.on('window-all-closed',()=>app.quit());
}
