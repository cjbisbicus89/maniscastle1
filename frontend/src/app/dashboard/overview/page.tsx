import Sales from './@sales/page';
import BarStats from './@bar_stats/page';
import PieStats from './@pie_stats/page';
import AreaStats from './@area_stats/page';

export default function OverViewPage() {
  return (
    <>
      <Sales />
      <BarStats />
      <PieStats />
      <AreaStats />
    </>
  );
}

