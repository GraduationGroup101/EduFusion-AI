import {createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import {useAuth} from '../../context/AuthContext';
import {betaRead,journal} from '../../services/betaClient';
const Context=createContext(null);
export const useBeta=()=>useContext(Context);
export function BetaProvider({children}) {
  const {user}=useAuth();const participant=Boolean(user?.beta_participant_id);
  const sequence=useRef(0);
  const [data,setData]=useState(null),[operations,setOperations]=useState([]),[local,setLocal]=useState([]),[cursor,setCursor]=useState(null),[error,setError]=useState(false),[storageError,setStorageError]=useState(false);
  const [refreshing,setRefreshing]=useState(true);
  const [elapsed,setElapsed]=useState(0);
  useEffect(()=>{if(!data)return undefined;const at=performance.now();setElapsed(0);const timer=setInterval(()=>setElapsed(performance.now()-at),1000);return()=>clearInterval(timer);},[data?.server_now]);
  const expired=Boolean(data&&(data.expired||Date.parse(data.expires_at)<=Date.parse(data.server_now)+elapsed));
  const refresh=useCallback(async()=>{
    if(!participant)return;
    const current=++sequence.current;
    setRefreshing(true);
    try{const [status,records]=await Promise.all([betaRead.me(),betaRead.operations()]);if(current!==sequence.current)return;if(!status.data.client||!Array.isArray(status.data.client.allowances)||!Array.isArray(records.data.operations)||!Array.isArray(records.data.preparation)||!Number.isFinite(Date.parse(status.data.client.server_now))||!Number.isFinite(Date.parse(status.data.client.expires_at)))throw new Error('invalid');setData(status.data.client);setOperations([...records.data.operations,...records.data.preparation]);setCursor(records.data.next_cursor);setError(false);}
    catch{if(current===sequence.current)setError(true);}
    // A server snapshot alone cannot rule out a pending local submission.
    try {
      const saved=await journal.list();
      if(current===sequence.current){
        setLocal(saved);
        setStorageError(false);
      }
    } catch {
      if(current===sequence.current)setStorageError(true);
    } finally {
      if(current===sequence.current)setRefreshing(false);
    }
  },[participant]);
  useEffect(()=>{
    if(!participant)return undefined;
    let alive=true;const update=()=>{if(alive)refresh();};update();
    window.addEventListener('edufusion-beta-updated',update);window.addEventListener('focus',update);
    return()=>{alive=false;sequence.current++;window.removeEventListener('edufusion-beta-updated',update);window.removeEventListener('focus',update);};
  },[participant,refresh]);
  const more=async()=>{if(!cursor)return;try{const {data:next}=await betaRead.operations(cursor);setOperations(previous=>[...previous,...next.operations]);setCursor(next.next_cursor);}catch{setError(true);}};
  const can=tool=>{
    if(refreshing||!data?.tools?.[tool]?.new_work_enabled||expired||error||storageError||cursor)return false;
    const feature=data.tools[tool].feature,allowance=data.allowances.find(a=>a.feature===feature);
    if(tool!=='study_prepare'&&(!allowance||allowance.remaining<=0))return false;
    if(operations.some(o=>o.feature===feature&&['pending','uncertain'].includes(o.status)))return false;
    return !local.some(o=>o.slot===tool&&!['completed','failed'].includes(o.state));
  };
  return <Context.Provider value={participant?{data,operations,local,cursor,error,storageError,expired,refresh,more,can}:null}>{children}</Context.Provider>;
}
