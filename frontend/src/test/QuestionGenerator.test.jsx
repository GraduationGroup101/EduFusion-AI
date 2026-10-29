import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {beforeEach,expect,it,vi} from 'vitest';
import {QuestionGeneratorPage} from '../pages/Placeholders';
import {questionGeneratorService as quiz} from '../services/api';
import toast from 'react-hot-toast';
import {LanguageProvider} from '../i18n';
vi.mock('../services/api',()=>({adminService:{},questionGeneratorService:{health:vi.fn(),generate:vi.fn()}}));
vi.mock('react-hot-toast',()=>({default:{success:vi.fn(),error:vi.fn()}}));
beforeEach(()=>{Element.prototype.scrollIntoView=vi.fn();vi.clearAllMocks();quiz.health.mockResolvedValue({data:{status:'ok'}});});
it('bounds each count to ten whole questions and submits the displayed counts',async()=>{
  quiz.generate.mockResolvedValue({data:{success:true,questions:'Q1: Test',filename:'lecture.txt'}});
  const {container}=render(<QuestionGeneratorPage/>);
  await screen.findByText('Service online');
  fireEvent.change(screen.getByLabelText('Multiple Choice questions'),{target:{value:'50'}});
  expect(screen.getByLabelText('Multiple Choice questions')).toHaveValue(10);
  fireEvent.change(screen.getByLabelText('True / False questions'),{target:{value:'2.9'}});
  expect(screen.getByLabelText('True / False questions')).toHaveValue(2);
  fireEvent.change(screen.getByLabelText('Essay questions'),{target:{value:'-1'}});
  expect(screen.getByLabelText('Essay questions')).toHaveValue(0);
  const file=new File(['course facts'],'lecture.txt');
  fireEvent.change(container.querySelector('input[type=file]'),{target:{files:[file]}});
  fireEvent.click(screen.getByRole('button',{name:'Generate 12 Questions'}));
  await waitFor(()=>expect(quiz.generate).toHaveBeenCalledWith({file,num_mcq:10,num_tf:2,num_essay:0,difficulty:'medium',language:'auto'}));
});
it('submits the difficulty chosen on the slider and resets it to medium',async()=>{
  quiz.generate.mockResolvedValue({data:{success:true,questions:'Q1: Test',filename:'lecture.txt'}});
  const {container}=render(<QuestionGeneratorPage/>);
  const slider=screen.getByRole('slider',{name:'Difficulty'});
  expect(slider).toHaveAttribute('aria-valuetext','Medium');
  fireEvent.change(slider,{target:{value:'2'}});
  expect(slider).toHaveAttribute('aria-valuetext','Hard');
  expect(screen.getByText('Analyze, compare and solve multi-step problems.')).toBeInTheDocument();
  const file=new File(['course facts'],'lecture.txt');
  fireEvent.change(container.querySelector('input[type=file]'),{target:{files:[file]}});
  fireEvent.click(screen.getByRole('button',{name:'Generate 13 Questions'}));
  await waitFor(()=>expect(quiz.generate).toHaveBeenCalledWith({file,num_mcq:5,num_tf:5,num_essay:3,difficulty:'hard',language:'auto'}));
  fireEvent.click(screen.getByRole('button',{name:'Reset'}));
  expect(slider).toHaveAttribute('aria-valuetext','Medium');
});
it('submits the chosen question language and resets it to the file language',async()=>{
  quiz.generate.mockResolvedValue({data:{success:true,questions:'Q1: Test',filename:'lecture.txt'}});
  const {container}=render(<QuestionGeneratorPage/>);
  expect(screen.getByRole('radio',{name:'Same as file'})).toBeChecked();
  fireEvent.click(screen.getByRole('radio',{name:'Arabic'}));
  const file=new File(['course facts'],'lecture.txt');
  fireEvent.change(container.querySelector('input[type=file]'),{target:{files:[file]}});
  fireEvent.click(screen.getByRole('button',{name:'Generate 13 Questions'}));
  await waitFor(()=>expect(quiz.generate).toHaveBeenCalledWith(expect.objectContaining({language:'ar'})));
  fireEvent.click(screen.getByRole('button',{name:'Reset'}));
  expect(screen.getByRole('radio',{name:'Same as file'})).toBeChecked();
});
it('lets students answer a structured quiz, scores it and keeps the text view',async()=>{
  quiz.generate.mockResolvedValue({data:{success:true,filename:'lecture.txt',questions:'[ Multiple Choice Questions ]\n\nQ1: Plants make?',quiz:{questions:[
    {id:'q001',type:'mcq',prompt:'Plants make?',choices:['Sugar','Salt','Iron','Sand'],answer_index:0,answer:'',explanation:''},
    {id:'q002',type:'tf',prompt:'Light is energy.',choices:['True','False'],answer_index:0,answer:'',explanation:''},
    {id:'q003',type:'essay',prompt:'Explain photosynthesis.',choices:[],answer_index:null,answer:'Light becomes chemical energy.',explanation:''},
  ]}}});
  const {container}=render(<QuestionGeneratorPage/>);
  fireEvent.change(container.querySelector('input[type=file]'),{target:{files:[new File(['facts'],'lecture.txt')]}});
  fireEvent.click(screen.getByRole('button',{name:'Generate 13 Questions'}));
  const check=await screen.findByRole('button',{name:'Check answers'});
  expect(check).toBeDisabled();
  fireEvent.click(screen.getByRole('radio',{name:'Salt'}));
  fireEvent.click(screen.getByRole('radio',{name:'True'}));
  fireEvent.change(screen.getByLabelText('Answer to question 3'),{target:{value:'Plants use light.'}});
  fireEvent.click(check);
  expect(screen.getByText('Score: 1/2.')).toBeInTheDocument();
  expect(screen.getByText('Light becomes chemical energy.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Text view'}));
  expect(screen.queryByRole('button',{name:'Try again'})).not.toBeInTheDocument();
  expect(screen.getByText(/Q1: Plants make\?/)).toBeInTheDocument();
});
it('falls back to the text when the response has no structured quiz',async()=>{
  quiz.generate.mockResolvedValue({data:{success:true,filename:'lecture.txt',questions:'Q1: Free-form question',quiz:null}});
  const {container}=render(<QuestionGeneratorPage/>);
  fireEvent.change(container.querySelector('input[type=file]'),{target:{files:[new File(['facts'],'lecture.txt')]}});
  fireEvent.click(screen.getByRole('button',{name:'Generate 13 Questions'}));
  expect(await screen.findByText(/Q1: Free-form question/)).toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'Text view'})).not.toBeInTheDocument();
});
it('renders the page and practice view in Arabic, right to left',async()=>{
  localStorage.setItem('edufusion:lang','ar');
  try {
    quiz.generate.mockResolvedValue({data:{success:true,filename:'lecture.txt',questions:'Q1',quiz:{questions:[
      {id:'q001',type:'tf',prompt:'الضوء طاقة.',choices:['True','False'],answer_index:0,answer:'',explanation:''},
    ]}}});
    const {container}=render(<LanguageProvider><QuestionGeneratorPage/></LanguageProvider>);
    expect(container.firstChild).toHaveAttribute('dir','rtl');
    expect(screen.getByRole('slider',{name:'مستوى الصعوبة'})).toHaveAttribute('aria-valuetext','متوسط');
    fireEvent.change(container.querySelector('input[type=file]'),{target:{files:[new File(['facts'],'lecture.txt')]}});
    fireEvent.click(screen.getByRole('button',{name:'ولّد الأسئلة (13)'}));
    expect(await screen.findByRole('radio',{name:'صح'})).toBeInTheDocument();
    expect(screen.getByRole('button',{name:'تحقّق من الإجابات'})).toBeDisabled();
  } finally { localStorage.removeItem('edufusion:lang'); }
});
it.each(['legacy.doc','legacy.ppt','empty.txt','oversized.txt'])('clears a previous lecture when selecting invalid %s',async(name)=>{
  const {container}=render(<QuestionGeneratorPage/>);
  const input=container.querySelector('input[type=file]');
  fireEvent.change(input,{target:{files:[new File(['facts'],'lecture.txt')]}});
  expect(screen.getByRole('button',{name:'Generate 13 Questions'})).toBeEnabled();
  const content=name==='empty.txt'?'':name==='oversized.txt'?'x'.repeat(4*1024*1024+1):'bad';
  fireEvent.change(input,{target:{files:[new File([content],name)]}});
  expect(screen.getByRole('button',{name:'Generate 13 Questions'})).toBeDisabled();
  expect(toast.error).toHaveBeenCalled();
  expect(quiz.generate).not.toHaveBeenCalled();
});
