'use client';

import { useEffect, useRef, useState } from 'react';
import { Button, Input, Textarea, selectClassName } from '@/components/ui/primitives';
import { useDeleteEvent, useUpdateEvent, type CalendarEvent } from '@/hooks/use-events';
import { useTodos } from '@/hooks/use-todos';
import { cn } from '@/lib/cn';

/** ISO 时间 → datetime-local 所需的本地时区 yyyy-MM-ddTHH:mm */
function toDateLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface EventDetailDialogProps {
  event: CalendarEvent;
  onClose: () => void;
}

/**
 * 日程详情编辑弹层（与待办详情弹层同构的自建 modal）。
 * 查看 + 编辑一体：标题/描述/起止时间/关联待办，保存走 PATCH 全量字段；
 * 删除为两步确认。Esc / 点击遮罩关闭，打开时聚焦标题。
 */
export function EventDetailDialog({ event, onClose }: EventDetailDialogProps) {
  const updateEvent = useUpdateEvent();
  const deleteEvent = useDeleteEvent();
  // 关联待办下拉：与日历新建表单一致，已完成项带后缀标注
  const { data: todos } = useTodos();

  const [title, setTitle] = useState(event.title);
  const [description, setDescription] = useState(event.description ?? '');
  const [startAt, setStartAt] = useState(toDateLocalInput(event.startAt));
  const [endAt, setEndAt] = useState(toDateLocalInput(event.endAt));
  const [todoId, setTodoId] = useState(event.todoId ?? '');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  // 结束时间必须晚于开始时间（与服务端 createEventSchema 同规则）
  const timeInvalid =
    !!startAt && !!endAt && new Date(endAt).getTime() <= new Date(startAt).getTime();

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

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
    if (!trimmed || !startAt || !endAt || timeInvalid || updateEvent.isPending) return;
    updateEvent.mutate(
      {
        id: event.id,
        title: trimmed,
        description: description.trim() || null,
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        todoId: todoId || null,
      },
      { onSuccess: onClose },
    );
  }

  function handleDelete() {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    deleteEvent.mutate(event.id, { onSuccess: onClose });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-detail-heading"
        className="bg-card border-border w-full max-w-lg rounded-2xl border p-5 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-baseline justify-between gap-2">
          <h2 id="event-detail-heading" className="text-lg font-semibold">
            日程详情
          </h2>
          <span className="text-muted-foreground text-xs">
            创建于 {new Date(event.createdAt).toLocaleString('zh-CN')}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="event-detail-title" className="text-sm font-medium">
              标题
            </label>
            <Input
              id="event-detail-title"
              ref={titleRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder="日程标题"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="event-detail-description" className="text-sm font-medium">
              描述
            </label>
            <Textarea
              id="event-detail-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="补充说明（可选）"
            />
          </div>

          <div className="flex gap-3">
            <div className="flex-1 space-y-1.5">
              <label htmlFor="event-detail-start" className="text-sm font-medium">
                开始时间
              </label>
              <input
                id="event-detail-start"
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className={cn(selectClassName, 'w-full')}
              />
            </div>
            <div className="flex-1 space-y-1.5">
              <label htmlFor="event-detail-end" className="text-sm font-medium">
                结束时间
              </label>
              <input
                id="event-detail-end"
                type="datetime-local"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className={cn(selectClassName, 'w-full')}
              />
            </div>
          </div>
          {timeInvalid && (
            <p className="text-destructive text-xs" role="alert">
              结束时间必须晚于开始时间
            </p>
          )}

          <div className="space-y-1.5">
            <label htmlFor="event-detail-todo" className="text-sm font-medium">
              关联待办
            </label>
            <select
              id="event-detail-todo"
              value={todoId}
              onChange={(e) => setTodoId(e.target.value)}
              className={cn(selectClassName, 'w-full')}
            >
              <option value="">不关联待办</option>
              {(todos ?? []).map((td) => (
                <option key={td.id} value={td.id}>
                  {td.completed ? `${td.title}（已完成）` : td.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <Button
              type="button"
              variant={confirmingDelete ? 'destructive' : 'outline'}
              onClick={handleDelete}
              disabled={deleteEvent.isPending}
            >
              {confirmingDelete ? '确认删除？' : '删除'}
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                取消
              </Button>
              <Button
                type="submit"
                disabled={
                  !title.trim() || !startAt || !endAt || timeInvalid || updateEvent.isPending
                }
              >
                {updateEvent.isPending ? '保存中…' : '保存'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
