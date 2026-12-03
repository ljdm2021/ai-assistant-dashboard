'use client';

import { useState } from 'react';
import { ListTodo } from 'lucide-react';
import { EmptyState, Skeleton } from '@/components/ui/empty-state';
import { Button, Input, selectClassName } from '@/components/ui/primitives';
import { TodoDetailDialog } from '@/components/todos/todo-detail-dialog';
import {
  useCreateTodo,
  useDeleteTodo,
  useToggleTodo,
  useTodos,
  type Todo,
} from '@/hooks/use-todos';
import { cn } from '@/lib/cn';

const PRIORITY_LABELS: Record<Todo['priority'], { label: string; className: string }> = {
  high: { label: '高', className: 'bg-destructive/10 text-destructive' },
  medium: { label: '中', className: 'bg-accent text-accent-foreground' },
  low: { label: '低', className: 'bg-muted text-muted-foreground' },
};

export default function TodosPage() {
  const { data: todos, isPending, error } = useTodos();
  const createTodo = useCreateTodo();
  const toggleTodo = useToggleTodo();
  const deleteTodo = useDeleteTodo();

  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Todo['priority']>('medium');
  const [dueDate, setDueDate] = useState('');
  /** 当前打开详情弹层的待办 id；null 表示弹层关闭 */
  const [detailId, setDetailId] = useState<string | null>(null);
  const detailTodo = todos?.find((t) => t.id === detailId) ?? null;

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    createTodo.mutate(
      {
        title: trimmed,
        priority,
        dueDate: dueDate ? new Date(`${dueDate}T00:00:00`).toISOString() : null,
      },
      {
        onSuccess: () => {
          setTitle('');
          setPriority('medium');
          setDueDate('');
        },
      },
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <header>
        <h1 className="text-2xl font-semibold">待办</h1>
        <p className="text-muted-foreground mt-1 text-sm">管理你的待办事项与优先级</p>
      </header>

      {/* 新建表单 */}
      <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="新增待办，例如：完成简历初稿"
          maxLength={200}
          aria-label="待办标题"
        />
        <div className="flex gap-2">
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as Todo['priority'])}
            className={selectClassName}
            aria-label="优先级"
          >
            <option value="low">低优先级</option>
            <option value="medium">中优先级</option>
            <option value="high">高优先级</option>
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className={selectClassName}
            aria-label="截止日期"
          />
          <Button type="submit" disabled={createTodo.isPending || !title.trim()}>
            添加
          </Button>
        </div>
      </form>

      {/* 列表区 */}
      {isPending ? (
        <div className="space-y-2" aria-label="加载中">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : error ? (
        <EmptyState icon={ListTodo} title="加载失败" description={error.message} />
      ) : !todos || todos.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title="还没有待办"
          description="创建你的第一条待办，勾选即代表完成，随时可删除"
        />
      ) : (
        <ul className="space-y-2" aria-label="待办列表">
          {todos.map((todo) => (
            <li
              key={todo.id}
              className="border-border bg-card flex items-center gap-3 rounded-xl border px-4 py-3"
            >
              <input
                type="checkbox"
                checked={todo.completed}
                onChange={(e) => toggleTodo.mutate({ id: todo.id, completed: e.target.checked })}
                className="size-4 shrink-0 accent-[var(--primary)]"
                aria-label={`标记「${todo.title}」为${todo.completed ? '未完成' : '已完成'}`}
              />
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setDetailId(todo.id)}
                  className={cn(
                    'block w-full truncate rounded text-left text-sm hover:underline',
                    todo.completed && 'text-muted-foreground line-through',
                  )}
                  aria-label={`查看「${todo.title}」详情`}
                >
                  {todo.title}
                </button>
                {todo.dueDate && (
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    截止 {new Date(todo.dueDate).toLocaleDateString('zh-CN')}
                  </p>
                )}
              </div>
              <span
                className={cn(
                  'shrink-0 rounded-full px-2 py-0.5 text-xs',
                  PRIORITY_LABELS[todo.priority].className,
                )}
              >
                {PRIORITY_LABELS[todo.priority].label}
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => deleteTodo.mutate(todo.id)}
                aria-label={`删除待办「${todo.title}」`}
                className="text-muted-foreground"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden
                >
                  <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14Z" />
                </svg>
              </Button>
            </li>
          ))}
        </ul>
      )}

      {/* 详情编辑弹层：从列表数据按 id 派生，关闭即卸载（下次打开重置表单） */}
      {detailTodo && <TodoDetailDialog todo={detailTodo} onClose={() => setDetailId(null)} />}
    </div>
  );
}
