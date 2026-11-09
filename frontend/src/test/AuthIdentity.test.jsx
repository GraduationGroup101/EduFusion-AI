import {act,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {AuthProvider,useAuth} from '../context/AuthContext';
import {authService,getSessionUser,setSessionUser} from '../services/api';
vi.mock('../services/warmup',()=>({warmServices:vi.fn()}));
const person=id=>({user:{id,role:'learner'},beta_participant:{id:'participant-'+id}});
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
let channels;
beforeEach(()=>{
 channels=new Set();setSessionUser(null);
 vi.stubGlobal('BroadcastChannel',class {constructor(){channels.add(this);}close(){channels.delete(this);}postMessage(){}});
 vi.spyOn(authService,'me').mockResolvedValue({data:person(7)});
});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();setSessionUser(null);});
function Probe(){const a=useAuth();return <><p>{a.loading?'checking':a.user?'account '+a.user.id:'signed out'}</p><button onClick={()=>a.restore()}>Restore</button><button onClick={()=>a.establish({id:9,role:'learner',beta_participant_id:'participant-9'})}>Establish</button><button onClick={()=>a.login('fixture','mock')}>Login</button></>;}
const event=type=>act(()=>{for(const c of channels)c.onmessage?.({data:{type}});});
it('clears the previous identity at notification and ignores stale lookups during rapid switches',async()=>{
 render(<AuthProvider><Probe/></AuthProvider>);await screen.findByText('account 7');
 const old=deferred(),latest=deferred();authService.me.mockReturnValueOnce(old.promise).mockReturnValueOnce(latest.promise);
 event('login');expect(getSessionUser()).toBeNull();expect(screen.queryByText('account 7')).toBeNull();
 event('login');await waitFor(()=>expect(authService.me).toHaveBeenCalledTimes(3));
 await act(async()=>latest.resolve({data:person(9)}));await screen.findByText('account 9');
 await act(async()=>old.resolve({data:person(8)}));expect(screen.getByText('account 9')).toBeVisible();expect(getSessionUser().id).toBe(9);
});
it('does not adopt stale success or stale failure after logout',async()=>{
 render(<AuthProvider><Probe/></AuthProvider>);await screen.findByText('account 7');const old=deferred();authService.me.mockReturnValueOnce(old.promise);
 event('login');event('logout');await act(async()=>old.resolve({data:person(7)}));expect(getSessionUser()).toBeNull();expect(screen.getByText('signed out')).toBeVisible();
});
it('a delayed old lookup cannot replace an explicitly established account',async()=>{
 render(<AuthProvider><Probe/></AuthProvider>);await screen.findByText('account 7');const old=deferred();authService.me.mockReturnValueOnce(old.promise);
 event('login');act(()=>screen.getByRole('button',{name:'Establish'}).click());await act(async()=>old.resolve({data:person(8)}));expect(screen.getByText('account 9')).toBeVisible();expect(getSessionUser().id).toBe(9);
});
it('a stale 401 cannot sign out a newly verified account',async()=>{
 render(<AuthProvider><Probe/></AuthProvider>);await screen.findByText('account 7');const old=deferred();authService.me.mockReturnValueOnce(old.promise).mockResolvedValueOnce({data:person(9)});
 event('login');event('login');await screen.findByText('account 9');await act(async()=>old.reject({response:{status:401}}));expect(getSessionUser().id).toBe(9);expect(screen.getByText('account 9')).toBeVisible();
});
it('login supersedes a delayed bootstrap without changing normal legacy sign-in',async()=>{
 const boot=deferred(),login=deferred();authService.me.mockReturnValueOnce(boot.promise);vi.spyOn(authService,'login').mockReturnValueOnce(login.promise);
 render(<AuthProvider><Probe/></AuthProvider>);act(()=>screen.getByRole('button',{name:'Login',exact:true}).click());await act(async()=>boot.reject({response:{status:401}}));await act(async()=>login.resolve({data:{user:{id:9,role:'learner'}}}));await screen.findByText('account 9');expect(getSessionUser().id).toBe(9);
});
it('an unmounted provider cannot publish a late identity over a new provider',async()=>{
 const old=deferred();authService.me.mockReturnValueOnce(old.promise);const view=render(<AuthProvider><Probe/></AuthProvider>);view.unmount();render(<AuthProvider><Probe/></AuthProvider>);await screen.findByText('account 7');
 await act(async()=>old.resolve({data:person(8)}));expect(getSessionUser().id).toBe(7);expect(screen.getByText('account 7')).toBeVisible();
});
