import { Settings } from 'lucide-react';
import { PagePlaceholder } from '@/components/layout/page-placeholder';

export const metadata = { title: '设置' };

export default function SettingsPage() {
  return (
    <PagePlaceholder
      title="设置"
      description="账户（GitHub OAuth）、外观与偏好设置将在阶段二起逐步接入"
      icon={Settings}
      phase="阶段二接入"
    />
  );
}
