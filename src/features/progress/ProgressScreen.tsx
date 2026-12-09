import { useSearchParams } from 'react-router-dom';
import { ChoiceChips } from '../../ui/Chips';
import { todayISO } from '../../domain/dates';
import layout from '../../ui/layout.module.css';
import { ConsistencyView } from './ConsistencyView';
import { StrengthView } from './StrengthView';
import { useProgressData } from './hooks';

const SECTIONS = [
  { value: 'consistency', label: 'Consistency' },
  { value: 'strength', label: 'Strength' },
] as const;

type Section = (typeof SECTIONS)[number]['value'];

export function ProgressScreen() {
  const data = useProgressData();
  const [params, setParams] = useSearchParams();
  const raw = params.get('s');
  const section: Section = SECTIONS.some((s) => s.value === raw)
    ? (raw as Section)
    : 'consistency';
  const today = todayISO();

  return (
    <div className={layout.page}>
      <h1>Progress</h1>
      <ChoiceChips
        label="Progress section"
        options={[...SECTIONS]}
        value={section}
        onChange={(s) => setParams({ s }, { replace: true })}
      />
      {!data ? null : section === 'consistency' ? (
        <ConsistencyView data={data} today={today} />
      ) : (
        <StrengthView data={data} today={today} />
      )}
    </div>
  );
}
