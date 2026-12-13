import {act,render,screen} from '@testing-library/react';
import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {BetaProvider,useBeta} from '../components/beta/BetaContext';
import {useAuth} from '../context/AuthContext';
import {betaRead,journal} from '../services/betaClient';
vi.mock('../context/AuthContext',()=>({useAuth:vi.fn()}));
vi.mock('../services/betaClient',()=>({betaRead:{me:vi.fn(),operations:vi.fn()},journal:{list:vi.fn()}}));
const client={server_now:'2026-11-09T10:00:00Z',expires_at:'2026-11-09T10:00:03Z',tools:{general_chat:{feature:'general_message',new_work_enabled:true}},allowances:[{feature:'general_message',remaining:15}]};
function Probe(){const beta=useBeta();return <><button onClick={beta?.more}>More</button><output data-testid="admission">{beta?.can('general_chat')?'open':'closed'}</output><output data-testid="expired">{String(beta?.expired)}</output><output data-testid="storage">{String(beta?.storageError)}</output><output data-testid="records">{beta?.data?.allowances.length}</output></>;}
beforeEach(()=>{vi.useFakeTimers();useAuth.mockReturnValue({user:{id:7,role:'learner',beta_participant_id:'participant'}});betaRead.me.mockResolvedValue({data:{client}});betaRead.operations.mockResolvedValue({data:{operations:[],preparation:[],next_cursor:null}});journal.list.mockResolvedValue([]);});
afterEach(()=>vi.useRealTimers());
const mount=async()=>{render(<BetaProvider><Probe/></BetaProvider>);await act(async()=>{});};
it('closes paid buttons on the server-derived trial deadline without a new request',async()=>{await mount();expect(screen.getByTestId('admission')).toHaveTextContent('open');act(()=>vi.advanceTimersByTime(4000));expect(screen.getByTestId('admission')).toHaveTextContent('closed');expect(screen.getByTestId('expired')).toHaveTextContent('true');expect(betaRead.me).toHaveBeenCalledTimes(1);expect(screen.getByTestId('records')).toHaveTextContent('1');});
it('requires complete operation pagination before new work',async()=>{betaRead.operations.mockResolvedValue({data:{operations:[],preparation:[],next_cursor:'next'}});await mount();expect(screen.getByTestId('admission')).toHaveTextContent('closed');});
it('blocks a shared feature while another surface has uncertain work',async()=>{betaRead.operations.mockResolvedValue({data:{operations:[{feature:'general_message',status:'uncertain'}],preparation:[],next_cursor:null}});await mount();expect(screen.getByTestId('admission')).toHaveTextContent('closed');});
it('fails closed on journal failure while preserving the server read model',async()=>{journal.list.mockRejectedValue(new Error('storage unavailable'));await mount();expect(screen.getByTestId('admission')).toHaveTextContent('closed');expect(screen.getByTestId('storage')).toHaveTextContent('true');expect(screen.getByTestId('records')).toHaveTextContent('1');});

it('waits for the local journal before opening tools on initial load and refresh',async()=>{
  const first=Promise.withResolvers();
  journal.list.mockReturnValueOnce(first.promise);
  await mount();
  expect(screen.getByTestId('records')).toHaveTextContent('1');
  expect(screen.getByTestId('admission')).toHaveTextContent('closed');
  await act(async()=>first.resolve([]));
  expect(screen.getByTestId('admission')).toHaveTextContent('open');

  const next=Promise.withResolvers();
  journal.list.mockReturnValueOnce(next.promise);
  await act(async()=>{window.dispatchEvent(new Event('edufusion-beta-updated'));});
  expect(screen.getByTestId('admission')).toHaveTextContent('closed');
  await act(async()=>next.resolve([{slot:'general_chat',state:'uncertain'}]));
  expect(screen.getByTestId('admission')).toHaveTextContent('closed');
});

const operationsPage=next_cursor=>({data:{operations:[],preparation:[],next_cursor}});

it('ignores late pagination after a refresh and only loads a cursor once',async()=>{
  const stale=Promise.withResolvers();
  betaRead.operations.mockResolvedValueOnce(operationsPage('old')).mockReturnValueOnce(stale.promise);
  await mount();
  const more=screen.getByRole('button',{name:'More'});
  await act(async()=>{more.click();more.click();});
  expect(betaRead.operations).toHaveBeenCalledTimes(2);
  betaRead.operations.mockResolvedValueOnce(operationsPage('new'));
  await act(async()=>{window.dispatchEvent(new Event('focus'));});
  await act(async()=>stale.resolve(operationsPage(null)));
  expect(screen.getByTestId('admission')).toHaveTextContent('closed');
  await act(async()=>{more.click();});
  expect(betaRead.operations).toHaveBeenLastCalledWith('new');
  expect(screen.getByTestId('admission')).toHaveTextContent('open');
});

it('does not treat a missing next_cursor as the end of a page',async()=>{
  betaRead.operations.mockResolvedValueOnce(operationsPage('more'))
    .mockResolvedValueOnce({data:{operations:[],preparation:[]}});
  await mount();
  await act(async()=>{screen.getByRole('button',{name:'More'}).click();});
  expect(screen.getByTestId('admission')).toHaveTextContent('closed');
});

it.each([
  ['string flag','false',15],
  ['missing balance',true,undefined],
  ['string balance',true,'2'],
  ['fractional balance',true,0.5],
  ['boolean balance',true,true],
])('keeps chat closed for a malformed allowance snapshot (%s)',async(_,new_work_enabled,remaining)=>{
  const feature='general_message';
  betaRead.me.mockResolvedValue({data:{client:{...client,
    tools:{general_chat:{feature,new_work_enabled}},allowances:[{feature,remaining}]}}});
  await mount();
  expect(screen.getByTestId('admission')).toHaveTextContent('closed');
});

it('counts time waiting for operation history after receiving the trial clock',async()=>{
  const history=Promise.withResolvers();
  betaRead.operations.mockReturnValueOnce(history.promise);
  await mount();
  await act(async()=>vi.advanceTimersByTimeAsync(4000));
  await act(async()=>history.resolve(operationsPage(null)));
  expect(screen.getByTestId('expired')).toHaveTextContent('true');
  expect(screen.getByTestId('admission')).toHaveTextContent('closed');
});

it.each([
  ['operations',{feature:'general_message'}],
  ['preparation',{feature:'lecture_source',status:'unknown'}],
  ['operations',{status:'uncertain'}],
])('rejects an incomplete %s row before admission',async(field,row)=>{
  betaRead.operations.mockResolvedValue({data:{operations:[],preparation:[],next_cursor:null,[field]:[row]}});
  await mount();
  expect(screen.getByTestId('admission')).toHaveTextContent('closed');
});
it('rejects a malformed final page and recovers on a valid refresh',async()=>{
  betaRead.operations.mockResolvedValueOnce(operationsPage('next'))
    .mockResolvedValueOnce({data:{operations:[{}],preparation:[],next_cursor:null}});
  await mount();
  await act(async()=>screen.getByRole('button',{name:'More'}).click());
  expect(screen.getByTestId('admission')).toHaveTextContent('closed');
  await act(async()=>{window.dispatchEvent(new Event('edufusion-beta-updated'));});
  expect(screen.getByTestId('admission')).toHaveTextContent('open');
});
