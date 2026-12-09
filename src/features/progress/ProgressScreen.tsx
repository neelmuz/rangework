import { Route, Routes, useSearchParams } from 'react-router-dom';
import { ChoiceChips } from '../../ui/Chips';
import { todayISO } from '../../domain/dates';
import layout from '../../ui/layout.module.css';
import { ConsistencyView } from './ConsistencyView';
import { StrengthView } from './StrengthView';
import { FlexibilityView } from './FlexibilityView';
import { CheckInScreen } from './CheckInScreen';
import { useProgressData } from './hooks';
import { Loading } from '../../ui/Loading';

const SECTIONS = [
  { value: 'consistency', label: 'Consistency' },
  { value: 'strength', label: 'Strength' },
  { value: 'flexibility', label: 'Flexibility' },
] as const;

type Section = (typeof SECTIONS)[number]['value'];

function ProgressHome() {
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
      {!data ? (
        <Loading />
      ) : section === 'consistency' ? (
        <ConsistencyView data={data} today={today} />
      ) : section === 'strength' ? (
        <StrengthView data={data} today={today} />
      ) : (
        <FlexibilityView data={data} today={today} />
      )}
    </div>
  );
}

export function ProgressScreen() {
  return (
    <Routes>
      <Route index element={<ProgressHome />} />
      <Route path="check-in" element={<CheckInScreen />} />
      <Route path="*" element={<ProgressHome />} />
    </Routes>
  );
}
