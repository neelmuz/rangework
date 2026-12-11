import { Link, Route, Routes } from 'react-router-dom';
import layout from '../../ui/layout.module.css';
import { AboutSettings } from './AboutSettings';
import { DataSettings } from './DataSettings';
import { ExercisesSettings } from './ExercisesSettings';
import { InjurySettings } from './InjurySettings';
import { ProgramSettings } from './ProgramSettings';
import { TracksSettings } from './TracksSettings';
import {
  AppearanceSettings,
  EquipmentSettings,
  GoalsSettings,
  StretchSettings,
  UnitsSettings,
} from './screens';

const SECTIONS = [
  { to: 'tracks', label: 'Tracks' },
  { to: 'appearance', label: 'Appearance' },
  { to: 'units', label: 'Units and lift logging' },
  { to: 'goals', label: 'Goals and schedule' },
  { to: 'stretch', label: 'Stretch' },
  { to: 'program', label: 'Program' },
  { to: 'exercises', label: 'Exercises' },
  { to: 'injuries', label: 'Injuries' },
  { to: 'equipment', label: 'Home equipment' },
  { to: 'data', label: 'Data and backup' },
  { to: 'about', label: 'About' },
];

function SettingsHome() {
  return (
    <div className={layout.page}>
      <div>
        <h1>Settings</h1>
        <p>Preferences, schedule and your data.</p>
      </div>
      <nav aria-label="Settings sections">
        <ul className={layout.list}>
          {SECTIONS.map((s) => (
            <li key={s.to}>
              <Link to={`/settings/${s.to}`} className={layout.linkRow}>
                {s.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function SettingsRoutes() {
  return (
    <Routes>
      <Route index element={<SettingsHome />} />
      <Route path="tracks" element={<TracksSettings />} />
      <Route path="appearance" element={<AppearanceSettings />} />
      <Route path="units" element={<UnitsSettings />} />
      <Route path="goals" element={<GoalsSettings />} />
      <Route path="stretch" element={<StretchSettings />} />
      <Route path="injuries" element={<InjurySettings />} />
      <Route path="program" element={<ProgramSettings />} />
      <Route path="exercises/*" element={<ExercisesSettings />} />
      <Route path="equipment" element={<EquipmentSettings />} />
      <Route path="data" element={<DataSettings />} />
      <Route path="about" element={<AboutSettings />} />
      <Route path="*" element={<SettingsHome />} />
    </Routes>
  );
}
