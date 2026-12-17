import AzMap from '@/components/AzMap';
export const metadata = { title: 'Regional tələbat xəritəsi' };
export default function MapPage() {
  return (
    <div className="container-x py-10">
      <p className="text-sm font-semibold text-brand uppercase tracking-wider">AI Demand Map</p>
      <h1 className="text-3xl font-bold tracking-tight mt-1">Regional tələbat xəritəsi</h1>
      <p className="text-ink-muted mt-2 max-w-3xl">Azərbaycan üzrə hansı rayonda hansı xidmətə ehtiyac olduğunu və rəqabətin harada yüksək olduğunu göstərir. Məşğulluq proqramına müraciət edənləri bazar tələbatına uyğun istiqamətləndirmək üçün istifadə olunur. Açıq versiyada göstəricilər ümumiləşdirilib.</p>
      <div className="mt-8"><AzMap /></div>
    </div>
  );
}
