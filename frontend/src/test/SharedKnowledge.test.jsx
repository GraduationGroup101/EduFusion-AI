import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import SharedKnowledge from '../components/SharedKnowledge';
const api = vi.hoisted(() => ({sharedDocuments:vi.fn(),uploadShared:vi.fn(),sharedDocument:vi.fn(),sharedOriginal:vi.fn(),renameShared:vi.fn(),deleteShared:vi.fn()}));
vi.mock('../services/api',()=>({chatbotService:api}));
beforeEach(()=>{
  vi.clearAllMocks(); api.sharedDocuments.mockResolvedValue({data:{documents:[]}});
  api.uploadShared.mockResolvedValue({data:{id:'new'}}); api.renameShared.mockResolvedValue({data:{}}); api.deleteShared.mockResolvedValue({data:{}});
});
it('works with an empty shared corpus and rejects oversized uploads without provider work',async()=>{
  render(<SharedKnowledge/>);
  await screen.findByText(/shared knowledge base is empty/);
  const file = new File(['test'],'huge.txt'); Object.defineProperty(file,'size',{value:2*1024*1024+1});
  fireEvent.change(screen.getByLabelText('Shared knowledge file'),{target:{files:[file]}});
  expect(await screen.findByRole('alert')).toHaveTextContent('up to 2 MiB'); expect(api.uploadShared).not.toHaveBeenCalled();
});
it('uploads once and preserves the old list on an upstream failure',async()=>{
  api.sharedDocuments.mockResolvedValue({data:{documents:[{id:'old',title:'Accepted shared source',chunks:1,size_bytes:10}]}});
  api.uploadShared.mockRejectedValue(new Error('upstream'));
  render(<SharedKnowledge/>); await screen.findByText('Accepted shared source');
  fireEvent.change(screen.getByLabelText('Shared knowledge file'),{target:{files:[new File(['synthetic'],'new.txt')]}});
  await screen.findByRole('alert'); expect(api.uploadShared).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Accepted shared source')).toBeInTheDocument();
});
it('renames and deletes only after an explicit confirmation',async()=>{
  api.sharedDocuments.mockResolvedValue({data:{documents:[{id:'old',title:'Accepted shared source',chunks:1,size_bytes:10}]}});
  render(<SharedKnowledge/>); await screen.findByText('Accepted shared source');
  fireEvent.click(screen.getByText('Rename')); fireEvent.change(screen.getByLabelText('Shared document title'),{target:{value:'New public title'}});
  fireEvent.click(screen.getByText('Save title')); await waitFor(()=>expect(api.renameShared).toHaveBeenCalledWith('old','New public title'));
  await waitFor(()=>expect(screen.getByText('Delete')).not.toBeDisabled()); fireEvent.click(screen.getByText('Delete'));
  expect(api.deleteShared).not.toHaveBeenCalled(); fireEvent.click(screen.getByText('Delete shared document'));
  await waitFor(()=>expect(api.deleteShared).toHaveBeenCalledWith('old'));
});
