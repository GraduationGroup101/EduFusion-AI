import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import OralExamPage from '../pages/OralExamPage';
import {oralExamService as api} from '../services/oralExam';
import {lectureScribeService} from '../services/api';
const voice=vi.hoisted(()=>({state:'idle',error:'',mic:false,muted:false,question:'',remark:null,checkMic:vi.fn(),connect:vi.fn(),stop:vi.fn(),toggleMute:vi.fn()}));
vi.mock('../hooks/useOralExamVoice',()=>({useOralExamVoice:()=>voice}));
vi.mock('../services/oralExam',()=>({oralExamService:{status:vi.fn(),materials:vi.fn(),sessions:vi.fn(),get:vi.fn(),create:vi.fn(),start:vi.fn(),end:vi.fn(),evaluate:vi.fn(),remove:vi.fn()}}));
const ARABIC='## طبقة النقل\n\nبروتوكول TCP يضمن وصول البيانات بالترتيب، بينما UDP أسرع لكنه لا يضمن الوصول. '.repeat(4);
const open=path=>render(<MemoryRouter initialEntries={[path]}><OralExamPage/></MemoryRouter>);
beforeEach(()=>{
  vi.resetAllMocks();
  api.status.mockResolvedValue({data:{enabled:true}});api.sessions.mockResolvedValue({data:{sessions:[]}});
  vi.spyOn(lectureScribeService,'getJob').mockResolvedValue({data:{job_id:'job-9',title:'الشبكات — المحاضرة الثالثة',detected_language:'ar'}});
  vi.spyOn(lectureScribeService,'getTranscript').mockResolvedValue({data:ARABIC});
});

it('selects a lecture opened from LectureScribe and sets the exam to its language',async()=>{
  api.materials.mockResolvedValue({data:{materials:[{kind:'transcript',id:'job-9',title:'Networks 3',language:'ar'}]}});
  open('/dashboard/oral-exam?transcript=job-9');
  await screen.findByText(/“Networks 3” is selected/);
  expect(screen.getByLabelText('Saved lecture')).toHaveValue('transcript:job-9');
  expect(screen.getByLabelText('Exam language')).toHaveValue('ar');
  expect(screen.getByRole('button',{name:/Prepare exam/})).toBeEnabled();
  expect(lectureScribeService.getTranscript).not.toHaveBeenCalled();
});

it('copies the lecture text in when the lecture is not in this account’s list, ready to prepare',async()=>{
  api.materials.mockResolvedValue({data:{materials:[]}});
  open('/dashboard/oral-exam?transcript=job-9');
  await screen.findByText(/lecture text is copied below/);
  expect(screen.getByLabelText(/paste your study material/).value).toContain('بروتوكول TCP');
  expect(screen.getByLabelText('Material title')).toHaveValue('الشبكات — المحاضرة الثالثة');
  expect(screen.getByLabelText('Exam language')).toHaveValue('ar');
  expect(screen.getByRole('button',{name:/Prepare exam/})).toBeEnabled();
});

it('says when the first question is ready before the timer starts',async()=>{
  const ready={id:'exam-1',material_title:'Networks',language:'en',status:'ready',turns:[],first_question_ready:false};
  api.materials.mockResolvedValue({data:{materials:[]}});
  api.get.mockResolvedValueOnce({data:{session:ready}}).mockResolvedValue({data:{session:{...ready,first_question_ready:true}}});
  open('/dashboard/oral-exam?session=exam-1');
  await screen.findByText('Preparing your first question…');
  await waitFor(()=>expect(screen.getByText('First question ready')).toBeInTheDocument(),{timeout:4000});
  fireEvent.click(screen.getByRole('button',{name:/Start Oral Exam/}));
});

it.each(['   ','A short title'])('tries raw text once when cleaned content is unusable (%s)',async cleaned=>{
  api.materials.mockResolvedValue({data:{materials:[]}});
  lectureScribeService.getTranscript.mockResolvedValueOnce({data:cleaned}).mockResolvedValueOnce({data:ARABIC});
  open('/dashboard/oral-exam?transcript=job-9');
  await screen.findByText(/lecture text is copied below/);
  expect(lectureScribeService.getTranscript.mock.calls).toEqual([['job-9','cleaned'],['job-9','raw']]);
  expect(screen.getByLabelText(/paste your study material/).value).toBe(ARABIC.trim());
  expect(api.create).not.toHaveBeenCalled();
});
