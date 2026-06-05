import { useState, useRef, useEffect } from "react";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, updateProfile } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, deleteDoc, doc, query, where, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ─── Firebase Init ────────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyAKjc6C2k87Wz0R-oTGRVt8pl33NVkHJig",
  authDomain: "grana-certa-67141.firebaseapp.com",
  databaseURL: "https://grana-certa-67141-default-rtdb.firebaseio.com",
  projectId: "grana-certa-67141",
  storageBucket: "grana-certa-67141.firebasestorage.app",
  messagingSenderId: "102704754055",
  appId: "1:102704754055:web:694a21decba9860fb93722"
};
const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);

// ─── Design Tokens ────────────────────────────────────────────────────────────
const C = {
  bg:"#0f1923", card:"#162030", cardAlt:"#1a2840",
  green:"#00e676", greenDim:"#0d2e1a", greenMid:"#1b4332",
  red:"#ff5252", redDim:"#2e0d0d",
  yellow:"#ffd740", yellowDim:"#2e2200",
  blue:"#448aff", blueDim:"#0d1e3b",
  text:"#e8f0fe", textDim:"#7a90a8", border:"#243347",
};
const CATEGORIES = ["Moradia","Alimentação","Transporte","Saúde","Lazer","Educação","Vestuário","Outros"];
const MONTHS = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];

function fmt(v){ return new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(v||0); }
function today(){ return new Date().toISOString().split("T")[0]; }
function monthKey(date){ const d=new Date(date); return `${MONTHS[d.getMonth()]}/${d.getFullYear()}`; }
function currentMonthKey(){ const d=new Date(); return `${MONTHS[d.getMonth()]}/${d.getFullYear()}`; }

// ─── Mini Components ──────────────────────────────────────────────────────────
function Bar({pct,color}){
  return(
    <div style={{background:C.border,borderRadius:99,height:8,flex:1}}>
      <div style={{background:color,borderRadius:99,height:8,width:`${Math.min(pct||0,100)}%`,transition:"width .6s ease"}}/>
    </div>
  );
}

function PieChart({data}){
  if(!data.length) return <p style={{color:C.textDim,textAlign:"center",padding:20}}>Sem dados ainda</p>;
  const total=data.reduce((s,d)=>s+d.value,0);
  const COLORS=["#00e676","#448aff","#ffd740","#ff5252","#e040fb","#00bcd4","#ff9800","#8bc34a"];
  let cum=0;
  const slices=data.map((d,i)=>{
    const pct=d.value/total,start=cum;cum+=pct;
    const a1=start*2*Math.PI-Math.PI/2,a2=cum*2*Math.PI-Math.PI/2;
    return{path:`M80,80 L${80+70*Math.cos(a1)},${80+70*Math.sin(a1)} A70,70 0 ${pct>.5?1:0},1 ${80+70*Math.cos(a2)},${80+70*Math.sin(a2)} Z`,color:COLORS[i%8],...d};
  });
  return(
    <div style={{display:"flex",gap:16,alignItems:"center",flexWrap:"wrap"}}>
      <svg width={160} height={160} style={{flexShrink:0}}>
        {slices.map((s,i)=><path key={i} d={s.path} fill={s.color} stroke={C.card} strokeWidth={2}><title>{s.label}: {fmt(s.value)}</title></path>)}
        <circle cx={80} cy={80} r={30} fill={C.card}/>
        <text x={80} y={85} textAnchor="middle" fill={C.text} fontSize={9} fontWeight="bold">{fmt(total)}</text>
      </svg>
      <div style={{flex:1,display:"flex",flexDirection:"column",gap:6}}>
        {slices.map((s,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:8,fontSize:12}}>
            <div style={{width:10,height:10,borderRadius:3,background:s.color,flexShrink:0}}/>
            <span style={{color:C.textDim,flex:1}}>{s.label}</span>
            <span style={{color:C.text,fontWeight:700}}>{(s.value/total*100).toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function BarChart({data}){
  if(!data.length) return <p style={{color:C.textDim,textAlign:"center",padding:20}}>Sem histórico ainda</p>;
  const max=Math.max(...data.map(d=>Math.max(d.receita,d.despesa)),1);
  return(
    <div style={{display:"flex",gap:6,alignItems:"flex-end",height:130,padding:"0 4px"}}>
      {data.slice(-6).map((d,i)=>(
        <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
          <div style={{width:"100%",display:"flex",gap:2,alignItems:"flex-end",height:100}}>
            <div style={{flex:1,background:C.green,borderRadius:"4px 4px 0 0",height:`${(d.receita/max)*100}px`,transition:"height .5s"}}/>
            <div style={{flex:1,background:C.red,borderRadius:"4px 4px 0 0",height:`${(d.despesa/max)*100}px`,transition:"height .5s"}}/>
          </div>
          <span style={{fontSize:9,color:C.textDim}}>{d.month}</span>
        </div>
      ))}
      <div style={{display:"flex",flexDirection:"column",gap:4,marginLeft:6,justifyContent:"flex-end",paddingBottom:18}}>
        {[[C.green,"Receita"],[C.red,"Despesa"]].map(([c,l])=>(
          <div key={l} style={{display:"flex",alignItems:"center",gap:4,fontSize:10}}>
            <div style={{width:8,height:8,background:c,borderRadius:2}}/><span style={{color:C.textDim}}>{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Loading ──────────────────────────────────────────────────────────────────
function Loading({text="Carregando..."}){
  return(
    <div style={{background:C.bg,minHeight:"100vh",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Nunito',sans-serif",gap:16}}>
      <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap" rel="stylesheet"/>
      <div style={{fontSize:48}}>💸</div>
      <div style={{fontSize:22,fontWeight:900,color:C.green}}>Grana Certa</div>
      <div style={{width:40,height:40,border:`4px solid ${C.border}`,borderTop:`4px solid ${C.green}`,borderRadius:"50%",animation:"spin 1s linear infinite"}}/>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{color:C.textDim,fontSize:14}}>{text}</div>
    </div>
  );
}

// ─── Auth Screen ──────────────────────────────────────────────────────────────
const INP = {background:C.cardAlt,border:`1px solid ${C.border}`,borderRadius:10,padding:"12px 14px",color:C.text,fontSize:14,width:"100%",fontFamily:"'Nunito',sans-serif",outline:"none",boxSizing:"border-box"};

function AuthScreen(){
  const [mode,setMode]=useState("login");
  const [form,setForm]=useState({name:"",email:"",password:"",confirm:""});
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const h=f=>e=>setForm(p=>({...p,[f]:e.target.value}));

  const ERRORS={
    "auth/email-already-in-use":"Este e-mail já está cadastrado.",
    "auth/invalid-email":"E-mail inválido.",
    "auth/weak-password":"Senha muito fraca. Use pelo menos 6 caracteres.",
    "auth/user-not-found":"E-mail não encontrado.",
    "auth/wrong-password":"Senha incorreta.",
    "auth/invalid-credential":"E-mail ou senha incorretos.",
  };

  async function submit(){
    setError("");
    if(mode==="signup"){
      if(!form.name.trim()) return setError("Informe seu nome.");
      if(!form.email.includes("@")) return setError("E-mail inválido.");
      if(form.password.length<6) return setError("Senha precisa ter pelo menos 6 caracteres.");
      if(form.password!==form.confirm) return setError("As senhas não coincidem.");
    } else {
      if(!form.email||!form.password) return setError("Preencha e-mail e senha.");
    }
    setLoading(true);
    try{
      if(mode==="signup"){
        const cred=await createUserWithEmailAndPassword(auth,form.email,form.password);
        await updateProfile(cred.user,{displayName:form.name});
        // Init user settings in Firestore
        await setDoc(doc(db,"users",cred.user.uid),{meta:500,objetivo:{nome:"Meu objetivo",valor:5000,guardado:0,porMes:300}});
      } else {
        await signInWithEmailAndPassword(auth,form.email,form.password);
      }
    } catch(e){
      setError(ERRORS[e.code]||"Erro ao autenticar. Tente novamente.");
      setLoading(false);
    }
  }

  return(
    <div style={{background:C.bg,minHeight:"100vh",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24,fontFamily:"'Nunito',sans-serif"}}>
      <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap" rel="stylesheet"/>
      <div style={{textAlign:"center",marginBottom:32}}>
        <div style={{fontSize:52,marginBottom:8}}>💸</div>
        <div style={{fontSize:30,fontWeight:900,color:C.green,letterSpacing:-1}}>Grana Certa</div>
        <div style={{fontSize:14,color:C.textDim,marginTop:4}}>Seu dinheiro no controle certo</div>
      </div>

      <div style={{display:"flex",background:C.card,borderRadius:14,padding:4,marginBottom:24,border:`1px solid ${C.border}`,width:"100%",maxWidth:380}}>
        {[["login","Entrar"],["signup","Criar conta"]].map(([m,l])=>(
          <button key={m} onClick={()=>{setMode(m);setError("");}}
            style={{flex:1,padding:"10px",background:mode===m?C.green:"transparent",color:mode===m?"#000":C.textDim,border:"none",borderRadius:10,fontWeight:800,fontSize:14,cursor:"pointer",fontFamily:"'Nunito',sans-serif",transition:"all .2s"}}>
            {l}
          </button>
        ))}
      </div>

      <div style={{width:"100%",maxWidth:380,background:C.card,borderRadius:20,padding:24,border:`1px solid ${C.border}`,display:"flex",flexDirection:"column",gap:12}}>
        {mode==="signup"&&<input style={INP} placeholder="Seu nome completo" value={form.name} onChange={h("name")}/>}
        <input style={INP} placeholder="E-mail" type="email" value={form.email} onChange={h("email")}/>
        <input style={INP} placeholder="Senha" type="password" value={form.password} onChange={h("password")}/>
        {mode==="signup"&&<input style={INP} placeholder="Confirmar senha" type="password" value={form.confirm} onChange={h("confirm")}/>}

        {error&&<div style={{background:C.redDim,color:C.red,borderRadius:10,padding:"10px 14px",fontSize:13,borderLeft:`3px solid ${C.red}`}}>{error}</div>}

        <button onClick={submit} disabled={loading}
          style={{background:C.green,color:"#000",border:"none",borderRadius:12,padding:"14px",fontWeight:900,fontSize:16,cursor:"pointer",fontFamily:"'Nunito',sans-serif",marginTop:4,opacity:loading?.7:1}}>
          {loading?"⏳ Aguarde...":mode==="login"?"Entrar →":"Criar minha conta →"}
        </button>

        {mode==="login"&&(
          <div style={{textAlign:"center",fontSize:12,color:C.textDim}}>
            Ainda não tem conta?{" "}
            <span style={{color:C.green,cursor:"pointer",fontWeight:700}} onClick={()=>setMode("signup")}>Cadastre-se grátis</span>
          </div>
        )}
      </div>
      <div style={{marginTop:20,fontSize:11,color:C.textDim,textAlign:"center"}}>🔒 Dados salvos com segurança no Firebase</div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
function MainApp({user}){
  const [tab,setTab]=useState("dashboard");
  const [transactions,setTransactions]=useState([]);
  const [reminders,setReminders]=useState([]);
  const [meta,setMeta]=useState(500);
  const [obj,setObj]=useState({nome:"Minha viagem",valor:5000,guardado:0,porMes:300});
  const [aiTip,setAiTip]=useState("");
  const [aiLoading,setAiLoading]=useState(false);
  const [showAddTx,setShowAddTx]=useState(false);
  const [showAddR,setShowAddR]=useState(false);
  const [showProfile,setShowProfile]=useState(false);
  const [dbLoading,setDbLoading]=useState(true);
  const [savingMeta,setSavingMeta]=useState(false);
  const [newTx,setNewTx]=useState({date:today(),desc:"",value:"",type:"Despesa",category:"Alimentação",receipt:null});
  const [newR,setNewR]=useState({desc:"",dueDate:today(),value:""});
  const fileRef=useRef();
  const curMonth=currentMonthKey();

  // ── Load data from Firestore ──────────────────────────────────────────────
  useEffect(()=>{
    if(!user) return;
    async function loadData(){
      setDbLoading(true);
      try{
        // Load transactions
        const txSnap=await getDocs(query(collection(db,"transactions"),where("uid","==",user.uid)));
        const txs=txSnap.docs.map(d=>({id:d.id,...d.data()}));
        setTransactions(txs);

        // Load reminders
        const rSnap=await getDocs(query(collection(db,"reminders"),where("uid","==",user.uid)));
        const rs=rSnap.docs.map(d=>({id:d.id,...d.data()}));
        setReminders(rs);

        // Load user settings
        const uSnap=await getDoc(doc(db,"users",user.uid));
        if(uSnap.exists()){
          const data=uSnap.data();
          if(data.meta) setMeta(data.meta);
          if(data.objetivo) setObj(data.objetivo);
        }
      } catch(e){ console.error(e); }
      setDbLoading(false);
    }
    loadData();
  },[user]);

  // ── Save meta/objetivo to Firestore ──────────────────────────────────────
  async function saveSettings(newMeta,newObj){
    try{
      await setDoc(doc(db,"users",user.uid),{meta:newMeta||meta,objetivo:newObj||obj},{merge:true});
    } catch(e){ console.error(e); }
  }

  // ── Computed ──────────────────────────────────────────────────────────────
  const curTxs=transactions.filter(t=>monthKey(t.date)===curMonth);
  const receita=curTxs.filter(t=>t.type==="Receita").reduce((s,t)=>s+t.value,0);
  const despesa=Math.abs(curTxs.filter(t=>t.type==="Despesa").reduce((s,t)=>s+t.value,0));
  const saldo=receita-despesa;
  const pctMeta=meta>0?Math.min((saldo/meta)*100,100):0;

  const catData=CATEGORIES.map(c=>({label:c,value:Math.abs(curTxs.filter(t=>t.category===c&&t.type==="Despesa").reduce((s,t)=>s+t.value,0))})).filter(d=>d.value>0);

  const histData=(()=>{
    const map={};
    transactions.forEach(t=>{
      const k=monthKey(t.date);
      if(!map[k]) map[k]={month:k.split("/")[0],receita:0,despesa:0};
      if(t.type==="Receita") map[k].receita+=t.value;
      else map[k].despesa+=Math.abs(t.value);
    });
    return Object.values(map);
  })();

  const pendingR=reminders.filter(r=>!r.paid);
  const totalPending=pendingR.reduce((s,r)=>s+r.value,0);
  const falta=Math.max(obj.valor-obj.guardado,0);
  const meses=obj.porMes>0?Math.ceil(falta/obj.porMes):"—";

  // ── Add Transaction ───────────────────────────────────────────────────────
  async function addTx(){
    if(!newTx.desc||!newTx.value) return;
    const v=parseFloat(newTx.value);
    const data={uid:user.uid,date:newTx.date,desc:newTx.desc,value:newTx.type==="Despesa"?-Math.abs(v):Math.abs(v),type:newTx.type,category:newTx.category,receipt:newTx.receipt||null,createdAt:new Date().toISOString()};
    try{
      const ref=await addDoc(collection(db,"transactions"),data);
      setTransactions(p=>[...p,{id:ref.id,...data}]);
    } catch(e){ console.error(e); }
    setNewTx({date:today(),desc:"",value:"",type:"Despesa",category:"Alimentação",receipt:null});
    setShowAddTx(false);
  }

  async function deleteTx(id){
    try{
      await deleteDoc(doc(db,"transactions",id));
      setTransactions(p=>p.filter(x=>x.id!==id));
    } catch(e){ console.error(e); }
  }

  // ── Add Reminder ──────────────────────────────────────────────────────────
  async function addReminder(){
    if(!newR.desc||!newR.value) return;
    const data={uid:user.uid,desc:newR.desc,dueDate:newR.dueDate,value:parseFloat(newR.value),paid:false};
    try{
      const ref=await addDoc(collection(db,"reminders"),data);
      setReminders(p=>[...p,{id:ref.id,...data}]);
    } catch(e){ console.error(e); }
    setNewR({desc:"",dueDate:today(),value:""});
    setShowAddR(false);
  }

  async function togglePaid(id,current){
    try{
      await setDoc(doc(db,"reminders",id),{paid:!current},{merge:true});
      setReminders(p=>p.map(x=>x.id===id?{...x,paid:!current}:x));
    } catch(e){ console.error(e); }
  }

  async function deleteReminder(id){
    try{
      await deleteDoc(doc(db,"reminders",id));
      setReminders(p=>p.filter(x=>x.id!==id));
    } catch(e){ console.error(e); }
  }

  // ── AI Tip ────────────────────────────────────────────────────────────────
  async function getAiTip(){
    setAiLoading(true);setAiTip("");
    const resumo=`Receita: ${fmt(receita)}, Despesas: ${fmt(despesa)}, Saldo: ${fmt(saldo)}, Meta: ${fmt(meta)}. Gastos: ${catData.map(c=>`${c.label}: ${fmt(c.value)}`).join(", ")}.`;
    try{
      const res=await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:1000,
          system:"Você é um consultor financeiro pessoal amigável. Analise os dados e dê UMA dica prática em até 3 frases curtas em português informal.",
          messages:[{role:"user",content:`Meus dados: ${resumo}. Me dê uma dica personalizada.`}]})
      });
      const d=await res.json();
      setAiTip(d.content?.[0]?.text||"Não foi possível gerar a dica.");
    } catch{ setAiTip("Erro ao conectar. Tente novamente."); }
    setAiLoading(false);
  }

  function handleReceipt(e){
    const file=e.target.files[0];if(!file) return;
    const reader=new FileReader();
    reader.onload=ev=>setNewTx(t=>({...t,receipt:ev.target.result}));
    reader.readAsDataURL(file);
  }

  if(dbLoading) return <Loading text="Carregando seus dados..."/>;

  const S={
    card:{background:C.card,borderRadius:16,padding:16,border:`1px solid ${C.border}`},
    label:{fontSize:11,color:C.textDim,fontWeight:700,letterSpacing:1,textTransform:"uppercase"},
    btn:(bg,fg="#000")=>({background:bg,color:fg,border:"none",borderRadius:12,padding:"12px 20px",fontWeight:800,fontSize:14,cursor:"pointer",fontFamily:"'Nunito',sans-serif"}),
    inp:{background:C.cardAlt,border:`1px solid ${C.border}`,borderRadius:10,padding:"11px 14px",color:C.text,fontSize:14,width:"100%",fontFamily:"'Nunito',sans-serif",outline:"none",boxSizing:"border-box"},
    navBtn:(a)=>({flex:1,padding:"8px 2px",background:a?C.green:"transparent",color:a?"#000":C.textDim,border:"none",borderRadius:10,fontWeight:a?800:600,fontSize:10,cursor:"pointer",fontFamily:"'Nunito',sans-serif",transition:"all .2s"}),
    modal:{position:"fixed",inset:0,background:"rgba(0,0,0,.75)",zIndex:100,display:"flex",alignItems:"flex-end",justifyContent:"center"},
    modalBox:{background:C.card,borderRadius:"20px 20px 0 0",padding:24,width:"100%",maxWidth:480,maxHeight:"90vh",overflowY:"auto"},
  };

  const tabs=[{id:"dashboard",icon:"🏠",label:"Início"},{id:"lancamentos",icon:"💸",label:"Gastos"},{id:"graficos",icon:"📊",label:"Gráficos"},{id:"lembretes",icon:"🔔",label:"Contas"},{id:"objetivo",icon:"🎯",label:"Objetivo"}];

  return(
    <div style={{background:C.bg,minHeight:"100vh",fontFamily:"'Nunito',sans-serif",color:C.text,maxWidth:480,margin:"0 auto",paddingBottom:80}}>
      <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap" rel="stylesheet"/>

      {/* Header */}
      <div style={{background:`linear-gradient(135deg,${C.card},#0d1f35)`,padding:"18px 20px 14px",borderBottom:`1px solid ${C.border}`}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div>
            <div style={{fontSize:18,fontWeight:900,color:C.green}}>💸 Grana Certa</div>
            <div style={{fontSize:12,color:C.textDim}}>Olá, {(user.displayName||user.email).split(" ")[0]}! 👋</div>
          </div>
          <div style={{textAlign:"right"}}>
            <div style={{fontSize:10,color:C.textDim,fontWeight:700,letterSpacing:1,textTransform:"uppercase"}}>{curMonth}</div>
            <div style={{fontSize:24,fontWeight:900,color:saldo>=0?C.green:C.red}}>{fmt(saldo)}</div>
          </div>
        </div>
      </div>

      <div style={{padding:16,display:"flex",flexDirection:"column",gap:12}}>

        {/* DASHBOARD */}
        {tab==="dashboard"&&<>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
            <div style={{...S.card,borderTop:`3px solid ${C.green}`}}>
              <div style={S.label}>Receitas</div>
              <div style={{fontSize:20,fontWeight:900,color:C.green}}>{fmt(receita)}</div>
            </div>
            <div style={{...S.card,borderTop:`3px solid ${C.red}`}}>
              <div style={S.label}>Despesas</div>
              <div style={{fontSize:20,fontWeight:900,color:C.red}}>{fmt(despesa)}</div>
            </div>
          </div>

          <div style={S.card}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
              <div style={S.label}>🎯 Meta de Economia</div>
              <span style={{color:C.green,fontWeight:800,fontSize:13}}>{pctMeta.toFixed(0)}%</span>
            </div>
            <Bar pct={pctMeta} color={pctMeta>=100?C.green:pctMeta>=50?C.yellow:C.red}/>
            <div style={{display:"flex",justifyContent:"space-between",marginTop:8,fontSize:12,color:C.textDim}}>
              <span>Economizado: <b style={{color:C.text}}>{fmt(saldo)}</b></span>
              <span>Meta: <b style={{color:C.text}}>{fmt(meta)}</b></span>
            </div>
            <div style={{marginTop:10,display:"flex",gap:8,alignItems:"center"}}>
              <span style={{fontSize:12,color:C.textDim,whiteSpace:"nowrap"}}>Alterar meta:</span>
              <input style={{...S.inp,width:110}} type="number" value={meta}
                onChange={e=>setMeta(+e.target.value)}
                onBlur={()=>saveSettings(meta,obj)}/>
            </div>
          </div>

          {pendingR.length>0&&(
            <div style={{...S.card,borderLeft:`4px solid ${C.yellow}`,background:C.yellowDim}}>
              <div style={{display:"flex",gap:8,alignItems:"center"}}>
                <span style={{fontSize:22}}>🔔</span>
                <div>
                  <div style={{fontWeight:800,color:C.yellow}}>{pendingR.length} conta{pendingR.length>1?"s":""} a pagar</div>
                  <div style={{fontSize:13,color:C.textDim}}>Total: <b style={{color:C.yellow}}>{fmt(totalPending)}</b></div>
                </div>
              </div>
            </div>
          )}

          <div style={S.card}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
              <div style={S.label}>🤖 Dica da IA</div>
              <button style={S.btn(C.blue,"#fff")} onClick={getAiTip} disabled={aiLoading}>
                {aiLoading?"⏳...":"✨ Gerar"}
              </button>
            </div>
            {aiTip
              ?<div style={{fontSize:14,color:C.text,lineHeight:1.6,padding:12,background:C.cardAlt,borderRadius:10,borderLeft:`3px solid ${C.blue}`}}>{aiTip}</div>
              :<div style={{fontSize:13,color:C.textDim}}>Toque em "Gerar" para receber uma análise personalizada dos seus gastos.</div>
            }
          </div>

          <div style={S.card}>
            <div style={{...S.label,marginBottom:10}}>📋 Últimos lançamentos</div>
            {curTxs.length===0&&<div style={{color:C.textDim,fontSize:13}}>Nenhum lançamento este mês ainda.</div>}
            {curTxs.slice(-4).reverse().map(t=>(
              <div key={t.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:`1px solid ${C.border}`}}>
                <div>
                  <div style={{fontWeight:700,fontSize:14}}>{t.desc}</div>
                  <div style={{fontSize:11,color:C.textDim}}>{t.category} · {t.date}</div>
                </div>
                <div style={{fontWeight:900,color:t.value>0?C.green:C.red,fontSize:15}}>
                  {t.value>0?"+":""}{fmt(t.value)}
                </div>
              </div>
            ))}
          </div>

          <button style={{...S.btn(C.cardAlt,C.textDim),fontSize:13,padding:"10px"}} onClick={()=>setShowProfile(true)}>
            👤 {user.displayName||user.email} · Ver perfil
          </button>
        </>}

        {/* LANÇAMENTOS */}
        {tab==="lancamentos"&&<>
          <div style={{...S.card,background:C.cardAlt,padding:"10px 14px"}}>
            <div style={{fontSize:12,color:C.textDim}}>Mostrando: <b style={{color:C.text}}>{curMonth}</b> · {curTxs.length} lançamentos</div>
          </div>
          <button style={{...S.btn(C.green),width:"100%"}} onClick={()=>setShowAddTx(true)}>+ Adicionar Lançamento</button>
          {curTxs.length===0&&(
            <div style={{...S.card,textAlign:"center",color:C.textDim,padding:32}}>
              <div style={{fontSize:32,marginBottom:8}}>📭</div>
              Nenhum lançamento este mês.<br/>Toque em "+ Adicionar" para começar!
            </div>
          )}
          {curTxs.slice().reverse().map(t=>(
            <div key={t.id} style={{...S.card,display:"flex",gap:12,alignItems:"center"}}>
              <div style={{width:42,height:42,borderRadius:12,background:t.value>0?C.greenDim:C.redDim,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,flexShrink:0}}>
                {t.value>0?"💚":"💸"}
              </div>
              <div style={{flex:1}}>
                <div style={{fontWeight:700,fontSize:14}}>{t.desc}</div>
                <div style={{fontSize:11,color:C.textDim}}>{t.category} · {t.date}</div>
                {t.receipt&&<div style={{fontSize:11,color:C.blue,marginTop:2}}>📎 Comprovante</div>}
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{fontWeight:900,color:t.value>0?C.green:C.red,fontSize:16}}>
                  {t.value>0?"+":""}{fmt(t.value)}
                </div>
                <button onClick={()=>deleteTx(t.id)} style={{background:"none",border:"none",color:C.textDim,fontSize:11,cursor:"pointer",padding:0}}>🗑 remover</button>
              </div>
            </div>
          ))}
          {transactions.filter(t=>monthKey(t.date)!==curMonth).length>0&&(
            <div style={{...S.card,background:C.cardAlt,textAlign:"center"}}>
              <div style={{fontSize:12,color:C.textDim}}>📦 Você tem lançamentos de meses anteriores salvos no histórico</div>
            </div>
          )}
        </>}

        {/* GRÁFICOS */}
        {tab==="graficos"&&<>
          <div style={S.card}>
            <div style={{...S.label,marginBottom:4}}>🍕 Gastos por Categoria</div>
            <div style={{fontSize:11,color:C.textDim,marginBottom:12}}>{curMonth}</div>
            <PieChart data={catData}/>
          </div>
          <div style={S.card}>
            <div style={{...S.label,marginBottom:12}}>📈 Histórico Mensal</div>
            <BarChart data={histData}/>
          </div>
          <div style={S.card}>
            <div style={{...S.label,marginBottom:10}}>📋 Detalhe por Categoria</div>
            {catData.length===0&&<div style={{color:C.textDim,fontSize:13}}>Sem despesas registradas este mês.</div>}
            {catData.map((c,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}>
                <span style={{width:90,fontSize:12,color:C.textDim}}>{c.label}</span>
                <Bar pct={(c.value/despesa)*100} color={C.blue}/>
                <span style={{fontSize:12,fontWeight:700,width:82,textAlign:"right"}}>{fmt(c.value)}</span>
              </div>
            ))}
          </div>
        </>}

        {/* LEMBRETES */}
        {tab==="lembretes"&&<>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
            <div style={S.card}><div style={S.label}>Pendente</div><div style={{fontSize:20,fontWeight:900,color:C.red}}>{fmt(totalPending)}</div></div>
            <div style={S.card}><div style={S.label}>Contas</div><div style={{fontSize:20,fontWeight:900,color:C.yellow}}>{pendingR.length}</div></div>
          </div>
          <button style={{...S.btn(C.yellow),width:"100%"}} onClick={()=>setShowAddR(true)}>+ Adicionar Conta a Pagar</button>
          {reminders.length===0&&(
            <div style={{...S.card,textAlign:"center",color:C.textDim,padding:32}}>
              <div style={{fontSize:32,marginBottom:8}}>🔔</div>
              Nenhuma conta cadastrada ainda.
            </div>
          )}
          {reminders.map(r=>(
            <div key={r.id} style={{...S.card,borderLeft:`4px solid ${r.paid?C.green:C.yellow}`,opacity:r.paid?.6:1}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <div>
                  <div style={{fontWeight:700}}>{r.desc}</div>
                  <div style={{fontSize:12,color:C.textDim}}>Vence: {r.dueDate}</div>
                </div>
                <div style={{textAlign:"right",display:"flex",flexDirection:"column",gap:4}}>
                  <div style={{fontWeight:900,fontSize:16,color:r.paid?C.green:C.yellow}}>{fmt(r.value)}</div>
                  <button onClick={()=>togglePaid(r.id,r.paid)}
                    style={{...S.btn(r.paid?C.greenDim:C.green,r.paid?C.green:"#000"),fontSize:11,padding:"4px 10px"}}>
                    {r.paid?"✅ Pago":"Marcar pago"}
                  </button>
                  <button onClick={()=>deleteReminder(r.id)} style={{background:"none",border:"none",color:C.textDim,fontSize:11,cursor:"pointer"}}>🗑 remover</button>
                </div>
              </div>
            </div>
          ))}
        </>}

        {/* OBJETIVO */}
        {tab==="objetivo"&&<>
          <div style={{...S.card,borderTop:`3px solid ${C.yellow}`}}>
            <div style={{...S.label,marginBottom:6}}>🏆 Meu Objetivo</div>
            <input style={{...S.inp,fontSize:16,fontWeight:800,marginBottom:12}} value={obj.nome}
              onChange={e=>setObj(o=>({...o,nome:e.target.value}))}
              onBlur={()=>saveSettings(meta,obj)}
              placeholder="Ex: Viagem, Carro, Reserva..."/>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
              <div>
                <div style={{...S.label,marginBottom:4}}>Valor total</div>
                <input style={S.inp} type="number" value={obj.valor}
                  onChange={e=>setObj(o=>({...o,valor:+e.target.value}))}
                  onBlur={()=>saveSettings(meta,obj)}/>
              </div>
              <div>
                <div style={{...S.label,marginBottom:4}}>Já guardei</div>
                <input style={S.inp} type="number" value={obj.guardado}
                  onChange={e=>setObj(o=>({...o,guardado:+e.target.value}))}
                  onBlur={()=>saveSettings(meta,obj)}/>
              </div>
            </div>
            <div style={{...S.label,marginBottom:4}}>Guardar por mês</div>
            <input style={{...S.inp,marginBottom:14}} type="number" value={obj.porMes}
              onChange={e=>setObj(o=>({...o,porMes:+e.target.value}))}
              onBlur={()=>saveSettings(meta,obj)}/>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
              <span style={{fontSize:13,color:C.textDim}}>Progresso</span>
              <span style={{fontWeight:800,color:C.yellow}}>{((obj.guardado/obj.valor)*100||0).toFixed(0)}%</span>
            </div>
            <Bar pct={(obj.guardado/obj.valor)*100} color={C.yellow}/>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginTop:14}}>
              {[["💰 Já guardei",fmt(obj.guardado),C.green],["🎯 Falta",fmt(falta),C.red],["📅 Prazo",`${meses} meses`,C.yellow],["💸 Por mês",fmt(obj.porMes),C.blue]].map(([l,v,c])=>(
                <div key={l} style={{background:C.cardAlt,borderRadius:12,padding:12,textAlign:"center",border:`1px solid ${C.border}`}}>
                  <div style={{fontSize:11,color:C.textDim}}>{l}</div>
                  <div style={{fontSize:15,fontWeight:900,color:c}}>{v}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={S.card}>
            <div style={{...S.label,marginBottom:10}}>💡 Regra 50/30/20</div>
            {[["50% Necessidades",receita*.5,C.blue],["30% Desejos",receita*.3,C.yellow],["20% Investimentos",receita*.2,C.green]].map(([l,v,c])=>(
              <div key={l} style={{marginBottom:10}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                  <span style={{fontSize:13}}>{l}</span>
                  <span style={{fontWeight:800,color:c}}>{fmt(v)}</span>
                </div>
                <Bar pct={100} color={c}/>
              </div>
            ))}
          </div>
        </>}
      </div>

      {/* Bottom Nav */}
      <div style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:480,background:C.card,borderTop:`1px solid ${C.border}`,padding:"8px 12px",display:"flex",gap:4}}>
        {tabs.map(t=>(
          <button key={t.id} style={S.navBtn(tab===t.id)} onClick={()=>setTab(t.id)}>
            <div style={{fontSize:16}}>{t.icon}</div>
            <div>{t.label}</div>
          </button>
        ))}
      </div>

      {/* Modal: Add Transaction */}
      {showAddTx&&(
        <div style={S.modal} onClick={()=>setShowAddTx(false)}>
          <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
            <div style={{fontWeight:900,fontSize:18,marginBottom:16}}>+ Novo Lançamento</div>
            <div style={{display:"flex",gap:8,marginBottom:12}}>
              {["Despesa","Receita"].map(type=>(
                <button key={type} style={{...S.btn(newTx.type===type?(type==="Receita"?C.green:C.red):C.cardAlt,newTx.type===type?"#000":C.textDim),flex:1}}
                  onClick={()=>setNewTx(t=>({...t,type}))}>
                  {type==="Receita"?"💚 Receita":"💸 Despesa"}
                </button>
              ))}
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              <input style={S.inp} placeholder="Descrição (ex: Supermercado)" value={newTx.desc} onChange={e=>setNewTx(t=>({...t,desc:e.target.value}))}/>
              <input style={S.inp} placeholder="Valor (ex: 150)" type="number" value={newTx.value} onChange={e=>setNewTx(t=>({...t,value:e.target.value}))}/>
              <input style={S.inp} type="date" value={newTx.date} onChange={e=>setNewTx(t=>({...t,date:e.target.value}))}/>
              <select style={S.inp} value={newTx.category} onChange={e=>setNewTx(t=>({...t,category:e.target.value}))}>
                {CATEGORIES.map(c=><option key={c}>{c}</option>)}
              </select>
              <div style={{background:C.cardAlt,padding:14,borderRadius:12,border:`2px dashed ${C.border}`,textAlign:"center",cursor:"pointer"}} onClick={()=>fileRef.current.click()}>
                {newTx.receipt
                  ?<><img src={newTx.receipt} alt="" style={{maxHeight:100,borderRadius:8,marginBottom:6}}/><div style={{fontSize:12,color:C.green}}>✅ Comprovante anexado</div></>
                  :<><div style={{fontSize:24}}>📸</div><div style={{fontSize:13,color:C.textDim}}>Anexar comprovante (opcional)</div></>
                }
              </div>
              <input ref={fileRef} type="file" accept="image/*" style={{display:"none"}} onChange={handleReceipt}/>
              <div style={{display:"flex",gap:10}}>
                <button style={{...S.btn(C.cardAlt,C.textDim),flex:1}} onClick={()=>setShowAddTx(false)}>Cancelar</button>
                <button style={{...S.btn(C.green),flex:2}} onClick={addTx}>Salvar no Firebase</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add Reminder */}
      {showAddR&&(
        <div style={S.modal} onClick={()=>setShowAddR(false)}>
          <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
            <div style={{fontWeight:900,fontSize:18,marginBottom:16}}>🔔 Nova Conta a Pagar</div>
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              <input style={S.inp} placeholder="Nome (ex: Conta de luz)" value={newR.desc} onChange={e=>setNewR(r=>({...r,desc:e.target.value}))}/>
              <input style={S.inp} placeholder="Valor" type="number" value={newR.value} onChange={e=>setNewR(r=>({...r,value:e.target.value}))}/>
              <div style={{...S.label,marginBottom:2}}>Data de vencimento</div>
              <input style={S.inp} type="date" value={newR.dueDate} onChange={e=>setNewR(r=>({...r,dueDate:e.target.value}))}/>
              <div style={{display:"flex",gap:10}}>
                <button style={{...S.btn(C.cardAlt,C.textDim),flex:1}} onClick={()=>setShowAddR(false)}>Cancelar</button>
                <button style={{...S.btn(C.yellow),flex:2}} onClick={addReminder}>Salvar</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Profile Modal */}
      {showProfile&&(
        <div style={S.modal} onClick={()=>setShowProfile(false)}>
          <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
            <div style={{textAlign:"center",marginBottom:20}}>
              <div style={{fontSize:52,marginBottom:8}}>👤</div>
              <div style={{fontWeight:900,fontSize:18}}>{user.displayName||"Usuário"}</div>
              <div style={{fontSize:13,color:C.textDim}}>{user.email}</div>
            </div>
            <div style={{...S.card,background:C.cardAlt,marginBottom:12}}>
              <div style={{fontSize:12,color:C.textDim,marginBottom:4}}>📊 Resumo da conta</div>
              <div style={{fontSize:13}}>{transactions.length} lançamentos salvos · {reminders.length} contas cadastradas</div>
            </div>
            <button style={{...S.btn(C.redDim,C.red),width:"100%"}} onClick={()=>signOut(auth)}>Sair da conta</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function GranaCerta(){
  const [user,setUser]=useState(undefined);

  useEffect(()=>{
    const unsub=onAuthStateChanged(auth,u=>setUser(u||null));
    return unsub;
  },[]);

  if(user===undefined) return <Loading text="Iniciando..."/>;
  if(!user) return <AuthScreen/>;
  return <MainApp user={user}/>;
}
