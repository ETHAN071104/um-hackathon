import type { MeetingArea, Mode, RideDetails } from '../services/matching';

export function ModeField({ value, onChange, id }: { value: Mode; onChange: (value: Mode) => void; id: string }) {
  return <div className="request-field">
    <label htmlFor={id}>Collaboration mode</label>
    <select id={id} value={value || 'ANY'} onChange={(event) => onChange(event.target.value as Mode)}>
      <option value="ANY">Either</option>
      <option value="IN_PERSON">In person</option>
      <option value="REMOTE">Remote</option>
    </select>
  </div>;
}

export function RideFields({ value, onChange, areas, prefix }: {
  value: RideDetails; onChange: (value: RideDetails) => void; areas: MeetingArea[]; prefix: string;
}) {
  const fields = [
    { key: 'date', label: 'Ride date', type: 'date' },
    { key: 'startTime', label: 'Window start', type: 'time' },
    { key: 'endTime', label: 'Window end', type: 'time' },
  ] as const;
  const stops = [
    { key: 'pickup', label: 'Public pickup area' },
    { key: 'destination', label: 'Public destination' },
  ] as const;
  return <>
    <div className="request-fields-grid">
      {fields.map(({ key, label, type }) => <div className="request-field" key={key}>
        <label htmlFor={`${prefix}-${key}`}>{label}</label>
        <input id={`${prefix}-${key}`} type={type} value={value[key]} required
          onChange={(event) => onChange({ ...value, [key]: event.target.value })} />
      </div>)}
    </div>
    <div className="request-fields-grid">
      {stops.map(({ key, label }) => <div className="request-field" key={key}>
        <label htmlFor={`${prefix}-${key}`}>{label}</label>
        <select id={`${prefix}-${key}`} value={value[key]} required
          onChange={(event) => onChange({ ...value, [key]: event.target.value })}>
          <option value="">Choose a public area</option>
          {areas.map((area) => <option key={area.id} value={area.id}>{area.label}</option>)}
        </select>
      </div>)}
    </div>
  </>;
}
