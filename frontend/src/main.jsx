import React, {useMemo, useState, useEffect, useRef} from "react";
import {createRoot} from "react-dom/client";
import {motion} from "framer-motion";
import {Upload, Play, Trophy, Flag, BrainCircuit, BookOpen, Database, Gauge, Download, ChevronRight, Info, Zap, CircleDot, Timer, Wind, Gauge as SpeedIcon, CarFront, Radio, Circle, Users, Linkedin, Github, Instagram, ExternalLink} from "lucide-react";
import {LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar} from "recharts";
import "./styles.css";
import {savedRace,historicalSummary} from "./savedRace.js";

const API = (import.meta.env.VITE_API_URL || (["localhost","127.0.0.1"].includes(location.hostname) ? "http://localhost:8000" : "")).replace(/\/$/,"");

function raceRows(data){return data?.race_predictions || data?.predictions || []}
function aggregate(rows,key){const totals=new Map();rows.forEach(r=>totals.set(r[key],(totals.get(r[key])||0)+Number(r["Predicted Points"]||0)));return [...totals.entries()].sort((a,b)=>b[1]-a[1]).map(([name,points],i)=>({[key]:name,Position:i+1,"Predicted Points":points}));}
function downloadRows(rows){if(!rows.length)return;const cols=["season","round","driver","constructor","grid","Predicted","Predicted Position","Predicted Points"];const quote=v=>'"'+String(v??"").replace(/^[=+@\-\t\r]/,match=>"'"+match).replaceAll('"','""')+'"';const csv=[cols.join(","),...rows.map(r=>cols.map(c=>quote(r[c])).join(","))].join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="apex-grid-results.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function apiJSON(path,options){if(!API)throw Error("Backend is not configured. Try the offline demo.");const res=await fetch(API+path,options);if(!res.ok){let msg="Request failed ("+res.status+")";try{const body=await res.json();if(typeof body.detail==="string")msg=body.detail;}catch{}throw Error(msg);}return res.json();}
const models = [
  {id:"linear", name:"Linear Regression", type:"Baseline regression", desc:"A transparent baseline for estimating finishing position from race features."},
  {id:"mlp", name:"MLP Regressor", type:"Neural network", desc:"Learns nonlinear relationships between driver, constructor and race features."},
  {id:"xgboost", name:"XGBoost", type:"Gradient boosting", desc:"Boosted decision trees for complex feature interactions and nonlinear patterns."}
];

const glossary = [
  ["Grid","The starting position of a driver on the race grid."],
  ["Pole","First starting position, normally earned through the fastest qualifying performance."],
  ["Podium","The top three finishing positions."],
  ["DNF","Did Not Finish."],
  ["VSC","Virtual Safety Car; a controlled speed-neutralisation procedure."],
  ["Safety Car","A physical safety car that controls the field during certain incidents."],
  ["Undercut","Pitting earlier to use fresh tyres and gain track position when the rival stops later."],
  ["Overcut","Staying out longer and using clear track or tyre timing to gain position."],
  ["Stint","The period a driver spends on one set of tyres between pit stops."],
  ["Constructor","The team/constructor competing with its cars and drivers."],
];


const f1Photos = [
  {
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/2024-08-25_Motorsport%2C_Formel_1%2C_Gro%C3%9Fer_Preis_der_Niederlande_2024_STP_3919_by_Stepro.jpg/1280px-2024-08-25_Motorsport%2C_Formel_1%2C_Gro%C3%9Fer_Preis_der_Niederlande_2024_STP_3919_by_Stepro.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:2024-08-25_Motorsport%2C_Formel_1%2C_Gro%C3%9Fer_Preis_der_Niederlande_2024_STP_3919_by_Stepro.jpg",
    "author": "Steffen Prößdorf",
    "alt": "Ferrari SF-24 at the 2024 Dutch Grand Prix"
  },
  {
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/Starting_grid_on_2021_Russian_Grand_Prix_01.jpg/1280px-Starting_grid_on_2021_Russian_Grand_Prix_01.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Starting_grid_on_2021_Russian_Grand_Prix_01.jpg",
    "author": "Rubin16",
    "alt": "Formula 1 starting grid at the 2021 Russian Grand Prix"
  },
  {
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/FIA_F1_Austria_2024_Nr._4_Norris_(side).jpg/1280px-FIA_F1_Austria_2024_Nr._4_Norris_(side).jpg",
    "source": "https://commons.wikimedia.org/wiki/File:FIA_F1_Austria_2024_Nr._4_Norris_(side).jpg",
    "author": "Lukas Raich",
    "alt": "McLaren MCL38 side profile at the 2024 Austrian Grand Prix"
  }
];
function PhotoCredit({index}) { const p=f1Photos[index]; return <span className="photoCredit"><a href={p.source} target="_blank" rel="noreferrer">{p.author}</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></span>; }
function F1Photo({index,className, eager=false}) { const p=f1Photos[index]; return <img className={className} src={p.src} alt={p.alt} loading={eager?"eager":"lazy"} decoding="async" onError={e=>{e.currentTarget.style.visibility="hidden";}}/>; }

function App(){
  const [page,setPage]=useState("overview");
  const [model,setModel]=useState("xgboost");
  const [file,setFile]=useState(null);
  const [data,setData]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [demo,setDemo]=useState(null);
  const [online,setOnline]=useState(false);
  const [validating,setValidating]=useState(false);
  const [metrics,setMetrics]=useState({});
  const validationId=useRef(0);
  const ready=online && !!file && demo?.valid===true && !validating;
  useEffect(()=>{let alive=true;const check=()=>apiJSON("/api/health",{signal:AbortSignal.timeout(5000)}).then(x=>{if(alive)setOnline(x.status==="ok")}).catch(()=>{if(alive)setOnline(false)});check();const timer=setInterval(check,15000);return()=>{alive=false;clearInterval(timer)}},[]);

  const run = async (path="/api/predict")=>{
    if(!ready || busy){setError("Connect the backend and validate a dataset first.");return}
    setBusy(true);setError("");
    try{const form=new FormData();form.append("file",file);
      const json=await apiJSON(path+"?model="+model,{method:"POST",body:form});
      setData(json);setPage(path.includes("simulate")?"championship":"race");
    }catch(e){setError(e.message)}finally{setBusy(false)}
  };
  const validate=async f=>{
    if(busy)return;
    const id=++validationId.current;setFile(f);setDemo(null);setMetrics({});setError("");setData(null);setValidating(true);
    try{const form=new FormData();form.append("file",f);const result=await apiJSON("/api/validate",{method:"POST",body:form});
      if(id===validationId.current){setDemo(result);if(!result.valid)setError("Dataset validation failed.");}
    }catch(e){if(id===validationId.current)setError(e.message)}finally{if(id===validationId.current)setValidating(false)}
  };
  const loadDemo=()=>{const id=model==="mlp"?"mlp":"linear";setData(savedRace(id));setError("");setPage("race")};
  const evaluate=async()=>{if(!ready||busy)return;setBusy(true);setError("");try{const form=new FormData();form.append("file",file);const result=await apiJSON("/api/evaluate?model="+model,{method:"POST",body:form});setMetrics(old=>({...old,[model]:result}));}catch(e){setError(e.message)}finally{setBusy(false)}};
  const exportExcel=async()=>{if(!ready||busy)return;setBusy(true);setError("");try{const form=new FormData();form.append("file",file);const res=await fetch(API+"/api/export?model="+model,{method:"POST",body:form});if(!res.ok)throw Error("Excel export failed.");const url=URL.createObjectURL(await res.blob());const a=document.createElement("a");a.href=url;a.download="apex-grid-predictions.xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){setError(e.message)}finally{setBusy(false)}};
  const nav=[
    ["overview","Overview",Gauge],["race","Race Prediction",Flag],["championship","Championship",Trophy],
    ["models","Model Lab",BrainCircuit],["data","Data Explorer",Database],["learn","Learn F1",BookOpen],["team","Team",Users]
  ];

  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><img className="brandMark brandLogo" src="/favicon.svg" alt="APEX GRID"/><div><b>APEX GRID</b><span>F1 PREDICTION INTELLIGENCE</span></div></div>
      <nav>{nav.map(([id,label,Icon])=><button key={id} className={page===id?"active":""} onClick={()=>setPage(id)}><Icon size={17}/>{label}</button>)}</nav>
      <div className="sideNote"><span className={"dot "+(online?"":"offline")}></span> {online?"Prediction engine online":"Backend offline / demo available"}</div>
    </aside>

    <main>
      <header className="topbar">
        <div><span className="eyebrow">FORMULA 1 / MACHINE LEARNING</span><h1>{pageTitle(page)}</h1></div>
        <div className="topActions">
          <label className="uploadBtn"><Upload size={16}/> Upload Dataset<input type="file" disabled={busy} accept=".csv,.xlsx" onChange={e=>e.target.files[0]&&validate(e.target.files[0])}/></label>
          <button className="modelPill" onClick={()=>setPage("models")}><BrainCircuit size={15}/>{models.find(m=>m.id===model)?.name}</button>
        </div>
      </header>

      {data?.sample && <div className="sampleBanner" role="status">OFFLINE DEMO — saved model outputs supplied by the project team; not a new prediction or an actual race result.</div>}
      {error && <div className="error" role="alert"><Info size={16}/>{error}</div>}

      {page==="overview" && <Overview setPage={setPage} loadDemo={loadDemo} demo={demo} file={file} model={model} setModel={setModel} run={run} busy={busy} ready={ready} online={online} validating={validating} validate={validate}/>}
      {page==="models" && <ModelLab model={model} setModel={setModel} file={file} run={run} busy={busy} ready={ready} evaluate={evaluate} metrics={metrics} exportExcel={exportExcel}/>}
      {page==="race" && <Race data={data} onSavedModel={id=>setData(savedRace(id))}/>}
      {page==="championship" && <Championship data={data}/>}
      {page==="data" && <DataExplorer file={file} demo={demo}/>}
      {page==="learn" && <LearnF1/>}
      {page==="team" && <Team/>}
    </main>
  </div>
}

function pageTitle(p){return {overview:"Command Center",race:"Race Prediction",championship:"Championship",models:"Model Lab",data:"Data Explorer",learn:"Learn F1",team:"The Team"}[p]}

function Overview({setPage,loadDemo,demo,file,model,setModel,run,busy,ready,online,validating,validate}){
 return <div className="content">
   <section className="hero">
     <div className="heroCopy"><div className="kicker"><span></span> F1 PREDICTION ENGINE</div>
       <h2>Predict the grid.<br/><em>Understand the race.</em></h2>
       <p>Upload an F1 dataset, choose a machine-learning model, simulate race outcomes and explore how championship standings could evolve.</p>
       <div className="heroBtns"><button className="primary" onClick={()=>document.querySelector('input[type=file]').click()}><Upload size={17}/> Upload Dataset</button><button className="ghost" onClick={()=>setPage("learn")}><BookOpen size={17}/> Learn F1</button><button className="ghost" onClick={loadDemo}>Try offline demo</button></div>
     </div>
     <div className="heroImage"><F1Photo index={0} eager/></div><PhotoCredit index={0}/><div className="telemetry">
       <div className="telemetryTop"><span>ILLUSTRATIVE TELEMETRY</span><b>SAMPLE DISPLAY</b></div>
       <div className="track"><div className="trackLine"></div><div className="car">▰</div><div className="speed">312 <small>KM/H</small></div></div>
       <div className="telemetryGrid"><span>SECTOR <b>02</b></span><span>LAP <b>14 / 57</b></span><span>GAP <b>+0.482</b></span></div>
     </div>
   </section>
   <div className="stats">
     <Stat label="DATASET" value={demo?.rows?.toLocaleString() || historicalSummary.rows.toLocaleString()} sub="historical records"/>
     <Stat label="SEASONS" value={demo?.seasons?.length || "40"} sub={demo?.seasons ? `${demo.seasons[0]} — ${demo.seasons.at(-1)}` : "1983 — 2022"}/>
     <Stat label="DRIVERS" value={demo?.drivers ?? historicalSummary.drivers} sub="detected drivers"/>
     <Stat label="MODELS" value="03" sub="ML engines"/>
   </div>
   <section className="panel predictionPanel">
     <div className="sectionHead"><div><span className="eyebrow">PREDICTION WORKSPACE</span><h3>Race Weekend Simulator</h3></div><span className="status">{validating?"VALIDATING":ready?"READY":online?"UPLOAD DATASET":"BACKEND OFFLINE"}</span></div>
     <div className="workspace">
       <div className="drop" role="button" tabIndex={0} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();if(!busy)document.querySelector('input[type=file]').click()}}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy&&e.dataTransfer.files[0])validate(e.dataTransfer.files[0])}} onClick={()=>!busy&&document.querySelector('input[type=file]').click()}><Upload size={25}/><b>{file ? file.name : "Drop your dataset here"}</b><span>{file ? `${(file.size/1024/1024).toFixed(2)} MB selected` : "CSV or XLSX • click to browse"}</span></div>
       <div className="modelSelect"><label>MODEL</label><select value={model} onChange={e=>setModel(e.target.value)}>{models.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select><p>{models.find(m=>m.id===model).desc}</p></div>
       <button className="runBtn" disabled={!ready||busy} onClick={()=>run("/api/predict")}>{busy?<span className="loader"></span>:<Play size={17}/>} {busy?"Running...":"Run Prediction"}</button>
     </div><div className="actionRow"><button className="ghost" disabled={!ready||busy} onClick={()=>run("/api/simulate")}>Simulate championship</button><button className="ghost" onClick={loadDemo}>Explore saved predictions</button></div>
   </section>
   <section className="visualFeature"><div className="weekendPhoto"><F1Photo index={1}/><PhotoCredit index={1}/></div><div><span className="eyebrow">BEGINNER GUIDE</span><h3>From Practice to Podium</h3><p>Understand the F1 weekend before diving into predictions.</p></div></section><section className="threeCards">
     <Feature icon={BrainCircuit} title="3 ML Models" text="Compare Linear Regression, MLP Regressor and XGBoost." onClick={()=>setPage("models")}/>
     <Feature icon={Trophy} title="Championship Engine" text="Convert predicted finishes into championship points and standings." onClick={()=>setPage("championship")}/>
     <Feature icon={BookOpen} title="F1 Beginner Guide" text="Learn qualifying, tyres, points, flags, strategy and race rules." onClick={()=>setPage("learn")}/>
   </section>
 </div>
}

function ModelLab({model,setModel,file,run,busy,ready,evaluate,metrics,exportExcel}){
 return <div className="content"><section className="intro"><span className="eyebrow">MODEL LAB</span><h2>Three engines. One race.</h2><p>Select a model to power the prediction pipeline. Evaluation metrics are calculated from actual test data when available.</p></section>
 <div className="modelCards">{models.map(m=><motion.div whileHover={{y:-5}} className={"modelCard "+(model===m.id?"selected":"")} key={m.id} onClick={()=>setModel(m.id)}><div className="modelIcon"><BrainCircuit/></div><span className="tag">{m.type}</span><h3>{m.name}</h3><p>{m.desc}</p><div className="metrics"><div><b>MAE</b><span>{metrics[m.id]?.mae?.toFixed(3)??"—"}</span></div><div><b>RMSE</b><span>{metrics[m.id]?.rmse?.toFixed(3)??"—"}</span></div><div><b>R²</b><span>{metrics[m.id]?.r2?.toFixed(3)??"—"}</span></div></div><button>{model===m.id?"SELECTED":"SELECT MODEL"} <ChevronRight size={15}/></button></motion.div>)}</div>
 <div className="infoStrip"><Zap size={19}/><div><b>Leakage protection</b><p>The prediction pipeline treats the race outcome as the target and keeps inference columns aligned by name. For production training, use only pre-race information for point/standing features.</p></div></div>
 <button className="primary wide" disabled={!ready||busy} onClick={()=>run("/api/simulate")}><Play size={17}/> Run {models.find(m=>m.id===model).name}</button><div className="actionRow"><button className="ghost" disabled={!ready||busy} onClick={evaluate}>Evaluate selected model</button><button className="ghost" disabled={!ready||busy} onClick={exportExcel}>Export Excel</button></div><p className="microLabel">Evaluation requires historical finishing positions in the uploaded podium column.</p>
 </div>
}

function Race({data,onSavedModel}){
 const all=raceRows(data);const races=[...new Set(all.map(r=>`${r.season}/${r.round}`))].sort((a,b)=>{const [y,x]=a.split("/").map(Number),[z,w]=b.split("/").map(Number);return y-z||x-w});const [selected,setSelected]=useState("");const race=races.includes(selected)?selected:races[0];const rows=all.filter(r=>`${r.season}/${r.round}`===race).sort((a,b)=>a["Predicted Position"]-b["Predicted Position"]);
 const podium=rows.slice(0,3);
 const colors=["#f0c75e","#c8cbd1","#b57b4d"];
 return <div className="content"><section className="intro split"><div><span className="eyebrow">RACE CLASSIFICATION</span><h2>Predicted Finish</h2><p>Model: <b>{data?.model || "—"}</b></p>{data?.saved&&<p>{data.raceName} · 2024 · Round 14</p>}</div>{rows[0]?.round&&<div className="roundBox">ROUND <b>{rows[0].round}</b></div>}</section>
 <div className="actionRow">{data?.saved&&<label>Saved model <select value={data.modelId} onChange={e=>onSavedModel(e.target.value)}><option value="linear">Linear Regression</option><option value="mlp">MLP Regressor</option><option value="xgboost" disabled>XGBoost — no saved output</option></select></label>}<label>Race <select value={race||""} onChange={e=>setSelected(e.target.value)}>{races.map(k=><option key={k} value={k}>{k.replace("/"," · Round ")}</option>)}</select></label><button className="ghost" disabled={!rows.length} onClick={()=>downloadRows(rows)}><Download size={15}/> Export CSV</button></div><section className="driverShowcase">
   <div className="sectionHead"><div><span className="eyebrow">DRIVER CARDS</span><h3>Predicted Top Three</h3></div><span className="microLabel">TOP 3 / PREDICTED</span></div>
   <div className="driverCards">{podium.map((r,i)=><motion.div whileHover={{y:-6}} className="driverCard" key={r.driver}>
     <div className="driverCardTop"><span className="driverRank" style={{color:colors[i]}}>P{i+1}</span><span className="driverBadge">{i===0?'PREDICTED WINNER':'PODIUM'}</span></div>
     <div className="driverAvatar"><DriverHelmet index={i}/></div>
     <div className="driverName">{r.driver}</div><div className="driverTeam">{r.constructor || '—'}</div>
     <div className="driverStats"><span><b>{typeof r["Predicted"]==="number"?r["Predicted"].toFixed(3):"—"}</b><small>MODEL SCORE</small></span><span><b>{r["Predicted Points"] ?? 0}</b><small>PTS</small></span><span><b>{r.grid ?? '—'}</b><small>GRID</small></span></div>
   </motion.div>)}
   {!podium.length && <div className="empty">Run a prediction to generate driver cards.</div>}
   </div>
 </section>
 <section className="panel circuitPanel"><div className="sectionHead"><div><span className="eyebrow">RACE VIEW</span><h3>Race Prediction Showcase</h3></div><span className="microLabel">PREDICTED ORDER</span></div><CircuitGraphic rows={rows}/></section>
 <div className="podium">{[rows[1],rows[0],rows[2]].filter(Boolean).map(r=><div className={"pod p"+r["Predicted Position"]} key={r.driver}><span>P{r["Predicted Position"]}</span><strong>{r.driver}</strong><small>{r.constructor}</small><b>{r["Predicted Points"]||0} PTS</b></div>)}</div>
 <Table rows={rows} cols={["Predicted Position","driver","constructor","grid","Predicted","Predicted Points"]}/></div>
}

function DriverHelmet({index}){return <div className={`helmet h${index}`}><div className="helmetVisor"></div><div className="helmetStripe"></div><span>{index+1}</span></div>}
function CircuitGraphic({rows}){
 const top=rows.slice(0,5);
 return <div className="racePhotoLayout"><div className="racePhotoGallery"><article className="racePhotoLead"><F1Photo index={0}/><div className="racePhotoCaption"><span className="eyebrow">FORMULA 1 / ON TRACK</span><h4>Every position counts.</h4><PhotoCredit index={0}/></div></article><div className="racePhotoPair">{[[1,"Starting grid"],[2,"Race machinery"]].map(([index,label])=><article className="racePhotoSmall" key={index}><F1Photo index={index}/><div className="racePhotoCaption"><h4>{label}</h4><PhotoCredit index={index}/></div></article>)}</div></div><aside className="raceOrder"><span className="eyebrow">MODEL OUTPUT</span><h4>Predicted top five</h4>{top.length?top.map((r,i)=><div className="raceOrderRow" key={i}><strong>P{i+1}</strong><span>{r.driver}</span></div>):<p>Upload a dataset and run a prediction to see the projected finishing order.</p>}<p className="raceOrderNote">Archive photography is illustrative, not a forecast of a specific race or live telemetry.</p></aside></div>
}

function Championship({data}){
 const all=raceRows(data);const seasons=[...new Set(all.map(r=>r.season))].sort((a,b)=>a-b);const [selected,setSelected]=useState("");const season=seasons.includes(Number(selected))?Number(selected):seasons.at(-1);const rows=all.filter(r=>r.season===season);const drivers=aggregate(rows,"driver");const constructors=aggregate(rows,"constructor");
 const chart=drivers.slice(0,10).map((d,i)=>({name:d.driver,points:d["Predicted Points"]}));
 const rounds=[...new Set(rows.map(r=>r.round))].sort((a,b)=>a-b);const trend=rounds.map(round=>({race:"R"+round,...Object.fromEntries(drivers.slice(0,3).map(d=>[d.driver,rows.filter(r=>r.driver===d.driver&&r.round<=round).reduce((n,r)=>n+Number(r["Predicted Points"]||0),0)]))}));
 const leaders=drivers.slice(0,3);
 return <div className="content"><section className="intro"><span className="eyebrow">SEASON SIMULATION</span><h2>{data?.saved?"Single-race Points Preview":"Championship Standings"}</h2><p>{data?.saved?"Only round 14 is included in the supplied saved outputs; these are not full-season standings.":"Aggregated predicted points from the uploaded race rounds."}</p></section>
 <div className="actionRow"><label>Season <select value={season||""} onChange={e=>setSelected(e.target.value)}>{seasons.map(y=><option key={y}>{y}</option>)}</select></label><button className="ghost" disabled={!rows.length} onClick={()=>downloadRows(rows)}>Export season CSV</button></div><p className="microLabel">Modern Grand Prix scoring; sprint points and historical tie-break rules are not simulated.</p><div className="champLeaderStrip">{leaders.map((d,i)=><motion.div whileHover={{scale:1.02}} className="leaderMini" key={d.driver}><span className="leaderPos">0{i+1}</span><div className="leaderAvatar"><DriverHelmet index={i}/></div><div><b>{d.driver}</b><small>{d.constructor || '—'}</small></div><strong>{d["Predicted Points"]||0}<small> PTS</small></strong></motion.div>)}{!leaders.length&&<div className="empty">Run a prediction to populate the championship.</div>}</div>
 <div className="champGrid"><div className="panel"><div className="sectionHead"><h3>Drivers</h3><Trophy size={18}/></div><Table rows={drivers} cols={["Position","driver","Predicted Points"]}/></div>
 <div className="panel"><div className="sectionHead"><h3>Points Distribution</h3></div><ResponsiveContainer width="100%" height={280}><BarChart data={chart} layout="vertical"><CartesianGrid strokeDasharray="3 3" stroke="#25282d"/><XAxis type="number" stroke="#777"/><YAxis type="category" dataKey="name" stroke="#aaa" width={70}/><Tooltip contentStyle={{background:"#111318",border:"1px solid #333"}}/><Bar dataKey="points" fill="#e10600" radius={[0,3,3,0]}/></BarChart></ResponsiveContainer></div></div>
 <section className="panel raceLines"><div className="sectionHead"><div><span className="eyebrow">CHAMPIONSHIP PULSE</span><h3>{data?.saved?"Points from saved race":"Predicted Points Trajectory"}</h3></div><Radio size={18}/></div><ResponsiveContainer width="100%" height={270}><LineChart data={trend}><CartesianGrid strokeDasharray="3 3" stroke="#25282d"/><XAxis dataKey="race" stroke="#777"/><YAxis stroke="#777"/><Tooltip contentStyle={{background:"#111318",border:"1px solid #333"}}/><Line type="monotone" dataKey={drivers[0]?.driver||"Driver 1"} stroke="#e10600" strokeWidth={3} dot={false}/><Line type="monotone" dataKey={drivers[1]?.driver||"Driver 2"} stroke="#8f96a0" strokeWidth={2} dot={false}/><Line type="monotone" dataKey={drivers[2]?.driver||"Driver 3"} stroke="#d9b65c" strokeWidth={2} dot={false}/></LineChart></ResponsiveContainer></section>
 <div className="panel"><div className="sectionHead"><h3>Constructors</h3></div><Table rows={constructors} cols={["Position","constructor","Predicted Points"]}/></div>
 </div>
}

function DataExplorer({file,demo}){return <div className="content"><section className="intro"><span className="eyebrow">DATA EXPLORER</span><h2>Know your data.</h2><p>Upload a dataset to validate its structure before prediction.</p></section><div className="stats"><Stat label="FILE" value={file?.name||"Demo dataset"} sub={file?"uploaded":"bundled sample"}/><Stat label="ROWS" value={demo?.rows?.toLocaleString()||historicalSummary.rows.toLocaleString()} sub="records"/><Stat label="COLUMNS" value={demo?.columns??historicalSummary.columns} sub="features / fields"/><Stat label="MISSING" value={demo?.missing_values??"—"} sub="cells"/></div><div className="panel"><div className="sectionHead"><h3>Expected core fields</h3></div><div className="chips">{["season","round","driver","constructor","grid","podium","driver_points","driver_wins","driver_standings_pos","qualifying_time","driver_age"].map(x=><span key={x}>{x}</span>)}</div></div></div>}

function TyreLab(){
 const tyres=[{name:"SOFT",abbr:"S",life:"Low",grip:"Highest",tone:"soft"},{name:"MEDIUM",abbr:"M",life:"Medium",grip:"Balanced",tone:"medium"},{name:"HARD",abbr:"H",life:"High",grip:"Lower",tone:"hard"},{name:"INTERMEDIATE",abbr:"I",life:"Wet track",grip:"Grooved",tone:"inter"},{name:"WET",abbr:"W",life:"Heavy rain",grip:"Maximum wet",tone:"wet"}];
 const [active,setActive]=useState(0); const t=tyres[active];
 return <section className="tyreLab panel"><div className="sectionHead"><div><span className="eyebrow">TYRE VISUALIZER</span><h3>Choose a compound</h3></div><CircleDot size={18}/></div><div className="tyreGrid">{tyres.map((x,i)=><button key={x.name} className={`tyreTile ${x.tone} ${active===i?'active':''}`} onClick={()=>setActive(i)}><div className="tyre"><span>{x.abbr}</span></div><b>{x.name}</b><small>{x.grip}</small></button>)}</div><div className="tyreReadout"><div><span>COMPOUND</span><b>{t.name}</b></div><div><span>EXPECTED LIFE</span><b>{t.life}</b></div><div><span>CHARACTER</span><b>{t.grip}</b></div><div className="tyrePulse"><div style={{width:`${25+active*17}%`}}></div></div></div></section>
}

function CarDiagram(){
 const [part,setPart]=useState("frontWing");
 const info={frontWing:["Front Wing","Creates front-end downforce and influences airflow into the car."],floor:["Floor / Ground Effect","The floor generates a large share of aerodynamic downforce."],halo:["Halo","Cockpit protection structure designed to protect the driver's head."],rearWing:["Rear Wing","Balances downforce and drag at the rear of the car."],tyres:["Tyres","The only contact patch with the track; compound choice changes grip and longevity."]};
 return <div className="carDiagram"><div className="carStage"><div className="carPhoto"><F1Photo index={2}/>{[[9,61,'frontWing'],[54,65,'floor'],[44,42,'halo'],[95,40,'rearWing'],[24,60,'tyres']].map(([x,y,key])=><button key={key} type="button" style={{left:x+'%',top:y+'%'}} className={'photoHotspot '+(part===key?'active':'')} onClick={()=>setPart(key)} aria-label={info[key][0]} aria-pressed={part===key} title={info[key][0]}/>)}</div><PhotoCredit index={2}/><div className="carPartButtons">{Object.keys(info).map(key=><button key={key} type="button" aria-pressed={part===key} onClick={()=>setPart(key)}>{info[key][0]}</button>)}</div></div><div className="carInfo"><span className="eyebrow">CAR SYSTEM</span><h4>{info[part][0]}</h4><p>{info[part][1]}</p><div className="carInfoLine"><span>WHY IT MATTERS</span><b>Performance + race strategy</b></div></div></div>
}

const learningTopics = [["basics","F1 fundamentals","Start here","Formula 1 is a championship for open-wheel, single-seat racing cars. Drivers compete in Grands Prix on purpose-built circuits and street tracks. Teams develop their cars and manage strategy throughout the season.",[["Drivers and constructors","Drivers compete for individual championship points; constructors accumulate points earned by their cars. A strong team needs both speed and consistency."],["Grid versus classification","The grid is the starting order. The race classification is the finishing order, subject to the sporting regulations and penalties."],["What determines performance?","Car aerodynamics, engine performance, driver skill, tyre management, reliability and circuit characteristics all influence race pace."],["How APEX GRID fits in","The prediction engine estimates finishing order from historical information. Predictions are estimates, not guarantees or live timing."]]],["weekend","Race weekend","From practice to the chequered flag","A race weekend combines practice, qualifying and racing. Sprint weekends use a different schedule, and exact formats depend on the season.",[["Practice","Teams collect data, test setup changes and compare tyre performance. Fuel loads and run plans can differ, so practice times alone do not establish the fastest car."],["Qualifying","A knockout format typically separates qualifying into Q1, Q2 and Q3. Faster drivers advance; the fastest eligible time in the final session normally earns pole."],["Grand Prix","Drivers start from their assigned grid positions and race over a prescribed distance or time limit. Pit stops, weather, incidents and penalties can change the order."],["Sprint weekends","A sprint is a shorter competitive race with separate qualifying and points. The schedule and sporting rules vary by season."]]],["points","Points & championships","How a title is won","The application uses the modern standard Grand Prix points scale for a full-points race. Historic scoring, sprint scoring, shortened races and championship tie-breaks can differ.",[["Consistency matters","A driver who repeatedly finishes near the front can outperform a rival with more wins but frequent non-finishes."],["Constructors","Points earned by cars are credited to their constructor; a driver changing teams retains individual driver points."],["Equal points","Championship ties are resolved using the applicable sporting regulations, commonly by comparing numbers of wins and subsequent finishing places."],["Simulation limitation","APEX GRID applies the standard race points table to predicted finishing positions. It does not reproduce every historical scoring exception."]]],["flags","Flags & safety","Understand race control","Flags and electronic panels communicate instructions and hazards to drivers. Always interpret them in the context of the applicable sporting regulations.",[["Yellow and double yellow","Warn of hazards. Drivers must slow appropriately and overtaking is restricted in the affected area."],["Green and red","Green indicates that the previous hazard restriction has ended or the track is clear. Red suspends the session."],["Blue and chequered","Blue alerts drivers to faster traffic in specified circumstances; the chequered flag signals the end of a session or race."],["Safety Car and VSC","A Safety Car controls the field physically. A Virtual Safety Car requires drivers to respect a prescribed pace without necessarily bunching the field."]]],["strategy","Race strategy","The race beyond raw speed","Teams balance tyre performance, traffic, pit-stop time loss and race circumstances. The fastest strategy on paper is not always the fastest in practice.",[["Undercut","Stop earlier than a rival to exploit fresh tyres. The advantage depends on warm-up, traffic and pit-lane time loss."],["Overcut","Stay out longer than a rival to benefit from clear air or existing tyre performance, then pit later."],["Track position","Passing can be difficult at some circuits. Teams may prioritize keeping a car ahead rather than simply choosing the fastest theoretical lap time."],["Managing a stint","Drivers manage tyre temperatures, wear and energy use. Safety interventions and changing weather may alter the planned stop window."]]],["tyres","Tyres & pit stops","Grip, temperature and wear","Dry-weather tyres are slicks. Intermediate and wet tyres have grooves to help disperse water. Compounds and available allocations vary by event and season.",[["Soft, medium and hard","These labels describe the relative dry compounds nominated for an event. Softer compounds generally provide more peak grip but may wear faster."],["Intermediate and wet","Intermediates suit damp or moderately wet conditions; full wets are designed for greater water dispersion. Conditions determine which is suitable."],["Degradation versus wear","Wear is physical loss of tyre material; degradation is a reduction in performance, which can also reflect thermal effects."],["Pit stops","A stop changes tyres and may allow other permitted adjustments. Time lost entering, stopping and exiting the pits must be balanced against the pace gained."]]],["technology","Car technology","Engineering the fastest lap","An F1 car is a tightly integrated system. Aerodynamics, suspension, tyres, brakes and the power unit must work together across a range of speeds.",[["Downforce and drag","Downforce increases tyre loading and cornering potential; drag resists forward motion. Setup choices trade straight-line speed against cornering performance."],["Floor and wings","The floor and aerodynamic surfaces shape airflow. Their design and permitted operating modes vary across technical regulation eras."],["Power unit and energy","Hybrid-era cars recover and deploy electrical energy alongside combustion power. Energy management affects acceleration and race strategy."],["Halo and braking","The halo helps protect the cockpit. Braking performance depends on grip, brake temperature, aerodynamic load and brake balance."]]],["circuits","Circuits & conditions","Why every track is different","Track layout, surface, elevation, weather and overtaking opportunities change the demands on the driver and car.",[["High-speed circuits","Long straights reward efficient aerodynamics and strong power delivery; fast corners demand stability."],["Street circuits","Narrow layouts, barriers and limited run-off often reward precision and qualifying position."],["Weather and grip","Rain, track temperature and wind influence grip, tyre choice and braking. Track evolution can change lap times during a session."],["Race data","When comparing races, use the correct season and round. The same circuit can produce very different results under different conditions."]]],["analytics","F1 data & predictions","Read the numbers intelligently","Motorsport analytics turns historical records into estimates of future performance. A model is useful only when its inputs, target and evaluation are understood.",[["Pre-race features","Starting grid, driver, constructor and race identifiers are examples of information available before a race. Post-race outcomes must not leak into training features."],["Model score versus rank","A regression score estimates the target. Sorting scores within a race produces a unique predicted classification; the score itself is not a win probability."],["Model evaluation","MAE measures average absolute error, RMSE penalizes larger errors more heavily, and R² describes fit relative to a baseline. Compare models on held-out historical races."],["Uncertainty","Mechanical failures, weather changes and strategy calls are not fully predictable. Offline saved outputs are previous model results, not current live forecasts."]]]];
const extraGlossary = [["Apex","The inner point of a corner that a driver aims to approach."],["Downforce","Aerodynamic force pushing the car toward the track."],["Dirty air","Disturbed airflow behind another car that can reduce aerodynamic performance."],["Slipstream","Reduced air resistance behind another car that can help straight-line speed."],["Parc fermé","Restrictions on permitted car changes at specified times."],["Pit window","The range of laps when a pit stop may be strategically advantageous."],["Formation lap","The lap before the start used to prepare cars and tyres."],["Track limits","The defined boundaries within which drivers must compete."],["Interval","Time difference to a reference driver, often the car immediately ahead."],["DNF","Did not finish; classification depends on the applicable rules."]];
function LearnF1(){
 const [tab,setTab]=useState("basics");
 const [search,setSearch]=useState("");
 const [answer,setAnswer]=useState(null);
 const topic=learningTopics.find(t=>t[0]===tab);
 const terms=[...glossary,...extraGlossary.filter(([k])=>!glossary.some(([x])=>x===k))].filter(([k,v])=>(k+" "+v).toLowerCase().includes(search.toLowerCase()));
 const choose=id=>{setTab(id);setAnswer(null)};
 return <div className="content learnPage"><section className="intro"><span className="eyebrow">APEX GRID / F1 ACADEMY</span><h2>Understand Formula 1.</h2><p>Learn how a Grand Prix works, why cars are fast, and how data turns race performance into predictions. Nine beginner-friendly lessons, available even when the prediction backend is offline.</p></section>
 <div className="academyNav" aria-label="Learning topics">{learningTopics.map(([id,label],i)=><button key={id} type="button" aria-pressed={tab===id} className={tab===id?"active":""} onClick={()=>choose(id)}><small>{String(i+1).padStart(2,"0")}</small>{label}</button>)}</div>
 <section className="academyHero"><div className="academyHeroCopy"><span className="eyebrow">LESSON {learningTopics.indexOf(topic)+1} / {learningTopics.length}</span><h3>{topic[1]}</h3><h4>{topic[2]}</h4><p>{topic[3]}</p></div><div className="academyPhoto"><F1Photo index={tab==="weekend"||tab==="flags"?1:tab==="technology"||tab==="tyres"?2:0}/><PhotoCredit index={tab==="weekend"||tab==="flags"?1:tab==="technology"||tab==="tyres"?2:0}/></div></section>
 <div className="academyLessons">{topic[4].map(([title,body],i)=><article className="panel academyLesson" key={title}><span className="eyebrow">KEY CONCEPT {String(i+1).padStart(2,"0")}</span><h3>{title}</h3><p>{body}</p></article>)}</div>
 {tab==="points"&&<section className="panel academyExtra"><h3>Standard Grand Prix points</h3><div className="academyPoints">{[25,18,15,12,10,8,6,4,2,1].map((p,i)=><div key={i}><small>P{i+1}</small><strong>{p}</strong><span>PTS</span></div>)}</div></section>}
 {tab==="flags"&&<section className="panel academyExtra"><h3>Flag quick reference</h3><div className="academyFlags">{[["#f4c842","Yellow","Hazard ahead"],["#e10600","Red","Session suspended"],["#22ad74","Green","Track clear"],["#3288e8","Blue","Faster traffic"],["#e4e4e4","Chequered","Session finished"]].map(([color,name,desc])=><div key={name}><i style={{backgroundColor:color}} className={name==="Chequered"?"chequered":""}/><div><b>{name}</b><span>{desc}</span></div></div>)}</div></section>}
 {tab==="tyres"&&<TyreLab/>}
 {tab==="technology"&&<section className="panel carSection"><div className="sectionHead"><div><span className="eyebrow">INTERACTIVE CAR</span><h3>Explore the car</h3></div><CarFront size={22}/></div><CarDiagram/></section>}
 {tab==="basics"&&<section className="panel academyExtra"><h3>Quick knowledge check</h3><p>What is the difference between the starting grid and race classification?</p><div className="academyQuiz">{["They are always identical","Grid is the starting order; classification is the finishing order","Classification is the qualifying lap time"].map((v,i)=><button className="ghost" key={v} aria-pressed={answer===i} onClick={()=>setAnswer(i)}>{v}</button>)}</div>{answer!==null&&<p role="status" className="academyFeedback">{answer===1?"Correct! Race events can change the order.":"Not quite. The grid describes the start; classification describes the finish."}</p>}</section>}
 <div className="academyPager"><button className="ghost" disabled={tab===learningTopics[0][0]} onClick={()=>choose(learningTopics[learningTopics.indexOf(topic)-1][0])}>Previous lesson</button><span>{learningTopics.indexOf(topic)+1} of {learningTopics.length}</span><button className="primary" disabled={tab===learningTopics.at(-1)[0]} onClick={()=>choose(learningTopics[learningTopics.indexOf(topic)+1][0])}>Next lesson <ChevronRight size={17}/></button></div>
 <section className="panel academyGlossary"><div className="sectionHead"><div><span className="eyebrow">REFERENCE LIBRARY</span><h3>F1 glossary</h3></div><BookOpen size={22}/></div><label htmlFor="academy-search">Search racing terms</label><input id="academy-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Try undercut, tyres or downforce"/><div className="glossary">{terms.map(([k,v])=><div key={k}><b>{k}</b><span>{v}</span></div>)}{!terms.length&&<p>No matching terms. Try another search.</p>}</div></section>
 <div className="ruleNote"><Info size={18}/><span>This is a general educational guide, not a season-specific rulebook. Sporting and technical regulations change. Consult <a href="https://www.fia.com/regulations" target="_blank" rel="noreferrer">FIA regulations</a> for the relevant season.</span></div></div>
}

const teamMembers = [
  {name:"Pranjal Joshi", role:"Model Development & Training", bio:"Builds and trains the machine-learning models that power the prediction engine.", initials:"PJ", socials:[{label:"LinkedIn", icon:Linkedin, href:"#"},{label:"GitHub", icon:Github, href:"#"}]},
  {name:"Rudransh Verma", role:"Dataset Collection", bio:"Handles dataset collection, sourcing and preparation for the F1 prediction pipeline.", initials:"RV", socials:[{label:"LinkedIn", icon:Linkedin, href:"#"},{label:"GitHub", icon:Github, href:"#"}]},
  {name:"Anjali Kumari", role:"Frontend Development", bio:"Works on the frontend experience, interface components and visual presentation.", initials:"AK", socials:[{label:"LinkedIn", icon:Linkedin, href:"#"},{label:"GitHub", icon:Github, href:"#"}]},
  {name:"Ankur Kumar Rai", role:"Frontend & Backend Development", bio:"Works across the frontend and backend, connecting the prediction workflow into the full-stack application.", initials:"AR", socials:[{label:"LinkedIn", icon:Linkedin, href:"#"},{label:"GitHub", icon:Github, href:"#"}]},
];

function Team(){
 return <div className="content">
   <section className="intro teamIntro"><span className="eyebrow">APEX GRID / THE TEAM</span><h2>Built by four minds.<br/><em>Driven by data.</em></h2><p>Meet the people behind APEX GRID — from collecting the data and training the models to building the interface and connecting the full-stack experience.</p></section>
   <section className="teamHero panel"><div><span className="eyebrow">PROJECT CREW</span><h3>From dataset to prediction.</h3><p>Every part of APEX GRID has a role: reliable data, trained models, an intuitive frontend and a backend that turns the pipeline into a usable product.</p></div><div className="teamHeroMark"><Users size={42}/><span>04<br/>MEMBERS</span></div></section>
   <div className="teamGrid">{teamMembers.map((member,i)=><motion.article className="teamCard" key={member.name} whileHover={{y:-6}}>
     <div className="teamCardTop"><span className="teamIndex">0{i+1}</span><span className="teamRole">{member.role}</span></div>
     <div className="teamPhotoPlaceholder"><div className="placeholderInitials">{member.initials}</div><span>PROJECT MEMBER</span></div>
     <div className="teamInfo"><h3>{member.name}</h3><p>{member.bio}</p></div>
     <div className="socialRow">{member.socials.filter(x=>x.href!=="#").map(({label,icon:Icon,href})=><a key={label} href={href} aria-label={`${member.name} ${label}`} onClick={e=>{if(href==="#")e.preventDefault()}}><Icon size={17}/><span>{label}</span><ExternalLink size={11}/></a>)}</div>
   </motion.article>)}</div>
   <section className="panel teamFooter"><div><span className="eyebrow">ACKNOWLEDGEMENT</span><h3>One project. Multiple disciplines.</h3><p>Model engineering, data preparation, frontend design and backend development come together to create the APEX GRID experience.</p></div><div className="teamStack"><span>DATA</span><span>ML</span><span>FRONTEND</span><span>BACKEND</span></div></section>
   
 </div>
}

function Table({rows=[],cols=[]}){
 return <div className="tableWrap"><table><thead><tr>{cols.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{rows.length?rows.map((row,i)=><tr key={row.driver||row.constructor||i}>{cols.map(c=><td key={c}>{row[c] ?? "—"}</td>)}</tr>):<tr><td colSpan={Math.max(cols.length,1)}><div className="empty">No prediction data available yet.</div></td></tr>}</tbody></table></div>
}

function Stat({label,value,sub}){return <div className="stat"><span>{label}</span><strong>{value}</strong><small>{sub}</small></div>}
function Feature({icon:Icon,title,text,onClick}){return <button className="feature" onClick={onClick}><Icon/><h3>{title}</h3><p>{text}</p><ChevronRight/></button>}

class AppErrorBoundary extends React.Component {
 constructor(props){super(props);this.state={error:null}}
 static getDerivedStateFromError(error){return {error}}
 componentDidCatch(error,info){console.error("APEX GRID frontend error",error,info)}
 render(){
  if(this.state.error) return <div className="fatalError"><div><div className="eyebrow">APEX GRID / FRONTEND ERROR</div><h1>The interface could not load.</h1><p>{this.state.error?.message || "Unknown frontend error"}</p><button onClick={()=>window.location.reload()}>Reload App</button><small>Open the browser console (F12) if the problem continues.</small></div></div>;
  return this.props.children;
 }
}

createRoot(document.getElementById("root")).render(<AppErrorBoundary><App/></AppErrorBoundary>);
