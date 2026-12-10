import { Route, Routes, useSearchParams } from 'react-router-dom';
import { ChoiceChips } from '../../ui/Chips';
import { todayISO } from '../../domain/dates';
import { ALL_ON } from '../../domain/tracks';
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
  // A track that is off has no section. Its data is kept for when it comes back.
  const tracks = data?.lift.profile.tracks ?? ALL_ON;
  const shown = SECTIONS.filter(
    (s) =>
      s.value === 'consistency' ||
      (s.value === 'strength' ? tracks.lift : tracks.stretch),
  );
  const section: Section = shown.some((s) => s.value === raw)
    ? (raw as Section)
    : 'consistency';
  const today = todayISO();

  return (
    <div className={layout.page}>
      <h1>Progress</h1>
      <ChoiceChips
        label="Progress section"
        options={[...shown]}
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
