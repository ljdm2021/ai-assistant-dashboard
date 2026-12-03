'use client';

import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { Link2 } from 'lucide-react';
import { Button, Input, Textarea, selectClassName } from '@/components/ui/primitives';
import { useTodoEvents, useUnlinkEvent } from '@/hooks/use-events';
import { useDeleteTodo, useUpdateTodo, type Todo } from '@/hooks/use-todos';
import { cn } from '@/lib/cn';

const PRIORITY_OPTIONS: { value: Todo['priority']; label: string }[] = [
  { value: 'low', label: '低优先级' },
  { value: 'medium', label: '中优先级' },
  { value: 'high', label: '高优先级' },
];

/** ISO 时间 → date input 所需的 yyyy-MM-dd（本地时区，与创建时 T00:00:00 转换对称） */
function toDateInputValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

interface TodoDetailDialogProps {
  todo: Todo;
  onClose: () => void;
}

/**
 * 待办详情编辑弹层（无 UI 库，自建最小 modal）。
 * 查看 + 编辑一体：打开即填充当前值，保存走 PATCH 全量可编辑字段；
 * 删除为两步确认，避免误触。Esc / 点击遮罩关闭，打开时聚焦标题。
 */
export function TodoDetailDialog({ todo, onClose }: TodoDetailDialogProps) {
  const updateTodo = useUpdateTodo();
  const deleteTodo = useDeleteTodo();
  // 已安排时段：挂载即查询（弹层按需渲染，无额外请求成本）
  const { data: linkedEvents } = useTodoEvents(todo.id);
  const unlinkEvent = useUnlinkEvent(todo.id);

  const [title, setTitle] = useState(todo.title);
  const [description, setDescription] = useState(todo.description ?? '');
  const [priority, setPriority] = useState<Todo['priority']>(todo.priority);
  const [dueDate, setDueDate] = useState(toDateInputValue(todo.dueDate));
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  // 打开时聚焦标题输入框，键盘用户可直接开始编辑
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  // Esc 关闭弹层
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || updateTodo.isPending) return;
    updateTodo.mutate(
      {
        id: todo.id,
        title: trimmed,
        description: description.trim() || null,
        priority,
        dueDate: dueDate ? new Date(`${dueDate}T00:00:00`).toISOString() : null,
      },
      { onSuccess: onClose },
    );
  }

  function handleDelete() {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    deleteTodo.mutate(todo.id, { onSuccess: onClose });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="todo-detail-heading"
        className="bg-card border-border w-full max-w-lg rounded-2xl border p-5 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-baseline justify-between gap-2">
          <h2 id="todo-detail-heading" className="text-lg font-semibold">
            待办详情
          </h2>
          <span className="text-muted-foreground text-xs">
            创建于 {new Date(todo.createdAt).toLocaleString('zh-CN')}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="todo-detail-title" className="text-sm font-medium">
              标题
            </label>
            <Input
              id="todo-detail-title"
              ref={titleRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder="待办标题"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="todo-detail-description" className="text-sm font-medium">
              描述
            </label>
            <Textarea
              id="todo-detail-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              rows={4}
              placeholder="补充说明（可选）"
            />
          </div>

          <div className="flex gap-3">
            <div className="flex-1 space-y-1.5">
              <label htmlFor="todo-detail-priority" className="text-sm font-medium">
                优先级
              </label>
              <select
                id="todo-detail-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Todo['priority'])}
                className={cn(selectClassName, 'w-full')}
              >
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 space-y-1.5">
              <label htmlFor="todo-detail-due-date" className="text-sm font-medium">
                截止日期
              </label>
              <input
                id="todo-detail-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={cn(selectClassName, 'w-full')}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <Button
              type="button"
              variant={confirmingDelete ? 'destructive' : 'outline'}
              onClick={handleDelete}
              disabled={deleteTodo.isPending}
            >
              {confirmingDelete ? '确认删除？' : '删除'}
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                取消
              </Button>
              <Button type="submit" disabled={!title.trim() || updateTodo.isPending}>
                {updateTodo.isPending ? '保存中…' : '保存'}
              </Button>
            </div>
          </div>
        </form>

        {/* 已安排时段：展示为该待办排期的日程，可解关联 */}
        <div className="border-border mt-4 border-t pt-4">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
            <Link2 className="size-3.5" aria-hidden />
            已安排时段
          </h3>
          {linkedEvents && linkedEvents.length > 0 ? (
            <ul className="space-y-1.5">
              {linkedEvents.map((ev) => (
                <li
                  key={ev.id}
                  className="bg-muted/50 border-border flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs"
                >
                  <span className="text-muted-foreground shrink-0 tabular-nums">
                    {format(new Date(ev.startAt), 'M/d HH:mm')} –{' '}
                    {format(new Date(ev.endAt), 'HH:mm')}
                  </span>
                  <span className="truncate">{ev.title}</span>
                  <button
                    type="button"
                    onClick={() => unlinkEvent.mutate(ev.id)}
                    disabled={unlinkEvent.isPending}
                    aria-label={`取消关联日程「${ev.title}」`}
                    className="text-muted-foreground hover:text-destructive ml-auto shrink-0 transition-colors"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-xs">
              尚无关联时段——在日历创建日程时可选择关联此待办
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
