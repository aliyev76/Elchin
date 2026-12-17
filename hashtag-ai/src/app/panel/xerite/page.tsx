import { Map } from 'lucide-react';
import { getUser } from '@/lib/auth';
import AzMap from '@/components/AzMap';
import { PageHeader } from '@/components/ui';

export default async function PanelMap() {
  const u = await getUser();
  const detailed = u?.role === 'admin';
  return (
    <div>
      <PageHeader title="AI Demand Map — regional tələbat xəritəsi" subtitle={detailed ? 'Qurum görünüşü: ətraflı göstəricilər, dövriyyə və ixrac' : 'Hansı rayonda hansı xidmətə ehtiyac var və rəqabət harada yüksəkdir'} icon={<Map className="h-5 w-5" />} />
      <AzMap detailed={detailed} />
    </div>
  );
}
