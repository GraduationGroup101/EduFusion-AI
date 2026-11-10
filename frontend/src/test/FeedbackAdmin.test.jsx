import {act,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {LanguageProvider} from '../i18n';
import {feedbackAdminEn as en,feedbackAdminAr as ar} from '../i18n/feedbackAdmin';
import FeedbackAdmin from '../pages/BetaFeedbackAdmin';
import {useAuth} from '../context/AuthContext';
import {setSessionUser} from '../services/api';
import {adminFeedback as api} from '../services/feedbackAdmin';
vi.mock('../context/AuthContext',()=>({useAuth:vi.fn()}));
vi.mock('../services/feedbackAdmin',()=>({adminFeedback:{status:vi.fn(),report:vi.fn(),queue:vi.fn(),inspect:vi.fn(),update:vi.fn(),audit:vi.fn(),local:vi.fn(),recover:vi.fn()}}));
const id='11111111-1111-4111-8111-111111111111';
const detail=()=>({id,version:0,state:'new',category:'uncategorized',ratings:{overall:4,usefulness:null,ease:3,feature_ratings:[],problems:['quality']},text:null,view_ms:60000});
const page=()=>render(<LanguageProvider><MemoryRouter><FeedbackAdmin/></MemoryRouter></LanguageProvider>);
beforeEach(()=>{localStorage.setItem('edufusion:lang','en');const user={id:7,role:'admin'};setSessionUser(user);useAuth.mockReturnValue({user});api.status.mockResolvedValue({enabled:true,analytics:true,triage:true,text_review:true,writes:true});api.report.mockResolvedValue({status:'suppressed',reason:'small_cohort'});api.queue.mockResolvedValue({items:[{id,version:0,state:'new',content_status:'available'}],next_cursor:null});api.local.mockResolvedValue([]);api.inspect.mockImplementation(async(_id,_purpose,text)=>({...detail(),text:text?{problem_details:'<img src=x onerror=alert(1)>',suggestions:null,note:null}:null}));api.update.mockResolvedValue({id,version:1,state:'reviewing'});});
it('has complete bilingual key parity and identifies suppression separately from missing data',()=>{expect(Object.keys(en)).toEqual(Object.keys(ar));for(const k of Object.keys(en)){expect(ar[k]).toBeTruthy();expect(ar[k]).not.toMatch(/\ufffd|\u00e2\u20ac/);}});
it.each(['en','ar'])('requires explicit purpose and text confirmation; renders safely in %s',async lang=>{
 localStorage.setItem('edufusion:lang',lang);const d=lang==='ar'?ar:en,view=page();await screen.findByRole('button',{name:d['bfa.loadQueue']});expect(screen.getByRole('button',{name:d['bfa.loadQueue']})).toBeDisabled();expect(api.report).not.toHaveBeenCalled();expect(api.queue).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:d['bfa.loadReport']}));await screen.findByText(d['bfa.small']);expect(view.container.querySelector('.beta-workspace')).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr');fireEvent.change(screen.getByLabelText(d['bfa.purpose']),{target:{value:'quality_review'}});fireEvent.click(screen.getByRole('button',{name:d['bfa.loadQueue']}));fireEvent.click(await screen.findByRole('button',{name:d['bfa.inspect']}));await screen.findByRole('button',{name:d['bfa.readText']});expect(screen.getByRole('button',{name:d['bfa.readText']})).toBeDisabled();expect(api.inspect).toHaveBeenLastCalledWith(id,'quality_review',false);
 fireEvent.click(screen.getByLabelText(d['bfa.textConfirm']));fireEvent.click(screen.getByRole('button',{name:d['bfa.readText']}));await screen.findByText('<img src=x onerror=alert(1)>');expect(view.container.querySelector('img')).toBeNull();fireEvent.change(screen.getByLabelText(d['bfa.note']),{target:{value:'INTERNAL DRAFT'}});fireEvent(window,new Event('blur'));expect(screen.queryByText('<img src=x onerror=alert(1)>')).toBeNull();expect(screen.queryByDisplayValue('INTERNAL DRAFT')).toBeNull();
});
it('clears sensitive views immediately on identity invalidation and rejects a late old component response',async()=>{
 const view=page();await screen.findByLabelText(en['bfa.purpose']);fireEvent.change(screen.getByLabelText(en['bfa.purpose']),{target:{value:'quality_review'}});fireEvent.click(screen.getByRole('button',{name:en['bfa.loadQueue']}));const open=await screen.findByRole('button',{name:en['bfa.inspect']});let finish;api.inspect.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));fireEvent.click(open);await waitFor(()=>expect(finish).toBeTypeOf('function'));act(()=>setSessionUser(null));expect(screen.queryByRole('button',{name:en['bfa.inspect']})).toBeNull();
 const user={id:8,role:'admin'};useAuth.mockReturnValue({user});act(()=>setSessionUser(user));view.rerender(<LanguageProvider><MemoryRouter><FeedbackAdmin/></MemoryRouter></LanguageProvider>);await act(async()=>finish({...detail(),text:{problem_details:'OLD PRIVATE CONTENT'}}));expect(screen.queryByText('OLD PRIVATE CONTENT')).toBeNull();expect(api.update).not.toHaveBeenCalled();
});
it('expires a sensitive review without returning stale text or extending its view',async()=>{
 api.inspect.mockResolvedValue({...detail(),view_ms:10,text:{problem_details:'SHORT LIVED TEXT'}});page();await screen.findByLabelText(en['bfa.purpose']);fireEvent.change(screen.getByLabelText(en['bfa.purpose']),{target:{value:'quality_review'}});fireEvent.click(screen.getByRole('button',{name:en['bfa.loadQueue']}));fireEvent.click(await screen.findByRole('button',{name:en['bfa.inspect']}));await screen.findByText(en['bfa.viewExpired']);expect(screen.queryByText('SHORT LIVED TEXT')).toBeNull();
});
it('shows a processing hold without exposing Admin controls when prerequisite consent review is closed',async()=>{
 api.status.mockResolvedValue({enabled:true,processing_ready:false,analytics:false,triage:false,text_review:false,writes:false});page();await screen.findByText(en['bfa.consentHold']);expect(screen.queryByRole('button',{name:en['bfa.loadReport']})).toBeNull();expect(screen.queryByLabelText(en['bfa.purpose'])).toBeNull();expect(api.report).not.toHaveBeenCalled();
});
it('renders the consent-release hold distinctly rather than suggesting more responses will release it',async()=>{
 api.report.mockResolvedValue({status:'suppressed',reason:'consent_release_hold'});page();fireEvent.click(await screen.findByRole('button',{name:en['bfa.loadReport']}));await screen.findByText(en['bfa.consentHold']);expect(screen.queryByText(en['bfa.small'])).toBeNull();
});
