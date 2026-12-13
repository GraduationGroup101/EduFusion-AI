import {createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import {useAuth} from '../../context/AuthContext';
import {betaRead,journal} from '../../services/betaClient';
const validHistory=rows=>Array.isArray(rows)&&rows.every(row=>
  typeof row?.feature==='string'&&row.feature.trim().length>0
  &&['completed','failed','pending','uncertain'].includes(row.status));
const validPage=page=>validHistory(page?.operations)&&validHistory(page.preparation)
  &&(page.next_cursor===null||(typeof page.next_cursor==='string'&&page.next_cursor.length>0));
const Context=createContext(null);
export const useBeta=()=>useContext(Context);
export function BetaProvider({children}) {
  const {user}=useAuth();const participant=Boolean(user?.beta_participant_id);
  const sequence=useRef(0);
  const pageRequest=useRef(null);
  const [data,setData]=useState(null),[operations,setOperations]=useState([]),[local,setLocal]=useState([]),[cursor,setCursor]=useState(null),[error,setError]=useState(false),[storageError,setStorageError]=useState(false);
  const [refreshing,setRefreshing]=useState(true);
  const [deadline,setDeadline]=useState(null);
  const [now,setNow]=useState(0);
  useEffect(()=>{
    if(deadline===null||now>=deadline)return;
    const timer=setTimeout(()=>setNow(performance.now()),Math.min(Math.max(1,deadline-performance.now()),2147483647));
    return ()=>clearTimeout(timer);
  },[deadline,now]);
  const expired=Boolean(data&&(data.expired||now>=deadline));
  const refresh=useCallback(async()=>{
    if(!participant)return;
    const current=++sequence.current;
    pageRequest.current=null;
    setRefreshing(true);
    try{
      // The trial clock keeps running while the history request is pending.
      const [{client,receivedAt},records]=await Promise.all([
        betaRead.me().then(({data})=>({client:data.client,receivedAt:performance.now()})),
        betaRead.operations(),
      ]);
      if(current!==sequence.current)return;
      const lifetime=Date.parse(client?.expires_at)-Date.parse(client?.server_now);
      if(!Array.isArray(client?.allowances)||!validPage(records.data)||!Number.isFinite(lifetime))throw new Error('invalid');
      setDeadline(receivedAt+lifetime);
      setNow(performance.now());
      setData(client);
      setOperations([...records.data.operations,...records.data.preparation]);
      setCursor(records.data.next_cursor);
      setError(false);
    }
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
  const more=async()=>{
    if(refreshing||!cursor||pageRequest.current)return;
    const current=sequence.current;
    pageRequest.current=current;
    try {
      const {data:next}=await betaRead.operations(cursor);
      if(current!==sequence.current)return;
      if(!validPage(next)||next.preparation.length||next.next_cursor===cursor)throw new Error('invalid');
      setOperations(previous=>[...previous,...next.operations]);
      setCursor(next.next_cursor);
    } catch {
      if(current===sequence.current)setError(true);
    } finally {
      if(pageRequest.current===current)pageRequest.current=null;
    }
  };
  const can=tool=>{
    if(refreshing||data?.tools?.[tool]?.new_work_enabled!==true||expired||error||storageError||cursor)return false;
    const feature=data.tools[tool].feature;
    if(typeof feature!=='string'||!feature.trim())return false;
    const allowance=data.allowances.find(a=>a?.feature===feature);
    if(tool!=='study_prepare'&&(!Number.isSafeInteger(allowance?.remaining)||allowance.remaining<=0))return false;
    if(operations.some(o=>o.feature===feature&&['pending','uncertain'].includes(o.status)))return false;
    return !local.some(o=>o.slot===tool&&!['completed','failed'].includes(o.state));
  };
  return <Context.Provider value={participant?{data,operations,local,cursor,error,storageError,expired,refresh,more,can}:null}>{children}</Context.Provider>;
}
