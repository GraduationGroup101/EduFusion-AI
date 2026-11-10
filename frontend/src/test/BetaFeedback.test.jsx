import {beforeEach,expect,it,vi} from 'vitest';
import {act,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {LanguageProvider} from '../i18n';
import {feedbackEn,feedbackAr} from '../i18n/betaFeedback';
import Feedback,{FeedbackEntry,features,problems} from '../components/beta/BetaFeedback';
import {useAuth} from '../context/AuthContext';
import * as service from '../services/betaFeedback';
import {setSessionUser} from '../services/api';
vi.mock('../context/AuthContext',()=>({useAuth:vi.fn()}));
vi.mock('../components/beta/BetaContext',()=>({useBeta:()=>null}));
vi.mock('../services/betaFeedback',()=>({feedbackStatus:vi.fn(),feedbackOperations:vi.fn(),feedbackIntent:vi.fn(),recoverFeedback:vi.fn(),submitFeedback:vi.fn(),withdrawFeedback:vi.fn()}));
const receipt={id:'owned',state:'submitted',submitted_at:'2026-11-09T10:00:00Z',answers_expires_at:'2027-02-07T10:00:00Z',receipt_expires_at:'2027-05-08T10:00:00Z',answers:{overall:4,usefulness:null,ease:3,language:'en',feature_ratings:[],problems:[],problem_details:'<script>never execute</script>',suggestions:null},operation:null};
const page=node=>render(<LanguageProvider><MemoryRouter>{node||<Feedback/>}</MemoryRouter></LanguageProvider>);
beforeEach(()=>{localStorage.setItem('edufusion:lang','en');const user={id:7,role:'learner',beta_participant_id:'participant-7'};setSessionUser(user);useAuth.mockReturnValue({user});service.feedbackStatus.mockResolvedValue({available:true,accepting:true,can_submit:true,has_submission:false,receipt:null});service.feedbackIntent.mockResolvedValue(null);service.feedbackOperations.mockResolvedValue({operations:[{id:'explicit-operation',feature:'general_message'}],next_cursor:null});service.submitFeedback.mockResolvedValue(receipt);service.withdrawFeedback.mockResolvedValue({...receipt,state:'withdrawn',answers:null});});
it('has complete meaningful Arabic/English coverage without mojibake',()=>{expect(Object.keys(feedbackEn).sort()).toEqual(Object.keys(feedbackAr).sort());for(const k of Object.keys(feedbackEn)){expect(feedbackEn[k]).toBeTruthy();expect(feedbackAr[k]).toBeTruthy();expect(feedbackAr[k]).not.toMatch(/\u00e2\u20ac|\ufffd/);}expect(features).toHaveLength(10);expect(problems).toHaveLength(10);});
it.each(['en','ar'])('requires explicit consent, bounded fields and review before submission in %s',async lang=>{
 localStorage.setItem('edufusion:lang',lang);const d=lang==='ar'?feedbackAr:feedbackEn;const view=page();const overall=await screen.findByLabelText(d['bf.overall']+' *');expect(view.container.querySelector('.beta-workspace')).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr');expect(screen.getByLabelText(d['bf.consent'])).not.toBeChecked();expect(screen.getByLabelText(d['bf.problem_details'])).toHaveAttribute('maxLength','500');expect(screen.getByLabelText(d['bf.suggestions'])).toHaveAttribute('maxLength','1000');
 fireEvent.change(overall,{target:{value:'4'}});fireEvent.click(screen.getByLabelText(d['bf.consent']));fireEvent.submit(overall.closest('form'));expect(await screen.findByRole('heading',{name:d['bf.reviewTitle']})).toHaveFocus();expect(service.submitFeedback).not.toHaveBeenCalled();expect(service.feedbackOperations).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:d['bf.submit']}));await screen.findByRole('heading',{name:d['bf.saved']});const body=service.submitFeedback.mock.calls[0][0];expect(body.operation_id).toBeNull();expect(Object.keys(body).sort()).toEqual(['answers','consent','consent_version','operation_id','survey_version']);expect(body.answers.language).toBe(lang);expect(body.consent).toBe(true);expect(screen.getByText('<script>never execute</script>')).toBeVisible();expect(view.container.querySelector('script')).toBeNull();
});
it('fetches operation metadata only after explicit opt-in and includes only the selected ID',async()=>{
 page();await screen.findByLabelText(feedbackEn['bf.overall']+' *');expect(service.feedbackOperations).not.toHaveBeenCalled();fireEvent.click(screen.getByLabelText(feedbackEn['bf.link']));const choose=await screen.findByLabelText(feedbackEn['bf.operation']);await screen.findByRole('option',{name:/explicit-operation/});fireEvent.change(choose,{target:{value:'explicit-operation'}});fireEvent.change(screen.getByLabelText(feedbackEn['bf.overall']+' *'),{target:{value:'5'}});fireEvent.click(screen.getByLabelText(feedbackEn['bf.consent']));fireEvent.submit(choose.closest('form'));fireEvent.click(screen.getByRole('button',{name:feedbackEn['bf.submit']}));await waitFor(()=>expect(service.submitFeedback).toHaveBeenCalled());expect(service.submitFeedback.mock.calls[0][0].operation_id).toBe('explicit-operation');
});
it('keeps submitted answers readable with collection closed, and withdraws without AI',async()=>{
 service.feedbackStatus.mockResolvedValue({accepting:false,can_submit:false,has_submission:true,receipt});page();await screen.findByRole('heading',{name:feedbackEn['bf.saved']});expect(screen.getByText('<script>never execute</script>')).toBeVisible();expect(screen.queryByRole('button',{name:feedbackEn['bf.review']})).toBeNull();fireEvent.click(screen.getByRole('button',{name:feedbackEn['bf.withdraw']}));fireEvent.click(screen.getByRole('button',{name:feedbackEn['bf.confirmWithdraw']}));await screen.findByText(feedbackEn['bf.withdrawn']);expect(screen.queryByText('<script>never execute</script>')).toBeNull();expect(service.withdrawFeedback).toHaveBeenCalledWith('owned');
});
it('refresh recovers pending submissions using GET-only service and never resubmits',async()=>{
 service.feedbackIntent.mockResolvedValue({key:'saved'});service.recoverFeedback.mockResolvedValue(receipt);page();await screen.findByRole('heading',{name:feedbackEn['bf.saved']});expect(service.recoverFeedback).toHaveBeenCalledOnce();expect(service.submitFeedback).not.toHaveBeenCalled();
});
it('does not show intake to nonparticipants or surface the link while collection is off',async()=>{
 useAuth.mockReturnValue({user:{id:7,role:'learner'}});const view=page();expect(screen.getByRole('alert')).toHaveTextContent(feedbackEn['bf.forbidden']);expect(service.feedbackStatus).not.toHaveBeenCalled();view.unmount();service.feedbackStatus.mockResolvedValue({accepting:false,has_submission:false});page(<FeedbackEntry/>);await waitFor(()=>expect(service.feedbackStatus).toHaveBeenCalled());expect(screen.queryByRole('link')).toBeNull();
});
it('hides old feedback immediately on invalidation before AuthContext catches up',async()=>{
 service.feedbackStatus.mockResolvedValue({can_submit:false,receipt});page();await screen.findByText('<script>never execute</script>');
 act(()=>setSessionUser(null));expect(screen.queryByText('<script>never execute</script>')).toBeNull();expect(screen.queryByRole('button',{name:feedbackEn['bf.withdraw']})).toBeNull();
});
it('remounts with blank answers/consent and discards delayed replies across rapid account changes',async()=>{
 const view=page();await screen.findByLabelText(feedbackEn['bf.overall']+' *');fireEvent.change(screen.getByLabelText(feedbackEn['bf.suggestions']),{target:{value:'Account seven draft'}});fireEvent.click(screen.getByLabelText(feedbackEn['bf.consent']));
 let finish;service.feedbackStatus.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));
 const switchTo=id=>{const user={id,role:'learner',beta_participant_id:'participant-'+id};useAuth.mockReturnValue({user});act(()=>setSessionUser(user));view.rerender(<LanguageProvider><MemoryRouter><Feedback/></MemoryRouter></LanguageProvider>);};
 switchTo(8);expect(screen.queryByDisplayValue('Account seven draft')).toBeNull();
 switchTo(7);await screen.findByLabelText(feedbackEn['bf.overall']+' *');expect(screen.getByLabelText(feedbackEn['bf.suggestions'])).toHaveValue('');expect(screen.getByLabelText(feedbackEn['bf.consent'])).not.toBeChecked();
 await act(async()=>finish({can_submit:false,receipt:{...receipt,answers:{...receipt.answers,suggestions:'Late account eight answer'}}}));expect(screen.queryByText('Late account eight answer')).toBeNull();expect(screen.getByLabelText(feedbackEn['bf.suggestions'])).toHaveValue('');
});
