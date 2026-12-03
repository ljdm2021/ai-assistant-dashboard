import { ListTodo } from 'lucide-react';
import { PagePlaceholder } from '@/components/layout/page-placeholder';

export const metadata = { title: '待办' };

export default function TodosPage() {
  return (
    <PagePlaceholder
      title="待办管理"
      description="待办 CRUD、优先级与完成状态将在阶段二实现（Drizzle + TanStack Query 乐观更新）"
      icon={ListTodo}
      phase="阶段二接入"
    />
  );
}
