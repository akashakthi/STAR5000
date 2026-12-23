async function makePrototype(figma){
const DATA=[["C1","-60.86","-139.71","18.78"],["C2","-110.36","-137.44","-82.48"],["C3","-60.86","-139.71","18.78"],["C4","-81.34","-132.71","-29.19"],["C5","-130.84","-130.84","-130.44"]];
const page=figma.root.children.find(p=>p.id==="5:5");
if(!page || figma.root.name!=="JenryApps") throw Error("Open JenryApps");
await page.loadAsync();
const old=page.children.find(n=>n.name==="08 · STAR5000 / Interactive Studio");
if(old) return {existing:old.id,states:old.children.length};
const fonts=["Regular","Medium","Semi Bold","Bold"];
for (const style of fonts) await figma.loadFontAsync({family:"Inter",style});
const section=figma.createSection();page.appendChild(section);section.name="08 · STAR5000 / Interactive Studio";section.x=4950;section.y=0;
const states={},links=[];
const names=["Projects","Studio","Grid","Material","Sections","Loads","Combinations","Custom combo","Analysis","M3-3","S11 max","Tables","Export","PDF","Split","Top","Front","Wireframe","Supports","Labels","Load arrows","Selection","S11 min","Axial N/A","M2-2","V2-2","V3-3","Axial N","Torsion","Saved","Open","Import","Excel","S2K","Play","Outline","Values off","Service","Single story","2D portal","Editor","Duplicate","Remove","Joint loads","Trapezoidal","Side X","Side Y","Perspective","Dead","Wind X","Wind Y","Warehouse","Blank grid","Frame colors"];
section.resizeWithoutConstraints(4*1500+60,Math.ceil(names.length/4)*960+80);
const ink="14213A",blue="205BE3",muted="536886",edge="D7E1EF",white="FFFFFF",pale="EFF4FB",green="07986C",orange="CE591C";
function paint(hex,opacity=1){const n=parseInt(hex,16);return [{type:"SOLID",color:{r:(n>>16)/255,g:((n>>8)&255)/255,b:(n&255)/255},opacity}]}
function box(p,n,x,y,w,h,c,r=0,b=null){
 const f=figma.createFrame();p.appendChild(f);f.name=n;f.x=x;f.y=y;f.resize(w,h);f.fills=c?paint(c):[];f.cornerRadius=r;f.clipsContent=true;if(b) f.strokes=paint(b);return f
}
function txt(p,s,x,y,size=12,c=ink,b=1,w=0) {
 const t=figma.createText();p.appendChild(t);t.fontName={family:"Inter",style:fonts[b]};t.fontSize=size;t.characters=s;t.fills=paint(c);t.name=s;t.x=x;t.y=y;
 if(w){t.textAutoResize="HEIGHT";t.resize(w,t.height);t.textAlignHorizontal="CENTER"}return t
}
function hot(p,n,x,y,w,h,to){const h1=box(p,n+" → "+to,x,y,w,h,null);h1.fills=paint(white,0.001);links.push([h1,to])}
function btn(p,n,x,y,w,to,on=false,h=32) {
 const a=box(p,n,x,y,w,h,on?blue:white,8,on?null:edge);txt(a,n,0,(h-14)/2,11.5,on?white:ink,2,w);links.push([a,to]);return a
}
function addLine(p,x,y,u,v,color,width=1,alpha=1) {
 const l=figma.createLine();p.appendChild(l);l.resize(Math.hypot(u-x,v-y),0);l.rotation=-Math.atan2(v-y,u-x)*180/Math.PI;l.x=x;l.y=y;l.strokes=paint(color,alpha);l.strokeWeight=width;l.strokeCap="ROUND";return l
}
function clone(p,source,x,y){const f=source.clone();p.appendChild(f);f.x=x;f.y=y;return f}
const R=["M3-3","M2-2","V2-2","V3-3","Axial N","Torsion","Axial N/A","S11 min","S11 max"];
function frame(p,state) {
 const top=state==="Top",front=state==="Front"||state==="Side Y",side=state==="Side X",line=state==="Wireframe",flat=top||front||side;
 const solo=["Warehouse","Blank grid","Single story"].includes(state)||state==="2D portal",def=state==="Analysis"||state==="Play";
 const base=box(p,"Steel frame · select member",324,135,704,620,null);
 const M=state==="Warehouse"?2:solo?1:2,H=solo?1:4,Y=state==="2D portal"?0:M;
 const proj=(i,j,k)=>top?[130+i*218,460-j*150]:front?[150+i*200,540-k*110]:side?[180+j*170,540-k*110]:solo?[150+i*240+j*145,420+i*65-j*82-k*230]:state==="Perspective"?[98+133*i+99*j+k*(6-5*i),492+40*i-53*j-91*k]:[109+133*i+103*j,487+38*i-52*j-89*k];
 const diagram=R.includes(state)||["Outline","Values off","Service","Selection","Dead","Wind X","Wind Y"].includes(state);
 const beam=(a,b,col,role)=>{
   const A=proj(...a),B=proj(...b);
   if(state==="Frame colors"){
     const key=role==="Column"?"16A34A":role==="Girder"?"2563EB":a[2]===1?"EF233C":"F59E0B";
     col=key;
   }
   const n=addLine(base,...A,...B,col,line?1.5:role==="Column"?7:5,diagram ? .55 : 1);
   n.name=role;
   if(def){const de=state==="Play"?13:7; addLine(base,A[0]+de*a[2],A[1],B[0]+de*b[2],B[1],blue,2)}
   if(diagram&&role==="Beam"){
     const sign=state==="S11 min"||state==="V3-3"?-1:1;
     const v=R.indexOf(state);const amp=sign*(9+(v+1)*1.45);
     let pts=[];for(let j=0;j<=8;j++){let f=j/8;pts.push([A[0]+f*(B[0]-A[0]),A[1]+f*(B[1]-A[1])+amp*(v===2||v===3?1-2*f:v>=4 ? .68 :4*f*(1-f)-.3)])}
     const path=figma.createVector();base.appendChild(path);path.name="Diagram · "+state;
     const xx=Math.min(A[0],B[0]), yy=Math.min(...pts.map(x=>x[1]),A[1],B[1]);
     path.vectorPaths=[{windingRule:"NONZERO",data:[A,...pts,B].map((q,i)=>(i===0?"M ":"L ")+(q[0]-xx)+" "+(q[1]-yy)).join(" ")+" Z"}];
     path.x=xx;path.y=yy;path.strokes=paint(sign>0?blue:orange);path.fills=state==="Outline"?[]:paint(sign>0?blue:orange,.24);
   }
   if(state==="Load arrows"&&role==="Beam")txt(base,"↓    ↓    ↓",A[0]+24,A[1]-19,16,"D93636",3);
 };
 for(let k=0;k<=H;k++)for(let j=Y;j>=0;j--)for(let i=0;i<=M;i++){
   if((front&&j>0)||(side&&i>0)||(top&&k!==H))continue;
   const [x,y]=proj(i,j,k);
   if(k===0&&state!=="Supports")box(base,"Base",x-7,y-4,14,8,ink,2);
   if(k>0&&!top)beam([i,j,k-1],[i,j,k],green,"Column");
   if(k>0&&i<M&&!side)beam([i,j,k],[i+1,j,k],blue,"Beam");
   if(k>0&&j<Y&&!front)beam([i,j,k],[i,j+1,k],"3A7EE7","Girder");
   if(k>0&&state==="Labels")txt(base,"C"+(i+j*3+(k-1)*9+1),x-20,y+18,10,ink,3);
 }
 if(diagram&&state!=="Values off") {const tag=box(base,"Selected component",260,210,168,30,ink,7);txt(tag,"BX1  /  "+(R.includes(state)?state:"M3-3")+"  ·  "+(R.indexOf(state)>5?"MPa":"kN, m"),10,7,12,white,2)}
 links.push([base,state==="Selection"?"Studio":"Selection"]);
}
function studio(p,state){
 const ci=["Dead","","Wind X","Wind Y","Service"].includes(state)?["Dead","","Wind X","Wind Y","Service"].indexOf(state):1;
 const combo=["1.4D","1.2D + 1.6L","1.2D + 1.0L + 1.0Wx","1.2D + 1.0L + 1.0Wy","Service · D + 0.6Wx"][ci];
 const results=state==="Frame colors"||ci!==1||R.includes(state)||["Outline","Values off","Selection","Service","Tables","Export","PDF","Excel"].includes(state);
 const deformed=state==="Analysis"||state==="Play";
 box(p,"Header",0,0,1440,54,white,0,edge);btn(p,"◆   STAR5000",12,11,115,"Projects",true);
 txt(p,["Warehouse","Blank grid","Single story"].includes(state)?state+".star5":state==="2D portal"?"2D_Portal.star5":"SteelFrame_4Story.star5",148,20,12,muted);
 let x=393;
 ["Grid","Sections","Loads","Analyze","Show Forces/Stresses"].forEach((n,i)=>{
 const w=[75,98,85,94,184][i];btn(p,(i+1)+"   "+n,x,11,w,["Grid","Sections","Loads","Analysis","M3-3"][i],i===4?results:i===3?deformed:state===n);x+=w+5});
 btn(p,"Save",1106,11,72,"Saved");btn(p,"Export  ▾",1186,11,92,"Export");btn(p,"▶  Run Analysis",1286,11,140,"Analysis",true);
 box(p,"Rail",0,54,48,846,ink);
 ["Projects","Studio","Split","Analysis","M3-3","Combinations"].forEach((n,i)=>btn(p,["⌂","3D","◫","∿","σ","Σ"][i],7,72+i*46,34,n,n===state));
 const explorer=box(p,"Model Explorer",64,70,244,782,white,15,edge);
 txt(explorer,"Model Explorer",16,17,15,ink,3);btn(explorer,"Model",14,52,102,"Studio",true);btn(explorer,"Loads",122,52,106,"Loads");
 ["Grid system","Materials","Frame sections","Edit Combinations"].forEach((n,i)=>{
 const y=104+i*68;txt(explorer,n,16,y,12,ink,2);txt(explorer,[({"Single story":"6 × 5 m   /   4 m","Warehouse":"2 × 8 m   /   5.5 m","2D portal":"8 m   /   4.5 m","Blank grid":"Single bay"})[state]||"X · 7 + 7      Y · 5 + 5      Z · 4.2","BJ 41   /   Fy 250 MPa","H 250    ·    WF 300","Linear addition"][i],16,y+22,11,muted);txt(explorer,"Edit",197,y,11,blue,2);hot(explorer,n,10,y-6,224,53,["Grid","Material","Sections","Combinations"][i])});
 ["1.4D","1.2D + 1.6L","1.2D + 1.0L + 1.0Wx","1.2D + 1.0L + 1.0Wy","Service · D + 0.6Wx"].slice(0,state==="Service"?5:4).forEach((n,i)=>btn(explorer,n,14,367+i*38,216,["Dead","M3-3","Wind X","Wind Y","Service"][i],i===ci));
 txt(explorer,"Members",16,582,12,ink,2);["C1    ·    Column","BX1   ·    Primary beam","BY25   ·    Girder"].forEach((n,i)=>btn(explorer,n,14,610+i*40,216,"Selection",state==="Selection"&&i===1));
 const views=["3D Iso","Top","Side X","Side Y","Front","Split"];views.forEach((v,i)=>btn(p,v,413+i*88,73,80,i===0?"Studio":v,state===v||(state==="Studio"&&!i)));
 frame(p,state);
 const giz=box(p,"View Gizmo",952,130,138,139,ink,12);
 txt(giz,"VIEW GIZMO",12,10,10,"9DAFCA",2);["X","Y","Z"].forEach((n,i)=>btn(giz,n,10+i*40,37,36,["Side X","Side Y","Top"][i],true));btn(giz,state==="Perspective"?"Perspective":"Orthographic",10,86,118,state==="Perspective"?"Studio":"Perspective");
 const inspector=box(p,"Inspector",1108,70,316,782,white,15,edge);
 const title=box(inspector,"Active",12,12,292,87,ink,11);
 txt(title,results?"STEP 5   /   RESULTS":deformed?"STEP 4   /   ANALYSIS":"MODEL   /   PROPERTIES",14,12,10,"88CAFF",2);
 txt(title,state==="Selection"?"BX1   /   WF 300":results?"Show Forces/Stresses":deformed?"Deformed shape":"Steel frame",14,31,17,white,3);
 txt(title,results||deformed?combo:"Select a member to inspect",14,59,12,"C4D2E9");
 btn(inspector,"Edit Combinations",14,116,288,"Combinations");
 if(state==="Selection"){
 txt(inspector,"PRIMARY BEAM   /   BX1",14,180,12,blue,3);
 ["Section      WF 300x150x6.5x9","Material      BJ 41","Span            7.0 m"].forEach((v,i)=>btn(inspector,v,14,214+i*46,288,["Sections","Material","Grid"][i]));
 btn(inspector,"Frame loads",14,380,288,"Loads");btn(inspector,"Show Forces/Stresses",14,428,288,"M3-3",true);
 btn(inspector,"Clear selection",14,496,288,"Studio")
 }else if(results){
 txt(inspector,"FORCE COMPONENT",14,177,10,muted,2);
 txt(inspector,"NORMAL STRESS   /   MPa",14,292,10,muted,2);
 R.forEach((n,i)=>btn(inspector,n,14+(i%3)*98,i<6?198+Math.floor(i/3)*38:313,92,n,state===n||(state!=="Frame colors"&&!R.includes(state)&&!i)));
 txt(inspector,"+ Tension       − Compression",14,359,12,muted);
 if(state==="Frame colors"){
  ["< 0.50","0.50 to < 0.70","0.70 to 1.00","> 1.00"].forEach((t,k)=>{const x=14+k%2*143,y=385+Math.floor(k/2)*25;box(inspector,t,x,y,11,11,["2563EB","16A34A","F59E0B","EF233C"][k],3);txt(inspector,t,x+18,y-1,11,ink)});
  txt(inspector,"Illustration only  /  No capacity check",14,595,11,muted)
 }else{
 btn(inspector,state==="Outline"?"□   Fill diagram":"✓   Fill diagram",14,401,138,state==="Outline"?"M3-3":"Outline");
 btn(inspector,state==="Values off"?"□   Values":"✓   Values",161,401,140,state==="Values off"?"M3-3":"Values off");
 }
 btn(inspector,"Frame colors · |S11| / Fy",14,449,288,state==="Frame colors"?"M3-3":"Frame colors",state==="Frame colors");
 btn(inspector,"View tables  →",14,493,288,"Tables");
 btn(inspector,"PDF Report",14,540,138,"PDF",true);btn(inspector,"Excel .xlsx",161,540,140,"Excel");
 txt(inspector,"Elastic response only",14,635,12,ink,2);
 txt(inspector,"C and L profiles support axial stress only.",14,659,11,muted)
 }else{
 const menu=deformed?["Animate deformation","View forces","View stresses","Tables"]:["Grid system","Materials","Sections","Frame loads","Joint loads"];
 menu.forEach((n,i)=>btn(inspector,state==="Play"&&i===0?"Pause":n,14,173+46*i,288,deformed?[state==="Play"?"Analysis":"Play","M3-3","S11 max","Tables"][i]:["Grid","Material","Sections","Loads","Joint loads"][i]));
 btn(inspector,"Show Forces/Stresses   →",14,443,288,"M3-3",true);
 txt(inspector,"PROJECT UNITS",14,539,10,muted,2);txt(inspector,"kN   ·   m   ·   MPa",14,560,14,ink,2)
 }
 const dock=["Extrude 3D","Supports","Loads","Labels","Deformed","Forces/Stresses","Tables"];let dx=326;
 dock.forEach((n,i)=>{const w=[102,92,75,75,94,134,78][i],dest=["Wireframe","Supports","Load arrows","Labels","Analysis","M3-3","Tables"][i];btn(p,n,dx,795,w,state===dest?"Studio":dest,i===0?state!=="Wireframe":i===1?state!=="Supports":i===5?results:state===dest,36);dx+=w+7});
 box(p,"Status",48,870,1392,30,white);txt(p,"STAR5000   /   Interactive preview     •     Example states only     /     Run the desktop solver for calculated results",66,879,11,muted);
}
function dialog(p,name,back="Studio"){
 const shade=box(p,"Backdrop",0,0,1440,900,ink);shade.fills=paint(ink,.4);links.push([shade,back]);
 const b=box(p,name,330,205,780,490,white,16,edge);box(b,"Title",0,0,780,62,ink);txt(b,name,22,20,18,white,3);btn(b,"×",727,14,36,back);return b
}
function make(state,i) {
 const px=50+(i%4)*1500,py=70+Math.floor(i/4)*960;
 const p=box(section,"STAR5000 · "+state,px,py,1440,900,"F1F5FB",12);
 states[state]=p;
 if(state==="Projects"){
  box(p,"Navigation",0,0,255,900,ink);txt(p,"◆   STAR5000",20,28,21,white,3);txt(p,"STEEL FRAME STUDIO",21,66,11,"8DB6FF",2);
  btn(p,"Open .star5",20,150,212,"Open",true,42);btn(p,"Import SAP2000 .s2k",20,205,212,"Import",false,42);
  txt(p,"Projects",308,62,30,ink,3);txt(p,"Start a model or continue with a reference frame.",308,106,14,muted);
  btn(p,"+  New project",1224,64,156,"Grid",true,40);
  const templates=["4-story reference","Single story","2D portal","Warehouse","Blank grid"];
  templates.forEach((name,k)=>{
    const tile=box(p,name,308+k*219,164,201,148,white,12,edge);
    txt(tile,"0"+(k+1),16,15,12,blue,3);txt(tile,name,16,50,16,ink,3);
    txt(tile,["2 × 2 bays  /  45 joints","6 × 5 m  /  4 m","8 m  /  4.5 m","Two 8 m bays","Create from grid"][k],16,78,12,muted);
    txt(tile,"Start   →",16,109,12,blue,3);links.push([tile,k?name:"Studio"])
  });
  txt(p,"INTERACTIVE WALKTHROUGH",308,372,12,muted,2);
  ["01   Model workspace","02   Custom combinations","03   Forces & stresses"].forEach((title,k)=>{
    const a=box(p,title,308+366*k,412,344,296,white,16,edge);
    const art=box(a,"Preview",0,0,344,210,"E6EFFB");
    const visual=box(art,"Frame",0,0,1440,900,null);
    frame(visual,["Studio","Load arrows","S11 max"][k]);visual.rescale(.35);visual.x=-66;visual.y=-46;
    box(a,"Caption",0,210,344,86,white);txt(a,title,18,234,16,ink,3);
    txt(a,["Explore views and profiles","Add or edit load factors","Inspect S11 and export results"][k],18,259,12,muted);
    hot(p,title,a.x,a.y,a.width,a.height,["Studio","Combinations","S11 max"][k])
  });
  txt(p,"Illustrative data   /   Use STAR5000 desktop to solve and save.",308,812,12,muted);
  return
 }
 studio(p,state);
 if(state==="Split"){
  const panel=box(p,"Split view",318,114,775,656,white,12,edge);
  ["Front","Top"].forEach((name,k)=>{
   const pane=box(panel,name,8+382*k,8,376,640,pale,8);
   const art=box(pane,"Plane",0,0,1440,900,null);
   frame(art,name);art.rescale(.63);art.x=-234;art.y=54;
   btn(pane,name+"    ↗",18,18,114,name,true);
   hot(pane,"Inspect plane",0,0,376,640,name)
  });return
 }
 const modals=["Grid","Material","Sections","Loads"];
 if(modals.includes(state)){
  const idx=modals.indexOf(state);
  const b=dialog(p,["Grid system","Material properties","Frame sections","Assign distributed loads"][idx]);
  const fields=[
   [["X spacings","7, 7 m"],["Y spacings","5, 5 m"],["Story heights","4.2, 4.2, 4.2, 4.2 m"],["Base restraint","Fixed"]],
   [["Steel grade","BJ 41"],["Yield / ultimate","250 / 410 MPa"],["Modulus E","200,000 MPa"],["Poisson ratio","0.3"]],
   [["Shape","I / Wide flange"],["Columns","H 250 × 250 × 9 × 14"],["Primary beams","WF 300 × 150 × 6.5 × 9"],["Material","BJ 41"]],
   [["Pattern","DEAD"],["Direction","Global Z"],["Profile","Uniform   /   Edit trapezoid"],["Intensity","−10 kN/m"]]
  ][idx];
  fields.forEach(([label,val],k)=>{txt(b,label,29,104+k*64,13,muted,2);btn(b,val,242,94+k*64,494,state==="Loads"?"Trapezoidal":"Editor",false,38)});
  if(idx===3)btn(b,"Joint loads",28,405,117,"Joint loads");
  btn(b,"Cancel",458,405,108,"Studio");btn(b,"Apply & continue",582,405,158,["Material","Sections","Loads","Combinations"][idx],true);return
 }
 if(["Combinations","Custom combo","Duplicate","Remove"].includes(state)){
  const b=dialog(p,"Load Combinations");txt(b,"LINEAR ADDITION     /     Select a combination or edit its factors",24,84,12,muted);
  const head=["Combination","DEAD","LIVE","WIND X","WIND Y"];head.forEach((n,j)=>txt(b,n,j===0?32:230+j*78,126,11,muted,2));
  const rows=[["1.4D","1.4","0","0","0"],["1.2D + 1.6L","1.2","1.6","0","0"],["1.2D + 1.0L + 1.0Wx","1.2","1","1","0"],["1.2D + 1.0L + 1.0Wy","1.2","1","0","1"]];
  if(state==="Custom combo")rows.push(["Service","1","0","0.6","0"]);
  if(state==="Duplicate")rows.push(["Copy of 1.4D","1.4","0","0","0"]);
  if(state==="Remove")rows.pop();
  rows.forEach((row,k)=>{const y=151+k*43;
   row.forEach((v,j)=>btn(b,v,j===0?24:220+j*78,y,j===0?248:70,state==="Custom combo"?"Editor":"Custom combo",k===4));
   btn(b,"Copy",617,y,60,"Duplicate");btn(b,"Delete",685,y,69,"Remove")
  });
  btn(b,"+ Add Combination",24,421,173,"Custom combo");btn(b,"Cancel",467,421,94,"Studio");btn(b,"Apply Combinations",573,421,180,state==="Custom combo"?"Service":"Analysis",true);return
 }
 if(state==="Tables"){
  const b=dialog(p,"Results   /   1.2D + 1.6L","M3-3");
  ["Frame forces","Normal stresses","Reactions"].forEach((n,j)=>btn(b,n,25+j*148,88,142,["M3-3","S11 max","Analysis"][j],j===1));
  txt(b,"Member                         Axial min (MPa)                 S11 min (MPa)               S11 max (MPa)",34,165,13,muted,2);
  DATA.forEach((row,i)=>{row.forEach((n,j)=>txt(b,n,34+j*178,204+i*38,13,ink,2));hot(b,"Inspect "+row[0],20,198+i*38,724,36,"Selection")});
  btn(b,"Export",584,425,162,"Export",true);return
 }
 if(state==="Export"){
  const shade=box(p,"Close menu",0,0,1440,900,null);shade.fills=paint(ink,.07);links.push([shade,"M3-3"]);
  const b=box(p,"Export",1046,52,236,152,white,12,edge);
  ["SAP2000 text (.s2k)","Excel (.xlsx)","Report PDF (.pdf)"].forEach((n,k)=>btn(b,n,12,12+44*k,211,["S2K","Excel","PDF"][k],k===2,38));return
 }
 if(["Saved","PDF","Excel","S2K","Open","Import","Editor","Joint loads","Trapezoidal"].includes(state)){
  const d=dialog(p,state==="Editor"?"Edit properties":state);
  const input=["Editor","Joint loads","Trapezoidal"].includes(state);
  const file=({PDF:"SteelFrame_4Story_Report.pdf",Excel:"SteelFrame_4Story_Report.xlsx",S2K:"SteelFrame_4Story.s2k",Import:"SteelFrame_4Story.s2k"})[state]||"SteelFrame_4Story.star5";
  txt(d,input?"Sample input":"Desktop file dialog  /  Preview",30,109,15,muted);
  btn(d,input?({"Editor":"Grid 7 × 5 m   /   4 stories   /   BJ 41","Trapezoidal":"DEAD   ·   Global Z   ·   0 / −12 / −12 / 0 kN/m","Joint loads":"WIND X  ·  Fx 15 kN"})[state]:file,30,160,708,input?"Loads":"Studio",false,56);
  txt(d,input?"Use the desktop app for numeric entry.":"This prototype does not write files. Use the desktop app to save or import.",30,262,13,muted);
  btn(d,"Cancel",484,414,104,"Studio");btn(d,input?"Apply":"Done",598,414,143,input?"Combinations":state==="Open"||state==="Import"?"Studio":"M3-3",true)
 }
}
for(let i=0;i<names.length;i++) make(names[i],i);
for(const [node,to] of links)if(!states[to])throw Error("Unknown target "+to);
let ok=0;const errors=[];
for(const [node,to] of links){
 try{await node.setReactionsAsync([{trigger:{type:"ON_CLICK"}, actions:[{type:"NODE",destinationId:states[to].id,navigation:"NAVIGATE",transition:{type:"DISSOLVE",duration:0.14,easing:{type:"EASE_OUT"}},preserveScrollPosition:false}]}]);ok++}catch(e){if(errors.length<3) errors.push(String(e))}
}
page.flowStartingPoints=[{nodeId:states.Projects.id,name:"STAR5000 · Forces & Stresses"},...page.flowStartingPoints];
return {id:section.id,states:Object.fromEntries(Object.entries(states).map(([n,f])=>[n,f.id])),ok,errors}

}
