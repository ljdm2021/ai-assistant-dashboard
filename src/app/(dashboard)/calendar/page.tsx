import { Calendar } from 'lucide-react';
import { PagePlaceholder } from '@/components/layout/page-placeholder';

export const metadata = { title: '日程' };

export default function CalendarPage() {
  return (
    <PagePlaceholder
      title="日程视图"
      description="周历视图与日程增删改将在阶段二实现"
      icon={Calendar}
      phase="阶段二接入"
    />
  );
}
