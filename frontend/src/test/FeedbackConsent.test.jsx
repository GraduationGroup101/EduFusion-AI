import {beforeEach,expect,it,vi} from 'vitest';
import {act,fireEvent,render,screen} from '@testing-library/react';
import {LanguageProvider} from '../i18n';
import {consentEn,consentAr} from '../i18n/feedbackConsent';
import notice from '../../../backend/src/beta/feedbackProcessingNotice.json';
import Consent from '../components/beta/FeedbackProcessingConsent';
import * as service from '../services/feedbackConsent';
import {setSessionUser} from '../services/api';
vi.mock('../services/feedbackConsent',()=>({consentStatus:vi.fn(),consentOffer:vi.fn(),saveConsent:vi.fn(),withdrawConsent:vi.fn(),recoverConsent:vi.fn()}));
const state={notice,notice_version:notice.version,notice_hash:'a'.repeat(64),accepting:true,processing_ready:true,current:null,eligible:{}};
const page=()=>render(<LanguageProvider><Consent/></LanguageProvider>);
beforeEach(()=>{localStorage.setItem('edufusion:lang','en');setSessionUser({id:7,role:'learner',beta_participant_id:'participant-7'});service.consentStatus.mockResolvedValue(state);service.consentOffer.mockResolvedValue({...state,offer_id:'nonce'});service.saveConsent.mockResolvedValue({...state,current:{id:'1',action:'choice',expires_at:'2027-02-01'},eligible:{analytics:true}});});
it('has equivalent English/Arabic messages and marks the notice as a proposal',()=>{expect(Object.keys(consentEn)).toEqual(Object.keys(consentAr));expect(notice.status).toBe('proposed_for_human_policy_and_legal_review');expect(Object.keys(notice.en)).toEqual(Object.keys(notice.ar));for(const value of Object.values(consentAr))expect(value).not.toMatch(/\ufffd|\u00e2\u20ac/);});
it.each(['en','ar'])('requires separate unchecked purpose choices and confirmation in %s',async lang=>{
 localStorage.setItem('edufusion:lang',lang);const d=lang==='ar'?consentAr:consentEn,n=notice[lang];page();await screen.findByText(d['bfc.none']);
 fireEvent.click(screen.getByRole('button',{name:d['bfc.review']}));const analytics=await screen.findByLabelText(n.analytics);expect(analytics).not.toBeChecked();expect(screen.getByLabelText(n.manual_review)).not.toBeChecked();expect(screen.getByLabelText(n.text_review)).toBeDisabled();
 fireEvent.click(analytics);fireEvent.click(screen.getByLabelText(d['bfc.ack']));fireEvent.submit(analytics.closest('form'));expect(service.saveConsent).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:d['bfc.confirm']}));await screen.findByText(d['bfc.saved']);
 expect(service.saveConsent.mock.calls[0][0]).toMatchObject({notice_version:notice.version,notice_hash:state.notice_hash,offer_id:'nonce',language:lang,analytics:true,manual_review:false,text_review:false});
});
it('a closed proposal cannot grant processing and refusal remains separate',async()=>{
 service.consentStatus.mockResolvedValue({...state,accepting:false,processing_ready:false});page();await screen.findByText(consentEn['bfc.closed']);expect(screen.queryByRole('button',{name:consentEn['bfc.review']})).toBeNull();expect(screen.queryByRole('checkbox')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:consentEn['bfc.decline']}));await vi.waitFor(()=>expect(service.saveConsent).toHaveBeenCalled());expect(service.saveConsent.mock.calls[0][0]).toMatchObject({analytics:false,manual_review:false,text_review:false,offer_id:null});
});
it('account changes clear choices and discard delayed status responses, including return to A',async()=>{
 let finish;service.consentStatus.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));page();
 act(()=>setSessionUser({id:8,role:'learner',beta_participant_id:'participant-8'}));await screen.findByText(consentEn['bfc.none']);
 act(()=>setSessionUser({id:7,role:'learner',beta_participant_id:'participant-7'}));await screen.findByText(consentEn['bfc.none']);
 await act(async()=>finish({...state,current:{id:'old',analytics:true},eligible:{analytics:true}}));expect(screen.queryByText(consentEn['bfc.saved'])).toBeNull();expect(service.saveConsent).not.toHaveBeenCalled();
});
