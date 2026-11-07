import {render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {ChatbotFilesPage} from '../pages/AdminPages';
import Sidebar from '../components/layout/Sidebar';
vi.mock('../context/AuthContext',()=>({useAuth:()=>({user:{role:'admin',username:'Admin'},logout:vi.fn()})}));
vi.mock('../pages/ChatbotPage',()=>({default:()=> <h1>Existing academic chat interface</h1>}));
vi.mock('../services/api',()=>({adminService:{},chatbotService:{sharedDocuments:vi.fn().mockResolvedValue({data:{documents:[]}})}}));
beforeEach(()=>vi.stubGlobal('matchMedia',vi.fn(()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}))));
afterEach(()=>vi.unstubAllEnvs());
it('hides the external admin destination in the isolated staging build',async()=>{
  vi.stubEnv('VITE_CHATBOT_ADMIN_ENABLED','false');
  render(<ChatbotFilesPage/>);
  await screen.findByRole('heading',{name:'Existing academic chat interface'});
  expect(screen.queryByRole('link',{name:'Manage knowledge base'})).not.toBeInTheDocument();
});
it('renders the existing chat inside its administrative section and retains knowledge management access',async()=>{
  render(<ChatbotFilesPage/>);
  await screen.findByRole('heading',{name:'Existing academic chat interface'});
  await screen.findByRole('heading',{name:'Shared Knowledge Base'});
  expect(screen.getByRole('button',{name:'Upload shared document'})).toBeInTheDocument();
  expect(screen.queryByRole('link',{name:'Manage knowledge base'})).not.toBeInTheDocument();
  expect(screen.queryByText('Chatbot administration moved')).not.toBeInTheDocument();
});
it('places one academic chatbot link in the administrative navigation',()=>{
  render(<MemoryRouter><Sidebar onMobileClose={()=>{}}/></MemoryRouter>);
  const links=screen.getAllByRole('link',{name:'Academic Chatbot'});
  expect(links).toHaveLength(1);
  expect(links[0]).toHaveAttribute('href','/dashboard/admin/chatbot-files');
});
vi.mock('../services/beta', () => ({ betaService: { campaign: vi.fn(async () => ({ data: { enabled: false, campaigns: [] } })) } }));
